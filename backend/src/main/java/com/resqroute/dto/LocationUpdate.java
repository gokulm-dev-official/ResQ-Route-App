package com.resqroute.dto;

import jakarta.validation.constraints.NotNull;

/**
 * Location update DTO — sent by both ambulance and vehicle users.
 */
public class LocationUpdate {

    @NotNull(message = "Latitude is required")
    private Double latitude;

    @NotNull(message = "Longitude is required")
    private Double longitude;

    private Double bearing;

    public LocationUpdate() {
    }

    public LocationUpdate(Double latitude, Double longitude, Double bearing) {
        this.latitude = latitude;
        this.longitude = longitude;
        this.bearing = bearing;
    }

    public Double getLatitude() {
        return latitude;
    }

    public void setLatitude(Double latitude) {
        this.latitude = latitude;
    }

    public Double getLongitude() {
        return longitude;
    }

    public void setLongitude(Double longitude) {
        this.longitude = longitude;
    }

    public Double getBearing() {
        return bearing;
    }

    public void setBearing(Double bearing) {
        this.bearing = bearing;
    }
}
