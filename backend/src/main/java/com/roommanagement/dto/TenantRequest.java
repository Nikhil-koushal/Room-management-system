package com.roommanagement.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;

public record TenantRequest(
        @NotBlank(message = "Full name is required")
        @Size(max = 150, message = "Name cannot exceed 150 characters")
        String name,

        @NotBlank(message = "Phone number is required")
        @Size(max = 30, message = "Phone number cannot exceed 30 characters")
        String phone,

        @Email(message = "Please enter a valid email address")
        @Size(max = 150, message = "Email cannot exceed 150 characters")
        String email,

        @Size(max = 500, message = "Address cannot exceed 500 characters")
        String address,

        @Size(max = 150, message = "Emergency contact cannot exceed 150 characters")
        String emergencyContact,

        @Size(max = 50, message = "ID proof type cannot exceed 50 characters")
        String idProofType,

        @Size(max = 100, message = "ID proof number cannot exceed 100 characters")
        String idProofNumber,

        String status,

        // Optional inline room assignment on creation
        Long roomId,

        LocalDate moveInDate,

        @DecimalMin(value = "0.0", inclusive = false, message = "Monthly rent must be greater than zero")
        BigDecimal monthlyRent,

        @Min(value = 1, message = "Duration must be at least 1 month")
        Integer durationMonths,

        LocalDate expiryDate,

        @Size(max = 500, message = "Notes cannot exceed 500 characters")
        String tenancyNotes,

        Boolean generateInitialInvoice
) {}
