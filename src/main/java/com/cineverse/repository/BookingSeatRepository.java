package com.cineverse.repository;

import com.cineverse.entity.BookingSeat;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Set;

public interface BookingSeatRepository extends JpaRepository<BookingSeat, Long> {
    @Query("SELECT bs.seat.id FROM BookingSeat bs WHERE bs.show.id = :showId")
    Set<Long> findBookedSeatIdsByShowId(@Param("showId") Long showId);

    long countByShowId(Long showId);

    List<BookingSeat> findByBookingId(Long bookingId);

    void deleteByBookingId(Long bookingId);
}
