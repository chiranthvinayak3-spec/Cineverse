package com.cineverse.service;

import com.cineverse.dto.BookingDtos.*;
import com.cineverse.entity.*;
import com.cineverse.exception.ApiException;
import com.cineverse.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

@Service
public class GroupBookingService {

    private final GroupBookingRepository groupBookingRepository;
    private final GroupMemberRepository groupMemberRepository;
    private final ShowRepository showRepository;
    private final UserRepository userRepository;
    private final SeatHoldRepository seatHoldRepository;

    public GroupBookingService(GroupBookingRepository groupBookingRepository,
                               GroupMemberRepository groupMemberRepository,
                               ShowRepository showRepository,
                               UserRepository userRepository,
                               SeatHoldRepository seatHoldRepository) {
        this.groupBookingRepository = groupBookingRepository;
        this.groupMemberRepository = groupMemberRepository;
        this.showRepository = showRepository;
        this.userRepository = userRepository;
        this.seatHoldRepository = seatHoldRepository;
    }

    @Transactional
    public GroupBookingDto createGroup(GroupBookingCreateRequest req, Long userId) {
        Show show = showRepository.findDetailedById(req.showId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Show not found"));
        User creator = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));

        String code = "GRP-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        GroupBooking gb = new GroupBooking();
        gb.setInviteCode(code);
        gb.setShow(show);
        gb.setCreatorUser(creator);
        gb.setTitle((req.title() != null && !req.title().isBlank()) ? req.title().trim() : creator.getFullName() + "'s Movie Night");
        gb.setMaxMembers(req.maxMembers() != null ? Math.max(2, Math.min(12, req.maxMembers())) : 8);
        gb.setExpiresAt(Instant.now().plus(2, ChronoUnit.HOURS));
        gb.setStatus(GroupBookingStatus.OPEN);
        gb = groupBookingRepository.save(gb);

        GroupMember host = new GroupMember();
        host.setGroupBooking(gb);
        host.setUser(creator);
        host.setHost(true);
        groupMemberRepository.save(host);

        return toDto(gb);
    }

    @Transactional
    public GroupBookingDto joinGroup(String inviteCode, Long userId) {
        GroupBooking gb = groupBookingRepository.findByInviteCodeDetailed(inviteCode.trim().toUpperCase())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Invalid group invitation code."));
        if (gb.getStatus() != GroupBookingStatus.OPEN) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This group booking is no longer open (" + gb.getStatus() + ").");
        }
        if (gb.getExpiresAt().isBefore(Instant.now())) {
            gb.setStatus(GroupBookingStatus.EXPIRED);
            groupBookingRepository.save(gb);
            throw new ApiException(HttpStatus.BAD_REQUEST, "This group invitation has expired.");
        }

        if (groupMemberRepository.findByGroupBookingIdAndUserId(gb.getId(), userId).isEmpty()) {
            long count = groupMemberRepository.countByGroupBookingId(gb.getId());
            if (count >= gb.getMaxMembers()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "This group booking is already full.");
            }
            User user = userRepository.findById(userId)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));
            GroupMember member = new GroupMember();
            member.setGroupBooking(gb);
            member.setUser(user);
            member.setHost(false);
            groupMemberRepository.save(member);
        }
        return toDto(gb);
    }

    @Transactional(readOnly = true)
    public GroupBookingDto getGroupByCode(String inviteCode) {
        GroupBooking gb = groupBookingRepository.findByInviteCodeDetailed(inviteCode.trim().toUpperCase())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Group not found"));
        return toDto(gb);
    }

    @Transactional(readOnly = true)
    public List<GroupBookingDto> getMyGroups(Long userId) {
        return groupBookingRepository.findGroupsForUser(userId).stream().map(this::toDto).toList();
    }

    private GroupBookingDto toDto(GroupBooking gb) {
        List<GroupMemberDto> members = groupMemberRepository.findByGroupBookingIdWithUser(gb.getId()).stream()
                .map(m -> new GroupMemberDto(
                        m.getUser().getId(),
                        m.getUser().getFullName(),
                        m.getUser().getEmail(),
                        m.isHost(),
                        m.getJoinedAt()))
                .toList();

        List<String> heldCodes = seatHoldRepository.findActiveHoldsByShow(gb.getShow().getId(), Instant.now()).stream()
                .filter(h -> gb.getId().equals(h.getGroupBookingId()))
                .map(h -> h.getSeat().getSeatCode())
                .sorted()
                .toList();

        Show s = gb.getShow();
        return new GroupBookingDto(
                gb.getId(),
                gb.getInviteCode(),
                s.getId(),
                s.getMovie().getTitle(),
                s.getScreen().getTheatre().getName(),
                s.getShowDate(),
                s.getStartTime(),
                gb.getTitle(),
                gb.getStatus(),
                gb.getMaxMembers(),
                gb.getExpiresAt(),
                members,
                heldCodes
        );
    }
}
