package com.roommanagement.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public record TenantProfileResponse(
        Long tenantId,
        String name,
        String phone,
        String email,
        String address,
        String emergencyContact,
        String idProofType,
        String idProofNumber,
        boolean hasAadhaarDocument,
        String aadhaarDocumentName,
        String status,
        LocalDateTime createdAt,

        // Active Room & Tenancy Info
        Long activeTenancyId,
        Long roomId,
        String roomNo,
        String roomStatus,
        String roomDescription,
        BigDecimal roomDefaultRent,
        LocalDate roomRentEffectiveDate,
        LocalDate moveInDate,
        LocalDate expiryDate,
        Integer durationMonths,
        Long remainingDays,
        String expiryStatus,
        BigDecimal monthlyRent,
        List<RoomChargeConfigResponse> applicableCharges,
        List<RoomChargeConfigResponse> allRoomCharges,

        // Financial Summary
        BigDecimal totalRentBilled,
        BigDecimal totalRentPaid,
        BigDecimal totalRentDue,
        BigDecimal totalAdditionalBilled,
        BigDecimal totalAdditionalPaid,
        BigDecimal totalAdditionalDue,
        BigDecimal totalBilled,
        BigDecimal totalPaid,
        BigDecimal grandTotalDue,

        // Charge-wise summary table for Section 7
        List<ChargeSummaryRow> chargeSummaries,

        // Detailed tables
        List<InvoiceItemResponse> allBillItems,
        List<InvoiceItemResponse> additionalCharges,
        List<RentHistoryRow> rentHistory,
        List<PaymentResponse> payments,
        List<TenancyResponse> tenancyHistory
) {
    public record RentHistoryRow(
            Long itemId,
            Long invoiceId,
            String invoiceNumber,
            LocalDate billingMonth,
            LocalDate dueDate,
            BigDecimal rentAmount,
            BigDecimal paidAmount,
            BigDecimal dueAmount,
            LocalDate lastPaymentDate,
            String status
    ) {}

    public record ChargeSummaryRow(
            String chargeName,
            String calculationType,
            BigDecimal totalBilled,
            BigDecimal totalPaid,
            BigDecimal totalDue,
            String status,
            int unpaidItemCount,
            List<InvoiceItemResponse> items
    ) {}
}
