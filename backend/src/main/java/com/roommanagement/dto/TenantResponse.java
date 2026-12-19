package com.roommanagement.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

public record TenantResponse(
        Long tenantId,
        String name,
        String phone,
        String email,
        String address,
        String emergencyContact,
        String idProofType,
        String idProofNumber,
        boolean hasAadhaarDocument,
        String status,
        LocalDateTime createdAt,
        Long activeTenancyId,
        Long currentRoomId,
        String currentRoomNo,
        LocalDate moveInDate,
        LocalDate expiryDate,
        Integer durationMonths,
        Long remainingDays,
        String expiryStatus,
        BigDecimal currentRent,
        BigDecimal dueRent,
        BigDecimal additionalChargesDue,
        BigDecimal totalDue
) {}
