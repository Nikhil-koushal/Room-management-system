package com.roommanagement.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

public record TenancyResponse(
        Long tenancyId,
        Long roomId,
        String roomNo,
        Long tenantId,
        String tenantName,
        String tenantPhone,
        LocalDate startDate,
        LocalDate endDate,
        LocalDate expiryDate,
        Integer durationMonths,
        Long remainingDays,
        String expiryStatus,
        BigDecimal monthlyRent,
        String notes,
        String status,
        LocalDateTime createdAt
) {}
