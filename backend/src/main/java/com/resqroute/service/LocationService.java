package com.resqroute.service;

import com.resqroute.dto.LocationUpdate;
import com.resqroute.entity.Location;
import com.resqroute.entity.User;
import com.resqroute.exception.ResourceNotFoundException;
import com.resqroute.repository.LocationRepository;
import com.resqroute.repository.UserRepository;
import org.springframework.stereotype.Service;

import java.util.Map;

/**
 * Location service — saves GPS updates for ambulance and vehicle users.
 */
@Service
public class LocationService {

    private final LocationRepository locationRepository;
    private final UserRepository userRepository;

    public LocationService(LocationRepository locationRepository, UserRepository userRepository) {
        this.locationRepository = locationRepository;
        this.userRepository = userRepository;
    }

    /**
     * Save a location update for the authenticated user.
     * Returns the saved location data.
     */
    public Map<String, Object> updateLocation(String email, LocationUpdate update) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User", "email", email));

        Location location = new Location(
                user,
                update.getLatitude(),
                update.getLongitude(),
                update.getBearing()
        );

        Location saved = locationRepository.save(location);

        return Map.of(
                "userId", user.getId(),
                "latitude", saved.getLatitude(),
                "longitude", saved.getLongitude(),
                "bearing", saved.getBearing() != null ? saved.getBearing() : 0.0,
                "timestamp", saved.getTimestamp().toString()
        );
    }

    /**
     * Get the most recent location for a user.
     */
    public Location getLatestLocation(User user) {
        return locationRepository.findFirstByUserOrderByTimestampDesc(user)
                .orElse(null);
    }
}
