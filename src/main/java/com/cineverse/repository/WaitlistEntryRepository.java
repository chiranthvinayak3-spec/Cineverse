package com.cineverse.repository;

import com.cineverse.entity.WaitlistEntry;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface WaitlistEntryRepository extends JpaRepository<WaitlistEntry, Long> {
    @Query("SELECT w FROM WaitlistEntry w JOIN FETCH w.user WHERE w.show.id = :showId AND w.notified = false ORDER BY w.createdAt ASC")
    List<WaitlistEntry> findPendingByShowId(@Param("showId") Long showId);

    @Query("SELECT w FROM WaitlistEntry w JOIN FETCH w.show s JOIN FETCH s.movie JOIN FETCH s.screen sc JOIN FETCH sc.theatre WHERE w.user.id = :userId ORDER BY w.createdAt DESC")
    List<WaitlistEntry> findByUserIdDetailed(@Param("userId") Long userId);

    Optional<WaitlistEntry> findByShowIdAndUserId(Long showId, Long userId);
}
