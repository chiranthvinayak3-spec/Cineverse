package com.cineverse.service;

import com.cineverse.dto.AuthDtos.LoginRequest;
import com.cineverse.dto.AuthDtos.RegisterRequest;
import com.cineverse.dto.AuthDtos.UserDto;
import com.cineverse.entity.Role;
import com.cineverse.entity.User;
import com.cineverse.exception.ApiException;
import com.cineverse.repository.UserRepository;
import com.cineverse.security.CineverseUserPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final DtoMapper mapper;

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
