package com.cineverse.controller;

import com.cineverse.dto.AuthDtos.LoginRequest;
import com.cineverse.dto.AuthDtos.RegisterRequest;
import com.cineverse.dto.AuthDtos.UserDto;
import com.cineverse.security.CineverseUserPrincipal;
import com.cineverse.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    public ResponseEntity<UserDto> register(@Valid @RequestBody RegisterRequest req, HttpServletRequest request) {
        return ResponseEntity.ok(authService.register(req, request));
    }

    @PostMapping("/login")
    public ResponseEntity<UserDto> login(@Valid @RequestBody LoginRequest req, HttpServletRequest request) {
        return ResponseEntity.ok(authService.login(req, request));
    }

    @PostMapping("/google")
    public ResponseEntity<UserDto> googleLogin(@RequestBody Map<String, String> body, HttpServletRequest request) {
        return ResponseEntity.ok(authService.loginWithGoogle(body.get("credential"), request));
    }

    @PostMapping("/logout")
    public ResponseEntity<Map<String, String>> logout(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
        SecurityContextHolder.clearContext();
        return ResponseEntity.ok(Map.of("message", "Logged out successfully"));
    }

    @GetMapping("/me")
    public ResponseEntity<UserDto> me(@AuthenticationPrincipal CineverseUserPrincipal principal) {
        UserDto dto = authService.getCurrentUser(principal);
        if (dto == null) {
            return ResponseEntity.noContent().build();
        }
        return ResponseEntity.ok(dto);
    }

    @PutMapping("/profile")
    public ResponseEntity<UserDto> updateProfile(@AuthenticationPrincipal CineverseUserPrincipal principal,
                                                 @RequestBody Map<String, String> body) {
        if (principal == null) {
            return ResponseEntity.status(401).build();
        }
        return ResponseEntity.ok(authService.updateProfile(
                principal.getId(),
                body.get("fullName"),
                body.get("phone")
        ));
    }
}
