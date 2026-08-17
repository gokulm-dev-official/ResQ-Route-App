package com.resqroute.service;

import com.resqroute.dto.AlertResponse;
import com.resqroute.entity.*;
import com.resqroute.repository.*;
import com.resqroute.util.GeoUtils;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * AlertService — the core danger alert engine.
 *
 * Algorithm (Section 9.14–9.18):
 * 1. Ambulance updates GPS → this service is triggered
 * 2. Find the ambulance's active journey + route
 * 3. Get all VEHICLE users with recent locations
 * 4. For each vehicle:
 *    a. Compute Haversine distance
 *    b. If > ALERT_DISTANCE → clear any existing alert
 *    c. Check if vehicle is AHEAD on the route (directional, not simple radius)
 *    d. If ahead AND within ALERT_DISTANCE → send/update danger alert via WebSocket
 *    e. If previously alerted but now behind or out of range → clear alert
 */
@Service
public class AlertService {

    private static final Logger logger = LoggerFactory.getLogger(AlertService.class);
    private static final double ALERT_DISTANCE = 2000.0; // meters (1-2 km zone)
    private static final double DIRECTION_TOLERANCE = 90.0; // degrees

    private final UserRepository userRepository;
    private final JourneyRepository journeyRepository;
    private final LocationRepository locationRepository;
    private final AlertRepository alertRepository;
    private final SimpMessagingTemplate messagingTemplate;

    public AlertService(
            UserRepository userRepository,
            JourneyRepository journeyRepository,
            LocationRepository locationRepository,
            AlertRepository alertRepository,
            SimpMessagingTemplate messagingTemplate) {
        this.userRepository = userRepository;
        this.journeyRepository = journeyRepository;
        this.locationRepository = locationRepository;
        this.alertRepository = alertRepository;
        this.messagingTemplate = messagingTemplate;
    }

    /**
     * Process an ambulance location update:
     * 1. Broadcast location to /topic/ambulance/{id}
     * 2. Check for vehicles ahead within the alert zone
     * 3. Send/update/clear alerts via WebSocket
     */
    public void processAmbulanceLocationUpdate(User ambulance, double lat, double lon) {
        // 1. Broadcast ambulance location to all subscribers
        Map<String, Object> locationPayload = Map.of(
                "ambulanceId", ambulance.getId(),
                "ambulanceNumber", ambulance.getVehicleNumber(),
                "latitude", lat,
                "longitude", lon,
                "timestamp", System.currentTimeMillis()
        );
        messagingTemplate.convertAndSend(
                "/topic/ambulance/" + ambulance.getId(), locationPayload);

        // 2. Find active journey with route
        Journey activeJourney = journeyRepository
                .findByAmbulanceAndStatus(ambulance, JourneyStatus.ACTIVE)
                .orElse(null);

        if (activeJourney == null || activeJourney.getRouteData() == null) {
            return; // No active journey, no alerts to process
        }

        // Parse route data
        double[][] routeCoords;
        try {
            routeCoords = GeoUtils.parseRouteData(activeJourney.getRouteData());
        } catch (Exception e) {
            logger.error("Failed to parse route data for journey {}: {}", activeJourney.getId(), e.getMessage());
            return;
        }

        if (routeCoords.length < 2) return;

        // 3. Get all vehicle users
        List<User> vehicles = userRepository.findByRole(Role.VEHICLE);

        // Get existing active alerts for this ambulance
        List<Alert> existingAlerts = alertRepository
                .findByAmbulanceAndAlertStatus(ambulance, "ACTIVE");

        // Dynamic alert radius configured for this journey (1000m - 5000m)
        double alertDistance = (activeJourney.getAlertDistanceMeters() != null)
                ? activeJourney.getAlertDistanceMeters().doubleValue()
                : ALERT_DISTANCE;

        for (User vehicle : vehicles) {
            // Get the vehicle's latest location
            Location vehicleLocation = locationRepository
                    .findFirstByUserOrderByTimestampDesc(vehicle)
                    .orElse(null);

            if (vehicleLocation == null) continue;

            double straightLineDist = GeoUtils.haversineDistance(
                    lat, lon,
                    vehicleLocation.getLatitude(), vehicleLocation.getLongitude()
            );

            // Fast pre-filter: skip vehicles > 2.5x alert distance straight-line away
            if (straightLineDist > alertDistance * 2.5) continue;

            // Compute along-route distance (cumulative distance along polyline vertices)
            // Checks lateral tolerance (max 50m from route) and forward position
            double alongRouteDistance = GeoUtils.calculateAlongRouteDistance(
                    lat, lon,
                    vehicleLocation.getLatitude(), vehicleLocation.getLongitude(),
                    routeCoords, 50.0 // 50m lateral snapping tolerance
            );

            // Compute vehicle's heading if recent previous location exists
            Double vehicleHeading = null;
            List<Location> recentLocations = locationRepository.findTop2ByUserOrderByTimestampDesc(vehicle);
            if (recentLocations.size() >= 2) {
                Location latest = recentLocations.get(0);
                Location prev = recentLocations.get(1);
                double d = GeoUtils.haversineDistance(prev.getLatitude(), prev.getLongitude(), latest.getLatitude(), latest.getLongitude());
                if (d > 3.0) { // minimum movement threshold for valid heading
                    vehicleHeading = GeoUtils.calculateBearing(prev.getLatitude(), prev.getLongitude(), latest.getLatitude(), latest.getLongitude());
                }
            }

            // Check divided-road opposite-carriageway heading check
            boolean isAhead = GeoUtils.isVehicleAhead(
                    lat, lon,
                    vehicleLocation.getLatitude(), vehicleLocation.getLongitude(),
                    vehicleHeading,
                    routeCoords, DIRECTION_TOLERANCE
            );

            // Vehicle qualifies ONLY if it is on the route, ahead, and along-route distance <= alertDistance
            boolean shouldAlert = alongRouteDistance > 0 && alongRouteDistance <= alertDistance && isAhead;
            double distance = (alongRouteDistance > 0) ? alongRouteDistance : straightLineDist;

            // Find existing alert for this ambulance-vehicle pair
            Alert existingAlert = existingAlerts.stream()
                    .filter(a -> a.getVehicle().getId().equals(vehicle.getId()))
                    .findFirst()
                    .orElse(null);

            if (shouldAlert) {
                if (existingAlert != null) {
                    // Update distance on existing alert
                    existingAlert.setDistance(distance);
                    alertRepository.save(existingAlert);
                } else {
                    // Create new alert
                    existingAlert = new Alert(ambulance, vehicle, distance);
                    alertRepository.save(existingAlert);
                }

                // Send alert to vehicle via WebSocket
                AlertResponse alertResponse = buildAlertResponse(
                        existingAlert, ambulance, lat, lon, distance, "ACTIVE"
                );
                messagingTemplate.convertAndSend(
                        "/topic/alerts/" + vehicle.getId(), alertResponse);

            } else if (existingAlert != null) {
                // Clear the alert — vehicle is no longer ahead or out of range
                existingAlert.setAlertStatus("CLEARED");
                existingAlert.setDistance(distance);
                alertRepository.save(existingAlert);

                // Notify vehicle that alert is cleared
                AlertResponse clearedResponse = buildAlertResponse(
                        existingAlert, ambulance, lat, lon, distance, "CLEARED"
                );
                messagingTemplate.convertAndSend(
                        "/topic/alerts/" + vehicle.getId(), clearedResponse);
            }
        }
    }

