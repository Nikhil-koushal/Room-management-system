package com.roommanagement.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

public record MeterReadingRequest(
        @NotNull(message = "Room is required")
        Long roomId,

        Long chargeTypeId,

        @NotBlank(message = "Billing month (YYYY-MM) is required")
        String billingMonth,

        LocalDate readingDate,

        @DecimalMin(value = "0.0", inclusive = true, message = "Previous reading cannot be negative")
        BigDecimal previousReading,

        @NotNull(message = "Current meter reading is required")
        @DecimalMin(value = "0.0", inclusive = true, message = "Current reading cannot be negative")
        BigDecimal readingValue,

        @DecimalMin(value = "0.0", inclusive = false, message = "Rate per unit must be greater than zero")
        BigDecimal ratePerUnit,

        @Size(max = 300, message = "Notes cannot exceed 300 characters")
        String notes
) {}
