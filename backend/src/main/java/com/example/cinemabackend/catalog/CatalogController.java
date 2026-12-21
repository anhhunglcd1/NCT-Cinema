package com.example.cinemabackend.catalog;
import com.example.cinemabackend.web.Views.*;
import com.example.cinemabackend.domain.MoviePoster;
import java.time.LocalDate;
import java.util.*;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api")
public class CatalogController {
    private final CatalogService service;
    public CatalogController(CatalogService service) { this.service=service; }
    @GetMapping("/health") public Map<String,String> health() { return Map.of("status","UP"); }
    @GetMapping("/catalog") public Catalog catalog() { return service.catalog(); }
    @GetMapping("/movies") public List<MovieView> movies(@RequestParam(required=false) String query,@RequestParam(required=false) String status) { return service.movieList(query,status); }
    @GetMapping("/movies/featured") public List<MovieView> featured() { return service.featuredMovies(); }
    @GetMapping("/movies/{id}") public MovieView movie(@PathVariable String id) { return service.movie(id); }
    @GetMapping("/movies/{id}/poster")
    public ResponseEntity<byte[]> poster(@PathVariable String id) {
        return imageResponse(service.poster(id));
    }
    @GetMapping("/movies/{id}/poster-landscape")
    public ResponseEntity<byte[]> landscapePoster(@PathVariable String id) {
        return imageResponse(service.landscapePoster(id));
    }
    private ResponseEntity<byte[]> imageResponse(MoviePoster poster) {
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(poster.contentType)).body(poster.image);
    }
    @GetMapping("/showtimes") public List<ShowtimeView> showtimes(@RequestParam(required=false) String movieId,@RequestParam(required=false) String cinemaId,@RequestParam(required=false) LocalDate date) { return service.showList(movieId,cinemaId,date); }
}