    /**
     * Clear all active alerts for an ambulance (called when journey stops).
     */
    public void clearAllAlertsForAmbulance(User ambulance) {
        List<Alert> activeAlerts = alertRepository
                .findByAmbulanceAndAlertStatus(ambulance, "ACTIVE");

        for (Alert alert : activeAlerts) {
            alert.setAlertStatus("CLEARED");
            alertRepository.save(alert);

            AlertResponse clearedResponse = new AlertResponse();
            clearedResponse.setAlertId(alert.getId());
            clearedResponse.setAmbulanceId(ambulance.getId());
            clearedResponse.setAlertStatus("CLEARED");
            clearedResponse.setMessage("Ambulance journey has ended");

            messagingTemplate.convertAndSend(
                    "/topic/alerts/" + alert.getVehicle().getId(), clearedResponse);
        }
    }

    /**
     * Get active alerts for a vehicle (REST endpoint).
     */
    public List<AlertResponse> getActiveAlertsForVehicle(User vehicle) {
        List<Alert> alerts = alertRepository.findByVehicleAndAlertStatus(vehicle, "ACTIVE");

        return alerts.stream().map(alert -> {
            User ambulance = alert.getAmbulance();
            Location ambLocation = locationRepository
                    .findFirstByUserOrderByTimestampDesc(ambulance)
                    .orElse(null);

            double ambLat = ambLocation != null ? ambLocation.getLatitude() : 0;
            double ambLon = ambLocation != null ? ambLocation.getLongitude() : 0;

            return buildAlertResponse(alert, ambulance, ambLat, ambLon, alert.getDistance(), "ACTIVE");
        }).collect(Collectors.toList());
    }

    private AlertResponse buildAlertResponse(
            Alert alert, User ambulance, double lat, double lon, double distance, String status) {
        AlertResponse response = new AlertResponse();
        response.setAlertId(alert.getId());
        response.setAmbulanceId(ambulance.getId());
        response.setAmbulanceNumber(ambulance.getVehicleNumber());
        response.setAmbulanceLatitude(lat);
        response.setAmbulanceLongitude(lon);
        response.setDistance(Math.round(distance * 10.0) / 10.0); // Round to 1 decimal
        response.setAlertStatus(status);
        response.setMessage(status.equals("ACTIVE")
                ? String.format("Ambulance %s approaching — %.1f km away",
                ambulance.getVehicleNumber(), distance / 1000.0)
                : "Ambulance alert cleared");
        return response;
    }
}
