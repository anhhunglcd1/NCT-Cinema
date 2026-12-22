package com.example.cinemabackend.booking;

import com.example.cinemabackend.catalog.CatalogService;
import com.example.cinemabackend.domain.*;
import com.example.cinemabackend.repository.*;
import com.example.cinemabackend.web.*;
import com.example.cinemabackend.web.Views.*;
import java.time.*;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;

@Service @Transactional(isolation=Isolation.READ_COMMITTED)
public class BookingService {
    private final UserRepository users; private final RoomRepository rooms; private final SeatRepository seats;
    private final ShowtimeRepository shows; private final TicketRepository tickets; private final ReservationRepository reservations; private final PaymentRepository payments;
    private final String provider; private final boolean mockEnabled;
    private static final long BANK_HOLD_SECONDS = 1800;
    public BookingService(UserRepository users, RoomRepository rooms, SeatRepository seats, ShowtimeRepository shows, TicketRepository tickets, ReservationRepository reservations, PaymentRepository payments,
        @Value("${app.payment.provider:vnpay}") String provider,@Value("${app.payment.mock-enabled:false}") boolean mockEnabled) {
        this.users=users; this.rooms=rooms; this.seats=seats; this.shows=shows; this.tickets=tickets; this.reservations=reservations; this.payments=payments; this.provider=provider; this.mockEnabled=mockEnabled;
    }
    public UserAccount user(Authentication auth) {
        if (auth==null) throw new ApiException(HttpStatus.UNAUTHORIZED,"Vui lòng đăng nhập.");
        return users.findByEmail(auth.getName()).orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED,"Phiên đăng nhập không hợp lệ."));
    }
    private Room lockRoom(String id) { return rooms.lockById(id).orElseThrow(() -> ApiException.notFound("phòng chiếu")); }
    private void expireRoom(String roomId) {
        for (Ticket t:tickets.findByShowtimeRoomIdAndStatusAndExpiresAtLessThanEqual(roomId,"pending",Instant.now())) {
            t.status="expired"; reservations.release(t.id); Payment p=payment(t); p.status="expired";
        }
    }
    public Payment payment(Ticket t) { return payments.findByTicketId(t.id).orElseThrow(() -> ApiException.notFound("thanh toán")); }
    public TicketView view(Ticket t) { return new TicketView(t,payment(t)); }

    private Showtime publicShowtime(String id) {
        return shows.findById(id).filter(showtime -> !showtime.movie.isStopped())
            .orElseThrow(() -> ApiException.notFound("suất chiếu"));
    }

    public Availability availability(String showId) {
        String roomId=shows.roomIdFor(showId).orElseThrow(() -> ApiException.notFound("suất chiếu"));
        lockRoom(roomId);
        publicShowtime(showId);
        expireRoom(roomId);
        Set<String> occupied=new HashSet<>(reservations.findByShowtimeId(showId).stream().map(r->r.seat.label).toList());
        return new Availability(showId,seats.findByRoomIdOrderByLabel(roomId).stream().map(s -> new SeatView(s.label,!s.enabled ? "blocked" : occupied.contains(s.label) ? "occupied" : "available")).toList());
    }
    public TicketView reserve(Authentication auth,Requests.BookingInput input) {
        UserAccount owner=user(auth);
        if (new HashSet<>(input.seats()).size()!=input.seats().size()) throw ApiException.badRequest("Danh sách ghế bị trùng.");
        var prior=tickets.findByOwnerIdAndIdempotencyKey(owner.id,input.idempotencyKey());
        if (prior.isPresent()) return idempotent(lockTicket(prior.get().id),input);
        String roomId=shows.roomIdFor(input.showtimeId()).orElseThrow(() -> ApiException.notFound("suất chiếu"));
        lockRoom(roomId); expireRoom(roomId);
        prior=tickets.findByOwnerIdAndIdempotencyKey(owner.id,input.idempotencyKey());
        if (prior.isPresent()) return idempotent(prior.get(),input);
        Showtime show=publicShowtime(input.showtimeId());
        Instant now=Instant.now().truncatedTo(java.time.temporal.ChronoUnit.MICROS),start=CatalogService.start(show);
        if (!start.isAfter(now)) throw ApiException.conflict("Suất chiếu đã bắt đầu.");
        if (new HashSet<>(input.seats()).size()!=input.seats().size()) throw ApiException.badRequest("Danh sách ghế bị trùng.");
        Set<String> occupied=new HashSet<>(reservations.findByShowtimeId(show.id).stream().map(r->r.seat.label).toList());
        var chosen=new ArrayList<Seat>();
        for (String label:input.seats()) {
            Seat seat=seats.findByRoomIdAndLabel(roomId,label).orElseThrow(() -> ApiException.badRequest("Ghế "+label+" không thuộc phòng chiếu."));
            if (!seat.enabled || occupied.contains(label)) throw ApiException.conflict("Ghế "+label+" không còn trống. Vui lòng chọn lại.");
            chosen.add(seat);
        }
        Ticket t=new Ticket(); t.id="NCT"+UUID.randomUUID().toString().replace("-",""); t.owner=owner; t.showtime=show;
        t.seats=new ArrayList<>(input.seats()); t.total=Math.multiplyExact(show.price,chosen.size()); t.bookedAt=now;
        Instant holdUntil = now.plusSeconds("bank".equals(provider) ? BANK_HOLD_SECONDS : 300);
        t.expiresAt=start.isBefore(holdUntil) ? start : holdUntil; t.idempotencyKey=input.idempotencyKey();
        tickets.saveAndFlush(t);
        for (Seat seat:chosen) { var r=new SeatReservation(); r.showtime=show; r.seat=seat; r.ticket=t; reservations.save(r); }
        Payment p=new Payment(); p.ticket=t; p.provider=provider; payments.save(p);
        return new TicketView(t,p);
    }
    private TicketView idempotent(Ticket t,Requests.BookingInput input) {
        if (!t.showtime.id.equals(input.showtimeId()) || !new HashSet<>(t.seats).equals(new HashSet<>(input.seats()))) throw ApiException.conflict("Mã yêu cầu đã được sử dụng cho lựa chọn khác.");
        return view(t);
    }
    public Ticket lockTicket(String id) {
        Ticket ticket=findForNotification(id);
        if (ticket==null) throw ApiException.notFound("vé");
        return ticket;
    }
    public Ticket findForNotification(String id) {
        String roomId=tickets.roomIdFor(id).orElse(null);
        if (roomId==null) return null;
        lockRoom(roomId); expireRoom(roomId);
        return tickets.findById(id).orElse(null);
    }
    public Ticket requireOwner(Authentication auth,String id) {
        Ticket t=lockTicket(id); UserAccount owner=user(auth);
        if (!t.owner.id.equals(owner.id) && !"ADMIN".equals(owner.role)) throw ApiException.notFound("vé");
        return t;
    }
    public List<TicketView> list(Authentication auth,boolean admin) {
        UserAccount owner=user(auth);
        var found=admin ? tickets.findAllByOrderByBookedAtDesc() : tickets.findByOwnerIdOrderByBookedAtDesc(owner.id);
        found.stream().filter(t -> "pending".equals(t.status)).map(t->t.showtime.room.id).distinct().sorted().forEach(id -> { lockRoom(id); expireRoom(id); });
        return found.stream().map(this::view).toList();
    }
    public TicketView get(Authentication auth,String id) { return view(requireOwner(auth,id)); }
    public TicketView cancel(Authentication auth,String id) {
        Ticket t=requireOwner(auth,id); Payment p=payment(t);
        if ("cancelled".equals(t.status) || "expired".equals(t.status)) return view(t);
        if (!CatalogService.start(t.showtime).isAfter(Instant.now())) throw ApiException.conflict("Suất chiếu đã bắt đầu, không thể hủy vé.");
        if ("paid".equals(p.status) && !"mock".equals(p.provider)) throw ApiException.conflict("Vé đã thanh toán. Vui lòng liên hệ rạp để xử lý hoàn tiền.");
        t.status="cancelled"; reservations.release(t.id); p.status="paid".equals(p.status) ? "refunded" : "cancelled";
        return view(t);
    }
    public TicketView simulate(Authentication auth,String id) {
        Ticket t=requireOwner(auth,id); Payment p=payment(t);
        if (!mockEnabled || !"mock".equals(p.provider)) throw new ApiException(HttpStatus.FORBIDDEN,"Thanh toán mô phỏng không được bật.");
        if ("confirmed".equals(t.status) && "paid".equals(p.status)) return view(t);
        if (!"pending".equals(t.status) || !t.expiresAt.isAfter(Instant.now())) throw ApiException.conflict("Vé đã hết hạn hoặc đã hủy.");
        t.status="confirmed"; p.status="paid"; p.paidAt=Instant.now(); p.transactionNo="MOCK-"+UUID.randomUUID();
        return view(t);
    }
    public TicketView confirmTransfer(String id) {
        Ticket ticket = lockTicket(id);
        Payment payment = payment(ticket);
        if (!"bank".equals(payment.provider)) throw ApiException.conflict("Vé này không thanh toán bằng chuyển khoản.");
        if ("confirmed".equals(ticket.status) && "paid".equals(payment.status)) return view(ticket);
        Instant now = Instant.now();
        if (!"pending".equals(ticket.status) || !"pending".equals(payment.status) || !ticket.expiresAt.isAfter(now)
            || !CatalogService.start(ticket.showtime).isAfter(now)) {
            throw ApiException.conflict("Vé đã hết thời gian giữ ghế hoặc đã hủy. Kiểm tra giao dịch để xử lý hoàn tiền nếu cần.");
        }
        ticket.status = "confirmed";
        payment.status = "paid";
        payment.paidAt = now;
        return view(ticket);
    }
    public Map<String,Object> revenue(LocalDate from,LocalDate to) {
        if (from!=null && to!=null && from.isAfter(to)) throw ApiException.badRequest("Ngày bắt đầu phải trước ngày kết thúc.");
        var paid=tickets.findAllByOrderByBookedAtDesc().stream().filter(t -> "confirmed".equals(t.status) && "paid".equals(payment(t).status))
            .filter(t -> { LocalDate day=t.bookedAt.atZone(CatalogService.ZONE).toLocalDate(); return (from==null || !day.isBefore(from)) && (to==null || !day.isAfter(to)); }).toList();
        Map<String,Long> byMovie=new LinkedHashMap<>(),byMovieCount=new LinkedHashMap<>(),daily=new TreeMap<>();
        for (Ticket t:paid) { byMovie.merge(t.showtime.movie.id,t.total,Long::sum); byMovieCount.merge(t.showtime.movie.id,(long)t.seats.size(),Long::sum); daily.merge(t.bookedAt.atZone(CatalogService.ZONE).toLocalDate().toString(),t.total,Long::sum); }
        return Map.of("total",paid.stream().mapToLong(t->t.total).sum(),"ticketCount",paid.stream().mapToInt(t->t.seats.size()).sum(),"orderCount",paid.size(),"byMovie",byMovie,"byMovieCount",byMovieCount,"daily",daily);
    }
    public boolean simulationEnabled() { return mockEnabled && "mock".equals(provider); }
    public void expireHolds() {
        tickets.expiredRoomIds(Instant.now()).stream().sorted().forEach(id -> { lockRoom(id); expireRoom(id); });
    }
    public void cancelGatewayFailure(Ticket ticket) { ticket.status="cancelled"; reservations.release(ticket.id); }
    public String provider() { return provider; }
}

