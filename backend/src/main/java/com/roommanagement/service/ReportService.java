package com.roommanagement.service;

import com.roommanagement.dto.InvoiceResponse;
import com.roommanagement.dto.ReportResponse;
import com.roommanagement.entity.*;
import com.roommanagement.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.*;

@Service
public class ReportService {

    private final RoomRepository rooms;
    private final TenantRepository tenants;
    private final TenancyRepository tenancies;
    private final InvoiceService invoiceService;
    private final PaymentRepository payments;
    private final MeterReadingRepository meterReadings;

    public ReportService(
            RoomRepository rooms,
            TenantRepository tenants,
            TenancyRepository tenancies,
            InvoiceService invoiceService,
            PaymentRepository payments,
            MeterReadingRepository meterReadings
    ) {
        this.rooms = rooms;
        this.tenants = tenants;
        this.tenancies = tenancies;
        this.invoiceService = invoiceService;
        this.payments = payments;
        this.meterReadings = meterReadings;
    }

    @Transactional(readOnly = true)
    public ReportResponse generateReport(
            String email,
            String type,
            Integer month,
            Integer year,
            LocalDate fromDate,
            LocalDate toDate
    ) {
        String reportType = type == null ? "MONTHLY_INCOME" : type.trim().toUpperCase();

        return switch (reportType) {
            case "MONTHLY_INCOME" -> monthlyIncomeReport(email, month, year);
            case "PENDING_RENT" -> pendingRentReport(email, month, year);
            case "ROOM_OCCUPANCY" -> roomOccupancyReport(email);
            case "TENANT" -> tenantReport(email);
            case "ELECTRICITY" -> electricityReport(email, month, year);
            case "WATER" -> utilityChargeReport(email, "WATER", "Water Charges Report", month, year);
            case "GARBAGE" -> utilityChargeReport(email, "GARBAGE", "Garbage Charges Report", month, year);
            case "PAYMENT_HISTORY" -> paymentHistoryReport(email, fromDate, toDate);
            default -> throw new IllegalArgumentException("Unsupported report type: " + reportType);
        };
    }

    private ReportResponse monthlyIncomeReport(String email, Integer month, Integer year) {
        List<InvoiceResponse> list = invoiceService.listInvoices(email, month, year, null, null, null);
        List<String> cols = List.of("Invoice #", "Billing Month", "Room", "Tenant", "Billed", "Received", "Outstanding", "Status");
        List<Map<String, Object>> rows = new ArrayList<>();
        BigDecimal totalBilled = BigDecimal.ZERO;
        BigDecimal totalReceived = BigDecimal.ZERO;
        BigDecimal totalOutstanding = BigDecimal.ZERO;

        for (InvoiceResponse inv : list) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("Invoice #", inv.invoiceNumber());
            row.put("Billing Month", inv.billingMonth().toString().substring(0, 7));
            row.put("Room", inv.roomNo());
            row.put("Tenant", inv.tenantName());
            row.put("Billed", inv.totalAmount());
            row.put("Received", inv.amountPaid());
            row.put("Outstanding", inv.outstandingBalance());
            row.put("Status", inv.status());
            rows.add(row);
            totalBilled = totalBilled.add(inv.totalAmount());
            totalReceived = totalReceived.add(inv.amountPaid());
            totalOutstanding = totalOutstanding.add(inv.outstandingBalance());
        }

