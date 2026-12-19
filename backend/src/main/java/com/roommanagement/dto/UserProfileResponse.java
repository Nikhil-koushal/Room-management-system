package com.roommanagement.dto;

import java.time.LocalDateTime;

public record UserProfileResponse(
        Long userId,
        String name,
        String email,
        String address,
        Integer expiryWarningDays,
        LocalDateTime createdAt
) {}
