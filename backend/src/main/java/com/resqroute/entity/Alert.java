package com.resqroute.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

/**
 * Alert entity — records when a vehicle was alerted about an approaching ambulance.
 */
@Entity
@Table(name = "alerts")
public class Alert {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "ambulance_id", nullable = false)
    private User ambulance;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "vehicle_id", nullable = false)
    private User vehicle;

    @Column(nullable = false)
    private Double distance;

    @Column(name = "alert_status", length = 20)
    private String alertStatus = "ACTIVE";

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    public Alert() {
    }

    public Alert(User ambulance, User vehicle, Double distance) {
        this.ambulance = ambulance;
        this.vehicle = vehicle;
        this.distance = distance;
        this.alertStatus = "ACTIVE";
    }

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
    }

    // --- Getters and Setters ---

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public User getAmbulance() {
        return ambulance;
    }

    public void setAmbulance(User ambulance) {
        this.ambulance = ambulance;
    }

    public User getVehicle() {
        return vehicle;
    }

    public void setVehicle(User vehicle) {
        this.vehicle = vehicle;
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

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }
}
