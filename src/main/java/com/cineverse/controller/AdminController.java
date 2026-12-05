package com.cineverse.controller;

import com.cineverse.dto.AdminDtos.*;
import com.cineverse.dto.AuthDtos.UserDto;
import com.cineverse.dto.BookingDtos.BookingResponse;
import com.cineverse.dto.CinemaDtos.MovieDto;
import com.cineverse.dto.CinemaDtos.ShowSummaryDto;
import com.cineverse.entity.Screen;
import com.cineverse.entity.Seat;
import com.cineverse.entity.Theatre;
import com.cineverse.security.CineverseUserPrincipal;
import com.cineverse.service.AdminService;
import com.cineverse.service.IndianMovieSyncService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final AdminService adminService;
    private final IndianMovieSyncService indianMovieSyncService;

    public AdminController(AdminService adminService, IndianMovieSyncService indianMovieSyncService) {
        this.adminService = adminService;
        this.indianMovieSyncService = indianMovieSyncService;
    }

    @PostMapping("/movies/sync-india")
    public ResponseEntity<Map<String, Object>> syncIndianMovies() {
        return ResponseEntity.ok(indianMovieSyncService.syncLatestIndianMovies());
    }

    @GetMapping("/stats")
    public ResponseEntity<AdminStatsDto> stats() {
        return ResponseEntity.ok(adminService.getDashboardStats());
    }

    @PostMapping("/movies")
    public ResponseEntity<MovieDto> createMovie(@Valid @RequestBody MovieRequest req) {
        return ResponseEntity.ok(adminService.createMovie(req));
    }

    @PutMapping("/movies/{id}")
    public ResponseEntity<MovieDto> updateMovie(@PathVariable Long id, @Valid @RequestBody MovieRequest req) {
        return ResponseEntity.ok(adminService.updateMovie(id, req));
    }

    @DeleteMapping("/movies/{id}")
    public ResponseEntity<Map<String, String>> deleteMovie(@PathVariable Long id) {
        adminService.deleteMovie(id);
        return ResponseEntity.ok(Map.of("message", "Movie deleted"));
    }

    @PostMapping("/theatres")
    public ResponseEntity<Theatre> createTheatre(@Valid @RequestBody TheatreRequest req) {
        return ResponseEntity.ok(adminService.createTheatre(req));
    }

    @PostMapping("/screens")
    public ResponseEntity<Screen> createScreen(@Valid @RequestBody ScreenRequest req) {
        return ResponseEntity.ok(adminService.createScreenWithSeats(req));
    }

    @GetMapping("/screens/{screenId}/seats")
    public ResponseEntity<List<Seat>> getScreenSeats(@PathVariable Long screenId) {
        return ResponseEntity.ok(adminService.getSeatsForScreen(screenId));
    }

    @PutMapping("/seats/{seatId}/block")
    public ResponseEntity<Seat> toggleSeatBlock(@PathVariable Long seatId, @Valid @RequestBody SeatBlockRequest req) {
        return ResponseEntity.ok(adminService.toggleSeatBlock(seatId, req));
    }

    @PutMapping("/seats/{seatId}/config")
    public ResponseEntity<Seat> updateSeatConfig(@PathVariable Long seatId, @Valid @RequestBody SeatConfigRequest req) {
        return ResponseEntity.ok(adminService.updateSeatConfig(seatId, req));
    }

    @GetMapping("/shows")
    public ResponseEntity<List<ShowSummaryDto>> listAllShows() {
        return ResponseEntity.ok(adminService.listAllShows());
    }

    @PostMapping("/shows")
    public ResponseEntity<ShowSummaryDto> createShow(@Valid @RequestBody ShowRequest req) {
        return ResponseEntity.ok(adminService.createShow(req));
    }

    @GetMapping("/bookings")
    public ResponseEntity<List<BookingResponse>> listBookings() {
        return ResponseEntity.ok(adminService.getAllBookings());
    }

    @GetMapping("/users")
    public ResponseEntity<List<UserDto>> listUsers() {
        return ResponseEntity.ok(adminService.listUsers());
    }

    @PutMapping("/users/{id}/toggle-active")
    public ResponseEntity<UserDto> toggleUserActive(@PathVariable Long id) {
        return ResponseEntity.ok(adminService.toggleUserActive(id));
    }

    @PostMapping("/verify-ticket")
    public ResponseEntity<QrVerifyResponse> verifyTicket(
            @Valid @RequestBody QrVerifyRequest req,
            @AuthenticationPrincipal CineverseUserPrincipal principal) {
        return ResponseEntity.ok(adminService.verifyTicket(req, principal.getId()));
    }
}
