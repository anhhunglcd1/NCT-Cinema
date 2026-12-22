package com.example.cinemabackend.catalog;

import com.example.cinemabackend.domain.*;
import com.example.cinemabackend.repository.*;
import com.example.cinemabackend.web.*;
import com.example.cinemabackend.web.Views.*;
import java.time.*;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.text.Normalizer;
import java.util.*;
import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service @Transactional(readOnly=true)
public class CatalogService {
    private final MovieRepository movies; private final CinemaRepository cinemas; private final RoomRepository rooms;
    private final SeatRepository seats; private final ShowtimeRepository shows; private final TicketRepository tickets;
    private final ReservationRepository reservations;
    private final MoviePosterRepository posters;
    private final PaymentRepository payments;
    public static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    public CatalogService(MovieRepository movies, CinemaRepository cinemas, RoomRepository rooms, SeatRepository seats, ShowtimeRepository shows, TicketRepository tickets, ReservationRepository reservations, MoviePosterRepository posters, PaymentRepository payments) {
        this.movies=movies; this.cinemas=cinemas; this.rooms=rooms; this.seats=seats; this.shows=shows; this.tickets=tickets; this.reservations=reservations;
        this.posters = posters;
        this.payments = payments;
    }
    public static String normalize(String value) { return Normalizer.normalize(value.toLowerCase(Locale.ROOT),Normalizer.Form.NFD).replaceAll("\\p{M}","").replace('đ','d'); }
    public static Instant start(Showtime s) { return s.date.atTime(s.time).atZone(ZONE).toInstant(); }
    public Catalog catalog() { return catalog(false); }
    public Catalog adminCatalog() { return catalog(true); }
    private Catalog catalog(boolean includeStopped) {
        return new Catalog(movieList(null, null, includeStopped),
            cinemas.findAll().stream().filter(c -> includeStopped || !c.isStopped()).map(CinemaView::new).toList(),
            rooms.findAll().stream().filter(r -> includeStopped || !r.isUnavailable()).map(this::view).toList(),
            showList(null, null, null, includeStopped));
    }
    public RoomView view(Room r) { return new RoomView(r.id,r.cinema.id,r.name,r.rows,r.seatsPerRow,seats.findByRoomIdOrderByLabel(r.id).stream().filter(s -> !s.enabled).map(s -> s.label).toList(),r.isStopped()); }
    public MovieView movie(String id) {
        return movies.findById(id).filter(movie -> !movie.isStopped()).map(MovieView::new)
            .orElseThrow(() -> ApiException.notFound("phim"));
    }
    public MoviePoster poster(String movieId) {
        return posters.findById(movieId).orElseThrow(() -> ApiException.notFound("poster"));
    }
    public MoviePoster landscapePoster(String movieId) {
        return poster(landscapePosterKey(movieId));
    }
    public List<MovieView> featuredMovies() {
        Instant now = Instant.now();
        Map<String, Long> scores = new HashMap<>();
        for (var demand : payments.movieDemand(now.minus(Duration.ofDays(7)), now.minus(Duration.ofDays(2)))) {
            scores.put(demand.getMovieId(), demand.getScore());
        }
        return movieList(null, "nowPlaying").stream()
            .sorted(Comparator.<MovieView>comparingLong(movie -> scores.getOrDefault(movie.id(), 0L)).reversed()
                .thenComparing(movie -> movie.landscapePoster() == null)
                .thenComparing(MovieView::title, String.CASE_INSENSITIVE_ORDER)
                .thenComparing(MovieView::id))
            .limit(5)
            .toList();
    }
    public List<MovieView> movieList(String query,String status) {
        return movieList(query, status, false);
    }
    private List<MovieView> movieList(String query, String status, boolean includeStopped) {
        return movies.findAll().stream().filter(m -> includeStopped || !m.isStopped())
            .filter(m -> status==null || status.equals(m.status))
            .filter(m -> query==null || normalize(m.title+" "+String.join(" ",m.genres)).contains(normalize(query)))
            .map(MovieView::new).toList();
    }
    public List<ShowtimeView> showList(String movieId,String cinemaId,LocalDate date) {
        return showList(movieId, cinemaId, date, false);
    }
    private List<ShowtimeView> showList(String movieId, String cinemaId, LocalDate date, boolean includeStopped) {
        return shows.findAll().stream().filter(s -> includeStopped || s.isPublic())
            .filter(s -> movieId==null || s.movie.id.equals(movieId))
            .filter(s -> cinemaId==null || s.room.cinema.id.equals(cinemaId))
            .filter(s -> date==null || s.date.equals(date))
            .sorted(Comparator.comparing(CatalogService::start)).map(ShowtimeView::new).toList();
    }
    private Room lockRoom(String id) { return rooms.lockById(id).orElseThrow(() -> ApiException.notFound("phòng chiếu")); }
    private void lockRooms(List<Showtime> values) { values.stream().map(s -> s.room.id).distinct().sorted().forEach(this::lockRoom); }

