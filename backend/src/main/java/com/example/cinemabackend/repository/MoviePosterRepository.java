package com.example.cinemabackend.repository;

import com.example.cinemabackend.domain.MoviePoster;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MoviePosterRepository extends JpaRepository<MoviePoster, String> {}
