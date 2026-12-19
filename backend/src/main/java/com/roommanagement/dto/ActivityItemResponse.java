package com.roommanagement.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record ActivityItemResponse(
        String type,
        String title,
        String description,
        String tenantName,
        String roomNo,
        BigDecimal amount,
        LocalDateTime timestamp
) {}
