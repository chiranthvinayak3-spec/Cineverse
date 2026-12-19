package com.cineverse.repository;

import com.cineverse.entity.SeatHold;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.Instant;
import java.util.List;

public interface SeatHoldRepository extends JpaRepository<SeatHold, Long> {
    @Query("SELECT sh FROM SeatHold sh WHERE sh.show.id = :showId AND sh.expiresAt > :now")
    List<SeatHold> findActiveHoldsByShow(@Param("showId") Long showId, @Param("now") Instant now);

    @Query("SELECT sh FROM SeatHold sh WHERE sh.show.id = :showId AND sh.user.id = :userId AND sh.expiresAt > :now")
    List<SeatHold> findActiveHoldsByShowAndUser(@Param("showId") Long showId, @Param("userId") Long userId, @Param("now") Instant now);

    @Query("SELECT sh FROM SeatHold sh WHERE sh.expiresAt <= :now")
    List<SeatHold> findExpiredHolds(@Param("now") Instant now);

    @Modifying
    @Query("DELETE FROM SeatHold sh WHERE sh.expiresAt <= :now")
    int deleteExpiredHolds(@Param("now") Instant now);

    void deleteByShowIdAndUserId(Long showId, Long userId);

    void deleteByShowIdAndUserIdAndSeatIdIn(Long showId, Long userId, List<Long> seatIds);

    @Query("SELECT sh FROM SeatHold sh JOIN FETCH sh.show s JOIN FETCH s.movie JOIN FETCH sh.seat JOIN FETCH sh.user WHERE sh.expiresAt > :now ORDER BY sh.expiresAt ASC")
    List<SeatHold> findAllActiveDetailed(@Param("now") Instant now);

    long countByShowIdAndExpiresAtAfter(Long showId, Instant now);
}
