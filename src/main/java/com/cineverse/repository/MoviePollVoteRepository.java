package com.cineverse.repository;

import com.cineverse.entity.MoviePollVote;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface MoviePollVoteRepository extends JpaRepository<MoviePollVote, Long> {
    List<MoviePollVote> findByMovieId(Long movieId);
    Optional<MoviePollVote> findByMovieIdAndVoterKey(Long movieId, String voterKey);
}
