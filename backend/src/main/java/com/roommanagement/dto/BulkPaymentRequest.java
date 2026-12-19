package com.roommanagement.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record BulkPaymentRequest(
        @NotNull(message = "Tenant is required")
        Long tenantId,

        @NotEmpty(message = "At least one charge item must be selected")
        @Valid
        List<ItemPaymentAllocation> items,

        LocalDate paymentDate,

        @NotBlank(message = "Payment method is required")
        String paymentMethod,

        @Size(max = 120, message = "Reference number cannot exceed 120 characters")
        String referenceNo,

        @Size(max = 500, message = "Notes cannot exceed 500 characters")
        String notes,

        @Size(max = 80)
        String idempotencyKey
) {
    public record ItemPaymentAllocation(
            @NotNull(message = "Invoice item is required")
            Long invoiceItemId,

            @NotNull(message = "Amount is required")
            @DecimalMin(value = "0.0", inclusive = false, message = "Amount must be greater than zero")
            BigDecimal amountPaid
    ) {}
}
