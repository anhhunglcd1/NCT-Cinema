package com.example.cinemabackend;

import com.example.cinemabackend.repository.*;
import com.example.cinemabackend.payment.VnpayService;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import tools.jackson.databind.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest @AutoConfigureMockMvc @ActiveProfiles("test")
class BookingApiTests {
    @Autowired MockMvc mvc; @Autowired ObjectMapper json;
    @Autowired TicketRepository tickets; @Autowired PaymentRepository payments;
    @Autowired PlatformTransactionManager transactionManager; @Autowired VnpayService vnpay;
    @Autowired com.example.cinemabackend.booking.BookingService bookingService;
    @Autowired ReservationRepository reservations;

    JsonNode body(MvcResult result) throws Exception { return json.readTree(result.getResponse().getContentAsString()); }
    ResultActions write(MockHttpServletRequestBuilder req,Object value,MockHttpSession session) throws Exception {
        if (session!=null) req.session(session);
        return mvc.perform(req.with(csrf()).contentType("application/json").content(json.writeValueAsString(value)));
    }
    MockHttpSession login(String email,String password) throws Exception {
        var result=write(post("/api/auth/login"),Map.of("email",email,"password",password),null).andExpect(status().isOk()).andReturn();
        return (MockHttpSession)result.getRequest().getSession(false);
    }
    MockHttpSession customer() throws Exception {
        String email=UUID.randomUUID()+"@test.local";
        write(post("/api/auth/register"),Map.of("name","Customer","email",email,"password","Customer123!","role","ADMIN"),null)
            .andExpect(status().isCreated()).andExpect(jsonPath("$.role").value("CUSTOMER"));
        return login(email,"Customer123!");
    }
    String fixture() throws Exception {
        return fixture("dune-two");
    }
    String fixture(String movieId) throws Exception {
        var admin=login("admin@test.local","AdminTest123!");
        String cinema=body(write(post("/api/admin/cinemas"),Map.of("name","Cinema "+UUID.randomUUID(),"address","Ha Noi"),admin).andExpect(status().isCreated()).andReturn()).get("id").asString();
        String room=body(write(post("/api/admin/rooms"),Map.of("cinemaId",cinema,"name","Room 1","rows",2,"seatsPerRow",4),admin).andExpect(status().isCreated()).andReturn()).get("id").asString();
        return body(write(post("/api/admin/showtimes"),Map.of("movieId",movieId,"cinemaId",cinema,"roomId",room,"date",LocalDate.now().plusDays(2).toString(),"time","12:00","price",85000),admin).andExpect(status().isCreated()).andReturn()).get("id").asString();
    }

    @Test void stoppedMovieIsHiddenAndCannotReceiveNewBookingsButTicketsRemain() throws Exception {
        var admin = login("admin@test.local", "AdminTest123!");
        var owner = customer();
        var movie = body(write(post("/api/admin/movies"), Map.of(
            "title", "Phim kiểm thử ngừng chiếu", "status", "nowPlaying", "genres", List.of(),
            "duration", 90, "rating", "P", "synopsis", "Test"
        ), admin).andExpect(status().isCreated()).andReturn());
        String id = movie.get("id").asString();
        String showtime = fixture(id);
        String ticket = reserve(owner, showtime, List.of("A1"), UUID.randomUUID().toString()).get("id").asString();
        write(post("/api/tickets/" + ticket + "/payment/simulate"), Map.of(), owner).andExpect(status().isOk());

        String visibility = "/api/admin/movies/" + id + "/visibility";
        write(patch(visibility), Map.of("stopped", true), owner).andExpect(status().isForbidden());
        write(patch(visibility), Map.of("stopped", true), admin).andExpect(status().isOk())
            .andExpect(jsonPath("$.stopped").value(true));
        mvc.perform(get("/api/movies/" + id)).andExpect(status().isNotFound());
        mvc.perform(get("/api/movies").param("query", "Phim kiểm thử ngừng chiếu"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get("/api/showtimes").param("movieId", id))
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get("/api/showtimes/" + showtime + "/seats")).andExpect(status().isNotFound());
        write(post("/api/tickets"), Map.of("showtimeId", showtime, "seats", List.of("A2"),
            "idempotencyKey", UUID.randomUUID().toString()), owner).andExpect(status().isNotFound());
        mvc.perform(get("/api/tickets/" + ticket).session(owner)).andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("confirmed"))
            .andExpect(jsonPath("$.movieTitle").value("Phim kiểm thử ngừng chiếu"))
            .andExpect(jsonPath("$.showtime.id").value(showtime));
        mvc.perform(get("/api/admin/catalog").session(admin)).andExpect(status().isOk())
            .andExpect(jsonPath("$.movies[?(@.id == '" + id + "')].stopped").value(org.hamcrest.Matchers.hasItem(true)))
            .andExpect(jsonPath("$.showtimes[?(@.id == '" + showtime + "')].id").value(org.hamcrest.Matchers.hasItem(showtime)));

