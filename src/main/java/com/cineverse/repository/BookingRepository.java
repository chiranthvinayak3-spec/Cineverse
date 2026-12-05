package com.cineverse.repository;

import com.cineverse.entity.Booking;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface BookingRepository extends JpaRepository<Booking, Long> {
    @Query("""
        SELECT b FROM Booking b
        JOIN FETCH b.show s
        JOIN FETCH s.movie m
        JOIN FETCH s.screen sc
        JOIN FETCH sc.theatre t
        JOIN FETCH b.user u
        WHERE u.id = :userId
        ORDER BY b.createdAt DESC
    """)
    List<Booking> findByUserIdDetailed(@Param("userId") Long userId);

    @Query("""
        SELECT b FROM Booking b
        JOIN FETCH b.show s
        JOIN FETCH s.movie m
        JOIN FETCH s.screen sc
        JOIN FETCH sc.theatre t
        JOIN FETCH b.user u
        ORDER BY b.createdAt DESC
    """)
    List<Booking> findAllDetailed();

    @Query("""
        SELECT b FROM Booking b
        JOIN FETCH b.show s
        JOIN FETCH s.movie m
        JOIN FETCH s.screen sc
        JOIN FETCH sc.theatre t
        JOIN FETCH b.user u
        WHERE b.bookingReference = :ref
    """)
    Optional<Booking> findByBookingReferenceDetailed(@Param("ref") String ref);

    Optional<Booking> findByBookingReference(String bookingReference);
}
