package com.roommanagement.controller;

import com.roommanagement.dto.RoomDeleteResponse;
import com.roommanagement.dto.RoomRequest;
import com.roommanagement.dto.RoomResponse;
import com.roommanagement.service.RoomService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;

@RestController
@RequestMapping("/api/rooms")
public class RoomController {

    private final RoomService service;

    public RoomController(RoomService service) {
        this.service = service;
    }

    @GetMapping
    public List<RoomResponse> list(Principal principal) {
        return service.list(principal.getName());
    }

    @PostMapping
    public ResponseEntity<RoomResponse> create(
            @Valid @RequestBody RoomRequest request,
            @RequestParam(defaultValue = "false") boolean copyLatest,
            Principal principal
    ) {
        RoomResponse response = service.create(request, principal.getName(), copyLatest);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PutMapping("/{id}")
    public RoomResponse update(
            @PathVariable Long id,
            @Valid @RequestBody RoomRequest request,
            Principal principal
    ) {
        return service.update(id, request, principal.getName());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<RoomDeleteResponse> delete(
            @PathVariable Long id,
            Principal principal
    ) {
        return ResponseEntity.ok(service.delete(id, principal.getName()));
    }
}
