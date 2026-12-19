package com.roommanagement.dto;

public record ChargeTypeResponse(
        Long chargeTypeId,
        String chargeName,
        String calculationType,
        boolean systemDefault
) {}
