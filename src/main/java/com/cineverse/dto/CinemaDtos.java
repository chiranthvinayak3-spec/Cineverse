package com.cineverse.dto;

import com.cineverse.entity.MovieStatus;
import com.cineverse.entity.SeatCategory;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public final class CinemaDtos {
    private CinemaDtos() {}

    public record MovieDto(
            Long id,
            String title,
            String description,
            String castMembers,
            String director,
            Integer durationMinutes,
            String genre,
            String language,
            String certification,
            BigDecimal rating,
            LocalDate releaseDate,
            String posterUrl,
            String backdropUrl,
            String trailerUrl,
            MovieStatus status,
            boolean trending,
            boolean featured
    ) {}

    public record CrowdComfortDto(
            int totalBookableSeats,
            int occupiedSeats,
            double occupancyPercent,
            String comfortLabel,
            String recommendationMessage
    ) {}

    public record ShowSummaryDto(
            Long id,
            Long movieId,
            String movieTitle,
            Long theatreId,
            String theatreName,
            String city,
            Long screenId,
            String screenName,
            LocalDate showDate,
            LocalTime startTime,
            LocalTime endTime,
            BigDecimal priceMultiplier,
            Integer maxSeatsPerBooking,
            Integer holdDurationMinutes,
            CrowdComfortDto crowdComfort
    ) {}

    public record AuditoriumSeatDto(
            Long id,
            String rowLabel,
            int rowIndex,
            int seatNumber,
            String seatCode,
            String seatSerial,
            SeatCategory category,
            BigDecimal price,
            double posX,
            double posY,
            double posZ,
            String status, // AVAILABLE, BOOKED, HELD_BY_ME, HELD_BY_OTHER, BLOCKED
            Long heldByUserId,
            String holdExpiresAt,
            String blockReason
    ) {}

    public record AuditoriumLayoutDto(
            Long showId,
            MovieDto movie,
            String theatreName,
            String city,
            Long screenId,
            String screenName,
            LocalDate showDate,
            LocalTime startTime,
            int totalRows,
            int seatsPerRow,
            double screenWidthMeters,
            double screenDistanceMeters,
            double rowSpacingMeters,
            double seatSpacingMeters,
            int maxSeatsPerBooking,
            int holdDurationMinutes,
            BigDecimal convenienceFeePerTicket,
            BigDecimal taxRate,
            CrowdComfortDto crowdComfort,
            List<AuditoriumSeatDto> seats
    ) {}
}
