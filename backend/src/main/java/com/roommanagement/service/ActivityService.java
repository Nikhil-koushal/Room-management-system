package com.roommanagement.service;

import com.roommanagement.dto.ActivityItemResponse;
import com.roommanagement.entity.*;
import com.roommanagement.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

@Service
public class ActivityService {

    private final RoomRepository rooms;
    private final TenantRepository tenants;
    private final TenancyRepository tenancies;
    private final InvoiceRepository invoices;
    private final PaymentRepository payments;
    private final MeterReadingRepository meterReadings;

    public ActivityService(
            RoomRepository rooms,
            TenantRepository tenants,
            TenancyRepository tenancies,
            InvoiceRepository invoices,
            PaymentRepository payments,
            MeterReadingRepository meterReadings
    ) {
        this.rooms = rooms;
        this.tenants = tenants;
        this.tenancies = tenancies;
        this.invoices = invoices;
        this.payments = payments;
        this.meterReadings = meterReadings;
    }

    @Transactional(readOnly = true)
    public List<ActivityItemResponse> listActivities(String email, String typeFilter) {
        List<ActivityItemResponse> list = new ArrayList<>();

        for (Room r : rooms.findByOwnerEmailAndArchivedFalseOrderByCreatedAtDesc(email)) {
            list.add(new ActivityItemResponse(
                    "ROOM_ADDED",
                    "Room " + r.getRoomNo() + " added",
                    "Monthly rent ₹" + r.getRent() + " · Status: " + r.getStatus(),
                    null,
                    r.getRoomNo(),
                    r.getRent(),
                    r.getCreatedAt()
            ));
        }

        for (Tenant t : tenants.findTop15ByOwnerEmailAndDeletedFalseOrderByCreatedAtDesc(email)) {
            list.add(new ActivityItemResponse(
                    "TENANT_ADDED",
                    "Tenant " + t.getName() + " added",
                    "Phone: " + t.getPhone(),
                    t.getName(),
                    null,
                    null,
                    t.getCreatedAt()
            ));
        }

        for (Tenancy ten : tenancies.findTop15ByRoomOwnerEmailOrderByCreatedAtDesc(email)) {
            String tName = ten.getTenant().getName();
            String rNo = ten.getRoom().getRoomNo();

            list.add(new ActivityItemResponse(
                    "ROOM_ASSIGNED",
                    tName + " assigned to Room " + rNo,
                    "Move-in " + ten.getStartDate() + (ten.getExpiryDate() != null ? " · Expiry " + ten.getExpiryDate() : ""),
                    tName,
                    rNo,
                    ten.getMonthlyRent(),
                    ten.getCreatedAt()
            ));

            if ("ENDED".equalsIgnoreCase(ten.getStatus()) && ten.getEndDate() != null) {
                list.add(new ActivityItemResponse(
                        "TENANT_VACATED",
                        tName + " vacated Room " + rNo,
                        "Vacated on " + ten.getEndDate(),
                        tName,
                        rNo,
                        null,
                        ten.getEndDate().atStartOfDay()
                ));
            } else if ("RENEWED".equalsIgnoreCase(ten.getStatus()) && ten.getEndDate() != null) {
                list.add(new ActivityItemResponse(
                        "TENANCY_RENEWED",
                        tName + " renewed Room " + rNo,
                        "Previous term archived on " + ten.getEndDate(),
                        tName,
                        rNo,
                        ten.getMonthlyRent(),
                        ten.getEndDate().atStartOfDay()
                ));
            }
        }

        for (Invoice inv : invoices.findTop15ByTenancyRoomOwnerEmailOrderByCreatedAtDesc(email)) {
            String tName = inv.getTenancy().getTenant().getName();
            String rNo = inv.getTenancy().getRoom().getRoomNo();
            list.add(new ActivityItemResponse(
                    "INVOICE_GENERATED",
                    "Invoice " + inv.getInvoiceNumber() + " generated",
                    "Period " + inv.getBillingMonth().toString().substring(0, 7) + " · " + inv.getStatus(),
                    tName,
                    rNo,
                    inv.getTotalAmount(),
                    inv.getCreatedAt()
            ));
        }

        for (Payment p : payments.findTop15ByInvoiceTenancyRoomOwnerEmailOrderByCreatedAtDesc(email)) {
            String tName = p.getInvoice().getTenancy().getTenant().getName();
            String rNo = p.getInvoice().getTenancy().getRoom().getRoomNo();
            String cat = p.getPaymentCategory();
            boolean isRent = "RENT".equalsIgnoreCase(cat)
                    || (p.getInvoiceItem() != null && "RENT".equalsIgnoreCase(p.getInvoiceItem().getChargeType().getChargeName()));
            String chargeLabel = p.getInvoiceItem() != null ? p.getInvoiceItem().getChargeType().getChargeName() : "Invoice";
            list.add(new ActivityItemResponse(
                    isRent ? "RENT_RECEIVED" : "ADDITIONAL_PAYMENT_RECEIVED",
                    isRent ? "Rent payment received" : chargeLabel + " payment received",
                    p.getPaymentMethod() + (p.getReferenceNo() != null ? " · Ref " + p.getReferenceNo() : ""),
                    tName,
                    rNo,
                    p.getAmountPaid(),
                    p.getCreatedAt() != null ? p.getCreatedAt() : p.getPaymentDate().atStartOfDay()
            ));
        }

        for (MeterReading mr : meterReadings.findByRoomOwnerEmailOrderByBillingMonthDescReadingDateDescReadingIdDesc(email).stream().limit(15).toList()) {
            list.add(new ActivityItemResponse(
                    "METER_READING",
                    "Meter reading for Room " + mr.getRoom().getRoomNo(),
                    mr.getUnitsConsumed() + " units @ ₹" + mr.getRatePerUnit(),
                    null,
                    mr.getRoom().getRoomNo(),
                    mr.getTotalCharge(),
                    mr.getCreatedAt()
            ));
        }

        String filter = typeFilter != null ? typeFilter.trim().toUpperCase() : "";
        return list.stream()
                .filter(a -> filter.isEmpty() || "ALL".equals(filter) || a.type().equalsIgnoreCase(filter))
                .sorted(Comparator.comparing(
                        ActivityItemResponse::timestamp,
                        Comparator.nullsLast(Comparator.reverseOrder())
                ))
                .toList();
    }
}
