package com.roommanagement.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record BulkChargeConfigRequest(
        @NotNull(message = "Charge type is required")
        Long chargeTypeId,

        @NotNull(message = "Amount is required")
        @DecimalMin(value = "0.0", inclusive = true, message = "Amount cannot be negative")
        BigDecimal fixedAmount,

        Boolean active
) {}
