package com.roommanagement.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record RoomChargeInput(
        Long chargeTypeId,

        @Size(max = 80, message = "Charge name cannot exceed 80 characters")
        String chargeName,

        String calculationType,

        @DecimalMin(value = "0.0", inclusive = true, message = "Amount cannot be negative")
        BigDecimal fixedAmount,

        @DecimalMin(value = "0.0", inclusive = true, message = "Per unit charge cannot be negative")
        BigDecimal perUnitCharge,

        String billingFrequency,

        Boolean active
) {}
