package com.roommanagement.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record UserSettingsRequest(
        @NotNull(message = "Expiry warning days is required")
        @Min(value = 1, message = "Warning period must be at least 1 day")
        @Max(value = 90, message = "Warning period cannot exceed 90 days")
        Integer expiryWarningDays
) {}
