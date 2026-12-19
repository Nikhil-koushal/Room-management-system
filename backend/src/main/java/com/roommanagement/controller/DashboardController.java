package com.roommanagement.controller;

import com.roommanagement.dto.DashboardRoomRowResponse;
import com.roommanagement.dto.DashboardSummaryResponse;
import com.roommanagement.dto.DashboardTenantRowResponse;
import com.roommanagement.service.DashboardService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.security.Principal;
import java.util.List;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {

    private final DashboardService service;

    public DashboardController(DashboardService service) {
        this.service = service;
    }

    @GetMapping("/summary")
    public DashboardSummaryResponse summary(
            @RequestParam(required = false) Integer warningDays,
            Principal principal
    ) {
        return service.getSummary(principal.getName(), warningDays);
    }

    @GetMapping("/rooms")
    public List<DashboardRoomRowResponse> rooms(
            @RequestParam(required = false) Integer warningDays,
            Principal principal
    ) {
        return service.getRoomRows(principal.getName(), warningDays);
    }

    @GetMapping("/tenants")
    public List<DashboardTenantRowResponse> tenants(
            @RequestParam(required = false) Integer warningDays,
            Principal principal
    ) {
        return service.getTenantRows(principal.getName(), warningDays);
    }
}
