package com.resqroute.service;

import com.resqroute.dto.AuthResponse;
import com.resqroute.dto.LoginRequest;
import com.resqroute.dto.RegisterRequest;
import com.resqroute.entity.Role;
import com.resqroute.entity.User;
import com.resqroute.repository.UserRepository;
import com.resqroute.security.JwtTokenProvider;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

/**
 * Authentication service — handles user registration and login.
 *
 * Registration:
 *   - Validates password confirmation match
 *   - Checks for duplicate email
 *   - Validates role value
 *   - Hashes password with BCrypt
 *   - Saves user and returns JWT
 *
 * Login:
 *   - Authenticates via Spring Security's AuthenticationManager
 *   - Returns JWT on success
 *   - Generic "Invalid email or password" on failure (never reveals if email exists)
 */
@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtTokenProvider tokenProvider;

    public AuthService(UserRepository userRepository,
                       PasswordEncoder passwordEncoder,
                       AuthenticationManager authenticationManager,
                       JwtTokenProvider tokenProvider) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
        this.tokenProvider = tokenProvider;
    }

    /**
     * Register a new user (Ambulance or Vehicle).
     */
    public AuthResponse register(RegisterRequest request) {
        // Validate passwords match
        if (!request.getPassword().equals(request.getConfirmPassword())) {
            throw new IllegalArgumentException("Passwords do not match");
        }

        // Check for duplicate email
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new IllegalArgumentException("An account with this email already exists");
        }

        // Validate and parse role
        Role role;
        try {
            role = Role.valueOf(request.getRole().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Invalid role. Must be AMBULANCE or VEHICLE");
        }

        // Create user with BCrypt-hashed password
        User user = new User(
                request.getName().trim(),
                request.getEmail().trim().toLowerCase(),
                passwordEncoder.encode(request.getPassword()),
                request.getPhone().trim(),
                role,
                request.getVehicleNumber().trim().toUpperCase()
        );

        User savedUser = userRepository.save(user);

        // Generate JWT token
        String token = tokenProvider.generateTokenFromEmail(savedUser.getEmail());

        return new AuthResponse(
                token,
                savedUser.getId(),
                savedUser.getName(),
                savedUser.getEmail(),
                savedUser.getRole().name(),
                savedUser.getVehicleNumber()
        );
    }

    /**
     * Authenticate a user and return a JWT token.
     */
    public AuthResponse login(LoginRequest request) {
        try {
            Authentication authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(
                            request.getEmail().trim().toLowerCase(),
                            request.getPassword()
                    )
            );

            String token = tokenProvider.generateToken(authentication);

            User user = userRepository.findByEmail(request.getEmail().trim().toLowerCase())
                    .orElseThrow(() -> new BadCredentialsException("Invalid email or password"));

            return new AuthResponse(
                    token,
                    user.getId(),
                    user.getName(),
                    user.getEmail(),
                    user.getRole().name(),
                    user.getVehicleNumber()
            );
        } catch (BadCredentialsException e) {
            // Re-throw with generic message — never reveal if email exists
            throw new BadCredentialsException("Invalid email or password");
        }
    }
}
