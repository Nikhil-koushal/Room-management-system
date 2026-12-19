package com.roommanagement.dto;

import java.math.BigDecimal;

public record RoomChargeConfigResponse(
        Long configId,
        Long roomId,
        String roomNo,
        Long chargeTypeId,
        String chargeName,
        String calculationType,
        BigDecimal fixedAmount,
        BigDecimal perUnitCharge,
        String billingFrequency,
        boolean active
) {}
