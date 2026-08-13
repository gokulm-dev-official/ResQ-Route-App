package com.resqroute.repository;

import com.resqroute.entity.Alert;
import com.resqroute.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AlertRepository extends JpaRepository<Alert, Long> {

    List<Alert> findByVehicleAndAlertStatus(User vehicle, String alertStatus);

    Optional<Alert> findByAmbulanceAndVehicleAndAlertStatus(User ambulance, User vehicle, String alertStatus);

    List<Alert> findByAmbulanceAndAlertStatus(User ambulance, String alertStatus);
}
