package com.roommanagement.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record InvoiceItemResponse(
        Long itemId,
        Long invoiceId,
        String invoiceNumber,
        Long chargeTypeId,
        String chargeName,
        String calculationType,
        String description,
        LocalDate billingMonth,
        LocalDate dueDate,
        BigDecimal units,
        BigDecimal perUnitCharge,
        BigDecimal amount,
        BigDecimal paidAmount,
        BigDecimal dueAmount,
        String status
) {}
