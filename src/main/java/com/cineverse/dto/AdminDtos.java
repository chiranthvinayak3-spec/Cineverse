package com.cineverse.dto;

import com.cineverse.entity.MovieStatus;
import com.cineverse.entity.SeatCategory;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;

public final class AdminDtos {
    private AdminDtos() {}

    public record MovieRequest(
            @NotBlank String title,
            @NotBlank String description,
            String castMembers,
            String director,
            @NotNull @Min(30) Integer durationMinutes,
            @NotBlank String genre,
            @NotBlank String language,
            @NotBlank String certification,
            @NotNull BigDecimal rating,
            @NotNull LocalDate releaseDate,
            @NotBlank String posterUrl,
            String backdropUrl,
            String trailerUrl,
            @NotNull MovieStatus status,
            boolean trending,
            boolean featured
    ) {}

    public record TheatreRequest(
            @NotBlank String name,
            @NotBlank String city,
            @NotBlank String address,
            Double latitude,
            Double longitude
    ) {}

    public record ScreenRequest(
            @NotNull Long theatreId,
            @NotBlank String name,
            @NotNull @Min(3) @Max(20) Integer totalRows,
            @NotNull @Min(4) @Max(26) Integer seatsPerRow,
            Double screenWidthMeters,
            Double screenDistanceMeters,
            Double rowSpacingMeters,
            Double seatSpacingMeters,
            BigDecimal vipPrice,
            BigDecimal premiumPrice,
            BigDecimal executivePrice,
            BigDecimal standardPrice
    ) {}

    public record ShowRequest(
            @NotNull Long movieId,
            @NotNull Long screenId,
            @NotNull LocalDate showDate,
            @NotNull LocalTime startTime,
            BigDecimal priceMultiplier,
            Integer maxSeatsPerBooking,
            Integer holdDurationMinutes
    ) {}

    public record SeatBlockRequest(
            @NotNull Boolean blocked,
            String blockReason
    ) {}

    public record SeatConfigRequest(
            @NotNull SeatCategory category,
            @NotNull BigDecimal basePrice,
            Double posX,
            Double posY,
            Double posZ
    ) {}

    public record QrVerifyRequest(
            @NotBlank String bookingReferenceOrPayload,
            String notes
    ) {}

    public record QrVerifyResponse(
            String status, // VERIFIED, ALREADY_USED, INVALID
            String message,
            String bookingReference,
            String movieTitle,
            String theatreName,
            String screenName,
            String seatSummary,
            String customerName,
            LocalDate showDate,
            LocalTime startTime
    ) {}

    public record AdminStatsDto(
            long totalMovies,
            long totalTheatres,
            long totalShows,
            long totalBookings,
            long totalUsers,
            BigDecimal totalRevenue
    ) {}
}
