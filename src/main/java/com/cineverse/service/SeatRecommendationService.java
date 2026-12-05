package com.cineverse.service;

import com.cineverse.dto.BookingDtos.SeatRecommendationDto;
import com.cineverse.dto.BookingDtos.SeatRecommendationRequest;
import com.cineverse.entity.*;
import com.cineverse.exception.ApiException;
import com.cineverse.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.*;

@Service
public class SeatRecommendationService {

    private final ShowRepository showRepository;
    private final SeatRepository seatRepository;
    private final BookingSeatRepository bookingSeatRepository;
    private final SeatHoldRepository seatHoldRepository;

    public SeatRecommendationService(ShowRepository showRepository,
                                     SeatRepository seatRepository,
                                     BookingSeatRepository bookingSeatRepository,
                                     SeatHoldRepository seatHoldRepository) {
        this.showRepository = showRepository;
        this.seatRepository = seatRepository;
        this.bookingSeatRepository = bookingSeatRepository;
        this.seatHoldRepository = seatHoldRepository;
    }

    @Transactional(readOnly = true)
    public List<SeatRecommendationDto> recommendSeats(Long showId, SeatRecommendationRequest req) {
        Show show = showRepository.findDetailedById(showId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Show not found"));
        Screen screen = show.getScreen();
        int count = Math.max(1, Math.min(req.seatCount() <= 0 ? 2 : req.seatCount(), show.getMaxSeatsPerBooking()));
        String area = req.preferredArea() != null ? req.preferredArea().toUpperCase() : "ANY";

        List<Seat> allSeats = seatRepository.findByScreenIdOrderByRowIndexAscSeatNumberAsc(screen.getId());
        Set<Long> bookedIds = bookingSeatRepository.findBookedSeatIdsByShowId(showId);
        Set<Long> heldIds = new HashSet<>();
        for (SeatHold h : seatHoldRepository.findActiveHoldsByShow(showId, Instant.now())) {
            heldIds.add(h.getSeat().getId());
        }

        // Group available seats by rowIndex
        Map<Integer, List<Seat>> availableByRow = new TreeMap<>();
        for (Seat s : allSeats) {
            if (!s.isBlocked() && !bookedIds.contains(s.getId()) && !heldIds.contains(s.getId())) {
                if (req.preferredCategory() == null || s.getCategory() == req.preferredCategory()) {
                    availableByRow.computeIfAbsent(s.getRowIndex(), k -> new ArrayList<>()).add(s);
                }
            }
        }
        // Fallback if category filter was too strict
        if (availableByRow.isEmpty() && req.preferredCategory() != null) {
            for (Seat s : allSeats) {
                if (!s.isBlocked() && !bookedIds.contains(s.getId()) && !heldIds.contains(s.getId())) {
                    availableByRow.computeIfAbsent(s.getRowIndex(), k -> new ArrayList<>()).add(s);
                }
            }
        }

        List<List<Seat>> contiguousGroups = new ArrayList<>();
        for (List<Seat> rowSeats : availableByRow.values()) {
            rowSeats.sort(Comparator.comparingInt(Seat::getSeatNumber));
            for (int i = 0; i <= rowSeats.size() - count; i++) {
                List<Seat> candidate = new ArrayList<>(count);
                boolean contiguous = true;
                for (int j = 0; j < count; j++) {
                    Seat current = rowSeats.get(i + j);
                    if (j > 0 && current.getSeatNumber() != rowSeats.get(i + j - 1).getSeatNumber() + 1) {
                        contiguous = false;
                        break;
                    }
                    candidate.add(current);
                }
                if (contiguous) {
                    contiguousGroups.add(candidate);
                }
            }
        }

        if (contiguousGroups.isEmpty()) {
            return List.of();
        }

        double maxZ = screen.getScreenDistanceMeters() + (screen.getTotalRows() * screen.getRowSpacingMeters());
        double optimalZ = screen.getScreenDistanceMeters() + (screen.getTotalRows() * 0.62 * screen.getRowSpacingMeters());

        List<ScoredGroup> bestViewList = new ArrayList<>();
        List<ScoredGroup> bestValueList = new ArrayList<>();
        List<ScoredGroup> groupFriendlyList = new ArrayList<>();

        for (List<Seat> group : contiguousGroups) {
            double avgX = group.stream().mapToDouble(Seat::getPosX).average().orElse(0);
            double avgZ = group.stream().mapToDouble(Seat::getPosZ).average().orElse(optimalZ);
            double avgY = group.stream().mapToDouble(Seat::getPosY).average().orElse(1.0);

            // Screen center is at (0, 3.2, 0) in 3D space
            double dz = Math.max(1.0, avgZ);
            double distance = Math.sqrt(avgX * avgX + (3.2 - avgY) * (3.2 - avgY) + dz * dz);
            double angleDeg = Math.toDegrees(Math.atan2(Math.abs(avgX), dz));

            double centerScore = Math.max(0, 100.0 - angleDeg * 2.5);
            double distScore = Math.max(0, 100.0 - Math.abs(avgZ - optimalZ) * 8.5);
            double areaBonus = computeAreaBonus(group.get(0).getRowIndex(), screen.getTotalRows(), area);

            BigDecimal totalPrice = group.stream()
                    .map(s -> s.getBasePrice().multiply(show.getPriceMultiplier()))
                    .reduce(BigDecimal.ZERO, BigDecimal::add)
                    .setScale(2, RoundingMode.HALF_UP);

            double avgPrice = totalPrice.doubleValue() / count;
            double viewScore = (centerScore * 0.50) + (distScore * 0.35) + areaBonus;
            double valueScore = (viewScore * 0.60) + Math.max(0, (500.0 - avgPrice) / 5.0) * 0.40;
            double groupScore = viewScore + (count >= 3 ? 12.0 : 5.0) + (centerScore * 0.15);

            bestViewList.add(new ScoredGroup(group, viewScore, angleDeg, distance, totalPrice));
            bestValueList.add(new ScoredGroup(group, valueScore, angleDeg, distance, totalPrice));
            groupFriendlyList.add(new ScoredGroup(group, groupScore, angleDeg, distance, totalPrice));
        }

        bestViewList.sort(Comparator.comparingDouble(ScoredGroup::score).reversed());
        bestValueList.sort(Comparator.comparingDouble(ScoredGroup::score).reversed());
        groupFriendlyList.sort(Comparator.comparingDouble(ScoredGroup::score).reversed());

        List<SeatRecommendationDto> results = new ArrayList<>();
        ScoredGroup topView = bestViewList.get(0);
        results.add(toDto("BEST_VIEW", "Best Viewing Perspective", topView,
                String.format("Row %s offers an optimal %.1f° viewing angle at %.1fm from the screen.",
                        topView.seats.get(0).getRowLabel(), topView.angleDeg, topView.distance)));

        // Pick a distinct group for BEST_VALUE if possible
        ScoredGroup topValue = bestValueList.stream()
                .filter(g -> !sameSeats(g.seats, topView.seats))
                .findFirst()
                .orElse(bestValueList.get(0));
        results.add(toDto("BEST_VALUE", "Best Value for Money", topValue,
                String.format("Balances a strong %.1f° center alignment with competitive %s tier pricing (₹%s total).",
                        topValue.angleDeg, topValue.seats.get(0).getCategory().name(), topValue.totalPrice)));

        ScoredGroup topGroup = groupFriendlyList.stream()
                .filter(g -> !sameSeats(g.seats, topView.seats) && !sameSeats(g.seats, topValue.seats))
                .findFirst()
                .orElse(groupFriendlyList.get(0));
        results.add(toDto("GROUP_FRIENDLY", "Group Friendly Together", topGroup,
                String.format("%d contiguous seats together in Row %s with clear sightlines (%.1fm from screen).",
                        count, topGroup.seats.get(0).getRowLabel(), topGroup.distance)));

        return results;
    }

    private double computeAreaBonus(int rowIndex, int totalRows, String area) {
        double ratio = (double) rowIndex / Math.max(1, totalRows - 1);
        return switch (area) {
            case "FRONT" -> ratio < 0.35 ? 15.0 : 0.0;
            case "MIDDLE" -> (ratio >= 0.30 && ratio <= 0.72) ? 15.0 : 0.0;
            case "BACK" -> ratio > 0.68 ? 15.0 : 0.0;
            default -> 5.0;
        };
    }

    private boolean sameSeats(List<Seat> a, List<Seat> b) {
        if (a.size() != b.size()) return false;
        for (int i = 0; i < a.size(); i++) {
            if (!a.get(i).getId().equals(b.get(i).getId())) return false;
        }
        return true;
    }

    private SeatRecommendationDto toDto(String category, String title, ScoredGroup g, String reason) {
        return new SeatRecommendationDto(
                category,
                title,
                g.seats.stream().map(Seat::getId).toList(),
                g.seats.stream().map(Seat::getSeatCode).toList(),
                g.totalPrice,
                Math.round(g.score * 10.0) / 10.0,
                Math.round(g.angleDeg * 10.0) / 10.0,
                Math.round(g.distance * 10.0) / 10.0,
                reason
        );
    }

    private record ScoredGroup(List<Seat> seats, double score, double angleDeg, double distance, BigDecimal totalPrice) {}
}