    @Transactional(isolation=org.springframework.transaction.annotation.Isolation.READ_COMMITTED) public MovieView saveMovie(String id, Requests.MovieInput input) {
        Movie m = id==null ? new Movie() : movies.lockById(id).orElseThrow(() -> ApiException.notFound("phim"));
        var scheduled = id==null ? List.<Showtime>of() : shows.findByMovieId(id);
        lockRooms(scheduled);
        String previousPoster = m.poster;
        if (input.poster()!=null && !input.poster().isBlank() && !input.poster().matches("^(https?://|/(?!/)).*")) throw ApiException.badRequest("Đường dẫn poster phải dùng http, https hoặc đường dẫn ảnh nội bộ.");
        if (input.trailerUrl()!=null && !input.trailerUrl().isBlank() && !input.trailerUrl().matches("^https://(www\\.)?(youtube-nocookie\\.com|youtube\\.com)/embed/[A-Za-z0-9_-]{11}$")) throw ApiException.badRequest("Trailer cần là liên kết nhúng YouTube hợp lệ.");
        m.title=input.title().trim(); m.poster=Objects.requireNonNullElse(input.poster(),""); m.status=input.status(); m.genres=new ArrayList<>(input.genres().stream().map(String::trim).toList());
        m.duration=input.duration(); m.rating=input.rating(); m.synopsis=input.synopsis().trim(); m.trailerUrl=Objects.requireNonNullElse(input.trailerUrl(),"");
        for (Showtime show : scheduled) validateOverlap(show);
        m = movies.save(m);
        String uploadedPath = "/api/movies/" + m.id + "/poster";
        if (input.posterImage() != null) {
            posters.save(decodePoster(m.id, input.posterImage()));
            m.poster = uploadedPath;
        } else if (uploadedPath.equals(previousPoster) && !uploadedPath.equals(m.poster)) {
            posters.deleteById(m.id);
        }
        String landscapeImage = input.landscapePosterImage();
        if (landscapeImage != null) {
            String key = landscapePosterKey(m.id);
            if (landscapeImage.isEmpty()) {
                posters.deleteById(key);
                m.landscapePoster = null;
            } else {
                MoviePoster image = decodePoster(key, landscapeImage);
                requireLandscape(image.image);
                posters.save(image);
                m.landscapePoster = "/api/movies/" + m.id + "/poster-landscape";
            }
        }
        return new MovieView(m);
    }

    private static String landscapePosterKey(String movieId) {
        return "landscape:" + movieId;
    }

    private static void requireLandscape(byte[] image) {
        try (var stream = new MemoryCacheImageInputStream(new ByteArrayInputStream(image))) {
            var readers = ImageIO.getImageReaders(stream);
            if (!readers.hasNext()) throw ApiException.badRequest("Không đọc được poster ngang.");
            var reader = readers.next();
            try {
                reader.setInput(stream, true, true);
                if (reader.getWidth(0) <= reader.getHeight(0)) {
                    throw ApiException.badRequest("Poster ngang cần có chiều rộng lớn hơn chiều cao.");
                }
            } finally {
                reader.dispose();
            }
        } catch (IOException e) {
            throw ApiException.badRequest("Không đọc được poster ngang.");
        }
    }

