package com.cineverse.controller;

import com.cineverse.dto.CinemaDtos.MovieDto;
import com.cineverse.entity.*;
import com.cineverse.exception.ApiException;
import com.cineverse.repository.*;
import com.cineverse.security.CineverseUserPrincipal;
import com.cineverse.service.DtoMapper;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.*;

@RestController
public class FeatureController {

    private final ConcessionItemRepository concessionItemRepository;
    private final CouponRepository couponRepository;
    private final WatchlistItemRepository watchlistItemRepository;
    private final WaitlistEntryRepository waitlistEntryRepository;
    private final MovieRepository movieRepository;
    private final ShowRepository showRepository;
    private final UserRepository userRepository;
    private final DtoMapper mapper;

    public FeatureController(ConcessionItemRepository concessionItemRepository,
                             CouponRepository couponRepository,
                             WatchlistItemRepository watchlistItemRepository,
                             WaitlistEntryRepository waitlistEntryRepository,
                             MovieRepository movieRepository,
                             ShowRepository showRepository,
                             UserRepository userRepository,
                             DtoMapper mapper) {
        this.concessionItemRepository = concessionItemRepository;
        this.couponRepository = couponRepository;
        this.watchlistItemRepository = watchlistItemRepository;
        this.waitlistEntryRepository = waitlistEntryRepository;
        this.movieRepository = movieRepository;
        this.showRepository = showRepository;
        this.userRepository = userRepository;
        this.mapper = mapper;
    }

    @GetMapping("/api/concessions")
    public ResponseEntity<List<ConcessionItem>> listConcessions() {
        return ResponseEntity.ok(concessionItemRepository.findByActiveTrueOrderByCategoryAscPriceAsc());
    }

    @GetMapping("/api/coupons/active")
    public ResponseEntity<List<Map<String, Object>>> listActiveCoupons() {
        LocalDate today = LocalDate.now();
        List<Map<String, Object>> out = couponRepository.findByActiveTrueOrderByCodeAsc().stream()
                .filter(c -> c.getExpiryDate() == null || !c.getExpiryDate().isBefore(today))
                .map(c -> Map.<String, Object>of(
                        "code", c.getCode(),
                        "description", c.getDescription() != null ? c.getDescription() : "",
                        "discountType", c.getDiscountType(),
                        "discountValue", c.getDiscountValue(),
                        "minOrderAmount", c.getMinOrderAmount() != null ? c.getMinOrderAmount() : BigDecimal.ZERO,
                        "maxDiscountAmount", c.getMaxDiscountAmount() != null ? c.getMaxDiscountAmount() : BigDecimal.ZERO
                )).toList();
        return ResponseEntity.ok(out);
    }

    @PostMapping("/api/coupons/validate")
    public ResponseEntity<Map<String, Object>> validateCoupon(@RequestBody Map<String, Object> body) {
        String code = String.valueOf(body.getOrDefault("code", "")).trim();
        BigDecimal orderAmount = new BigDecimal(String.valueOf(body.getOrDefault("orderAmount", "0")));
        Coupon coupon = couponRepository.findByCodeIgnoreCaseAndActiveTrue(code)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Coupon code not found or inactive."));
        if (coupon.getExpiryDate() != null && coupon.getExpiryDate().isBefore(LocalDate.now())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Coupon " + coupon.getCode() + " has expired.");
        }
        if (coupon.getMinOrderAmount() != null && orderAmount.compareTo(coupon.getMinOrderAmount()) < 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Minimum order ₹" + coupon.getMinOrderAmount() + " required.");
        }
        BigDecimal discount;
        if ("PERCENT".equalsIgnoreCase(coupon.getDiscountType())) {
            discount = orderAmount.multiply(coupon.getDiscountValue()).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
            if (coupon.getMaxDiscountAmount() != null && discount.compareTo(coupon.getMaxDiscountAmount()) > 0) {
                discount = coupon.getMaxDiscountAmount();
            }
        } else {
            discount = coupon.getDiscountValue();
        }
        discount = discount.min(orderAmount).setScale(2, RoundingMode.HALF_UP);
        return ResponseEntity.ok(Map.of(
                "code", coupon.getCode().toUpperCase(),
                "discountAmount", discount,
                "description", coupon.getDescription() != null ? coupon.getDescription() : ""
        ));
    }

