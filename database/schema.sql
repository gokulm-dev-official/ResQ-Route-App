-- =============================================
-- ResQRoute Database Schema
-- =============================================
-- Run this script to create the database and tables.
-- If using spring.jpa.hibernate.ddl-auto=update,
-- Hibernate will auto-create tables from entities,
-- but this file serves as the canonical schema reference.

CREATE DATABASE IF NOT EXISTS resqroute;
USE resqroute;

-- Users table
CREATE TABLE IF NOT EXISTS users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    role ENUM('AMBULANCE', 'VEHICLE') NOT NULL,
    vehicle_number VARCHAR(50) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_users_email (email),
    INDEX idx_users_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Journeys table
CREATE TABLE IF NOT EXISTS journeys (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    ambulance_id BIGINT NOT NULL,
    destination VARCHAR(255),
    start_latitude DOUBLE,
    start_longitude DOUBLE,
    destination_latitude DOUBLE,
    destination_longitude DOUBLE,
    route_data LONGTEXT,
    status ENUM('NOT_STARTED', 'ACTIVE', 'COMPLETED') DEFAULT 'NOT_STARTED',
    started_at TIMESTAMP NULL,
    ended_at TIMESTAMP NULL,
    FOREIGN KEY (ambulance_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_journeys_ambulance (ambulance_id),
    INDEX idx_journeys_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Locations table
CREATE TABLE IF NOT EXISTS locations (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    latitude DOUBLE NOT NULL,
    longitude DOUBLE NOT NULL,
    bearing DOUBLE,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_locations_user (user_id),
    INDEX idx_locations_timestamp (timestamp)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Alerts table
CREATE TABLE IF NOT EXISTS alerts (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    ambulance_id BIGINT NOT NULL,
    vehicle_id BIGINT NOT NULL,
    distance DOUBLE NOT NULL,
    alert_status VARCHAR(20) DEFAULT 'ACTIVE',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (ambulance_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (vehicle_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_alerts_ambulance (ambulance_id),
    INDEX idx_alerts_vehicle (vehicle_id),
    INDEX idx_alerts_status (alert_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
