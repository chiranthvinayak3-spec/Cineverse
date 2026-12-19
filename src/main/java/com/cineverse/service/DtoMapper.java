package com.cineverse.service;

import com.cineverse.dto.AuthDtos.UserDto;
import com.cineverse.dto.BookingDtos.BookingResponse;
import com.cineverse.dto.CinemaDtos.CrowdComfortDto;
import com.cineverse.dto.CinemaDtos.MovieDto;
import com.cineverse.dto.CinemaDtos.ShowSummaryDto;
import com.cineverse.entity.Booking;
import com.cineverse.entity.Movie;
import com.cineverse.entity.Payment;
import com.cineverse.entity.Show;
import com.cineverse.entity.User;
import org.springframework.stereotype.Component;

@Component
public class DtoMapper {

    public UserDto toUserDto(User u) {
        return new UserDto(
                u.getId(), u.getFullName(), u.getEmail(), u.getPhone(),
                u.getRole(), u.isActive(), u.getWalletBalance(), u.getLoyaltyPoints()
        );
    }

    public MovieDto toMovieDto(Movie m) {
        return new MovieDto(
                m.getId(),
                m.getTitle(),
                m.getDescription(),
                m.getCastMembers(),
                m.getDirector(),
                m.getDurationMinutes(),
                m.getGenre(),
                m.getLanguage(),
                m.getCertification(),
                m.getRating(),
                m.getReleaseDate(),
                m.getPosterUrl(),
                m.getBackdropUrl(),
                m.getTrailerUrl(),
                m.getStatus(),
                m.isTrending(),
                m.isFeatured()
        );
    }

    public CrowdComfortDto computeCrowdComfort(int totalBookable, int occupiedSeats) {
        if (totalBookable <= 0) {
            return new CrowdComfortDto(0, 0, 0.0, "Spacious", "Plenty of great seats available.");
        }
        double pct = Math.min(100.0, Math.round((occupiedSeats * 1000.0) / totalBookable) / 10.0);
        String label;
        String msg;
        if (pct < 30.0) {
            label = "Spacious";
            msg = "Low crowd density — great availability across prime rows.";
        } else if (pct < 60.0) {
            label = "Moderate";
            msg = "Balanced occupancy — good center and side seats still open.";
        } else if (pct <= 85.0) {
            label = "Busy";
            msg = "Filling fast — consider booking soon or checking a quieter showtime.";
        } else {
            label = "Almost Full";
            msg = "Limited seats remaining — consider an alternate less crowded showtime.";
        }
        return new CrowdComfortDto(totalBookable, occupiedSeats, pct, label, msg);
    }

    public ShowSummaryDto toShowSummaryDto(Show s, CrowdComfortDto comfort) {
        return new ShowSummaryDto(
                s.getId(),
                s.getMovie().getId(),
                s.getMovie().getTitle(),
                s.getScreen().getTheatre().getId(),
                s.getScreen().getTheatre().getName(),
                s.getScreen().getTheatre().getCity(),
                s.getScreen().getId(),
                s.getScreen().getName(),
                s.getShowDate(),
                s.getStartTime(),
                s.getEndTime(),
                s.getPriceMultiplier(),
                s.getMaxSeatsPerBooking(),
                s.getHoldDurationMinutes(),
                comfort
        );
    }

    public BookingResponse toBookingResponse(Booking b, Payment payment) {
        Show s = b.getShow();
        return new BookingResponse(
                b.getId(),
                b.getBookingReference(),
                s.getId(),
                s.getMovie().getTitle(),
                s.getMovie().getPosterUrl(),
                s.getScreen().getTheatre().getName(),
                s.getScreen().getTheatre().getCity(),
                s.getScreen().getName(),
                s.getShowDate(),
                s.getStartTime(),
                b.getSeatSummary(),
                b.getStatus(),
                b.getSubtotalAmount(),
                b.getConvenienceFee(),
                b.getTaxAmount(),
                b.getSnackAmount(),
                b.getSnackSummary(),
                b.getCouponCode(),
                b.getDiscountAmount(),
                b.getTotalAmount(),
                b.getQrPayload(),
                b.getQrCodeBase64(),
                b.isUsed(),
                payment == null || payment.isSimulated(),
                payment != null ? payment.getPaymentReference() : null,
                b.getCreatedAt(),
                b.getConfirmedAt()
        );
    }
}
