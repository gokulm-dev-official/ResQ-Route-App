package com.resqroute.repository;

import com.resqroute.entity.Journey;
import com.resqroute.entity.JourneyStatus;
import com.resqroute.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface JourneyRepository extends JpaRepository<Journey, Long> {

    Optional<Journey> findByAmbulanceAndStatus(User ambulance, JourneyStatus status);

    List<Journey> findByAmbulanceOrderByIdDesc(User ambulance);

    List<Journey> findByStatus(JourneyStatus status);

    Optional<Journey> findFirstByAmbulanceOrderByIdDesc(User ambulance);
}