    private static MoviePoster decodePoster(String movieId, String dataUrl) {
        int separator = dataUrl.indexOf(',');
        String header = separator < 0 ? "" : dataUrl.substring(0, separator);
        String contentType = switch (header) {
            case "data:image/jpeg;base64" -> "image/jpeg";
            case "data:image/png;base64" -> "image/png";
            default -> throw ApiException.badRequest("Poster phải là ảnh JPG hoặc PNG.");
        };
        byte[] image;
        try {
            image = Base64.getDecoder().decode(dataUrl.substring(separator + 1));
        } catch (IllegalArgumentException e) {
            throw ApiException.badRequest("Dữ liệu ảnh poster không hợp lệ.");
        }
        if (image.length > MoviePoster.MAX_BYTES) {
            throw ApiException.badRequest("Poster tối đa 1 MB.");
        }
        byte[] signature = HexFormat.of().parseHex(contentType.equals("image/png") ? "89504e470d0a1a0a" : "ffd8ff");
        if (image.length < signature.length || !Arrays.equals(image, 0, signature.length, signature, 0, signature.length)) {
            throw ApiException.badRequest("Dữ liệu ảnh poster không hợp lệ.");
        }
        MoviePoster poster = new MoviePoster();
        poster.movieId = movieId;
        poster.contentType = contentType;
        poster.image = image;
        return poster;
    }
    @Transactional(isolation=org.springframework.transaction.annotation.Isolation.READ_COMMITTED) public CinemaView saveCinema(String id,Requests.CinemaInput input) {
        Cinema c = id==null ? new Cinema() : cinemas.findById(id).orElseThrow(() -> ApiException.notFound("rạp"));
        c.name=input.name().trim(); c.address=input.address().trim();
        return new CinemaView(cinemas.save(c));
    }
    @Transactional(isolation=org.springframework.transaction.annotation.Isolation.READ_COMMITTED) public RoomView saveRoom(String id,Requests.RoomInput input) {
        Cinema cinema = cinemas.lockById(input.cinemaId()).orElseThrow(() -> ApiException.notFound("rạp"));
        Room r = id==null ? new Room() : lockRoom(id);
        boolean shapeChanged=id==null || r.rows!=input.rows() || r.seatsPerRow!=input.seatsPerRow();
        if (id!=null && tickets.existsByShowtimeRoomId(id) && (shapeChanged || !r.cinema.id.equals(cinema.id))) throw ApiException.conflict("Phòng đã có vé. Không thể thay đổi sơ đồ hoặc rạp liên kết.");
        if (id!=null && !r.cinema.id.equals(cinema.id) && shows.existsByRoomId(id)) throw ApiException.conflict("Phòng đang có suất chiếu. Vui lòng xóa các suất chưa có vé trước khi chuyển rạp.");
        r.cinema=cinema; r.name=input.name().trim(); r.rows=input.rows(); r.seatsPerRow=input.seatsPerRow(); rooms.saveAndFlush(r);
        if (shapeChanged) {
            seats.deleteByRoomId(r.id); seats.flush();
            var newSeats=new ArrayList<Seat>();
            for (int row=0;row<r.rows;row++) for (int col=1;col<=r.seatsPerRow;col++) {
                var seat=new Seat(); seat.room=r; seat.label=""+(char)('A'+row)+col; newSeats.add(seat);
            }
            seats.saveAll(newSeats);
        }
        return view(r);
    }
    @Transactional(isolation=org.springframework.transaction.annotation.Isolation.READ_COMMITTED) public RoomView changeSeat(String id,String label,boolean enabled) {
        Room r=lockRoom(id);
        Seat seat=seats.findByRoomIdAndLabel(id,label).orElseThrow(() -> ApiException.notFound("ghế"));
        if (!enabled && reservations.findBySeatRoomId(id).stream().anyMatch(v -> v.seat.id.equals(seat.id) && start(v.showtime).isAfter(Instant.now()) && ("confirmed".equals(v.ticket.status) || ("pending".equals(v.ticket.status) && v.ticket.expiresAt.isAfter(Instant.now())))))
            throw ApiException.conflict("Ghế đang có vé hoặc đang được giữ cho suất sắp chiếu.");
        seat.enabled=enabled; seats.save(seat); return view(r);
    }
    @Transactional(isolation=org.springframework.transaction.annotation.Isolation.READ_COMMITTED) public ShowtimeView saveShowtime(String id,Requests.ShowtimeInput input) {
        Movie movie=movies.lockById(input.movieId()).orElseThrow(() -> ApiException.notFound("phim"));
        Room room=lockShowtimeRoom(input.roomId(), input.cinemaId());
        Showtime s=id==null ? new Showtime() : shows.findById(id).orElseThrow(() -> ApiException.notFound("suất chiếu"));
        if (id!=null && tickets.existsByShowtimeId(id)) throw ApiException.conflict("Suất chiếu đã có vé. Vui lòng tạo suất mới.");
        if (id!=null && !s.room.id.equals(room.id)) throw ApiException.conflict("Vui lòng tạo suất mới khi đổi phòng chiếu.");
        setShowtime(s, movie, room, input.date(), input.time(), input.price());
        validateOverlap(s); return new ShowtimeView(shows.save(s));
    }

