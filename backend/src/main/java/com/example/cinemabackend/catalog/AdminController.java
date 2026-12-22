package com.example.cinemabackend.catalog;
import com.example.cinemabackend.booking.BookingService;
import com.example.cinemabackend.web.*;
import com.example.cinemabackend.web.Views.*;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController @RequestMapping("/api/admin")
public class AdminController {
    private final CatalogService catalog; private final BookingService bookings;
    public AdminController(CatalogService catalog,BookingService bookings) { this.catalog=catalog; this.bookings=bookings; }
    @GetMapping("/catalog") public AdminCatalog catalog(Authentication auth) { var c=catalog.adminCatalog(); return new AdminCatalog(c.movies(),c.cinemas(),c.rooms(),c.showtimes(),bookings.list(auth,true)); }
    @PostMapping("/movies") @ResponseStatus(HttpStatus.CREATED) public MovieView movie(@Valid @RequestBody Requests.MovieInput v) { return catalog.saveMovie(null,v); }
    @PutMapping("/movies/{id}") public MovieView movie(@PathVariable String id,@Valid @RequestBody Requests.MovieInput v) { return catalog.saveMovie(id,v); }
    @PatchMapping("/movies/{id}/visibility")
    public MovieView setMovieVisibility(@PathVariable String id, @Valid @RequestBody Requests.VisibilityInput input) {
        return catalog.setMovieStopped(id, input.stopped());
    }
    @PostMapping("/cinemas") @ResponseStatus(HttpStatus.CREATED) public CinemaView cinema(@Valid @RequestBody Requests.CinemaInput v) { return catalog.saveCinema(null,v); }
    @PutMapping("/cinemas/{id}") public CinemaView cinema(@PathVariable String id,@Valid @RequestBody Requests.CinemaInput v) { return catalog.saveCinema(id,v); }
    @PatchMapping("/cinemas/{id}/visibility")
    public CinemaView setCinemaVisibility(@PathVariable String id, @Valid @RequestBody Requests.VisibilityInput input) {
        return catalog.setCinemaStopped(id, input.stopped());
    }
    @PostMapping("/rooms") @ResponseStatus(HttpStatus.CREATED) public RoomView room(@Valid @RequestBody Requests.RoomInput v) { return catalog.saveRoom(null,v); }
    @PutMapping("/rooms/{id}") public RoomView room(@PathVariable String id,@Valid @RequestBody Requests.RoomInput v) { return catalog.saveRoom(id,v); }
    @PatchMapping("/rooms/{id}/visibility")
    public RoomView setRoomVisibility(@PathVariable String id, @Valid @RequestBody Requests.VisibilityInput input) {
        return catalog.setRoomStopped(id, input.stopped());
    }
    @PatchMapping("/rooms/{id}/seats/{label}") public RoomView seat(@PathVariable String id,@PathVariable String label,@RequestBody Requests.SeatInput v) { return catalog.changeSeat(id,label,v.enabled()); }
    @PostMapping("/showtimes") @ResponseStatus(HttpStatus.CREATED) public ShowtimeView showtime(@Valid @RequestBody Requests.ShowtimeInput v) { return catalog.saveShowtime(null,v); }
    @PostMapping("/showtimes/batch")
    @ResponseStatus(HttpStatus.CREATED)
    public List<ShowtimeView> createShowtimes(@Valid @RequestBody Requests.ShowtimeBatchInput input) {
        return catalog.createShowtimes(input);
    }
    @PutMapping("/showtimes/{id}") public ShowtimeView showtime(@PathVariable String id,@Valid @RequestBody Requests.ShowtimeInput v) { return catalog.saveShowtime(id,v); }
    @DeleteMapping("/showtimes/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteShowtime(@PathVariable String id) { catalog.deleteShowtime(id); }
    @GetMapping("/tickets") public List<TicketView> tickets(Authentication auth) { return bookings.list(auth,true); }
    @PostMapping("/tickets/{id}/cancel") public TicketView cancel(Authentication auth,@PathVariable String id) { return bookings.cancel(auth,id); }
    @PostMapping("/tickets/{id}/confirm-transfer") public TicketView confirmTransfer(@PathVariable String id) { return bookings.confirmTransfer(id); }
    @GetMapping("/revenue") public Map<String,Object> revenue(@RequestParam(required=false) LocalDate from,@RequestParam(required=false) LocalDate to) { return bookings.revenue(from,to); }
}

