package com.roommanagement.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record RoomRequest(
        @NotBlank(message = "Room number is required")
        @Size(max = 50, message = "Room number cannot exceed 50 characters")
        String roomNo,

        @DecimalMin(
                value = "0.0",
                inclusive = false,
                message = "Rent must be greater than zero"
        )
        BigDecimal rent,

        LocalDate rentEffectiveDate,

        LocalDate createdDate,

        @Size(max = 1000, message = "Description cannot exceed 1000 characters")
        String description,

        String status,

        @Valid
        List<RoomChargeInput> charges
) {}
