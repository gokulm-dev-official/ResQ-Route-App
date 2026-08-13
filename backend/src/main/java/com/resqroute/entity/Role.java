package com.resqroute.entity;

/**
 * Defines the two user roles in the system.
 * AMBULANCE: can create journeys, share live GPS, calculate routes.
 * VEHICLE: receives danger alerts when an ambulance approaches on their route.
 */
public enum Role {
    AMBULANCE,
    VEHICLE
}
