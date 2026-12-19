package com.roommanagement.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record DashboardRoomRowResponse(
        Long roomId,
        String roomNo,
        BigDecimal defaultRent,
        String roomDescription,
        String roomStatus,
        boolean occupied,
        Long tenancyId,
        Long tenantId,
        String tenantName,
        String tenantPhone,
        BigDecimal agreedRent,
        BigDecimal dueRent,
        BigDecimal additionalChargesDue,
        BigDecimal totalDue,
        LocalDate startDate,
        LocalDate expiryDate,
        Long remainingDays,
        String expiryStatus,
        String paymentStatus,
        List<RoomChargeConfigResponse> charges
) {}
