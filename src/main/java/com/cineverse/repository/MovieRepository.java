package com.cineverse.repository;

import com.cineverse.entity.Movie;
import com.cineverse.entity.MovieStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.math.BigDecimal;
import java.util.List;

public interface MovieRepository extends JpaRepository<Movie, Long> {
    List<Movie> findByStatusOrderByReleaseDateDesc(MovieStatus status);
    List<Movie> findByTrendingTrueOrderByRatingDesc();
    List<Movie> findByFeaturedTrueOrderByReleaseDateDesc();

    @Query("""
        SELECT DISTINCT m FROM Movie m
        WHERE (:q IS NULL OR LOWER(m.title) LIKE LOWER(CONCAT('%', :q, '%'))
               OR LOWER(m.genre) LIKE LOWER(CONCAT('%', :q, '%'))
               OR LOWER(m.castMembers) LIKE LOWER(CONCAT('%', :q, '%')))
          AND (:language IS NULL OR LOWER(m.language) = LOWER(:language))
          AND (:genre IS NULL OR LOWER(m.genre) LIKE LOWER(CONCAT('%', :genre, '%')))
          AND (:minRating IS NULL OR m.rating >= :minRating)
          AND (:status IS NULL AND m.status <> com.cineverse.entity.MovieStatus.ARCHIVED OR m.status = :status)
          AND (:city IS NULL OR m.status = com.cineverse.entity.MovieStatus.UPCOMING OR EXISTS (
               SELECT 1 FROM Show s
               WHERE s.movie.id = m.id
                 AND s.active = true
                 AND LOWER(s.screen.theatre.city) = LOWER(:city)
          ))
        ORDER BY m.featured DESC, m.releaseDate DESC
    """)
    List<Movie> searchMovies(
            @Param("q") String q,
            @Param("language") String language,
            @Param("genre") String genre,
            @Param("minRating") BigDecimal minRating,
            @Param("status") MovieStatus status,
            @Param("city") String city);
}
