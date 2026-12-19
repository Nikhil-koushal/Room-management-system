package com.roommanagement.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record DashboardTenantRowResponse(
        Long tenantId,
        String tenantName,
        String phone,
        Long tenancyId,
        Long roomId,
        String roomNo,
        BigDecimal monthlyRent,
        BigDecimal dueRent,
        BigDecimal additionalChargesDue,
        BigDecimal totalDue,
        LocalDate moveInDate,
        LocalDate expiryDate,
        Long remainingDays,
        String expiryStatus,
        String paymentStatus
) {}