        return new ReportResponse("MONTHLY_INCOME", "Monthly Income Report", cols, rows,
                Map.of("totalBilled", totalBilled, "totalReceived", totalReceived, "totalOutstanding", totalOutstanding));
    }

    private ReportResponse pendingRentReport(String email, Integer month, Integer year) {
        List<InvoiceResponse> list = invoiceService.listInvoices(email, month, year, null, null, null).stream()
                .filter(inv -> inv.outstandingBalance().signum() > 0)
                .toList();
        List<String> cols = List.of("Invoice #", "Room", "Tenant", "Phone", "Billing Month", "Due Date", "Total", "Paid", "Outstanding", "Status");
        List<Map<String, Object>> rows = new ArrayList<>();
        BigDecimal totalOutstanding = BigDecimal.ZERO;

        for (InvoiceResponse inv : list) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("Invoice #", inv.invoiceNumber());
            row.put("Room", inv.roomNo());
            row.put("Tenant", inv.tenantName());
            row.put("Phone", inv.tenantPhone());
            row.put("Billing Month", inv.billingMonth().toString().substring(0, 7));
            row.put("Due Date", inv.dueDate() != null ? inv.dueDate().toString() : "");
            row.put("Total", inv.totalAmount());
            row.put("Paid", inv.amountPaid());
            row.put("Outstanding", inv.outstandingBalance());
            row.put("Status", inv.status());
            rows.add(row);
            totalOutstanding = totalOutstanding.add(inv.outstandingBalance());
        }

        return new ReportResponse("PENDING_RENT", "Pending Rent Report", cols, rows,
                Map.of("totalOutstanding", totalOutstanding));
    }

    private ReportResponse roomOccupancyReport(String email) {
        List<Room> list = rooms.findByOwnerEmailAndArchivedFalseOrderByCreatedAtDesc(email);
        List<String> cols = List.of("Room #", "Monthly Rent", "Status", "Current Tenant", "Move-in Date");
        List<Map<String, Object>> rows = new ArrayList<>();
        BigDecimal totalRent = BigDecimal.ZERO;

        for (Room r : list) {
            Tenancy active = tenancies.findFirstByRoomRoomIdAndStatus(r.getRoomId(), "ACTIVE").orElse(null);
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("Room #", r.getRoomNo());
            row.put("Monthly Rent", r.getRent());
            row.put("Status", r.getStatus());
            row.put("Current Tenant", active != null ? active.getTenant().getName() : "—");
            row.put("Move-in Date", active != null && active.getStartDate() != null ? active.getStartDate().toString() : "—");
            rows.add(row);
            totalRent = totalRent.add(r.getRent());
        }

        return new ReportResponse("ROOM_OCCUPANCY", "Room Occupancy Report", cols, rows,
                Map.of("totalBaseRent", totalRent));
    }

    private ReportResponse tenantReport(String email) {
        List<Tenant> list = tenants.findByOwnerEmailAndDeletedFalseOrderByCreatedAtDesc(email);
        List<String> cols = List.of("Name", "Phone", "Email", "Status", "Current Room", "Move-in Date");
        List<Map<String, Object>> rows = new ArrayList<>();

        for (Tenant t : list) {
            Tenancy active = tenancies.findFirstByTenantTenantIdAndStatus(t.getTenantId(), "ACTIVE").orElse(null);
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("Name", t.getName());
            row.put("Phone", t.getPhone());
            row.put("Email", t.getEmail() != null ? t.getEmail() : "—");
            row.put("Status", t.getStatus());
            row.put("Current Room", active != null ? active.getRoom().getRoomNo() : "Unassigned");
            row.put("Move-in Date", active != null && active.getStartDate() != null ? active.getStartDate().toString() : "—");
            rows.add(row);
        }

        return new ReportResponse("TENANT", "Tenant Report", cols, rows, Map.of());
    }

    private ReportResponse electricityReport(String email, Integer month, Integer year) {
        List<MeterReading> list = meterReadings.findByRoomOwnerEmailOrderByBillingMonthDescReadingDateDescReadingIdDesc(email)
                .stream()
                .filter(m -> month == null || m.getBillingMonth().getMonthValue() == month)
                .filter(m -> year == null || m.getBillingMonth().getYear() == year)
                .toList();

        List<String> cols = List.of("Room", "Billing Month", "Reading Date", "Previous", "Current", "Units", "Rate/Unit", "Total Charge");
        List<Map<String, Object>> rows = new ArrayList<>();
        BigDecimal totalUnits = BigDecimal.ZERO;
        BigDecimal totalCharge = BigDecimal.ZERO;

        for (MeterReading m : list) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("Room", m.getRoom().getRoomNo());
            row.put("Billing Month", m.getBillingMonth().toString().substring(0, 7));
            row.put("Reading Date", m.getReadingDate().toString());
            row.put("Previous", m.getPreviousReading());
            row.put("Current", m.getReadingValue());
            row.put("Units", m.getUnitsConsumed());
            row.put("Rate/Unit", m.getRatePerUnit());
            row.put("Total Charge", m.getTotalCharge());
            rows.add(row);
            totalUnits = totalUnits.add(m.getUnitsConsumed());
            totalCharge = totalCharge.add(m.getTotalCharge());
        }

        return new ReportResponse("ELECTRICITY", "Electricity Charges Report", cols, rows,
                Map.of("totalUnits", totalUnits.setScale(3, RoundingMode.HALF_UP), "totalCharge", totalCharge));
    }

    private ReportResponse utilityChargeReport(String email, String chargeName, String title, Integer month, Integer year) {
        List<InvoiceResponse> invoices = invoiceService.listInvoices(email, month, year, null, null, null);
        List<String> cols = List.of("Invoice #", "Billing Month", "Room", "Tenant", "Charge Amount", "Invoice Status");
        List<Map<String, Object>> rows = new ArrayList<>();
        BigDecimal total = BigDecimal.ZERO;

        for (InvoiceResponse inv : invoices) {
            BigDecimal amt = chargeName.equals("WATER") ? inv.waterAmount() : inv.garbageAmount();
            if (amt.signum() > 0) {
                Map<String, Object> row = new LinkedHashMap<>();
                row.put("Invoice #", inv.invoiceNumber());
                row.put("Billing Month", inv.billingMonth().toString().substring(0, 7));
                row.put("Room", inv.roomNo());
                row.put("Tenant", inv.tenantName());
                row.put("Charge Amount", amt);
                row.put("Invoice Status", inv.status());
                rows.add(row);
                total = total.add(amt);
            }
        }

        return new ReportResponse(chargeName, title, cols, rows, Map.of("totalCharge", total));
    }

    private ReportResponse paymentHistoryReport(String email, LocalDate fromDate, LocalDate toDate) {
        List<Payment> list = payments.findByInvoiceTenancyRoomOwnerEmailOrderByPaymentDateDescPaymentIdDesc(email)
                .stream()
                .filter(p -> fromDate == null || !p.getPaymentDate().isBefore(fromDate))
                .filter(p -> toDate == null || !p.getPaymentDate().isAfter(toDate))
                .toList();

        List<String> cols = List.of("Payment ID", "Date", "Invoice #", "Room", "Tenant", "Method", "Reference", "Amount");
        List<Map<String, Object>> rows = new ArrayList<>();
        BigDecimal totalPaid = BigDecimal.ZERO;

        for (Payment p : list) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("Payment ID", p.getPaymentId());
            row.put("Date", p.getPaymentDate().toString());
            row.put("Invoice #", p.getInvoice().getInvoiceNumber());
            row.put("Room", p.getInvoice().getTenancy().getRoom().getRoomNo());
            row.put("Tenant", p.getInvoice().getTenancy().getTenant().getName());
            row.put("Method", p.getPaymentMethod());
            row.put("Reference", p.getReferenceNo() != null ? p.getReferenceNo() : "—");
            row.put("Amount", p.getAmountPaid());
            rows.add(row);
            totalPaid = totalPaid.add(p.getAmountPaid());
        }

        return new ReportResponse("PAYMENT_HISTORY", "Payment History Report", cols, rows,
                Map.of("totalPaid", totalPaid));
    }
}
