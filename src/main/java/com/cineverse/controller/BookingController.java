package com.cineverse.controller;

import com.cineverse.dto.BookingDtos.*;
import com.cineverse.entity.Role;
import com.cineverse.security.CineverseUserPrincipal;
import com.cineverse.service.BookingService;
import com.cineverse.service.SeatLockService;
import com.cineverse.service.SeatRecommendationService;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class BookingController {

    private final SeatLockService seatLockService;
    private final SeatRecommendationService recommendationService;
    private final BookingService bookingService;

    public BookingController(SeatLockService seatLockService,
                             SeatRecommendationService recommendationService,
                             BookingService bookingService) {
        this.seatLockService = seatLockService;
        this.recommendationService = recommendationService;
        this.bookingService = bookingService;
    }

    @PostMapping("/shows/{showId}/holds")
    public ResponseEntity<SeatHoldResponse> holdSeats(
            @PathVariable Long showId,
            @Valid @RequestBody SeatHoldRequest req,
            @AuthenticationPrincipal CineverseUserPrincipal principal,
            HttpSession session) {
        return ResponseEntity.ok(seatLockService.holdSeats(
                showId, req.seatIds(), principal.getId(), session.getId(), req.groupBookingId()));
    }

    @DeleteMapping("/shows/{showId}/holds")
    public ResponseEntity<Map<String, String>> releaseHolds(
            @PathVariable Long showId,
            @AuthenticationPrincipal CineverseUserPrincipal principal) {
        seatLockService.releaseUserHolds(showId, principal.getId());
        return ResponseEntity.ok(Map.of("message", "Held seats released"));
    }

    @PostMapping("/shows/{showId}/recommendations")
    public ResponseEntity<List<SeatRecommendationDto>> recommendSeats(
            @PathVariable Long showId,
            @RequestBody SeatRecommendationRequest req) {
        return ResponseEntity.ok(recommendationService.recommendSeats(showId, req));
    }

    @PostMapping("/bookings/confirm")
    public ResponseEntity<BookingResponse> confirmBooking(
            @Valid @RequestBody ConfirmBookingRequest req,
            @AuthenticationPrincipal CineverseUserPrincipal principal) {
        return ResponseEntity.ok(bookingService.confirmBooking(req, principal.getId()));
    }

    @GetMapping("/bookings/my")
    public ResponseEntity<List<BookingResponse>> myBookings(@AuthenticationPrincipal CineverseUserPrincipal principal) {
        return ResponseEntity.ok(bookingService.getUserBookings(principal.getId()));
    }

    @GetMapping("/bookings/{reference}")
    public ResponseEntity<BookingResponse> getBooking(
            @PathVariable String reference,
            @AuthenticationPrincipal CineverseUserPrincipal principal) {
        boolean isAdmin = principal.getRole() == Role.ADMIN;
        return ResponseEntity.ok(bookingService.getBookingByReference(reference, principal.getId(), isAdmin));
    }

    @PostMapping("/bookings/{reference}/cancel")
    public ResponseEntity<BookingResponse> cancelBooking(
            @PathVariable String reference,
            @AuthenticationPrincipal CineverseUserPrincipal principal) {
        boolean isAdmin = principal.getRole() == Role.ADMIN;
        return ResponseEntity.ok(bookingService.cancelBooking(reference, principal.getId(), isAdmin));
    }
}
