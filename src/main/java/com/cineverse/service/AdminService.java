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
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.*;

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
    private final SeatHoldRepository seatHoldRepository;
    private final AuditLogRepository auditLogRepository;
    private final CouponRepository couponRepository;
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
                        SeatHoldRepository seatHoldRepository,
                        AuditLogRepository auditLogRepository,
                        CouponRepository couponRepository,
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
        this.seatHoldRepository = seatHoldRepository;
        this.auditLogRepository = auditLogRepository;
        this.couponRepository = couponRepository;
        this.movieAndShowService = movieAndShowService;
        this.seatLockService = seatLockService;
        this.mapper = mapper;
    }

    public void recordAudit(String actorEmail, String action, String details) {
        AuditLog log = new AuditLog();
        log.setActorEmail(actorEmail != null ? actorEmail : "system");
        log.setAction(action);
        log.setDetails(details != null && details.length() > 490 ? details.substring(0, 490) : details);
        auditLogRepository.save(log);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getAnalytics() {
        List<Booking> confirmed = bookingRepository.findAllDetailed().stream()
                .filter(b -> b.getStatus() == BookingStatus.CONFIRMED).toList();
        Map<String, BigDecimal> revenueByMovie = new LinkedHashMap<>();
        Map<String, Integer> bookingsByTheatre = new LinkedHashMap<>();
        for (Booking b : confirmed) {
            String movie = b.getShow().getMovie().getTitle();
            revenueByMovie.merge(movie, b.getTotalAmount(), BigDecimal::add);
            String theatre = b.getShow().getScreen().getTheatre().getName();
            bookingsByTheatre.merge(theatre, 1, Integer::sum);
        }
        return Map.of(
                "revenueByMovie", revenueByMovie.entrySet().stream()
                        .sorted((a, b) -> b.getValue().compareTo(a.getValue()))
                        .limit(8)
                        .map(e -> Map.of("label", e.getKey(), "value", e.getValue())).toList(),
                "bookingsByTheatre", bookingsByTheatre.entrySet().stream()
                        .sorted((a, b) -> b.getValue().compareTo(a.getValue()))
                        .limit(8)
                        .map(e -> Map.of("label", e.getKey(), "value", e.getValue())).toList()
        );
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listActiveHolds() {
        return seatHoldRepository.findAllActiveDetailed(Instant.now()).stream()
                .map(h -> Map.<String, Object>of(
                        "id", h.getId(),
                        "showId", h.getShow().getId(),
                        "movieTitle", h.getShow().getMovie().getTitle(),
                        "seatCode", h.getSeat().getSeatCode(),
                        "userEmail", h.getUser().getEmail(),
                        "expiresAt", h.getExpiresAt().toString()
                )).toList();
    }

    @Transactional
    public void forceReleaseHold(Long holdId, String adminEmail) {
        SeatHold hold = seatHoldRepository.findById(holdId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Seat hold not found"));
        Long showId = hold.getShow().getId();
        String desc = hold.getSeat().getSeatCode() + " (show #" + showId + ", user " + hold.getUser().getEmail() + ")";
        seatHoldRepository.delete(hold);
        recordAudit(adminEmail, "FORCE_RELEASE_HOLD", "Released seat hold " + desc);
        seatLockService.broadcastSeatUpdate(showId, "HOLD_FORCE_RELEASED");
    }

    @Transactional(readOnly = true)
    public List<AuditLog> getAuditLogs() {
        return auditLogRepository.findTop100ByOrderByCreatedAtDesc();
    }

    @Transactional(readOnly = true)
    public String exportBookingsCsv() {
        StringBuilder sb = new StringBuilder();
        sb.append("BookingRef,Movie,Theatre,City,ShowDate,StartTime,Seats,Snacks,Coupon,Discount,TotalAmount,Status,CheckedIn\n");
        for (Booking b : bookingRepository.findAllDetailed()) {
            sb.append(csv(b.getBookingReference())).append(',')
              .append(csv(b.getShow().getMovie().getTitle())).append(',')
              .append(csv(b.getShow().getScreen().getTheatre().getName())).append(',')
              .append(csv(b.getShow().getScreen().getTheatre().getCity())).append(',')
              .append(b.getShow().getShowDate()).append(',')
              .append(b.getShow().getStartTime()).append(',')
              .append(csv(b.getSeatSummary())).append(',')
              .append(csv(b.getSnackSummary())).append(',')
              .append(csv(b.getCouponCode())).append(',')
              .append(b.getDiscountAmount()).append(',')
              .append(b.getTotalAmount()).append(',')
              .append(b.getStatus()).append(',')
              .append(b.isUsed()).append('\n');
        }
        return sb.toString();
    }

    private String csv(String s) {
        if (s == null) return "";
        return "\"" + s.replace("\"", "\"\"") + "\"";
    }

    @Transactional(readOnly = true)
    public List<Coupon> listCoupons() {
        return couponRepository.findAll();
    }

    @Transactional
    public Coupon saveCoupon(Map<String, Object> body, String adminEmail) {
        String code = String.valueOf(body.getOrDefault("code", "")).trim().toUpperCase();
        if (code.length() < 3) throw new ApiException(HttpStatus.BAD_REQUEST, "Coupon code must be at least 3 chars.");
        Coupon c = couponRepository.findByCodeIgnoreCaseAndActiveTrue(code).orElse(new Coupon());
        c.setCode(code);
        c.setDescription(String.valueOf(body.getOrDefault("description", "")));
        c.setDiscountType(String.valueOf(body.getOrDefault("discountType", "FLAT")).toUpperCase());
        c.setDiscountValue(new BigDecimal(String.valueOf(body.getOrDefault("discountValue", "50"))));
        c.setMinOrderAmount(new BigDecimal(String.valueOf(body.getOrDefault("minOrderAmount", "0"))));
        c.setMaxDiscountAmount(new BigDecimal(String.valueOf(body.getOrDefault("maxDiscountAmount", "200"))));
        c.setExpiryDate(LocalDate.now().plusYears(1));
        c.setActive(true);
        Coupon saved = couponRepository.save(c);
        recordAudit(adminEmail, "COUPON_SAVED", "Saved coupon " + saved.getCode());
        return saved;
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
        double seatSpacing = Math.min(screen.getSeatSpacingMeters(), 0.72); // authentic tight bolted cinema rows
        double rowSpacing = screen.getRowSpacingMeters();
        double screenDist = screen.getScreenDistanceMeters();
        double wingAisleGap = 1.15; // twin stepped stair aisles dividing Left Wing | Center | Right Wing

        List<Seat> seats = new ArrayList<>(rows * cols);
        for (int r = 0; r < rows; r++) {
            boolean isBalcony = rows >= 8 && r >= rows - 2;
            String rowLabel = isBalcony
                    ? (r == rows - 2 ? "BA" : "BB")
                    : String.valueOf((char) ('A' + r));
            double ratio = (double) r / Math.max(1, rows - 1);
            SeatCategory category;
            BigDecimal price;
            if (isBalcony || ratio >= 0.82) {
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

            // Tiered stadium riser + elevated upper Balcony mezzanine tier
            double posY = isBalcony ? (0.35 + (r * 0.34) + 2.4) : (0.28 + (r * 0.34));
            double posZ = isBalcony ? (screenDist + (r * rowSpacing) + 1.8) : (screenDist + (r * rowSpacing));

            int leftEnd = cols >= 10 ? Math.max(2, cols / 4) : 0;
            int rightStart = cols >= 10 ? (cols - leftEnd + 1) : (cols + 1);

            for (int c = 1; c <= cols; c++) {
                double half = (cols + 1) / 2.0;
                double offsetFromCenter = c - half;
                double posX = offsetFromCenter * seatSpacing;
                if (cols >= 10) {
                    if (c <= leftEnd) posX -= wingAisleGap;
                    else if (c >= rightStart) posX += wingAisleGap;
                } else if (cols >= 6) {
                    posX += (c <= cols / 2) ? -(wingAisleGap * 0.5) : (wingAisleGap * 0.5);
                }

                Seat seat = new Seat();
                seat.setScreen(screen);
                seat.setRowLabel(rowLabel);
                seat.setRowIndex(r);
                seat.setSeatNumber(c);
                seat.setSeatCode(isBalcony ? (rowLabel + "-" + c) : (rowLabel + c));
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
        recordAudit(admin.getEmail(), "TICKET_VERIFIED", "Checked in " + b.getBookingReference() + " (" + b.getSeatSummary() + ")");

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
