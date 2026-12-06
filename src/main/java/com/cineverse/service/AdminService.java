package com.cineverse.service;

import com.cineverse.dto.AdminDtos.*;
import com.cineverse.dto.AuthDtos.UserDto;
import com.cineverse.dto.BookingDtos.BookingResponse;
import com.cineverse.dto.CinemaDtos.MovieDto;
import com.cineverse.dto.CinemaDtos.ShowSummaryDto;
import com.cineverse.entity.*;
import com.cineverse.exception.ApiException;
import com.cineverse.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

@Service
public class AdminService {

    private final MovieRepository movieRepository;
    private final TheatreRepository theatreRepository;
    private final ScreenRepository screenRepository;
    private final SeatRepository seatRepository;
    private final ShowRepository showRepository;
    private final BookingRepository bookingRepository;
    private final PaymentRepository paymentRepository;
    private final UserRepository userRepository;
    private final TicketVerificationRepository ticketVerificationRepository;
    private final MovieAndShowService movieAndShowService;
    private final SeatLockService seatLockService;
    private final DtoMapper mapper;

    public AdminService(MovieRepository movieRepository,
                        TheatreRepository theatreRepository,
                        ScreenRepository screenRepository,
                        SeatRepository seatRepository,
                        ShowRepository showRepository,
                        BookingRepository bookingRepository,
                        PaymentRepository paymentRepository,
                        UserRepository userRepository,
                        TicketVerificationRepository ticketVerificationRepository,
                        MovieAndShowService movieAndShowService,
                        SeatLockService seatLockService,
                        DtoMapper mapper) {
        this.movieRepository = movieRepository;
        this.theatreRepository = theatreRepository;
        this.screenRepository = screenRepository;
        this.seatRepository = seatRepository;
        this.showRepository = showRepository;
        this.bookingRepository = bookingRepository;
        this.paymentRepository = paymentRepository;
        this.userRepository = userRepository;
        this.ticketVerificationRepository = ticketVerificationRepository;
        this.movieAndShowService = movieAndShowService;
        this.seatLockService = seatLockService;
        this.mapper = mapper;
    }

