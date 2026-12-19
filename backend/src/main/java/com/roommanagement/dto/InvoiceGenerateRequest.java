package com.roommanagement.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;

public record InvoiceGenerateRequest(
        Long tenancyId,

        @NotBlank(message = "Billing month (YYYY-MM) is required")
        String billingMonth,

        LocalDate dueDate,

        Boolean includeUtilities,

        @Valid
        List<ExtraChargeItemRequest> extraItems,

        @Size(max = 500, message = "Notes cannot exceed 500 characters")
        String notes
) {}
