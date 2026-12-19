package com.cineverse.repository;

import com.cineverse.entity.ConcessionItem;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ConcessionItemRepository extends JpaRepository<ConcessionItem, Long> {
    List<ConcessionItem> findByActiveTrueOrderByCategoryAscPriceAsc();
}
