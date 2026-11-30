package com.example.cinemabackend.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "nct_movie_posters")
public class MoviePoster {
    public static final int MAX_BYTES = 1_048_576;

    @Id
    public String movieId;

    @Column(nullable = false, length = 16)
    public String contentType;

    @Column(nullable = false, length = MAX_BYTES)
    public byte[] image;
}
