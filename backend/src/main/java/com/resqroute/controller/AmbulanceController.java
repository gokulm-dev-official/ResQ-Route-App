package com.resqroute.controller;

import com.resqroute.dto.JourneyRequest;
import com.resqroute.dto.JourneyResponse;
import com.resqroute.dto.LocationUpdate;
import com.resqroute.entity.User;
import com.resqroute.exception.ResourceNotFoundException;
import com.resqroute.repository.UserRepository;
import com.resqroute.service.AlertService;
import com.resqroute.service.JourneyService;
import com.resqroute.service.LocationService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * Ambulance controller — journey management and location updates.
 * All endpoints require AMBULANCE role (enforced by SecurityConfig).
 *
 * Location updates trigger the alert engine to check for nearby vehicles.
 */
@RestController
@RequestMapping("/api/ambulance")
public class AmbulanceController {

    private final JourneyService journeyService;
    private final LocationService locationService;
    private final AlertService alertService;
    private final UserRepository userRepository;

    public AmbulanceController(JourneyService journeyService,
                               LocationService locationService,
                               AlertService alertService,
                               UserRepository userRepository) {
        this.journeyService = journeyService;
        this.locationService = locationService;
        this.alertService = alertService;
        this.userRepository = userRepository;
    }

    /**
     * POST /api/ambulance/journey — Create a new journey with destination and route data.
     */
    @PostMapping("/journey")
    public ResponseEntity<JourneyResponse> createJourney(
            Authentication authentication,
            @Valid @RequestBody JourneyRequest request) {
        String email = authentication.getName();
        JourneyResponse response = journeyService.createJourney(email, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    /**
     * POST /api/ambulance/journey/start — Start the pending journey.
     */
    @PostMapping("/journey/start")
    public ResponseEntity<JourneyResponse> startJourney(
            Authentication authentication,
            @RequestBody(required = false) Map<String, Object> requestBody) {
        String email = authentication.getName();
        Integer alertDistance = null;
        if (requestBody != null && requestBody.containsKey("alertDistanceMeters")) {
            Object val = requestBody.get("alertDistanceMeters");
            if (val instanceof Number) {
                alertDistance = ((Number) val).intValue();
            }
        }
        JourneyResponse response = journeyService.startJourney(email, alertDistance);
        return ResponseEntity.ok(response);
    }

    /**
     * POST /api/ambulance/journey/stop — Stop the active journey + clear all alerts.
     */
    @PostMapping("/journey/stop")
    public ResponseEntity<JourneyResponse> stopJourney(Authentication authentication) {
        String email = authentication.getName();
        JourneyResponse response = journeyService.stopJourney(email);

        // Clear all active alerts for this ambulance
        User ambulance = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User", "email", email));
        alertService.clearAllAlertsForAmbulance(ambulance);

        return ResponseEntity.ok(response);
    }

    /**
     * GET /api/ambulance/journey/current — Get the current journey (active or pending).
     */
    @GetMapping("/journey/current")
    public ResponseEntity<?> getCurrentJourney(Authentication authentication) {
        String email = authentication.getName();
        JourneyResponse response = journeyService.getCurrentJourney(email);
        if (response == null) {
            return ResponseEntity.ok(Map.of("message", "No active journey"));
        }
        return ResponseEntity.ok(response);
    }

    /**
     * POST /api/ambulance/location — Update GPS + trigger alert engine.
     *
     * This is the critical endpoint: each location update triggers the danger
     * alert algorithm to check for vehicles ahead on the route within ~2km.
     */
    @PostMapping("/location")
    public ResponseEntity<Map<String, Object>> updateLocation(
            Authentication authentication,
            @Valid @RequestBody LocationUpdate update) {
        String email = authentication.getName();
        Map<String, Object> response = locationService.updateLocation(email, update);

        // Trigger alert processing (broadcasts location + checks vehicles)
        User ambulance = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User", "email", email));
        alertService.processAmbulanceLocationUpdate(
                ambulance, update.getLatitude(), update.getLongitude());

        return ResponseEntity.ok(response);
    }
}
