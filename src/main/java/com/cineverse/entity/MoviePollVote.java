package com.cineverse.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "movie_poll_votes", uniqueConstraints = {
    @UniqueConstraint(name = "uk_poll_movie_voter", columnNames = {"movie_id", "voter_key"})
})
public class MoviePollVote {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "movie_id", nullable = false)
    private Movie movie;

    @Column(name = "voter_key", nullable = false, length = 120)
    private String voterKey;

    @Column(name = "vibe_option", nullable = false, length = 30)
    private String vibeOption; // GOOSEBUMPS, MASTERPIECE, AUDIO_BLAST, EMOTIONAL, CROWD_PLEASER

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Movie getMovie() { return movie; }
    public void setMovie(Movie movie) { this.movie = movie; }
    public String getVoterKey() { return voterKey; }
    public void setVoterKey(String voterKey) { this.voterKey = voterKey; }
    public String getVibeOption() { return vibeOption; }
    public void setVibeOption(String vibeOption) { this.vibeOption = vibeOption; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
