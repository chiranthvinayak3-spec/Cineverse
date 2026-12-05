package com.cineverse.controller;

import com.cineverse.dto.CinemaDtos.AuditoriumLayoutDto;
import com.cineverse.dto.CinemaDtos.MovieDto;
import com.cineverse.dto.CinemaDtos.ShowSummaryDto;
import com.cineverse.entity.MovieStatus;
import com.cineverse.entity.Screen;
import com.cineverse.entity.Theatre;
import com.cineverse.security.CineverseUserPrincipal;
import com.cineverse.service.IndianMovieSyncService;
import com.cineverse.service.MovieAndShowService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class PublicCinemaController {

    private final MovieAndShowService movieAndShowService;
    private final IndianMovieSyncService indianMovieSyncService;

    @Value("${cineverse.maps.api-key:}")
    private String googleMapsApiKey;

    public PublicCinemaController(MovieAndShowService movieAndShowService,
                                  IndianMovieSyncService indianMovieSyncService) {
        this.movieAndShowService = movieAndShowService;
        this.indianMovieSyncService = indianMovieSyncService;
    }

    @GetMapping("/config/public")
    public ResponseEntity<Map<String, Object>> publicConfig() {
        return ResponseEntity.ok(Map.of(
                "googleMapsApiKey", googleMapsApiKey != null ? googleMapsApiKey : "",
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
}
