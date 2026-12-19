package com.roommanagement.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ChargeTypeRequest(
        @NotBlank(message = "Charge name is required")
        @Size(max = 80, message = "Charge name cannot exceed 80 characters")
        String chargeName,

        @NotBlank(message = "Calculation type is required")
        String calculationType
) {}
