package com.resqroute.repository;

import com.resqroute.entity.Location;
import com.resqroute.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface LocationRepository extends JpaRepository<Location, Long> {

    Optional<Location> findFirstByUserOrderByTimestampDesc(User user);
    java.util.List<Location> findTop2ByUserOrderByTimestampDesc(User user);
}
