package com.roommanagement.dto;

import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record VacateRequest(
        LocalDate endDate,
        @Size(max = 500, message = "Notes cannot exceed 500 characters")
        String notes
) {}
