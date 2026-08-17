package com.resqroute.service;

import com.resqroute.dto.JourneyRequest;
import com.resqroute.dto.JourneyResponse;
import com.resqroute.entity.Journey;
import com.resqroute.entity.JourneyStatus;
import com.resqroute.entity.User;
import com.resqroute.exception.ResourceNotFoundException;
import com.resqroute.repository.JourneyRepository;
import com.resqroute.repository.UserRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;

/**
 * Journey service — manages the ambulance journey lifecycle:
 * create (with route) → start → stop.
 */
@Service
public class JourneyService {

    private final JourneyRepository journeyRepository;
    private final UserRepository userRepository;

    public JourneyService(JourneyRepository journeyRepository, UserRepository userRepository) {
        this.journeyRepository = journeyRepository;
        this.userRepository = userRepository;
    }

    /**
     * Create a new journey with destination and pre-calculated route.
     */
    public JourneyResponse createJourney(String email, JourneyRequest request) {
        User ambulance = getUserByEmail(email);

        // Check for existing active or not-started journey
        journeyRepository.findByAmbulanceAndStatus(ambulance, JourneyStatus.ACTIVE)
                .ifPresent(j -> {
                    throw new IllegalArgumentException("An active journey already exists. Stop it before creating a new one.");
                });
        journeyRepository.findByAmbulanceAndStatus(ambulance, JourneyStatus.NOT_STARTED)
                .ifPresent(j -> {
                    throw new IllegalArgumentException("A pending journey already exists. Start or discard it before creating a new one.");
                });

        Journey journey = new Journey();
        journey.setAmbulance(ambulance);
        journey.setDestination(request.getDestination());
        journey.setStartLatitude(request.getStartLatitude());
        journey.setStartLongitude(request.getStartLongitude());
        journey.setDestinationLatitude(request.getDestinationLatitude());
        journey.setDestinationLongitude(request.getDestinationLongitude());
        journey.setRouteData(request.getRouteData());
        if (request.getAlertDistanceMeters() != null) {
            journey.setAlertDistanceMeters(request.getAlertDistanceMeters());
        }
        journey.setStatus(JourneyStatus.NOT_STARTED);

        Journey saved = journeyRepository.save(journey);
        return toResponse(saved);
    }

    /**
     * Start the most recent NOT_STARTED journey for this ambulance.
     */
    public JourneyResponse startJourney(String email, Integer alertDistanceMeters) {
        User ambulance = getUserByEmail(email);

        Journey journey = journeyRepository.findByAmbulanceAndStatus(ambulance, JourneyStatus.NOT_STARTED)
                .orElseThrow(() -> new ResourceNotFoundException("No pending journey found. Create a journey first."));

        if (alertDistanceMeters != null) {
            journey.setAlertDistanceMeters(alertDistanceMeters);
        }

        journey.setStatus(JourneyStatus.ACTIVE);
        journey.setStartedAt(LocalDateTime.now());

        Journey saved = journeyRepository.save(journey);
        return toResponse(saved);
    }

    public JourneyResponse startJourney(String email) {
        return startJourney(email, null);
    }

    /**
     * Stop the currently ACTIVE journey for this ambulance.
     */
    public JourneyResponse stopJourney(String email) {
        User ambulance = getUserByEmail(email);

        Journey journey = journeyRepository.findByAmbulanceAndStatus(ambulance, JourneyStatus.ACTIVE)
                .orElseThrow(() -> new ResourceNotFoundException("No active journey found."));

        journey.setStatus(JourneyStatus.COMPLETED);
        journey.setEndedAt(LocalDateTime.now());

        Journey saved = journeyRepository.save(journey);
        return toResponse(saved);
    }

    /**
     * Get the current journey (active or not-started) for this ambulance.
     */
    public JourneyResponse getCurrentJourney(String email) {
        User ambulance = getUserByEmail(email);

        // Try active first, then not-started
        Journey journey = journeyRepository.findByAmbulanceAndStatus(ambulance, JourneyStatus.ACTIVE)
                .orElseGet(() -> journeyRepository.findByAmbulanceAndStatus(ambulance, JourneyStatus.NOT_STARTED)
                        .orElse(null));

        if (journey == null) {
            return null;
        }
        return toResponse(journey);
    }

    private User getUserByEmail(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User", "email", email));
    }

    private JourneyResponse toResponse(Journey journey) {
        JourneyResponse response = new JourneyResponse();
        response.setId(journey.getId());
        response.setDestination(journey.getDestination());
        response.setStartLatitude(journey.getStartLatitude());
        response.setStartLongitude(journey.getStartLongitude());
        response.setDestinationLatitude(journey.getDestinationLatitude());
        response.setDestinationLongitude(journey.getDestinationLongitude());
        response.setRouteData(journey.getRouteData());
        response.setAlertDistanceMeters(journey.getAlertDistanceMeters());
        response.setStatus(journey.getStatus().name());
        response.setStartedAt(journey.getStartedAt() != null ? journey.getStartedAt().toString() : null);
        response.setEndedAt(journey.getEndedAt() != null ? journey.getEndedAt().toString() : null);
        return response;
    }
}
