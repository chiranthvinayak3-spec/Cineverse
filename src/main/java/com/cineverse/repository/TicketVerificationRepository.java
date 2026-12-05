package com.cineverse.repository;

import com.cineverse.entity.TicketVerification;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface TicketVerificationRepository extends JpaRepository<TicketVerification, Long> {
    List<TicketVerification> findByBookingIdOrderByVerifiedAtDesc(Long bookingId);
}
