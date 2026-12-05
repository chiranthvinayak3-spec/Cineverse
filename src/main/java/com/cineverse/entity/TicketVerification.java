package com.cineverse.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "ticket_verifications")
public class TicketVerification {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "booking_id", nullable = false)
    private Booking booking;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "verified_by_admin_id", nullable = false)
    private User verifiedByAdmin;

    @Column(nullable = false, length = 30)
    private String status;

    @Column(length = 255)
    private String notes;

    @Column(name = "verified_at", nullable = false, updatable = false)
    private Instant verifiedAt = Instant.now();

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Booking getBooking() { return booking; }
    public void setBooking(Booking booking) { this.booking = booking; }
    public User getVerifiedByAdmin() { return verifiedByAdmin; }
    public void setVerifiedByAdmin(User verifiedByAdmin) { this.verifiedByAdmin = verifiedByAdmin; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public Instant getVerifiedAt() { return verifiedAt; }
    public void setVerifiedAt(Instant verifiedAt) { this.verifiedAt = verifiedAt; }
}
