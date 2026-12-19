package com.cineverse.controller;

import com.cineverse.dto.CinemaDtos.AuditoriumLayoutDto;
import com.cineverse.dto.CinemaDtos.MovieDto;
import com.cineverse.dto.CinemaDtos.ShowSummaryDto;
import com.cineverse.entity.Movie;
import com.cineverse.entity.MovieStatus;
import com.cineverse.entity.Review;
import com.cineverse.entity.Screen;
import com.cineverse.entity.Theatre;
import com.cineverse.exception.ApiException;
import com.cineverse.repository.MovieRepository;
import com.cineverse.repository.ReviewRepository;
import com.cineverse.security.CineverseUserPrincipal;
import com.cineverse.service.IndianMovieSyncService;
import com.cineverse.service.MovieAndShowService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class PublicCinemaController {

    private final MovieAndShowService movieAndShowService;
    private final IndianMovieSyncService indianMovieSyncService;
    private final ReviewRepository reviewRepository;
    private final MovieRepository movieRepository;

    @Value("${cineverse.maps.api-key:}")
    private String googleMapsApiKey;

    @Value("${cineverse.auth.google-client-id:}")
    private String googleClientId;

    public PublicCinemaController(MovieAndShowService movieAndShowService,
                                  IndianMovieSyncService indianMovieSyncService,
                                  ReviewRepository reviewRepository,
                                  MovieRepository movieRepository) {
        this.movieAndShowService = movieAndShowService;
        this.indianMovieSyncService = indianMovieSyncService;
        this.reviewRepository = reviewRepository;
        this.movieRepository = movieRepository;
    }

    @GetMapping("/config/public")
    public ResponseEntity<Map<String, Object>> publicConfig() {
        return ResponseEntity.ok(Map.of(
                "googleMapsApiKey", googleMapsApiKey != null ? googleMapsApiKey : "",
                "googleClientId", googleClientId != null ? googleClientId : "",
                "tmdbConfigured", indianMovieSyncService.isTmdbConfigured()
        ));
    }

    @GetMapping("/cities")
    public ResponseEntity<List<String>> listCities() {
        return ResponseEntity.ok(movieAndShowService.listCities());
    }

    @GetMapping("/movies")
    public ResponseEntity<List<MovieDto>> searchMovies(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String language,
            @RequestParam(required = false) String genre,
            @RequestParam(required = false) BigDecimal minRating,
            @RequestParam(required = false) MovieStatus status,
            @RequestParam(required = false) String city) {
        return ResponseEntity.ok(movieAndShowService.searchMovies(q, language, genre, minRating, status, city));
    }

    @GetMapping("/movies/{id}")
    public ResponseEntity<MovieDto> getMovie(@PathVariable Long id) {
        return ResponseEntity.ok(movieAndShowService.getMovie(id));
    }

    @GetMapping("/movies/{id}/shows")
    public ResponseEntity<List<ShowSummaryDto>> getMovieShows(@PathVariable Long id) {
        return ResponseEntity.ok(movieAndShowService.getShowsForMovie(id));
    }

    @GetMapping("/theatres")
    public ResponseEntity<List<Theatre>> listTheatres(@RequestParam(required = false) String city) {
        return ResponseEntity.ok(movieAndShowService.listTheatres(city));
    }

    @GetMapping("/theatres/{id}/screens")
    public ResponseEntity<List<Screen>> listScreens(@PathVariable Long id) {
        return ResponseEntity.ok(movieAndShowService.listScreensForTheatre(id));
    }

    @GetMapping("/shows/{showId}/auditorium")
    public ResponseEntity<AuditoriumLayoutDto> getAuditorium(
            @PathVariable Long showId,
            @AuthenticationPrincipal CineverseUserPrincipal principal) {
        Long userId = principal != null ? principal.getId() : null;
        return ResponseEntity.ok(movieAndShowService.getAuditoriumLayout(showId, userId));
    }

    @GetMapping("/movies/{id}/reviews")
    public ResponseEntity<List<Map<String, Object>>> getMovieReviews(@PathVariable Long id) {
        List<Map<String, Object>> list = reviewRepository.findByMovieIdOrderByCreatedAtDesc(id).stream()
                .map(r -> Map.<String, Object>of(
                        "id", r.getId(),
                        "authorName", r.getAuthorName(),
                        "rating", r.getRating(),
                        "comment", r.getComment(),
                        "verifiedAudience", r.isVerifiedAudience(),
                        "createdAt", r.getCreatedAt().toString()
                )).toList();
        return ResponseEntity.ok(list);
    }

    @PostMapping("/movies/{id}/reviews")
    public ResponseEntity<Map<String, Object>> postMovieReview(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal CineverseUserPrincipal principal) {
        if (principal == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        Movie movie = movieRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Movie not found"));
        double rawRating = Double.parseDouble(String.valueOf(body.getOrDefault("rating", "8.5")));
        double clamped = Math.max(1.0, Math.min(10.0, rawRating));
        String comment = String.valueOf(body.getOrDefault("comment", "")).trim();
        if (comment.length() < 4) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please enter a review comment (at least 4 characters).");
        }

        Review r = new Review();
        r.setMovie(movie);
        r.setAuthorName(principal.getFullName());
        r.setRating(BigDecimal.valueOf(clamped).setScale(1, RoundingMode.HALF_UP));
        r.setComment(comment);
        r.setVerifiedAudience(true);
        r = reviewRepository.save(r);

        return ResponseEntity.ok(Map.of(
                "id", r.getId(),
                "authorName", r.getAuthorName(),
                "rating", r.getRating(),
                "comment", r.getComment(),
                "verifiedAudience", r.isVerifiedAudience(),
                "createdAt", r.getCreatedAt().toString()
        ));
    }
}
