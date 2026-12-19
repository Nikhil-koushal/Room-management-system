package com.roommanagement.dto;
import jakarta.validation.constraints.*;
public record RegisterRequest(@NotBlank String name,@Email @NotBlank String email,String address,@NotBlank @Size(min=8) String password) {}
