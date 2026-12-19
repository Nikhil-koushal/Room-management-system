package com.roommanagement.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public record InvoiceResponse(
        Long invoiceId,
        String invoiceNumber,
        Long tenancyId,
        Long roomId,
        String roomNo,
        Long tenantId,
        String tenantName,
        String tenantPhone,
        String tenantEmail,
        String ownerName,
        String ownerEmail,
        String ownerAddress,
        LocalDate billingMonth,
        LocalDate dueDate,
        BigDecimal rentAmount,
        BigDecimal electricityAmount,
        BigDecimal waterAmount,
        BigDecimal garbageAmount,
        BigDecimal otherAmount,
        BigDecimal totalAmount,
        BigDecimal amountPaid,
        BigDecimal outstandingBalance,
        String status,
        String notes,
        LocalDateTime createdAt,
        List<InvoiceItemResponse> items,
        List<PaymentResponse> payments
) {}
