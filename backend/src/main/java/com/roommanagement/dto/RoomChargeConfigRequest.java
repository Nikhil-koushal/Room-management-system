package com.roommanagement.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record RoomChargeConfigRequest(
        @NotNull(message = "Room is required")
        Long roomId,

        @NotNull(message = "Charge type is required")
        Long chargeTypeId,

        @DecimalMin(value = "0.0", inclusive = true, message = "Fixed amount cannot be negative")
        BigDecimal fixedAmount,

        @DecimalMin(value = "0.0", inclusive = true, message = "Per unit charge cannot be negative")
        BigDecimal perUnitCharge,

        String billingFrequency,

        Boolean active
) {}
