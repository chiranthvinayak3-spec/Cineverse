package com.cineverse.service;

import com.cineverse.entity.Movie;
import com.cineverse.entity.MovieStatus;
import com.cineverse.entity.Screen;
import com.cineverse.entity.Show;
import com.cineverse.repository.MovieRepository;
import com.cineverse.repository.ScreenRepository;
import com.cineverse.repository.ShowRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

/**
 * Automatically manages the theatrical movie catalog lifecycle:
 * - Promotes UPCOMING movies to NOW_SHOWING once their release date arrives and schedules showtimes.
 * - Moves ended NOW_SHOWING runs (> 70 days past release) to ARCHIVED so stale movies vanish automatically.
 * - Daily sync with TMDB when TMDB_API_KEY is configured.
 */
@Service
public class MovieLifecycleScheduler {

    private static final Logger log = LoggerFactory.getLogger(MovieLifecycleScheduler.class);
    private static final int THEATRICAL_RUN_DAYS = 90;

    private final MovieRepository movieRepository;
    private final ScreenRepository screenRepository;
    private final ShowRepository showRepository;
    private final IndianMovieSyncService indianMovieSyncService;

    public MovieLifecycleScheduler(MovieRepository movieRepository,
                                   ScreenRepository screenRepository,
                                   ShowRepository showRepository,
                                   IndianMovieSyncService indianMovieSyncService) {
        this.movieRepository = movieRepository;
        this.screenRepository = screenRepository;
        this.showRepository = showRepository;
        this.indianMovieSyncService = indianMovieSyncService;
    }

    /** Runs 30s after startup and then every 6 hours automatically. */
    @Scheduled(initialDelay = 30_000, fixedRate = 21_600_000)
    @Transactional
    public java.util.Map<String, Object> runLifecycleUpdate() {
        LocalDate today = LocalDate.now();
        LocalDate archiveCutoff = today.minusDays(THEATRICAL_RUN_DAYS);
        List<Movie> all = movieRepository.findAll();
        List<Screen> screens = screenRepository.findAll();

        int promoted = 0;
        int archived = 0;

        for (Movie m : all) {
            if (m.getReleaseDate() == null) continue;

            if (m.getStatus() == MovieStatus.UPCOMING && !m.getReleaseDate().isAfter(today)) {
                m.setStatus(MovieStatus.NOW_SHOWING);
                movieRepository.save(m);
                scheduleDefaultShowsIfMissing(m, screens, today);
                promoted++;
            } else if (m.getStatus() == MovieStatus.NOW_SHOWING && m.getReleaseDate().isBefore(archiveCutoff)) {
                m.setStatus(MovieStatus.ARCHIVED);
                movieRepository.save(m);
                archived++;
            }
        }

        if (indianMovieSyncService.isTmdbConfigured()) {
            try {
                indianMovieSyncService.syncLatestIndianMovies();
            } catch (Exception ex) {
                log.warn("Auto TMDB sync skipped: {}", ex.getMessage());
            }
        }

        if (promoted > 0 || archived > 0) {
            log.info("Movie lifecycle update complete: promoted={}, archived={}", promoted, archived);
        }
        return java.util.Map.of(
                "promotedToNowShowing", promoted,
                "archivedEndedRuns", archived,
                "tmdbSynced", indianMovieSyncService.isTmdbConfigured()
        );
    }

    private void scheduleDefaultShowsIfMissing(Movie movie, List<Screen> screens, LocalDate today) {
        if (screens.isEmpty()) return;
        List<Show> existing = showRepository.findActiveShowsByMovie(movie.getId(), today);
        if (!existing.isEmpty()) return;

        LocalTime[] times = {LocalTime.of(10, 0), LocalTime.of(14, 15), LocalTime.of(18, 30), LocalTime.of(21, 45)};
        int limit = Math.min(4, screens.size());
        for (int i = 0; i < limit; i++) {
            Screen s = screens.get(i);
            for (LocalTime t : times) {
                Show show = new Show();
                show.setMovie(movie);
                show.setScreen(s);
                show.setShowDate(today);
                show.setStartTime(t);
                show.setEndTime(t.plusMinutes((movie.getDurationMinutes() != null ? movie.getDurationMinutes() : 150) + 15L));
                show.setPriceMultiplier(BigDecimal.ONE);
                show.setMaxSeatsPerBooking(6);
                show.setHoldDurationMinutes(5);
                show.setActive(true);
                showRepository.save(show);
            }
        }
    }
}
