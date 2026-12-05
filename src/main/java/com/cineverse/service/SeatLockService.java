package com.cineverse.service;

import com.cineverse.dto.BookingDtos.SeatHoldResponse;
import com.cineverse.entity.*;
import com.cineverse.exception.ApiException;
import com.cineverse.repository.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
public class SeatLockService {

    private final ShowRepository showRepository;
    private final SeatRepository seatRepository;
    private final BookingSeatRepository bookingSeatRepository;
    private final SeatHoldRepository seatHoldRepository;
    private final UserRepository userRepository;
    private final SimpMessagingTemplate messagingTemplate;

    @Value("${cineverse.booking.convenience-fee-per-ticket:30.00}")
    private BigDecimal convenienceFeePerTicket;

    @Value("${cineverse.booking.tax-rate:0.18}")
    private BigDecimal taxRate;

    public SeatLockService(ShowRepository showRepository,
                           SeatRepository seatRepository,
                           BookingSeatRepository bookingSeatRepository,
                           SeatHoldRepository seatHoldRepository,
                           UserRepository userRepository,
                           SimpMessagingTemplate messagingTemplate) {
        this.showRepository = showRepository;
        this.seatRepository = seatRepository;
        this.bookingSeatRepository = bookingSeatRepository;
        this.seatHoldRepository = seatHoldRepository;
        this.userRepository = userRepository;
        this.messagingTemplate = messagingTemplate;
    }

    @Transactional
    public SeatHoldResponse holdSeats(Long showId, List<Long> seatIds, Long userId, String sessionId, Long groupBookingId) {
        if (seatIds == null || seatIds.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please select at least one seat.");
        }

        Show show = showRepository.findByIdForUpdate(showId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Show not found"));
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));

        Instant now = Instant.now();
        seatHoldRepository.deleteExpiredHolds(now);

        if (seatIds.size() > show.getMaxSeatsPerBooking()) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Maximum " + show.getMaxSeatsPerBooking() + " seats allowed per booking.");
        }

        List<Seat> requestedSeats = seatRepository.findAllById(seatIds);
        if (requestedSeats.size() != new HashSet<>(seatIds).size()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "One or more selected seats are invalid.");
        }

        Set<Long> bookedSeatIds = bookingSeatRepository.findBookedSeatIdsByShowId(showId);
        List<SeatHold> activeHolds = seatHoldRepository.findActiveHoldsByShow(showId, now);
        Map<Long, SeatHold> activeHoldMap = new HashMap<>();
        for (SeatHold h : activeHolds) {
            activeHoldMap.put(h.getSeat().getId(), h);
        }

        for (Seat seat : requestedSeats) {
            if (!seat.getScreen().getId().equals(show.getScreen().getId())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Seat " + seat.getSeatCode() + " does not belong to this screen.");
            }
            if (seat.isBlocked()) {
                throw new ApiException(HttpStatus.CONFLICT, "Seat " + seat.getSeatCode() + " is blocked for maintenance.");
            }
            if (bookedSeatIds.contains(seat.getId())) {
                throw new ApiException(HttpStatus.CONFLICT, "Seat " + seat.getSeatCode() + " is already booked.");
            }
            SeatHold existing = activeHoldMap.get(seat.getId());
            if (existing != null && !existing.getUser().getId().equals(userId)) {
                throw new ApiException(HttpStatus.CONFLICT, "Seat " + seat.getSeatCode() + " is temporarily held by another customer.");
            }
        }

        // Release any previous holds by this user for this show that are no longer in the new selection
        seatHoldRepository.deleteByShowIdAndUserId(showId, userId);
        seatHoldRepository.flush();

        Instant expiresAt = now.plus(show.getHoldDurationMinutes(), ChronoUnit.MINUTES);
        BigDecimal subtotal = BigDecimal.ZERO;
        List<Long> heldIds = new ArrayList<>();
        List<String> heldCodes = new ArrayList<>();

        for (Seat seat : requestedSeats) {
            SeatHold hold = new SeatHold();
            hold.setShow(show);
            hold.setSeat(seat);
            hold.setUser(user);
            hold.setSessionId(sessionId);
            hold.setGroupBookingId(groupBookingId);
            hold.setExpiresAt(expiresAt);
            seatHoldRepository.save(hold);

            heldIds.add(seat.getId());
            heldCodes.add(seat.getSeatCode());
            subtotal = subtotal.add(seat.getBasePrice().multiply(show.getPriceMultiplier()));
        }

        subtotal = subtotal.setScale(2, RoundingMode.HALF_UP);
        BigDecimal convenienceFee = convenienceFeePerTicket
                .multiply(BigDecimal.valueOf(requestedSeats.size()))
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal taxAmount = convenienceFee.add(subtotal)
                .multiply(taxRate)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal totalAmount = subtotal.add(convenienceFee).add(taxAmount).setScale(2, RoundingMode.HALF_UP);

        broadcastSeatUpdate(showId, "SEATS_HELD");

        return new SeatHoldResponse(showId, heldIds, heldCodes, expiresAt, subtotal, convenienceFee, taxAmount, totalAmount);
    }

    @Transactional
    public void releaseUserHolds(Long showId, Long userId) {
        seatHoldRepository.deleteByShowIdAndUserId(showId, userId);
        broadcastSeatUpdate(showId, "SEATS_RELEASED");
    }

    @Scheduled(fixedDelay = 15000)
    @Transactional
    public void cleanupExpiredHolds() {
        Instant now = Instant.now();
        List<SeatHold> expired = seatHoldRepository.findExpiredHolds(now);
        if (expired.isEmpty()) {
            return;
        }
        Set<Long> affectedShowIds = new HashSet<>();
        for (SeatHold h : expired) {
            affectedShowIds.add(h.getShow().getId());
        }
        seatHoldRepository.deleteExpiredHolds(now);
        for (Long showId : affectedShowIds) {
            broadcastSeatUpdate(showId, "HOLDS_EXPIRED");
        }
    }

    public void broadcastSeatUpdate(Long showId, String eventType) {
        messagingTemplate.convertAndSend("/topic/shows/" + showId + "/seats",
                Map.of("showId", showId, "event", eventType, "timestamp", Instant.now().toString()));
    }
}
