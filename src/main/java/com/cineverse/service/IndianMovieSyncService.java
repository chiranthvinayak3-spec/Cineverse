package com.cineverse.service;

import com.cineverse.entity.Movie;
import com.cineverse.entity.MovieStatus;
import com.cineverse.repository.MovieRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.LocalDate;
import java.util.*;

@Service
public class IndianMovieSyncService {

    private static final Logger log = LoggerFactory.getLogger(IndianMovieSyncService.class);
    private static final Map<String, String> LANG_MAP = Map.of(
            "hi", "Hindi",
            "kn", "Kannada",
            "te", "Telugu",
            "ta", "Tamil",
            "ml", "Malayalam",
            "mr", "Marathi",
            "bn", "Bengali",
            "en", "English"
    );

    private final MovieRepository movieRepository;
    private final ObjectMapper objectMapper;

    @Value("${cineverse.tmdb.api-key:}")
    private String tmdbApiKey;

    @Value("${cineverse.tmdb.region:IN}")
    private String tmdbRegion;

    public IndianMovieSyncService(MovieRepository movieRepository, ObjectMapper objectMapper) {
        this.movieRepository = movieRepository;
        this.objectMapper = objectMapper;
    }

    public boolean isTmdbConfigured() {
        return tmdbApiKey != null && !tmdbApiKey.isBlank();
    }

    /**
     * Fetches the latest movies now playing in India (region=IN) from TMDB when TMDB_API_KEY is set.
     * Falls back gracefully without modifying DB if no API key is configured.
     */
    @Transactional
    public Map<String, Object> syncLatestIndianMovies() {
        if (!isTmdbConfigured()) {
            return Map.of(
                    "synced", 0,
                    "source", "LOCAL_DB",
                    "message", "TMDB_API_KEY is not configured. Using local Indian cinema database."
            );
        }

        int addedOrUpdated = 0;
        try {
            HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(8)).build();
            String url = String.format(
                    "https://api.themoviedb.org/3/movie/now_playing?api_key=%s&region=%s&language=en-IN&page=1",
                    tmdbApiKey.trim(), tmdbRegion
            );
            HttpRequest request = HttpRequest.newBuilder(URI.create(url)).GET().build();
            HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());

            if (response.statusCode() != 200) {
                log.warn("TMDB sync returned status {}", response.statusCode());
                return Map.of("synced", 0, "source", "TMDB_ERROR", "message", "TMDB returned HTTP " + response.statusCode());
            }

            JsonNode root = objectMapper.readTree(response.body());
            JsonNode results = root.path("results");
            List<Movie> existing = movieRepository.findAll();
            Map<String, Movie> byTitle = new HashMap<>();
            for (Movie m : existing) {
                byTitle.put(m.getTitle().toLowerCase(), m);
            }

            for (JsonNode item : results) {
                String title = item.path("title").asText("").trim();
                String posterPath = item.path("poster_path").asText("");
                if (title.isEmpty() || posterPath.isEmpty()) continue;

                Movie m = byTitle.getOrDefault(title.toLowerCase(), new Movie());
                m.setTitle(title);
                String overview = item.path("overview").asText("Latest Indian theatrical release.").trim();
                m.setDescription(overview.isEmpty() ? "Latest Indian theatrical release." : overview);

                String langCode = item.path("original_language").asText("hi");
                m.setLanguage(LANG_MAP.getOrDefault(langCode, langCode.toUpperCase()));
                m.setGenre("Indian Cinema");
                m.setCertification("UA");
                m.setDurationMinutes(150);

                double vote = item.path("vote_average").asDouble(8.0);
                if (vote <= 0) vote = 8.0;
                m.setRating(BigDecimal.valueOf(vote).setScale(1, RoundingMode.HALF_UP));

                String rel = item.path("release_date").asText("");
                m.setReleaseDate(!rel.isEmpty() ? LocalDate.parse(rel) : LocalDate.now());
                m.setPosterUrl("https://image.tmdb.org/t/p/w500" + posterPath);
                String backdropPath = item.path("backdrop_path").asText("");
                if (!backdropPath.isEmpty()) {
                    m.setBackdropUrl("https://image.tmdb.org/t/p/w1280" + backdropPath);
                }
                m.setStatus(MovieStatus.NOW_SHOWING);
                m.setTrending(vote >= 7.5);
                movieRepository.save(m);
                addedOrUpdated++;
            }

            return Map.of(
                    "synced", addedOrUpdated,
                    "source", "TMDB_INDIA",
                    "message", "Synced " + addedOrUpdated + " latest Indian releases from TMDB."
            );
        } catch (Exception e) {
            log.error("Failed to sync TMDB Indian movies", e);
            return Map.of("synced", 0, "source", "TMDB_ERROR", "message", e.getMessage());
        }
    }
}
