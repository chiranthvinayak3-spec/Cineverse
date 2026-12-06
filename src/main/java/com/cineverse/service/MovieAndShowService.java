package com.cineverse.service;

import com.cineverse.dto.CinemaDtos.*;
import com.cineverse.entity.*;
import com.cineverse.exception.ApiException;
import com.cineverse.repository.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

@Service
public class MovieAndShowService {

    private final MovieRepository movieRepository;
    private final TheatreRepository theatreRepository;
    private final ScreenRepository screenRepository;
    private final ShowRepository showRepository;
    private final SeatRepository seatRepository;
    private final BookingSeatRepository bookingSeatRepository;
    private final SeatHoldRepository seatHoldRepository;
    private final DtoMapper mapper;

    @Value("${cineverse.booking.convenience-fee-per-ticket:30.00}")
    private BigDecimal convenienceFeePerTicket;

    @Value("${cineverse.booking.tax-rate:0.18}")
    private BigDecimal taxRate;

    public MovieAndShowService(MovieRepository movieRepository,
                               TheatreRepository theatreRepository,
                               ScreenRepository screenRepository,
                               ShowRepository showRepository,
                               SeatRepository seatRepository,
                               BookingSeatRepository bookingSeatRepository,
                               SeatHoldRepository seatHoldRepository,
                               DtoMapper mapper) {
        this.movieRepository = movieRepository;
        this.theatreRepository = theatreRepository;
        this.screenRepository = screenRepository;
        this.showRepository = showRepository;
        this.seatRepository = seatRepository;
        this.bookingSeatRepository = bookingSeatRepository;
        this.seatHoldRepository = seatHoldRepository;
        this.mapper = mapper;
    }

    public List<MovieDto> searchMovies(String q, String language, String genre, BigDecimal minRating, MovieStatus status, String city) {
        String cleanQ = (q == null || q.isBlank()) ? null : q.trim();
        String cleanLang = (language == null || language.isBlank() || "ALL".equalsIgnoreCase(language)) ? null : language.trim();
        String cleanGenre = (genre == null || genre.isBlank() || "ALL".equalsIgnoreCase(genre)) ? null : genre.trim();
        String cleanCity = (city == null || city.isBlank() || "ALL".equalsIgnoreCase(city)) ? null : city.trim();
        return movieRepository.searchMovies(cleanQ, cleanLang, cleanGenre, minRating, status, cleanCity)
                .stream().map(mapper::toMovieDto).toList();
    }

    public List<String> listCities() {
        return theatreRepository.findAll().stream()
                .map(Theatre::getCity)
                .distinct()
                .sorted()
                .toList();
    }

    public MovieDto getMovie(Long id) {
        Movie movie = movieRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Movie not found"));
        return mapper.toMovieDto(movie);
    }

    public List<Theatre> listTheatres(String city) {
        if (city != null && !city.isBlank() && !"ALL".equalsIgnoreCase(city)) {
            return theatreRepository.findByCityIgnoreCaseOrderByNameAsc(city.trim());
        }
        return theatreRepository.findAll();
    }

    public List<Screen> listScreensForTheatre(Long theatreId) {
        return screenRepository.findByTheatreIdOrderByNameAsc(theatreId);
    }

    @Transactional(readOnly = true)
    public List<ShowSummaryDto> getShowsForMovie(Long movieId) {
        List<Show> shows = showRepository.findActiveShowsByMovie(movieId, LocalDate.now());
        return shows.stream().map(s -> mapper.toShowSummaryDto(s, calculateCrowdComfort(s))).toList();
    }

    @Transactional(readOnly = true)
    public CrowdComfortDto calculateCrowdComfort(Show show) {
        int totalBookable = (int) seatRepository.countByScreenIdAndBlockedFalse(show.getScreen().getId());
        int booked = (int) bookingSeatRepository.countByShowId(show.getId());
        int held = (int) seatHoldRepository.countByShowIdAndExpiresAtAfter(show.getId(), Instant.now());
        return mapper.computeCrowdComfort(totalBookable, booked + held);
    }

    @Transactional(readOnly = true)
    public AuditoriumLayoutDto getAuditoriumLayout(Long showId, Long currentUserId) {
        Show show = showRepository.findDetailedById(showId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Show not found"));
        Screen screen = show.getScreen();
        List<Seat> seats = seatRepository.findByScreenIdOrderByRowIndexAscSeatNumberAsc(screen.getId());
        Set<Long> bookedSeatIds = bookingSeatRepository.findBookedSeatIdsByShowId(showId);
        List<SeatHold> activeHolds = seatHoldRepository.findActiveHoldsByShow(showId, Instant.now());

        Map<Long, SeatHold> holdBySeatId = new HashMap<>();
        for (SeatHold h : activeHolds) {
            holdBySeatId.put(h.getSeat().getId(), h);
        }

        List<AuditoriumSeatDto> seatDtos = new ArrayList<>(seats.size());
        int occupiedCount = 0;
        int bookableCount = 0;

        for (Seat seat : seats) {
            if (!seat.isBlocked()) {
                bookableCount++;
            }
            String status;
            Long heldByUserId = null;
            String holdExpiresAt = null;

            if (seat.isBlocked()) {
                status = "BLOCKED";
            } else if (bookedSeatIds.contains(seat.getId())) {
                status = "BOOKED";
                occupiedCount++;
            } else if (holdBySeatId.containsKey(seat.getId())) {
                SeatHold hold = holdBySeatId.get(seat.getId());
                heldByUserId = hold.getUser().getId();
                holdExpiresAt = hold.getExpiresAt().toString();
                if (currentUserId != null && currentUserId.equals(heldByUserId)) {
                    status = "HELD_BY_ME";
                } else {
                    status = "HELD_BY_OTHER";
                }
                occupiedCount++;
            } else {
                status = "AVAILABLE";
            }

            BigDecimal effectivePrice = seat.getBasePrice()
                    .multiply(show.getPriceMultiplier())
                    .setScale(2, RoundingMode.HALF_UP);

            seatDtos.add(new AuditoriumSeatDto(
                    seat.getId(),
                    seat.getRowLabel(),
                    seat.getRowIndex(),
                    seat.getSeatNumber(),
                    seat.getSeatCode(),
                    seat.getSeatSerial(),
                    seat.getCategory(),
                    effectivePrice,
                    seat.getPosX(),
                    seat.getPosY(),
                    seat.getPosZ(),
                    status,
                    heldByUserId,
                    holdExpiresAt,
                    seat.getBlockReason()
            ));
        }

        CrowdComfortDto comfort = mapper.computeCrowdComfort(bookableCount, occupiedCount);

        return new AuditoriumLayoutDto(
                show.getId(),
                mapper.toMovieDto(show.getMovie()),
                screen.getTheatre().getName(),
                screen.getTheatre().getCity(),
                screen.getId(),
                screen.getName(),
                show.getShowDate(),
                show.getStartTime(),
                screen.getTotalRows(),
                screen.getSeatsPerRow(),
                screen.getScreenWidthMeters(),
                screen.getScreenDistanceMeters(),
                screen.getRowSpacingMeters(),
                screen.getSeatSpacingMeters(),
                show.getMaxSeatsPerBooking(),
                show.getHoldDurationMinutes(),
                convenienceFeePerTicket,
                taxRate,
                comfort,
                seatDtos
        );
    }
}
