package com.roommanagement.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

public record PaymentResponse(
        Long paymentId,
        Long invoiceId,
        String invoiceNumber,
        Long invoiceItemId,
        String chargeName,
        String paymentCategory,
        Long tenancyId,
        Long roomId,
        String roomNo,
        Long tenantId,
        String tenantName,
        BigDecimal amountPaid,
        LocalDate paymentDate,
        String paymentMethod,
        String referenceNo,
        String notes,
        LocalDateTime createdAt
) {}
