package com.cineverse.repository;

import com.cineverse.entity.WatchlistItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface WatchlistItemRepository extends JpaRepository<WatchlistItem, Long> {
    @Query("SELECT w FROM WatchlistItem w JOIN FETCH w.movie WHERE w.user.id = :userId ORDER BY w.createdAt DESC")
    List<WatchlistItem> findByUserIdWithMovie(@Param("userId") Long userId);

    Optional<WatchlistItem> findByUserIdAndMovieId(Long userId, Long movieId);
    boolean existsByUserIdAndMovieId(Long userId, Long movieId);
    void deleteByUserIdAndMovieId(Long userId, Long movieId);
}