    @GetMapping("/api/watchlist")
    @Transactional(readOnly = true)
    public ResponseEntity<List<MovieDto>> myWatchlist(@AuthenticationPrincipal CineverseUserPrincipal principal) {
        List<MovieDto> movies = watchlistItemRepository.findByUserIdWithMovie(principal.getId()).stream()
                .map(w -> mapper.toMovieDto(w.getMovie())).toList();
        return ResponseEntity.ok(movies);
    }

    @PostMapping("/api/watchlist/{movieId}")
    @Transactional
    public ResponseEntity<Map<String, Object>> toggleWatchlist(
            @PathVariable Long movieId,
            @AuthenticationPrincipal CineverseUserPrincipal principal) {
        Optional<WatchlistItem> existing = watchlistItemRepository.findByUserIdAndMovieId(principal.getId(), movieId);
        if (existing.isPresent()) {
            watchlistItemRepository.delete(existing.get());
            return ResponseEntity.ok(Map.of("saved", false, "message", "Removed from watchlist."));
        }
        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));
        Movie movie = movieRepository.findById(movieId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Movie not found"));
        WatchlistItem item = new WatchlistItem();
        item.setUser(user);
        item.setMovie(movie);
        watchlistItemRepository.save(item);
        return ResponseEntity.ok(Map.of("saved", true, "message", "Saved to your watchlist!"));
    }

    @PostMapping("/api/shows/{showId}/waitlist")
    @Transactional
    public ResponseEntity<Map<String, Object>> joinWaitlist(
            @PathVariable Long showId,
            @RequestBody(required = false) Map<String, Object> body,
            @AuthenticationPrincipal CineverseUserPrincipal principal) {
        int requestedSeats = 2;
        if (body != null && body.get("requestedSeats") != null) {
            requestedSeats = Math.max(1, Math.min(6, Integer.parseInt(String.valueOf(body.get("requestedSeats")))));
        }
        Optional<WaitlistEntry> existing = waitlistEntryRepository.findByShowIdAndUserId(showId, principal.getId());
        if (existing.isPresent()) {
            WaitlistEntry e = existing.get();
            e.setRequestedSeats(requestedSeats);
            e.setNotified(false);
            waitlistEntryRepository.save(e);
            return ResponseEntity.ok(Map.of("joined", true, "message", "Waitlist alert updated for " + requestedSeats + " seat(s)."));
        }
        Show show = showRepository.findById(showId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Show not found"));
        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));
        WaitlistEntry entry = new WaitlistEntry();
        entry.setShow(show);
        entry.setUser(user);
        entry.setRequestedSeats(requestedSeats);
        waitlistEntryRepository.save(entry);
        return ResponseEntity.ok(Map.of("joined", true, "message", "Added to waitlist! You'll be alerted when seats open."));
    }

    @GetMapping("/api/waitlist/my")
    @Transactional(readOnly = true)
    public ResponseEntity<List<Map<String, Object>>> myWaitlist(@AuthenticationPrincipal CineverseUserPrincipal principal) {
        List<Map<String, Object>> list = waitlistEntryRepository.findByUserIdDetailed(principal.getId()).stream()
                .map(w -> Map.<String, Object>of(
                        "showId", w.getShow().getId(),
                        "movieTitle", w.getShow().getMovie().getTitle(),
                        "theatreName", w.getShow().getScreen().getTheatre().getName(),
                        "showDate", w.getShow().getShowDate().toString(),
                        "startTime", w.getShow().getStartTime().toString(),
                        "requestedSeats", w.getRequestedSeats(),
                        "notified", w.isNotified()
                )).toList();
        return ResponseEntity.ok(list);
    }

    @GetMapping("/v3/api-docs")
    public ResponseEntity<Map<String, Object>> openApiSpec() {
        Map<String, Object> paths = new LinkedHashMap<>();
        paths.put("/api/config/public", Map.of("get", Map.of("summary", "Public runtime config (Maps key presence, TMDB status)", "tags", List.of("Public"))));
        paths.put("/api/cities", Map.of("get", Map.of("summary", "List supported cities worldwide", "tags", List.of("Public"))));
        paths.put("/api/movies", Map.of("get", Map.of("summary", "Search & filter movies by city, language, genre, rating, status", "tags", List.of("Movies"))));
        paths.put("/api/movies/{id}", Map.of("get", Map.of("summary", "Get movie details", "tags", List.of("Movies"))));
        paths.put("/api/movies/{id}/shows", Map.of("get", Map.of("summary", "List showtimes & live Crowd Comfort score", "tags", List.of("Shows"))));
        paths.put("/api/movies/{id}/reviews", Map.of("get", Map.of("summary", "List audience reviews", "tags", List.of("Reviews")), "post", Map.of("summary", "Submit verified review", "tags", List.of("Reviews"))));
        paths.put("/api/theatres", Map.of("get", Map.of("summary", "List theatres with GPS coordinates", "tags", List.of("Theatres"))));
        paths.put("/api/shows/{showId}/auditorium", Map.of("get", Map.of("summary", "Load full 3D seat layout with live availability", "tags", List.of("3D Auditorium"))));
        paths.put("/api/shows/{showId}/holds", Map.of("post", Map.of("summary", "Lock seats temporarily", "tags", List.of("Booking")), "delete", Map.of("summary", "Release user seat holds", "tags", List.of("Booking"))));
        paths.put("/api/shows/{showId}/recommendations", Map.of("post", Map.of("summary", "Smart Java seat scoring (Best View, Value, Group)", "tags", List.of("Recommendations"))));
        paths.put("/api/shows/{showId}/waitlist", Map.of("post", Map.of("summary", "Join waitlist for full showtime", "tags", List.of("Waitlist"))));
        paths.put("/api/concessions", Map.of("get", Map.of("summary", "List popcorn & beverage combos", "tags", List.of("Concessions"))));
        paths.put("/api/coupons/active", Map.of("get", Map.of("summary", "List active promo coupons", "tags", List.of("Coupons"))));
        paths.put("/api/coupons/validate", Map.of("post", Map.of("summary", "Validate promo code & compute discount", "tags", List.of("Coupons"))));
        paths.put("/api/watchlist", Map.of("get", Map.of("summary", "List saved watchlist movies", "tags", List.of("Watchlist"))));
        paths.put("/api/watchlist/{movieId}", Map.of("post", Map.of("summary", "Toggle movie in watchlist", "tags", List.of("Watchlist"))));
        paths.put("/api/bookings/confirm", Map.of("post", Map.of("summary", "Confirm booking with snacks, coupon, wallet/simulated payment & QR code", "tags", List.of("Booking"))));
        paths.put("/api/bookings/my", Map.of("get", Map.of("summary", "User booking history", "tags", List.of("Booking"))));
        paths.put("/api/bookings/{reference}/cancel", Map.of("post", Map.of("summary", "Cancel booking, free seats & refund to Cineverse Wallet", "tags", List.of("Booking"))));
        paths.put("/api/groups", Map.of("post", Map.of("summary", "Create invite-code group booking", "tags", List.of("Group Booking"))));
        paths.put("/api/groups/join/{code}", Map.of("post", Map.of("summary", "Join group booking via code", "tags", List.of("Group Booking"))));
        paths.put("/api/admin/analytics", Map.of("get", Map.of("summary", "Revenue by movie & theatre occupancy analytics", "tags", List.of("Admin"))));
        paths.put("/api/admin/holds", Map.of("get", Map.of("summary", "Monitor active temporary seat holds", "tags", List.of("Admin"))));
        paths.put("/api/admin/holds/{holdId}", Map.of("delete", Map.of("summary", "Force-release stuck seat hold", "tags", List.of("Admin"))));
        paths.put("/api/admin/bookings/export.csv", Map.of("get", Map.of("summary", "Export all bookings as CSV", "tags", List.of("Admin"))));
        paths.put("/api/admin/audit-logs", Map.of("get", Map.of("summary", "Recent admin & verification audit logs", "tags", List.of("Admin"))));
        paths.put("/api/admin/verify-ticket", Map.of("post", Map.of("summary", "Verify QR ticket payload & mark checked in", "tags", List.of("Admin"))));

        Map<String, Object> spec = new LinkedHashMap<>();
        spec.put("openapi", "3.0.3");
        spec.put("info", Map.of(
                "title", "CINEVERSE 3D REST API",
                "version", "2.0.0",
                "description", "Intelligent 3D Cinema Booking System — Spring Boot 3.3.5 + Java 21 + Three.js + STOMP WebSockets + ZXing QR"
        ));
        spec.put("paths", paths);
        return ResponseEntity.ok(spec);
    }
}
