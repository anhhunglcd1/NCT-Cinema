package com.example.cinemabackend.repository;

import com.example.cinemabackend.domain.Payment;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PaymentRepository extends JpaRepository<Payment, String> {
    interface MovieDemand {
        String getMovieId();
        Long getScore();
    }

    @org.springframework.data.jpa.repository.Query("""
        select p.ticket.showtime.movie.id as movieId,
               sum(case when p.paidAt >= :recent then 2L else 1L end) as score
        from Payment p join p.ticket.seats seat
        where p.status = 'paid' and p.ticket.status = 'confirmed'
          and p.ticket.showtime.movie.status = 'nowPlaying' and p.paidAt >= :since
        group by p.ticket.showtime.movie.id
        """)
    java.util.List<MovieDemand> movieDemand(
        @org.springframework.data.repository.query.Param("since") java.time.Instant since,
        @org.springframework.data.repository.query.Param("recent") java.time.Instant recent);
    java.util.Optional<Payment> findByTicketId(String ticketId);
}

