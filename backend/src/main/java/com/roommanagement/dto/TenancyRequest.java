package com.roommanagement.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

public record TenancyRequest(
        @NotNull(message = "Room is required")
        Long roomId,

        @NotNull(message = "Tenant is required")
        Long tenantId,

        LocalDate startDate,

        LocalDate expiryDate,

        @Min(value = 1, message = "Duration must be at least 1 month")
        Integer durationMonths,

        @DecimalMin(value = "0.0", inclusive = false, message = "Monthly rent must be greater than zero")
        BigDecimal monthlyRent,

        @Size(max = 500, message = "Notes cannot exceed 500 characters")
        String notes,

        Boolean generateInitialInvoice
) {}
