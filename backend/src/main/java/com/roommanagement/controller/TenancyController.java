package com.roommanagement.controller;

import com.roommanagement.dto.RenewTenancyRequest;
import com.roommanagement.dto.TenancyRequest;
import com.roommanagement.dto.TenancyResponse;
import com.roommanagement.dto.VacateRequest;
import com.roommanagement.service.TenantService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;

@RestController
@RequestMapping("/api/tenancies")
public class TenancyController {

    private final TenantService service;

    public TenancyController(TenantService service) {
        this.service = service;
    }

    @GetMapping
    public List<TenancyResponse> list(
            @RequestParam(required = false) String status,
            Principal principal
    ) {
        return service.listTenancies(principal.getName(), status);
    }

    @PostMapping
    public ResponseEntity<TenancyResponse> assign(
            @Valid @RequestBody TenancyRequest request,
            Principal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.assignRoom(request, principal.getName()));
    }

    @PostMapping("/{id}/vacate")
    public TenancyResponse vacate(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) VacateRequest request,
            Principal principal
    ) {
        return service.vacateTenancy(id, request, principal.getName());
    }

    @PostMapping("/{id}/renew")
    public ResponseEntity<TenancyResponse> renew(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) RenewTenancyRequest request,
            Principal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.renewTenancy(id, request, principal.getName()));
    }
}
