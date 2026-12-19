package com.roommanagement.controller;

import com.roommanagement.dto.RoomChargeConfigRequest;
import com.roommanagement.dto.RoomChargeConfigResponse;
import com.roommanagement.dto.RoomChargeInput;
import com.roommanagement.entity.Room;
import com.roommanagement.repository.RoomRepository;
import com.roommanagement.service.UtilityService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;
import java.util.NoSuchElementException;

@RestController
@RequestMapping("/api")
public class ChargeController {

    private final UtilityService utilityService;
    private final RoomRepository rooms;

    public ChargeController(UtilityService utilityService, RoomRepository rooms) {
        this.utilityService = utilityService;
        this.rooms = rooms;
    }

    @GetMapping("/rooms/{id}/charges")
    public List<RoomChargeConfigResponse> listRoomCharges(@PathVariable Long id, Principal principal) {
        return utilityService.listAllRoomCharges(id, principal.getName());
    }

    @PostMapping("/rooms/{id}/charges")
    public ResponseEntity<List<RoomChargeConfigResponse>> saveRoomCharges(
            @PathVariable Long id,
            @Valid @RequestBody List<RoomChargeInput> charges,
            Principal principal
    ) {
        Room room = rooms.findByRoomIdAndOwnerEmail(id, principal.getName())
                .orElseThrow(() -> new NoSuchElementException("Room not found"));
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(utilityService.saveRoomCharges(room, charges, principal.getName()));
    }

    @PutMapping("/charges/{id}")
    public RoomChargeConfigResponse updateCharge(
            @PathVariable Long id,
            @Valid @RequestBody RoomChargeConfigRequest request,
            Principal principal
    ) {
        return utilityService.updateConfigById(id, request, principal.getName());
    }
}
