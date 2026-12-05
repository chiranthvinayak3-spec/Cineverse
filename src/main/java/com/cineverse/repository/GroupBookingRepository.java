package com.cineverse.repository;

import com.cineverse.entity.GroupBooking;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface GroupBookingRepository extends JpaRepository<GroupBooking, Long> {
    @Query("""
        SELECT g FROM GroupBooking g
        JOIN FETCH g.show s
        JOIN FETCH s.movie m
        JOIN FETCH s.screen sc
        JOIN FETCH sc.theatre t
        JOIN FETCH g.creatorUser c
        WHERE g.inviteCode = :inviteCode
    """)
    Optional<GroupBooking> findByInviteCodeDetailed(@Param("inviteCode") String inviteCode);

    @Query("""
        SELECT DISTINCT g FROM GroupBooking g
        JOIN FETCH g.show s
        JOIN FETCH s.movie m
        JOIN FETCH s.screen sc
        JOIN FETCH sc.theatre t
        JOIN GroupMember gm ON gm.groupBooking.id = g.id
        WHERE gm.user.id = :userId
        ORDER BY g.createdAt DESC
    """)
    List<GroupBooking> findGroupsForUser(@Param("userId") Long userId);
}
