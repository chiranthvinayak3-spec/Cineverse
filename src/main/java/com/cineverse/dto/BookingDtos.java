package com.cineverse.dto;

import com.cineverse.entity.BookingStatus;
import com.cineverse.entity.GroupBookingStatus;
import com.cineverse.entity.SeatCategory;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public final class BookingDtos {
    private BookingDtos() {}

    public record SeatHoldRequest(
            @NotEmpty List<Long> seatIds,
            Long groupBookingId
    ) {}

    public record SeatHoldResponse(
            Long showId,
            List<Long> heldSeatIds,
            List<String> heldSeatCodes,
            Instant expiresAt,
            BigDecimal subtotal,
            BigDecimal convenienceFee,
            BigDecimal taxAmount,
            BigDecimal totalAmount
    ) {}

    public record SnackSelectionItem(
            @NotNull Long itemId,
            int quantity
    ) {}

    public record ConfirmBookingRequest(
            @NotNull Long showId,
            @NotEmpty List<Long> seatIds,
            @NotBlank String paymentMethod,
            Long groupBookingId,
            List<SnackSelectionItem> snackItems,
            String couponCode
    ) {}

    public record BookingResponse(
            Long id,
            String bookingReference,
            Long showId,
            String movieTitle,
            String posterUrl,
            String theatreName,
            String city,
            String screenName,
            LocalDate showDate,
            LocalTime startTime,
            String seatSummary,
            BookingStatus status,
            BigDecimal subtotalAmount,
            BigDecimal convenienceFee,
            BigDecimal taxAmount,
            BigDecimal snackAmount,
            String snackSummary,
            String couponCode,
            BigDecimal discountAmount,
            BigDecimal totalAmount,
            String qrPayload,
            String qrCodeBase64,
            boolean used,
            boolean simulatedPayment,
            String paymentReference,
            Instant createdAt,
            Instant confirmedAt
    ) {}

    public record SeatRecommendationRequest(
            int seatCount,
            String preferredArea, // ANY, FRONT, MIDDLE, BACK
            SeatCategory preferredCategory
    ) {}

    public record SeatRecommendationDto(
            String category, // BEST_VIEW, BEST_VALUE, GROUP_FRIENDLY
            String title,
            List<Long> seatIds,
            List<String> seatCodes,
            BigDecimal totalPrice,
            double score,
            double avgViewingAngleDeg,
            double avgDistanceMeters,
            String reason
    ) {}

    public record GroupBookingCreateRequest(
            @NotNull Long showId,
            String title,
            Integer maxMembers
    ) {}

    public record GroupMemberDto(
            Long userId,
            String fullName,
            String email,
            boolean host,
            Instant joinedAt
    ) {}

    public record GroupBookingDto(
            Long id,
            String inviteCode,
            Long showId,
            String movieTitle,
            String theatreName,
            LocalDate showDate,
            LocalTime startTime,
            String title,
            GroupBookingStatus status,
            int maxMembers,
            Instant expiresAt,
            List<GroupMemberDto> members,
            List<String> heldSeatCodes
    ) {}
}