    @Transactional(readOnly = true)
    public AdminStatsDto getDashboardStats() {
        List<Booking> allBookings = bookingRepository.findAll();
        BigDecimal revenue = allBookings.stream()
                .filter(b -> b.getStatus() == BookingStatus.CONFIRMED)
                .map(Booking::getTotalAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return new AdminStatsDto(
                movieRepository.count(),
                theatreRepository.count(),
                showRepository.count(),
                allBookings.size(),
                userRepository.count(),
                revenue
        );
    }

    @Transactional
    public MovieDto createMovie(MovieRequest req) {
        Movie m = new Movie();
        applyMovieRequest(m, req);
        return mapper.toMovieDto(movieRepository.save(m));
    }

    @Transactional
    public MovieDto updateMovie(Long id, MovieRequest req) {
        Movie m = movieRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Movie not found"));
        applyMovieRequest(m, req);
        return mapper.toMovieDto(movieRepository.save(m));
    }

    @Transactional
    public void deleteMovie(Long id) {
        if (!movieRepository.existsById(id)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Movie not found");
        }
        movieRepository.deleteById(id);
    }

    private void applyMovieRequest(Movie m, MovieRequest req) {
        m.setTitle(req.title().trim());
        m.setDescription(req.description().trim());
        m.setCastMembers(req.castMembers());
        m.setDirector(req.director());
        m.setDurationMinutes(req.durationMinutes());
        m.setGenre(req.genre().trim());
        m.setLanguage(req.language().trim());
        m.setCertification(req.certification().trim());
        m.setRating(req.rating());
        m.setReleaseDate(req.releaseDate());
        m.setPosterUrl(req.posterUrl().trim());
        m.setBackdropUrl(req.backdropUrl());
        m.setTrailerUrl(req.trailerUrl());
        m.setStatus(req.status());
        m.setTrending(req.trending());
        m.setFeatured(req.featured());
    }

    @Transactional
    public Theatre createTheatre(TheatreRequest req) {
        Theatre t = new Theatre();
        t.setName(req.name().trim());
        t.setCity(req.city().trim());
        t.setAddress(req.address().trim());
        t.setLatitude(req.latitude());
        t.setLongitude(req.longitude());
        t.setTotalScreens(0);
        return theatreRepository.save(t);
    }

    @Transactional
    public Screen createScreenWithSeats(ScreenRequest req) {
        Theatre theatre = theatreRepository.findById(req.theatreId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Theatre not found"));

        Screen screen = new Screen();
        screen.setTheatre(theatre);
        screen.setName(req.name().trim());
        screen.setTotalRows(req.totalRows());
        screen.setSeatsPerRow(req.seatsPerRow());
        screen.setScreenWidthMeters(req.screenWidthMeters() != null ? req.screenWidthMeters() : 14.0);
        screen.setScreenDistanceMeters(req.screenDistanceMeters() != null ? req.screenDistanceMeters() : 5.5);
        screen.setRowSpacingMeters(req.rowSpacingMeters() != null ? req.rowSpacingMeters() : 1.25);
        screen.setSeatSpacingMeters(req.seatSpacingMeters() != null ? req.seatSpacingMeters() : 0.85);
        screen = screenRepository.save(screen);

        theatre.setTotalScreens(screenRepository.findByTheatreIdOrderByNameAsc(theatre.getId()).size());
        theatreRepository.save(theatre);

        BigDecimal vip = req.vipPrice() != null ? req.vipPrice() : BigDecimal.valueOf(450);
        BigDecimal premium = req.premiumPrice() != null ? req.premiumPrice() : BigDecimal.valueOf(320);
        BigDecimal exec = req.executivePrice() != null ? req.executivePrice() : BigDecimal.valueOf(240);
        BigDecimal standard = req.standardPrice() != null ? req.standardPrice() : BigDecimal.valueOf(180);

        generateSeatsForScreen(screen, vip, premium, exec, standard);
        return screen;
    }

    public void generateSeatsForScreen(Screen screen, BigDecimal vipPrice, BigDecimal premiumPrice,
                                       BigDecimal executivePrice, BigDecimal standardPrice) {
        int rows = screen.getTotalRows();
        int cols = screen.getSeatsPerRow();
        double seatSpacing = screen.getSeatSpacingMeters();
        double rowSpacing = screen.getRowSpacingMeters();
        double screenDist = screen.getScreenDistanceMeters();
        double aisleGap = 1.1; // center aisle gap in meters

        List<Seat> seats = new ArrayList<>(rows * cols);
        for (int r = 0; r < rows; r++) {
            String rowLabel = String.valueOf((char) ('A' + r));
            double ratio = (double) r / Math.max(1, rows - 1);
            SeatCategory category;
            BigDecimal price;
            if (ratio >= 0.82) {
                category = SeatCategory.VIP;
                price = vipPrice;
            } else if (ratio >= 0.55) {
                category = SeatCategory.PREMIUM;
                price = premiumPrice;
            } else if (ratio >= 0.28) {
                category = SeatCategory.EXECUTIVE;
                price = executivePrice;
            } else {
                category = SeatCategory.STANDARD;
                price = standardPrice;
            }

            // Tiered stadium elevation: 0.28m rise per row
            double posY = 0.25 + (r * 0.28);
            double posZ = screenDist + (r * rowSpacing);

            for (int c = 1; c <= cols; c++) {
                double half = (cols + 1) / 2.0;
                double offsetFromCenter = c - half;
                double posX = offsetFromCenter * seatSpacing;
                if (cols >= 6) {
                    posX += (c <= cols / 2) ? -(aisleGap / 2.0) : (aisleGap / 2.0);
                }

                Seat seat = new Seat();
                seat.setScreen(screen);
                seat.setRowLabel(rowLabel);
                seat.setRowIndex(r);
                seat.setSeatNumber(c);
                seat.setSeatCode(rowLabel + c);
                int serialNum = (r * cols) + c;
                seat.setSeatSerial(String.format("SCR%d-%03d", screen.getId(), serialNum));
                seat.setCategory(category);
                seat.setBasePrice(price);
                seat.setPosX(Math.round(posX * 100.0) / 100.0);
                seat.setPosY(Math.round(posY * 100.0) / 100.0);
                seat.setPosZ(Math.round(posZ * 100.0) / 100.0);
                seat.setBlocked(false);
                seats.add(seat);
            }
        }
        seatRepository.saveAll(seats);
    }

    @Transactional
    public ShowSummaryDto createShow(ShowRequest req) {
        Movie movie = movieRepository.findById(req.movieId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Movie not found"));
        Screen screen = screenRepository.findById(req.screenId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Screen not found"));

        Show show = new Show();
        show.setMovie(movie);
        show.setScreen(screen);
        show.setShowDate(req.showDate());
        show.setStartTime(req.startTime());
        LocalTime end = req.startTime().plusMinutes(movie.getDurationMinutes() + 15L);
        show.setEndTime(end);
        show.setPriceMultiplier(req.priceMultiplier() != null ? req.priceMultiplier() : BigDecimal.ONE);
        show.setMaxSeatsPerBooking(req.maxSeatsPerBooking() != null ? req.maxSeatsPerBooking() : 6);
        show.setHoldDurationMinutes(req.holdDurationMinutes() != null ? req.holdDurationMinutes() : 5);
        show.setActive(true);
        show = showRepository.save(show);

        return mapper.toShowSummaryDto(show, movieAndShowService.calculateCrowdComfort(show));
    }

    @Transactional(readOnly = true)
    public List<ShowSummaryDto> listAllShows() {
        return showRepository.findAllDetailed().stream()
                .map(s -> mapper.toShowSummaryDto(s, movieAndShowService.calculateCrowdComfort(s)))
                .toList();
    }

    @Transactional
    public Seat toggleSeatBlock(Long seatId, SeatBlockRequest req) {
        Seat seat = seatRepository.findById(seatId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Seat not found"));
        seat.setBlocked(Boolean.TRUE.equals(req.blocked()));
        seat.setBlockReason(Boolean.TRUE.equals(req.blocked()) ? req.blockReason() : null);
        Seat saved = seatRepository.save(seat);
        broadcastForScreen(seat.getScreen().getId(), "SEAT_CONFIG_UPDATED");
        return saved;
    }

    @Transactional
    public Seat updateSeatConfig(Long seatId, SeatConfigRequest req) {
        Seat seat = seatRepository.findById(seatId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Seat not found"));
        seat.setCategory(req.category());
        seat.setBasePrice(req.basePrice());
        if (req.posX() != null) seat.setPosX(req.posX());
        if (req.posY() != null) seat.setPosY(req.posY());
        if (req.posZ() != null) seat.setPosZ(req.posZ());
        Seat saved = seatRepository.save(seat);
        broadcastForScreen(seat.getScreen().getId(), "SEAT_CONFIG_UPDATED");
        return saved;
    }

    @Transactional(readOnly = true)
    public List<Seat> getSeatsForScreen(Long screenId) {
        return seatRepository.findByScreenIdOrderByRowIndexAscSeatNumberAsc(screenId);
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> getAllBookings() {
        return bookingRepository.findAllDetailed().stream()
                .map(b -> mapper.toBookingResponse(b, paymentRepository.findByBookingId(b.getId()).orElse(null)))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<UserDto> listUsers() {
        return userRepository.findAll().stream().map(mapper::toUserDto).toList();
    }

    @Transactional
    public UserDto toggleUserActive(Long userId) {
        User u = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));
        u.setActive(!u.isActive());
        return mapper.toUserDto(userRepository.save(u));
    }

    @Transactional
    public QrVerifyResponse verifyTicket(QrVerifyRequest req, Long adminUserId) {
        String input = req.bookingReferenceOrPayload().trim();
        String ref = input;
        if (input.startsWith("CINEVERSE3D|")) {
            String[] parts = input.split("\\|");
            if (parts.length >= 2) {
                ref = parts[1];
            }
        }

        User admin = userRepository.findById(adminUserId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Admin user not found"));

        var opt = bookingRepository.findByBookingReferenceDetailed(ref);
        if (opt.isEmpty()) {
            return new QrVerifyResponse("INVALID", "No booking found for reference: " + ref,
                    ref, null, null, null, null, null, null, null);
        }

        Booking b = opt.get();
        if (b.getStatus() != BookingStatus.CONFIRMED) {
            return new QrVerifyResponse("INVALID", "Booking status is " + b.getStatus() + " (not confirmed).",
                    b.getBookingReference(), b.getShow().getMovie().getTitle(),
                    b.getShow().getScreen().getTheatre().getName(), b.getShow().getScreen().getName(),
                    b.getSeatSummary(), b.getUser().getFullName(),
                    b.getShow().getShowDate(), b.getShow().getStartTime());
        }

        if (b.isUsed()) {
            TicketVerification tv = new TicketVerification();
            tv.setBooking(b);
            tv.setVerifiedByAdmin(admin);
            tv.setStatus("ALREADY_USED");
            tv.setNotes(req.notes());
            ticketVerificationRepository.save(tv);

            return new QrVerifyResponse("ALREADY_USED", "Ticket was already checked in! Entry denied.",
                    b.getBookingReference(), b.getShow().getMovie().getTitle(),
                    b.getShow().getScreen().getTheatre().getName(), b.getShow().getScreen().getName(),
                    b.getSeatSummary(), b.getUser().getFullName(),
                    b.getShow().getShowDate(), b.getShow().getStartTime());
        }

        b.setUsed(true);
        bookingRepository.save(b);

        TicketVerification tv = new TicketVerification();
        tv.setBooking(b);
        tv.setVerifiedByAdmin(admin);
        tv.setStatus("VERIFIED");
        tv.setNotes(req.notes());
        ticketVerificationRepository.save(tv);

        return new QrVerifyResponse("VERIFIED", "Ticket verified! Guest checked in successfully.",
                b.getBookingReference(), b.getShow().getMovie().getTitle(),
                b.getShow().getScreen().getTheatre().getName(), b.getShow().getScreen().getName(),
                b.getSeatSummary(), b.getUser().getFullName(),
                b.getShow().getShowDate(), b.getShow().getStartTime());
    }

    private void broadcastForScreen(Long screenId, String event) {
        showRepository.findAll().stream()
                .filter(s -> s.getScreen().getId().equals(screenId))
                .forEach(s -> seatLockService.broadcastSeatUpdate(s.getId(), event));
    }
}
