package com.cineverse.controller;

import com.cineverse.dto.BookingDtos.GroupBookingCreateRequest;
import com.cineverse.dto.BookingDtos.GroupBookingDto;
import com.cineverse.security.CineverseUserPrincipal;
import com.cineverse.service.GroupBookingService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/groups")
public class GroupBookingController {

    private final GroupBookingService groupBookingService;

    public GroupBookingController(GroupBookingService groupBookingService) {
        this.groupBookingService = groupBookingService;
    }

    @PostMapping
    public ResponseEntity<GroupBookingDto> createGroup(
            @Valid @RequestBody GroupBookingCreateRequest req,
            @AuthenticationPrincipal CineverseUserPrincipal principal) {
        return ResponseEntity.ok(groupBookingService.createGroup(req, principal.getId()));
    }

    @PostMapping("/join/{inviteCode}")
    public ResponseEntity<GroupBookingDto> joinGroup(
            @PathVariable String inviteCode,
            @AuthenticationPrincipal CineverseUserPrincipal principal) {
        return ResponseEntity.ok(groupBookingService.joinGroup(inviteCode, principal.getId()));
    }

    @GetMapping("/{inviteCode}")
    public ResponseEntity<GroupBookingDto> getGroup(@PathVariable String inviteCode) {
        return ResponseEntity.ok(groupBookingService.getGroupByCode(inviteCode));
    }

    @GetMapping("/my")
    public ResponseEntity<List<GroupBookingDto>> myGroups(@AuthenticationPrincipal CineverseUserPrincipal principal) {
        return ResponseEntity.ok(groupBookingService.getMyGroups(principal.getId()));
    }
}
