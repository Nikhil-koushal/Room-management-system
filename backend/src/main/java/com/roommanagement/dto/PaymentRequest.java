package com.roommanagement.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

public record PaymentRequest(
        @NotNull(message = "Invoice is required")
        Long invoiceId,

        Long invoiceItemId,

        @NotNull(message = "Payment amount is required")
        @DecimalMin(value = "0.0", inclusive = false, message = "Payment amount must be greater than zero")
        BigDecimal amountPaid,

        LocalDate paymentDate,

        @NotBlank(message = "Payment method is required")
        String paymentMethod,

        @Size(max = 120, message = "Reference number cannot exceed 120 characters")
        String referenceNo,

        @Size(max = 500, message = "Notes cannot exceed 500 characters")
        String notes,

        @Size(max = 80)
        String idempotencyKey
) {}
