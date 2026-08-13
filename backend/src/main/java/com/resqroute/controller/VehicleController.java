package com.resqroute.controller;

import com.resqroute.dto.AlertResponse;
import com.resqroute.dto.LocationUpdate;
import com.resqroute.entity.User;
import com.resqroute.exception.ResourceNotFoundException;
import com.resqroute.repository.UserRepository;
import com.resqroute.service.AlertService;
import com.resqroute.service.LocationService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * Vehicle controller — location updates and alert retrieval.
 * All endpoints require VEHICLE role (enforced by SecurityConfig).
 */
@RestController
@RequestMapping("/api/vehicle")
public class VehicleController {

    private final LocationService locationService;
    private final AlertService alertService;
    private final UserRepository userRepository;

    public VehicleController(LocationService locationService,
                             AlertService alertService,
                             UserRepository userRepository) {
        this.locationService = locationService;
        this.alertService = alertService;
        this.userRepository = userRepository;
    }

    /**
     * POST /api/vehicle/location — Update the vehicle's GPS location.
     */
    @PostMapping("/location")
    public ResponseEntity<Map<String, Object>> updateLocation(
            Authentication authentication,
            @Valid @RequestBody LocationUpdate update) {
        String email = authentication.getName();
        Map<String, Object> response = locationService.updateLocation(email, update);
        return ResponseEntity.ok(response);
    }

    /**
     * GET /api/vehicle/alerts — Get active alerts for this vehicle.
     */
    @GetMapping("/alerts")
    public ResponseEntity<List<AlertResponse>> getAlerts(Authentication authentication) {
        String email = authentication.getName();
        User vehicle = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User", "email", email));
        List<AlertResponse> alerts = alertService.getActiveAlertsForVehicle(vehicle);
        return ResponseEntity.ok(alerts);
    }
}
