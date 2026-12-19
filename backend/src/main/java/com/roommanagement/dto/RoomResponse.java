package com.roommanagement.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public record RoomResponse(
        Long roomId,
        String roomNo,
        BigDecimal rent,
        BigDecimal previousRent,
        LocalDate rentEffectiveDate,
        String description,
        String status,
        boolean archived,
        LocalDateTime createdAt,
        Long currentTenancyId,
        Long currentTenantId,
        String currentTenantName,
        List<RoomChargeConfigResponse> charges
) {}
