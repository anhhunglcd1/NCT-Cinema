package com.example.cinemabackend.repository;

import com.example.cinemabackend.domain.Cinema;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CinemaRepository extends JpaRepository<Cinema, String> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from Cinema c where c.id = :id")
    Optional<Cinema> lockById(@Param("id") String id);
}

