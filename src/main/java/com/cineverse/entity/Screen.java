package com.cineverse.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "screens", uniqueConstraints = {
    @UniqueConstraint(name = "uk_screen_theatre_name", columnNames = {"theatre_id", "name"})
})
public class Screen {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "theatre_id", nullable = false)
    private Theatre theatre;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(name = "total_rows", nullable = false)
    private Integer totalRows;

    @Column(name = "seats_per_row", nullable = false)
    private Integer seatsPerRow;

    @Column(name = "screen_width_meters", nullable = false)
    private Double screenWidthMeters = 14.0;

    @Column(name = "screen_distance_meters", nullable = false)
    private Double screenDistanceMeters = 5.5;

    @Column(name = "row_spacing_meters", nullable = false)
    private Double rowSpacingMeters = 1.25;

    @Column(name = "seat_spacing_meters", nullable = false)
    private Double seatSpacingMeters = 0.85;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Theatre getTheatre() { return theatre; }
    public void setTheatre(Theatre theatre) { this.theatre = theatre; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public Integer getTotalRows() { return totalRows; }
    public void setTotalRows(Integer totalRows) { this.totalRows = totalRows; }
    public Integer getSeatsPerRow() { return seatsPerRow; }
    public void setSeatsPerRow(Integer seatsPerRow) { this.seatsPerRow = seatsPerRow; }
    public Double getScreenWidthMeters() { return screenWidthMeters; }
    public void setScreenWidthMeters(Double screenWidthMeters) { this.screenWidthMeters = screenWidthMeters; }
    public Double getScreenDistanceMeters() { return screenDistanceMeters; }
    public void setScreenDistanceMeters(Double screenDistanceMeters) { this.screenDistanceMeters = screenDistanceMeters; }
    public Double getRowSpacingMeters() { return rowSpacingMeters; }
    public void setRowSpacingMeters(Double rowSpacingMeters) { this.rowSpacingMeters = rowSpacingMeters; }
    public Double getSeatSpacingMeters() { return seatSpacingMeters; }
    public void setSeatSpacingMeters(Double seatSpacingMeters) { this.seatSpacingMeters = seatSpacingMeters; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