    @Transactional(isolation = org.springframework.transaction.annotation.Isolation.READ_COMMITTED)
    public List<ShowtimeView> createShowtimes(Requests.ShowtimeBatchInput input) {
        Movie movie = movies.lockById(input.movieId()).orElseThrow(() -> ApiException.notFound("phim"));
        Room room = lockShowtimeRoom(input.roomId(), input.cinemaId());
        List<Showtime> scheduled = new ArrayList<>(shows.findByRoomId(room.id));
        List<Showtime> created = new ArrayList<>();
        for (LocalTime time : input.times()) {
            Showtime showtime = new Showtime();
            setShowtime(showtime, movie, room, input.date(), time, input.price());
            validateOverlap(showtime, scheduled);
            scheduled.add(showtime);
            created.add(showtime);
        }
        return shows.saveAll(created).stream().map(ShowtimeView::new).toList();
    }

    private Room lockShowtimeRoom(String roomId, String cinemaId) {
        Room room = lockRoom(roomId);
        if (!room.cinema.id.equals(cinemaId)) throw ApiException.badRequest("Phòng không thuộc rạp đã chọn.");
        return room;
    }

    private static void setShowtime(Showtime showtime, Movie movie, Room room, LocalDate date, LocalTime time, long price) {
        showtime.movie = movie;
        showtime.room = room;
        showtime.date = date;
        showtime.time = time.withSecond(0).withNano(0);
        showtime.price = price;
        if (!start(showtime).isAfter(Instant.now())) throw ApiException.badRequest("Suất chiếu phải bắt đầu trong tương lai.");
    }

    private void validateOverlap(Showtime s) {
        validateOverlap(s, shows.findByRoomId(s.room.id));
    }

    private void validateOverlap(Showtime s, List<Showtime> roomSchedule) {
        Instant from=start(s),to=from.plusSeconds(s.movie.duration*60L);
        for (Showtime other:roomSchedule) {
            if (other.id.equals(s.id)) continue;
            Instant otherFrom=start(other),otherTo=otherFrom.plusSeconds(other.movie.duration*60L);
            if (from.isBefore(otherTo) && to.isAfter(otherFrom)) throw ApiException.conflict("Suất " + s.time + " trùng lịch trong cùng phòng chiếu.");
        }
    }
    private void removeShows(List<Showtime> values) {
        lockRooms(values);
        if (values.stream().anyMatch(s -> tickets.existsByShowtimeId(s.id))) throw ApiException.conflict("Dữ liệu đã có lịch sử vé nên không thể xóa.");
        shows.deleteAll(values); shows.flush();
    }
    @Transactional(isolation = org.springframework.transaction.annotation.Isolation.READ_COMMITTED)
    public MovieView setMovieStopped(String id, boolean stopped) {
        Movie movie = movies.lockById(id).orElseThrow(() -> ApiException.notFound("phim"));
        if (movie.isStopped() != stopped) {
            lockRooms(shows.findByMovieId(id));
            movie.stopped = stopped;
        }
        return new MovieView(movie);
    }
    @Transactional(isolation=org.springframework.transaction.annotation.Isolation.READ_COMMITTED) public void deleteShowtime(String id) {
        Showtime s=shows.findById(id).orElseThrow(() -> ApiException.notFound("suất chiếu")); removeShows(List.of(s));
    }
    @Transactional(isolation = org.springframework.transaction.annotation.Isolation.READ_COMMITTED)
    public RoomView setRoomStopped(String id, boolean stopped) {
        Room room = lockRoom(id);
        if (room.isStopped() != stopped) room.stopped = stopped;
        return view(room);
    }

    @Transactional(isolation = org.springframework.transaction.annotation.Isolation.READ_COMMITTED)
    public CinemaView setCinemaStopped(String id, boolean stopped) {
        Cinema cinema = cinemas.lockById(id).orElseThrow(() -> ApiException.notFound("rạp"));
        if (cinema.isStopped() != stopped) {
            rooms.findByCinemaId(id).stream().map(room -> room.id).sorted().forEach(this::lockRoom);
            cinema.stopped = stopped;
        }
        return new CinemaView(cinema);
    }
}
