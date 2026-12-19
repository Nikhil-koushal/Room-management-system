package com.roommanagement.controller;

import com.roommanagement.dto.*;
import com.roommanagement.service.UtilityService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;

@RestController
@RequestMapping("/api/utilities")
public class UtilityController {

    private final UtilityService service;

    public UtilityController(UtilityService service) {
        this.service = service;
    }

    @GetMapping("/charge-types")
    public List<ChargeTypeResponse> listChargeTypes(Principal principal) {
        return service.listChargeTypes(principal.getName());
    }

    @PostMapping("/charge-types")
    public ResponseEntity<ChargeTypeResponse> createChargeType(
            @Valid @RequestBody ChargeTypeRequest request,
            Principal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.createChargeType(request, principal.getName()));
    }

    @GetMapping("/configs")
    public List<RoomChargeConfigResponse> listConfigs(
            @RequestParam(required = false) Long roomId,
            Principal principal
    ) {
        return service.listConfigs(principal.getName(), roomId);
    }

    @PostMapping("/configs")
    public ResponseEntity<RoomChargeConfigResponse> saveConfig(
            @Valid @RequestBody RoomChargeConfigRequest request,
            Principal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.saveConfig(request, principal.getName()));
    }

    @PostMapping("/configs/bulk")
    public List<RoomChargeConfigResponse> applyBulk(
            @Valid @RequestBody BulkChargeConfigRequest request,
            Principal principal
    ) {
        return service.applyBulkFixedConfig(request, principal.getName());
    }

    @GetMapping("/meter-readings")
    public List<MeterReadingResponse> listReadings(
            @RequestParam(required = false) Long roomId,
            @RequestParam(required = false) String month,
            Principal principal
    ) {
        return service.listMeterReadings(principal.getName(), roomId, month);
    }

    @PostMapping("/meter-readings")
    public ResponseEntity<MeterReadingResponse> recordReading(
            @Valid @RequestBody MeterReadingRequest request,
            Principal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.recordMeterReading(request, principal.getName()));
    }
}
