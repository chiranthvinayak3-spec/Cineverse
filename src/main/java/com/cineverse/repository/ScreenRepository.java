package com.cineverse.repository;

import com.cineverse.entity.Screen;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ScreenRepository extends JpaRepository<Screen, Long> {
    List<Screen> findByTheatreIdOrderByNameAsc(Long theatreId);
}
