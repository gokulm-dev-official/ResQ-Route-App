package com.resqroute.dto;

/**
 * Alert response DTO — sent to vehicle users via WebSocket and REST.
 */
public class AlertResponse {

    private Long alertId;
    private Long ambulanceId;
    private String ambulanceNumber;
    private Double ambulanceLatitude;
    private Double ambulanceLongitude;
    private Double distance;
    private String alertStatus;
    private String message;

    public AlertResponse() {
    }

    // --- Getters and Setters ---

    public Long getAlertId() {
        return alertId;
    }

    public void setAlertId(Long alertId) {
        this.alertId = alertId;
    }

    public Long getAmbulanceId() {
        return ambulanceId;
    }

    public void setAmbulanceId(Long ambulanceId) {
        this.ambulanceId = ambulanceId;
    }

    public String getAmbulanceNumber() {
        return ambulanceNumber;
    }

    public void setAmbulanceNumber(String ambulanceNumber) {
        this.ambulanceNumber = ambulanceNumber;
    }

    public Double getAmbulanceLatitude() {
        return ambulanceLatitude;
    }

    public void setAmbulanceLatitude(Double ambulanceLatitude) {
        this.ambulanceLatitude = ambulanceLatitude;
    }

    public Double getAmbulanceLongitude() {
        return ambulanceLongitude;
    }

    public void setAmbulanceLongitude(Double ambulanceLongitude) {
        this.ambulanceLongitude = ambulanceLongitude;
    }

    public Double getDistance() {
        return distance;
    }

    public void setDistance(Double distance) {
        this.distance = distance;
    }

    public String getAlertStatus() {
        return alertStatus;
    }

    public void setAlertStatus(String alertStatus) {
        this.alertStatus = alertStatus;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }
}
