package com.cineverse.service;

import com.cineverse.dto.AuthDtos.LoginRequest;
import com.cineverse.dto.AuthDtos.RegisterRequest;
import com.cineverse.dto.AuthDtos.UserDto;
import com.cineverse.entity.Role;
import com.cineverse.entity.User;
import com.cineverse.exception.ApiException;
import com.cineverse.repository.UserRepository;
import com.cineverse.security.CineverseUserPrincipal;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.UUID;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final DtoMapper mapper;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(6))
            .build();

    @Value("${cineverse.auth.google-client-id:}")
    private String googleClientId;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder,
                       AuthenticationManager authenticationManager, DtoMapper mapper) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
        this.mapper = mapper;
    }

    @Transactional
    public UserDto register(RegisterRequest req, HttpServletRequest httpRequest) {
        if (userRepository.existsByEmailIgnoreCase(req.email().trim())) {
            throw new ApiException(HttpStatus.CONFLICT, "An account with this email already exists.");
        }
        User user = new User();
        user.setFullName(req.fullName().trim());
        user.setEmail(req.email().trim().toLowerCase());
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setPhone(req.phone() != null ? req.phone().trim() : null);
        user.setRole(Role.CUSTOMER);
        user.setActive(true);
        user = userRepository.save(user);

        authenticateSession(req.email().trim().toLowerCase(), req.password(), httpRequest);
        return mapper.toUserDto(user);
    }

    public UserDto login(LoginRequest req, HttpServletRequest httpRequest) {
        try {
            Authentication auth = authenticateSession(req.email().trim().toLowerCase(), req.password(), httpRequest);
            CineverseUserPrincipal principal = (CineverseUserPrincipal) auth.getPrincipal();
            User user = userRepository.findById(principal.getId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));
            return mapper.toUserDto(user);
        } catch (BadCredentialsException ex) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password.");
        }
    }

    public UserDto getCurrentUser(CineverseUserPrincipal principal) {
        if (principal == null) {
            return null;
        }
        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));
        return mapper.toUserDto(user);
    }

    @Transactional
    public UserDto updateProfile(Long userId, String fullName, String phone) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));
        if (fullName != null && !fullName.isBlank()) {
            user.setFullName(fullName.trim());
        }
        user.setPhone(phone != null ? phone.trim() : null);
        return mapper.toUserDto(userRepository.save(user));
    }

    @Transactional
    public UserDto loginWithGoogle(String idToken, HttpServletRequest httpRequest) {
        if (googleClientId == null || googleClientId.isBlank()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Google Login is not configured yet. Set GOOGLE_CLIENT_ID environment variable to enable it.");
        }
        if (idToken == null || idToken.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Missing Google ID token.");
        }
        try {
            String encoded = URLEncoder.encode(idToken.trim(), StandardCharsets.UTF_8);
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create("https://oauth2.googleapis.com/tokeninfo?id_token=" + encoded))
                    .timeout(Duration.ofSeconds(8))
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() != 200) {
                throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid or expired Google credential.");
            }
            JsonNode claims = objectMapper.readTree(resp.body());
            String aud = claims.path("aud").asText("");
            String email = claims.path("email").asText("").trim().toLowerCase();
            boolean emailVerified = "true".equalsIgnoreCase(claims.path("email_verified").asText("false"));
            String name = claims.path("name").asText("").trim();

            if (!googleClientId.trim().equals(aud)) {
                throw new ApiException(HttpStatus.UNAUTHORIZED, "Google token audience mismatch.");
            }
            if (email.isBlank() || !emailVerified) {
                throw new ApiException(HttpStatus.UNAUTHORIZED, "Google account email is not verified.");
            }

            User user = userRepository.findByEmailIgnoreCase(email).orElseGet(() -> {
                User created = new User();
                created.setEmail(email);
                created.setFullName(name.isBlank() ? email.split("@")[0] : name);
                created.setPasswordHash(passwordEncoder.encode("GOOGLE-OAUTH-" + UUID.randomUUID()));
                created.setRole(Role.CUSTOMER);
                created.setActive(true);
                return userRepository.save(created);
            });

            if (!user.isActive()) {
                throw new ApiException(HttpStatus.FORBIDDEN, "This account has been disabled.");
            }

            CineverseUserPrincipal principal = new CineverseUserPrincipal(
                    user.getId(), user.getEmail(), user.getPasswordHash(), user.getFullName(),
                    user.getRole(), user.isActive(),
                    List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole().name()))
            );
            Authentication auth = new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities());
            SecurityContext context = SecurityContextHolder.createEmptyContext();
            context.setAuthentication(auth);
            SecurityContextHolder.setContext(context);
            HttpSession session = httpRequest.getSession(true);
            session.setAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY, context);

            return mapper.toUserDto(user);
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Could not verify Google token right now.");
        }
    }

    private Authentication authenticateSession(String email, String rawPassword, HttpServletRequest httpRequest) {
        Authentication auth = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(email, rawPassword)
        );
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(auth);
        SecurityContextHolder.setContext(context);
        HttpSession session = httpRequest.getSession(true);
        session.setAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY, context);
        return auth;
    }
}
