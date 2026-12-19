package com.roommanagement.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

public record MeterReadingResponse(
        Long readingId,
        Long roomId,
        String roomNo,
        Long chargeTypeId,
        String chargeName,
        LocalDate billingMonth,
        LocalDate readingDate,
        BigDecimal previousReading,
        BigDecimal readingValue,
        BigDecimal unitsConsumed,
        BigDecimal ratePerUnit,
        BigDecimal totalCharge,
        String notes,
        LocalDateTime createdAt
) {}