        write(patch(visibility), Map.of("stopped", false), admin).andExpect(status().isOk());
        mvc.perform(get("/api/movies/" + id)).andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("nowPlaying"));
        mvc.perform(get("/api/showtimes/"+showtime+"/seats")).andExpect(status().isOk());
    }
    JsonNode reserve(MockHttpSession owner,String show,List<String> seats,String key) throws Exception {
        return body(write(post("/api/tickets"),Map.of("showtimeId",show,"seats",seats,"idempotencyKey",key,"total",1),owner).andExpect(status().isCreated()).andReturn());
    }

    @Test void stoppingACinemaHidesItsRoomsWithoutOverwritingTheirOwnStatus() throws Exception {
        var admin = login("admin@test.local", "AdminTest123!");
        var owner = customer();
        String showtime = fixture();
        var ticket = reserve(owner, showtime, List.of("A1"), UUID.randomUUID().toString());
        String cinema = ticket.get("cinemaId").asString();
        String room = ticket.get("roomId").asString();
        String cinemaEndpoint = "/api/admin/cinemas/" + cinema;
        String roomEndpoint = "/api/admin/rooms/" + room;

        mvc.perform(delete(cinemaEndpoint).session(admin).with(csrf())).andExpect(status().isMethodNotAllowed());
        mvc.perform(delete(roomEndpoint).session(admin).with(csrf())).andExpect(status().isMethodNotAllowed());
        write(patch(roomEndpoint + "/visibility"), Map.of("stopped", true), admin).andExpect(status().isOk());
        mvc.perform(get("/api/showtimes/" + showtime + "/seats")).andExpect(status().isNotFound());
        write(patch(cinemaEndpoint + "/visibility"), Map.of("stopped", true), admin).andExpect(status().isOk());
        mvc.perform(get("/api/showtimes").param("cinemaId", cinema))
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get("/api/catalog")).andExpect(status().isOk())
            .andExpect(jsonPath("$.cinemas[?(@.id == '" + cinema + "')]").isEmpty())
            .andExpect(jsonPath("$.rooms[?(@.id == '" + room + "')]").isEmpty());
        mvc.perform(get("/api/tickets/" + ticket.get("id").asString()).session(owner))
            .andExpect(status().isOk()).andExpect(jsonPath("$.roomName").value("Room 1"))
            .andExpect(jsonPath("$.cinemaName").isNotEmpty());

        write(patch(cinemaEndpoint + "/visibility"), Map.of("stopped", false), admin).andExpect(status().isOk());
        mvc.perform(get("/api/showtimes/" + showtime + "/seats")).andExpect(status().isNotFound());
        write(patch(roomEndpoint + "/visibility"), Map.of("stopped", false), admin).andExpect(status().isOk());
        mvc.perform(get("/api/showtimes/" + showtime + "/seats")).andExpect(status().isOk());

        write(patch(cinemaEndpoint + "/visibility"), Map.of("stopped", true), admin).andExpect(status().isOk());
        write(post("/api/tickets"), Map.of("showtimeId", showtime, "seats", List.of("A2"),
            "idempotencyKey", UUID.randomUUID().toString()), owner).andExpect(status().isNotFound());
    }
    Map<String,String> callback(String id,String amount) {
        Map<String,String> p=new TreeMap<>(Map.of("vnp_TmnCode","TESTCODE","vnp_TxnRef",id,"vnp_Amount",amount,"vnp_ResponseCode","00","vnp_TransactionStatus","00","vnp_TransactionNo","12345678"));
        p.put("vnp_SecureHash",vnpay.sign(p)); return p;
    }

    @Test void createsSeveralShowtimesOnOneDayAndRejectsOverlappingBatches() throws Exception {
        var admin = login("admin@test.local", "AdminTest123!");
        String existingId = fixture();
        var catalog = body(mvc.perform(get("/api/admin/catalog").session(admin)).andExpect(status().isOk()).andReturn());
        var existing = catalog.get("showtimes").valueStream()
            .filter(showtime -> existingId.equals(showtime.get("id").asString())).findFirst().orElseThrow();
        String cinemaId = existing.get("cinemaId").asString();
        String roomId = existing.get("roomId").asString();
        String date = existing.get("date").asString();
        Map<String, Object> batch = new HashMap<>(Map.of(
            "movieId", "dune-two", "cinemaId", cinemaId, "roomId", roomId, "date", date, "price", 85000
        ));
        String endpoint = "/api/admin/showtimes/batch";
        batch.put("times", List.of("06:00", "12:30"));
        write(post(endpoint), batch, admin).andExpect(status().isConflict());
        batch.put("times", List.of("06:00", "07:00"));
        write(post(endpoint), batch, admin).andExpect(status().isConflict());
        mvc.perform(get("/api/showtimes").param("cinemaId", cinemaId).param("date", date))
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1));

        batch.put("times", List.of("06:00", "09:00", "15:00", "18:00"));
        write(post(endpoint), batch, admin).andExpect(status().isCreated()).andExpect(jsonPath("$.length()").value(4));
        mvc.perform(get("/api/showtimes").param("cinemaId", cinemaId).param("date", date))
            .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(5));
    }
    ResultActions notifyGateway(Map<String,String> params) throws Exception {
        var request=get("/api/payments/vnpay/ipn");
        params.forEach(request::param);
        return mvc.perform(request);
    }
    void useVnpay(String ticketId,boolean expired) {
        new TransactionTemplate(transactionManager).executeWithoutResult(tx -> {
            var p=payments.findByTicketId(ticketId).orElseThrow(); p.provider="vnpay"; payments.save(p);
            if (expired) { var t=tickets.findById(ticketId).orElseThrow(); t.expiresAt=Instant.now().minusSeconds(10); tickets.save(t); }
        });
    }

    @Test void onlyAdminCanConfirmBankTransferWhileSeatsAreHeld() throws Exception {
        var owner = customer();
        String show = fixture();
        String id = reserve(owner, show, List.of("A1"), UUID.randomUUID().toString()).get("id").asString();
        String expiredId = reserve(owner, show, List.of("A2"), UUID.randomUUID().toString()).get("id").asString();
        new TransactionTemplate(transactionManager).executeWithoutResult(tx -> {
            payments.findByTicketId(id).orElseThrow().provider = "bank";
            payments.findByTicketId(expiredId).orElseThrow().provider = "bank";
            tickets.findById(expiredId).orElseThrow().expiresAt = Instant.now().minusSeconds(1);
        });
        var admin = login("admin@test.local", "AdminTest123!");
        String path = "/api/admin/tickets/" + id + "/confirm-transfer";
        write(post(path), Map.of(), owner).andExpect(status().isForbidden());
        write(post(path), Map.of(), admin).andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("confirmed"))
            .andExpect(jsonPath("$.paymentStatus").value("paid"));
        write(post(path), Map.of(), admin).andExpect(status().isOk());
        write(post("/api/admin/tickets/" + expiredId + "/confirm-transfer"), Map.of(), admin)
            .andExpect(status().isConflict());
        write(post("/api/tickets/" + id + "/cancel"), Map.of(), owner).andExpect(status().isConflict());
    }

    @Test void loginPersistsSessionAndCsrfTokenWorksWithoutTestBypass() throws Exception {
        var initial=mvc.perform(get("/api/auth/csrf")).andExpect(status().isOk()).andReturn();
        var token=body(initial);
        var session=(MockHttpSession)initial.getRequest().getSession(false);
        String oldId=session.getId();
        var logged=mvc.perform(post("/api/auth/login").session(session).with(req -> { req.setRequestedSessionId(oldId); req.setRequestedSessionIdValid(true); return req; }).header(token.get("headerName").asString(),token.get("token").asString())
            .contentType("application/json").content("{\"email\":\"admin@test.local\",\"password\":\"AdminTest123!\"}"))
            .andExpect(status().isOk()).andReturn();
        session=(MockHttpSession)logged.getRequest().getSession(false);
        assertNotEquals(oldId,session.getId());
        mvc.perform(get("/api/auth/me").session(session)).andExpect(status().isOk()).andExpect(jsonPath("$.role").value("ADMIN"));
        mvc.perform(post("/api/auth/logout").session(session).with(csrf())).andExpect(status().isOk());
        mvc.perform(get("/api/auth/me")).andExpect(status().isUnauthorized());
    }
    @Test void serverPricesTicketsAndIdempotencePreventsDuplicates() throws Exception {
        String show=fixture(); var owner=customer(); String key=UUID.randomUUID().toString();
        var first=reserve(owner,show,List.of("A1","A2"),key);
        assertEquals(170000,first.get("total").asLong()); assertEquals("pending",first.get("status").asString());
        assertEquals(300,Duration.between(Instant.parse(first.get("bookedAt").asString()),Instant.parse(first.get("expiresAt").asString())).getSeconds(),"Unpaid seats must be held for exactly five minutes");
        var retry=reserve(owner,show,List.of("A2","A1"),key); assertEquals(first.get("id").asString(),retry.get("id").asString());
        assertEquals(first.get("expiresAt").asString(),retry.get("expiresAt").asString(),"Retry must not extend the hold");
        write(post("/api/tickets"),Map.of("showtimeId",show,"seats",List.of("B1"),"idempotencyKey",key),owner).andExpect(status().isConflict());
        write(post("/api/tickets"),Map.of("showtimeId",show,"seats",List.of("A1","A1"),"idempotencyKey",UUID.randomUUID()),owner).andExpect(status().isBadRequest());
        write(post("/api/tickets"),Map.of("showtimeId",show,"seats",List.of("T24"),"idempotencyKey",UUID.randomUUID()),owner).andExpect(status().isBadRequest());
    }
    @Test void customersCannotReadOrCancelOtherCustomersTickets() throws Exception {
        var alice=customer(); var bob=customer(); var t=reserve(alice,fixture(),List.of("A1"),UUID.randomUUID().toString()); String id=t.get("id").asString();
        mvc.perform(get("/api/tickets/"+id).session(bob)).andExpect(status().isNotFound());
        write(post("/api/tickets/"+id+"/cancel"),Map.of(),bob).andExpect(status().isNotFound());
        mvc.perform(get("/api/tickets").session(bob)).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get("/api/catalog")).andExpect(status().isOk()).andExpect(jsonPath("$.tickets").doesNotExist());
        mvc.perform(get("/api/admin/catalog").session(alice)).andExpect(status().isForbidden());
    }
    @Test void twoConcurrentCustomersCannotReserveTheSameSeat() throws Exception {
        String show=fixture(); var one=customer(); var two=customer();
        var start=new CountDownLatch(1); var pool=Executors.newFixedThreadPool(2);
        try {
            List<Future<Integer>> outcomes=new ArrayList<>();
            for (var session:List.of(one,two)) outcomes.add(pool.submit(() -> { start.await(); return write(post("/api/tickets"),Map.of("showtimeId",show,"seats",List.of("A1"),"idempotencyKey",UUID.randomUUID().toString()),session).andReturn().getResponse().getStatus(); }));
            start.countDown();
            var statuses=new ArrayList<Integer>(); for (var outcome:outcomes) statuses.add(outcome.get(15,TimeUnit.SECONDS));
            Collections.sort(statuses); assertEquals(List.of(201,409),statuses);
        } finally { pool.shutdownNow(); }
    }
    @Test void cancelledAndExpiredHoldsReleaseSeatsAndCannotBePaid() throws Exception {
        String show=fixture(); var owner=customer(); String id=reserve(owner,show,List.of("A1"),UUID.randomUUID().toString()).get("id").asString();
        write(post("/api/tickets/"+id+"/cancel"),Map.of(),owner).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("cancelled"));
        write(post("/api/tickets/"+id+"/cancel"),Map.of(),owner).andExpect(status().isOk());
        write(post("/api/tickets/"+id+"/payment/simulate"),Map.of(),owner).andExpect(status().isConflict());
        String next=reserve(owner,show,List.of("A1"),UUID.randomUUID().toString()).get("id").asString();
        new TransactionTemplate(transactionManager).executeWithoutResult(tx -> { var t=tickets.findById(next).orElseThrow(); t.expiresAt=Instant.now().minusSeconds(1); tickets.save(t); });
        mvc.perform(get("/api/showtimes/"+show+"/seats")).andExpect(status().isOk()).andExpect(jsonPath("$.seats[?(@.label == 'A1')].status").value(org.hamcrest.Matchers.contains("available")));
        write(post("/api/tickets/"+next+"/payment/simulate"),Map.of(),owner).andExpect(status().isConflict());
        reserve(owner,show,List.of("A1"),UUID.randomUUID().toString());
    }
    @Test void confirmedMockPaymentsAreIdempotentAndCancelledPaymentsLeaveRevenue() throws Exception {
        var owner=customer(); var admin=login("admin@test.local","AdminTest123!");
        String id=reserve(owner,fixture(),List.of("A1","A2"),UUID.randomUUID().toString()).get("id").asString();
        var initialReport=body(mvc.perform(get("/api/admin/revenue").session(admin)).andExpect(status().isOk()).andReturn());
        long before=initialReport.get("total").asLong();
        var initialMovieCount=initialReport.get("byMovieCount").get("dune-two");
        long beforeMovieSeats=initialMovieCount==null ? 0 : initialMovieCount.asLong();
        for (int i=0;i<2;i++) write(post("/api/tickets/"+id+"/payment/simulate"),Map.of(),owner).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("confirmed"));
        var paidReport=body(mvc.perform(get("/api/admin/revenue").session(admin)).andExpect(status().isOk()).andReturn());
        long paid=paidReport.get("total").asLong();
        assertEquals(beforeMovieSeats+2,paidReport.get("byMovieCount").get("dune-two").asLong());
        assertEquals(170000,paid-before);
        mvc.perform(get("/api/movies/featured")).andExpect(status().isOk())
            .andExpect(jsonPath("$[0].id").value("dune-two"));
        write(post("/api/tickets/"+id+"/cancel"),Map.of(),owner).andExpect(status().isOk()).andExpect(jsonPath("$.paymentStatus").value("refunded"));
        long after=body(mvc.perform(get("/api/admin/revenue").session(admin)).andReturn()).get("total").asLong(); assertEquals(before,after);
    }
    @Test void bookedSchedulesLayoutsAndSeatsAreProtected() throws Exception {
        String show=fixture(); var owner=customer(); var admin=login("admin@test.local","AdminTest123!");
        var t=reserve(owner,show,List.of("A1"),UUID.randomUUID().toString());
        mvc.perform(delete("/api/admin/showtimes/"+show).session(admin).with(csrf())).andExpect(status().isConflict());
        write(patch("/api/admin/rooms/"+t.get("roomId").asString()+"/seats/A1"),Map.of("enabled",false),admin).andExpect(status().isConflict());
        write(put("/api/admin/rooms/"+t.get("roomId").asString()),Map.of("cinemaId",t.get("cinemaId").asString(),"name","Room 1","rows",3,"seatsPerRow",4),admin).andExpect(status().isConflict());
        write(post("/api/admin/showtimes"),Map.of("movieId","dune-two","roomId",t.get("roomId").asString(),"cinemaId",t.get("cinemaId").asString(),"date",LocalDate.now().plusDays(2).toString(),"time","13:00","price",85000),admin).andExpect(status().isConflict());
    }
    @Test void vnpaySignatureMatchesIndependentGoldenVector() {
        assertEquals("d78b6576c20edb595055b31efac418117eb1bcddbceb536ce993ede475bf808d87021a0e4d0b4b5144e86da6d7222125949fd973c1da40c17087771fd3d062cf",
            vnpay.sign(Map.of("vnp_Amount","17000000","vnp_OrderInfo","Thanh toan ve NCT","vnp_TmnCode","TESTCODE","vnp_TxnRef","NCTTEST")));
    }
    @Test void vnpayRejectsTamperingAndWrongAmountsAndAppliesValidIpnOnlyOnce() throws Exception {
        var owner=customer(); String id=reserve(owner,fixture(),List.of("A1"),UUID.randomUUID().toString()).get("id").asString(); useVnpay(id,false);
        var bad=callback(id,"8500000"); bad.put("vnp_Amount","1"); notifyGateway(bad).andExpect(jsonPath("$.RspCode").value("97"));
        notifyGateway(callback(id,"100")).andExpect(jsonPath("$.RspCode").value("04"));
        mvc.perform(get("/api/tickets/"+id).session(owner)).andExpect(jsonPath("$.status").value("pending"));
        notifyGateway(callback(id,"8500000")).andExpect(jsonPath("$.RspCode").value("00"));
        notifyGateway(callback(id,"8500000")).andExpect(jsonPath("$.RspCode").value("02"));
        mvc.perform(get("/api/tickets/"+id).session(owner)).andExpect(jsonPath("$.status").value("confirmed"));
        write(post("/api/tickets/"+id+"/cancel"),Map.of(),owner).andExpect(status().isConflict());
        write(post("/api/tickets/"+id+"/payment/simulate"),Map.of(),owner).andExpect(status().isForbidden());
    }
    @Test void lateVnpayPaymentNeverReclaimsReleasedSeats() throws Exception {
        var owner=customer(); String show=fixture(); String id=reserve(owner,show,List.of("A1"),UUID.randomUUID().toString()).get("id").asString(); useVnpay(id,true);
        reserve(customer(),show,List.of("A1"),UUID.randomUUID().toString());
        notifyGateway(callback(id,"8500000")).andExpect(jsonPath("$.RspCode").value("02"));
        mvc.perform(get("/api/tickets/"+id).session(owner)).andExpect(jsonPath("$.status").value("expired")).andExpect(jsonPath("$.paymentStatus").value("requires_review"));
    }
    @Test void unknownSignedVnpayOrderReturnsProtocolResponseNotServerError() throws Exception {
        notifyGateway(callback("NCTMISSINGORDER","8500000")).andExpect(status().isOk()).andExpect(jsonPath("$.RspCode").value("01"));
    }
    @Test void signedFailureReleasesHoldAndWrongMerchantAndDuplicateParametersAreRejected() throws Exception {
        var owner=customer(); String show=fixture(); String id=reserve(owner,show,List.of("A1"),UUID.randomUUID().toString()).get("id").asString(); useVnpay(id,false);
        var wrongMerchant=callback(id,"8500000"); wrongMerchant.put("vnp_TmnCode","OTHER"); wrongMerchant.put("vnp_SecureHash",vnpay.sign(wrongMerchant));
        notifyGateway(wrongMerchant).andExpect(jsonPath("$.RspCode").value("97"));
        var duplicate=get("/api/payments/vnpay/ipn"); callback(id,"8500000").forEach(duplicate::param); duplicate.param("vnp_Amount","1");
        mvc.perform(duplicate).andExpect(jsonPath("$.RspCode").value("97"));
        var failure=callback(id,"8500000"); failure.put("vnp_ResponseCode","24"); failure.put("vnp_TransactionStatus","02"); failure.put("vnp_SecureHash",vnpay.sign(failure));
        notifyGateway(failure).andExpect(jsonPath("$.RspCode").value("00"));
        mvc.perform(get("/api/tickets/"+id).session(owner)).andExpect(jsonPath("$.status").value("cancelled")).andExpect(jsonPath("$.paymentStatus").value("failed"));
        reserve(customer(),show,List.of("A1"),UUID.randomUUID().toString());
    }
    @Test void blockedSeatsCannotBeBookedAndPastShowsCannotBeCreated() throws Exception {
        var owner=customer(); var admin=login("admin@test.local","AdminTest123!"); String show=fixture();
        var catalog=body(mvc.perform(get("/api/admin/catalog").session(admin)).andReturn());
        JsonNode selected=null; for (var s:catalog.get("showtimes")) if (show.equals(s.get("id").asString())) selected=s;
        assertNotNull(selected); String room=selected.get("roomId").asString(),cinema=selected.get("cinemaId").asString();
        write(patch("/api/admin/rooms/"+room+"/seats/A1"),Map.of("enabled",false),admin).andExpect(status().isOk());
        write(post("/api/tickets"),Map.of("showtimeId",show,"seats",List.of("A1"),"idempotencyKey",UUID.randomUUID().toString()),owner).andExpect(status().isConflict());
        write(post("/api/admin/showtimes"),Map.of("movieId","dune-two","roomId",room,"cinemaId",cinema,"date",LocalDate.now().minusDays(1).toString(),"time","13:00","price",85000),admin).andExpect(status().isBadRequest());
    }
    @Test void expirySweepReleasesUnpaidSeatsWithoutReleasingPaidTickets() throws Exception {
        String show=fixture(); var owner=customer();
        String unpaid=reserve(owner,show,List.of("A1"),UUID.randomUUID().toString()).get("id").asString();
        String paid=reserve(owner,show,List.of("A2"),UUID.randomUUID().toString()).get("id").asString();
        write(post("/api/tickets/"+paid+"/payment/simulate"),Map.of(),owner).andExpect(status().isOk());
        new TransactionTemplate(transactionManager).executeWithoutResult(tx -> {
            for (String id:List.of(unpaid,paid)) { var t=tickets.findById(id).orElseThrow(); t.expiresAt=Instant.now().minusSeconds(1); tickets.save(t); }
        });
        bookingService.expireHolds();
        new TransactionTemplate(transactionManager).executeWithoutResult(tx -> {
            assertEquals("expired",tickets.findById(unpaid).orElseThrow().status);
            assertEquals("confirmed",tickets.findById(paid).orElseThrow().status);
            assertEquals(List.of("A2"),reservations.findByShowtimeId(show).stream().map(r -> r.seat.label).toList());
        });
        reserve(customer(),show,List.of("A1"),UUID.randomUUID().toString());
        write(post("/api/tickets/"+unpaid+"/payment/simulate"),Map.of(),owner).andExpect(status().isConflict());
    }
}

