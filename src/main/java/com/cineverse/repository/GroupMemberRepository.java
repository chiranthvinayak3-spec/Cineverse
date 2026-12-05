package com.cineverse.repository;

import com.cineverse.entity.GroupMember;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface GroupMemberRepository extends JpaRepository<GroupMember, Long> {
    @Query("SELECT gm FROM GroupMember gm JOIN FETCH gm.user WHERE gm.groupBooking.id = :groupId ORDER BY gm.host DESC, gm.joinedAt ASC")
    List<GroupMember> findByGroupBookingIdWithUser(@Param("groupId") Long groupId);

    Optional<GroupMember> findByGroupBookingIdAndUserId(Long groupBookingId, Long userId);

    long countByGroupBookingId(Long groupBookingId);
}
