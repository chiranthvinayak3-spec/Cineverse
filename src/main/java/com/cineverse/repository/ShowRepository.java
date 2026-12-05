package com.cineverse.repository;

import com.cineverse.entity.Show;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface ShowRepository extends JpaRepository<Show, Long> {
    @Query("""
        SELECT s FROM Show s
        JOIN FETCH s.movie m
        JOIN FETCH s.screen sc
        JOIN FETCH sc.theatre t
        WHERE s.active = true AND m.id = :movieId AND s.showDate >= :fromDate
        ORDER BY s.showDate ASC, s.startTime ASC
    """)
    List<Show> findActiveShowsByMovie(@Param("movieId") Long movieId, @Param("fromDate") LocalDate fromDate);

    @Query("""
        SELECT s FROM Show s
        JOIN FETCH s.movie m
        JOIN FETCH s.screen sc
        JOIN FETCH sc.theatre t
        WHERE s.id = :showId
    """)
    Optional<Show> findDetailedById(@Param("showId") Long showId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM Show s WHERE s.id = :showId")
    Optional<Show> findByIdForUpdate(@Param("showId") Long showId);

    @Query("""
        SELECT s FROM Show s
        JOIN FETCH s.movie m
        JOIN FETCH s.screen sc
        JOIN FETCH sc.theatre t
        ORDER BY s.showDate DESC, s.startTime ASC
    """)
    List<Show> findAllDetailed();
}
