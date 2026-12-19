package com.roommanagement.service;

import com.roommanagement.dto.DashboardRoomRowResponse;
import com.roommanagement.dto.DashboardSummaryResponse;
import com.roommanagement.dto.DashboardSummaryResponse.MonthlyFinancialPoint;
import com.roommanagement.dto.DashboardSummaryResponse.RecentActivityItem;
import com.roommanagement.dto.DashboardTenantRowResponse;
import com.roommanagement.dto.RoomChargeConfigResponse;
import com.roommanagement.entity.*;
import com.roommanagement.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class DashboardService {

    private static final DateTimeFormatter LABEL_FMT = DateTimeFormatter.ofPattern("MMM yyyy");

    private final RoomRepository rooms;
    private final TenantRepository tenants;
    private final TenancyRepository tenancies;
    private final InvoiceRepository invoices;
    private final InvoiceItemRepository invoiceItems;
    private final PaymentRepository payments;
    private final UserRepository users;
    private final UtilityService utilityService;
    private final InvoiceService invoiceService;

    public DashboardService(
            RoomRepository rooms,
            TenantRepository tenants,
            TenancyRepository tenancies,
            InvoiceRepository invoices,
            InvoiceItemRepository invoiceItems,
            PaymentRepository payments,
            UserRepository users,
            UtilityService utilityService,
            InvoiceService invoiceService
    ) {
        this.rooms = rooms;
        this.tenants = tenants;
        this.tenancies = tenancies;
        this.invoices = invoices;
        this.invoiceItems = invoiceItems;
        this.payments = payments;
        this.users = users;
        this.utilityService = utilityService;
        this.invoiceService = invoiceService;
    }

    @Transactional
    public DashboardSummaryResponse getSummary(String email, Integer warningDaysOverride) {
        // Ensure all active tenancies (including expired subscriptions still occupying a room)
        // have monthly bills generated up to current month before computing totals.
        invoiceService.syncActiveTenancyBills(email);

        int warningDays = resolveWarningDays(email, warningDaysOverride);

        List<Room> ownerRooms = rooms.findByOwnerEmailAndArchivedFalseOrderByCreatedAtDesc(email);
        List<Tenant> ownerTenants = tenants.findByOwnerEmailAndDeletedFalseOrderByCreatedAtDesc(email);
        List<Tenancy> activeTenancyList = tenancies
                .findByRoomOwnerEmailAndStatusOrderByStartDateDescTenancyIdDesc(email, "ACTIVE");
        List<Invoice> ownerInvoices = invoices
                .findByTenancyRoomOwnerEmailOrderByBillingMonthDescInvoiceIdDesc(email);
        List<InvoiceItem> ownerItems = invoiceItems.findAllByOwnerEmail(email);
        List<Payment> ownerPayments = payments
                .findByInvoiceTenancyRoomOwnerEmailOrderByPaymentDateDescPaymentIdDesc(email);

        long totalRooms = ownerRooms.size();
        Set<Long> occupiedRoomIds = new HashSet<>();
        for (Tenancy t : activeTenancyList) {
            occupiedRoomIds.add(t.getRoom().getRoomId());
        }
        long occupiedRooms = ownerRooms.stream()
                .filter(r -> occupiedRoomIds.contains(r.getRoomId()))
                .count();
        long availableRooms = ownerRooms.stream()
                .filter(r -> !occupiedRoomIds.contains(r.getRoomId()) && !"INACTIVE".equalsIgnoreCase(r.getStatus()))
                .count();
        double occupancyPct = totalRooms > 0
                ? BigDecimal.valueOf(occupiedRooms * 100.0 / totalRooms).setScale(1, RoundingMode.HALF_UP).doubleValue()
                : 0.0;

        long activeTenants = activeTenancyList.size();
        long totalTenants = ownerTenants.size();

        long expiringSoonTenants = activeTenancyList.stream()
                .filter(t -> "EXPIRING_SOON".equals(TenantService.computeExpiryStatus(t, warningDays)))
                .count();
        long expiredTenants = activeTenancyList.stream()
                .filter(t -> "EXPIRED".equals(TenantService.computeExpiryStatus(t, warningDays)))
                .count();

        BigDecimal expectedMonthlyRent = activeTenancyList.stream()
                .map(t -> t.getMonthlyRent() != null ? t.getMonthlyRent() : t.getRoom().getRent())
                .filter(Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal totalDueRent = BigDecimal.ZERO;
        BigDecimal totalAdditionalChargesDue = BigDecimal.ZERO;
        for (InvoiceItem item : ownerItems) {
            BigDecimal due = item.getAmount().subtract(item.getPaidAmount()).max(BigDecimal.ZERO);
            if ("RENT".equalsIgnoreCase(item.getChargeType().getChargeName())) {
                totalDueRent = totalDueRent.add(due);
            } else {
                totalAdditionalChargesDue = totalAdditionalChargesDue.add(due);
            }
        }
        totalDueRent = totalDueRent.setScale(2, RoundingMode.HALF_UP);
        totalAdditionalChargesDue = totalAdditionalChargesDue.setScale(2, RoundingMode.HALF_UP);
        BigDecimal totalDueAmount = totalDueRent.add(totalAdditionalChargesDue).setScale(2, RoundingMode.HALF_UP);

        BigDecimal totalBilled = ownerInvoices.stream()
                .map(Invoice::getTotalAmount)
                .filter(Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal amountReceived = ownerPayments.stream()
                .map(Payment::getAmountPaid)
                .filter(Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        Map<YearMonth, BigDecimal[]> monthMap = new TreeMap<>();
        for (Invoice inv : ownerInvoices) {
            YearMonth ym = YearMonth.from(inv.getBillingMonth());
            BigDecimal[] vals = monthMap.computeIfAbsent(ym, k -> new BigDecimal[]{BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO});
            BigDecimal total = inv.getTotalAmount() != null ? inv.getTotalAmount() : BigDecimal.ZERO;
            BigDecimal paid = inv.getAmountPaid() != null ? inv.getAmountPaid() : BigDecimal.ZERO;
            vals[0] = vals[0].add(total);
            vals[1] = vals[1].add(paid);
            vals[2] = vals[2].add(total.subtract(paid).max(BigDecimal.ZERO));
        }

        List<MonthlyFinancialPoint> monthlyFinancials = monthMap.entrySet().stream()
                .map(e -> new MonthlyFinancialPoint(
                        e.getKey().toString(),
                        e.getKey().format(LABEL_FMT),
                        e.getValue()[0].setScale(2, RoundingMode.HALF_UP),
                        e.getValue()[1].setScale(2, RoundingMode.HALF_UP),
                        e.getValue()[2].setScale(2, RoundingMode.HALF_UP)
                ))
                .toList();

        List<RecentActivityItem> activities = new ArrayList<>();
        ownerRooms.stream().limit(4).forEach(r ->
                activities.add(new RecentActivityItem(
                        "ROOM",
                        "Room " + r.getRoomNo() + " added",
                        "Base rent ₹" + r.getRent() + " · " + r.getStatus(),
                        r.getCreatedAt()
                ))
        );
        tenants.findTop15ByOwnerEmailAndDeletedFalseOrderByCreatedAtDesc(email).stream().limit(4).forEach(t ->
                activities.add(new RecentActivityItem(
                        "TENANT",
                        "Tenant " + t.getName() + " added",
                        t.getPhone(),
                        t.getCreatedAt()
                ))
        );
        payments.findTop15ByInvoiceTenancyRoomOwnerEmailOrderByCreatedAtDesc(email).stream().limit(4).forEach(p ->
                activities.add(new RecentActivityItem(
                        "PAYMENT",
                        "Payment ₹" + p.getAmountPaid() + " received",
                        p.getInvoice().getTenancy().getTenant().getName() + " · " + p.getPaymentMethod(),
                        p.getCreatedAt()
                ))
        );

        activities.sort(Comparator.comparing(
                RecentActivityItem::timestamp,
                Comparator.nullsLast(Comparator.reverseOrder())
        ));

        return new DashboardSummaryResponse(
                totalRooms,
                availableRooms,
                occupiedRooms,
                occupancyPct,
                activeTenants,
                totalTenants,
                expiringSoonTenants,
                expiredTenants,
                warningDays,
                expectedMonthlyRent,
                totalDueRent,
                totalAdditionalChargesDue,
                totalDueAmount,
                totalBilled,
                amountReceived,
                totalDueAmount,
                monthlyFinancials,
                activities.stream().limit(10).toList()
        );
    }

    /**
     * Room-wise dashboard rows (Master Requirement Section 5.2):
     * One row represents exactly one non-archived room.
     */
    @Transactional
    public List<DashboardRoomRowResponse> getRoomRows(String email, Integer warningDaysOverride) {
        invoiceService.syncActiveTenancyBills(email);
        int warningDays = resolveWarningDays(email, warningDaysOverride);

        List<Room> ownerRooms = rooms.findByOwnerEmailAndArchivedFalseOrderByCreatedAtDesc(email);
        List<Tenancy> activeTenancies = tenancies
                .findByRoomOwnerEmailAndStatusOrderByStartDateDescTenancyIdDesc(email, "ACTIVE");
        List<InvoiceItem> allItems = invoiceItems.findAllByOwnerEmail(email);

        Map<Long, Tenancy> activeByRoom = new HashMap<>();
        for (Tenancy t : activeTenancies) {
            activeByRoom.putIfAbsent(t.getRoom().getRoomId(), t);
        }

        Map<Long, List<InvoiceItem>> itemsByTenant = new HashMap<>();
        for (InvoiceItem item : allItems) {
            Long tid = item.getInvoice().getTenancy().getTenant().getTenantId();
            itemsByTenant.computeIfAbsent(tid, k -> new ArrayList<>()).add(item);
        }

        List<DashboardRoomRowResponse> rows = new ArrayList<>();
        for (Room room : ownerRooms) {
            Tenancy active = activeByRoom.get(room.getRoomId());
            List<RoomChargeConfigResponse> charges = utilityService.listAllRoomCharges(room.getRoomId(), email);

            if (active == null) {
                rows.add(new DashboardRoomRowResponse(
                        room.getRoomId(),
                        room.getRoomNo(),
                        room.getRent(),
                        room.getDescription(),
                        room.getStatus(),
                        false,
                        null,
                        null,
                        null,
                        null,
                        BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP),
                        BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP),
                        BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP),
                        BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP),
                        null,
                        null,
                        null,
                        "AVAILABLE",
                        "PAID",
                        charges
                ));
                continue;
            }

            Tenant tenant = active.getTenant();
            List<InvoiceItem> tItems = itemsByTenant.getOrDefault(tenant.getTenantId(), List.of());

            BigDecimal dueRent = BigDecimal.ZERO;
            BigDecimal extraDue = BigDecimal.ZERO;
            BigDecimal totalBilled = BigDecimal.ZERO;
            BigDecimal totalPaid = BigDecimal.ZERO;
            boolean hasOverdue = false;

            for (InvoiceItem it : tItems) {
                BigDecimal amt = it.getAmount() != null ? it.getAmount() : BigDecimal.ZERO;
                BigDecimal paid = it.getPaidAmount() != null ? it.getPaidAmount() : BigDecimal.ZERO;
                BigDecimal due = amt.subtract(paid).max(BigDecimal.ZERO);
                totalBilled = totalBilled.add(amt);
                totalPaid = totalPaid.add(paid);
                if ("RENT".equalsIgnoreCase(it.getChargeType().getChargeName())) {
                    dueRent = dueRent.add(due);
                } else {
                    extraDue = extraDue.add(due);
                }
                if (due.signum() > 0 && "OVERDUE".equals(
                        InvoiceService.resolveStatus(amt, paid, it.getInvoice().getDueDate()))) {
                    hasOverdue = true;
                }
            }

            BigDecimal totalDue = dueRent.add(extraDue).setScale(2, RoundingMode.HALF_UP);
            String paymentStatus;
            if (totalBilled.signum() == 0) {
                paymentStatus = "PENDING";
            } else if (totalDue.signum() == 0) {
                paymentStatus = "PAID";
            } else if (hasOverdue) {
                paymentStatus = "OVERDUE";
            } else if (totalPaid.signum() > 0) {
                paymentStatus = "PARTIALLY_PAID";
            } else {
                paymentStatus = "PENDING";
            }

            rows.add(new DashboardRoomRowResponse(
                    room.getRoomId(),
                    room.getRoomNo(),
                    room.getRent(),
                    room.getDescription(),
                    "OCCUPIED",
                    true,
                    active.getTenancyId(),
                    tenant.getTenantId(),
                    tenant.getName(),
                    tenant.getPhone(),
                    active.getMonthlyRent() != null ? active.getMonthlyRent() : room.getRent(),
                    dueRent.setScale(2, RoundingMode.HALF_UP),
                    extraDue.setScale(2, RoundingMode.HALF_UP),
                    totalDue,
                    active.getStartDate(),
                    active.getExpiryDate(),
                    TenantService.computeRemainingDays(active),
                    TenantService.computeExpiryStatus(active, warningDays),
                    paymentStatus,
                    charges
            ));
        }

        // Natural room number sort so 101, 102, 201 appear in clean order
        rows.sort(Comparator.comparing(DashboardRoomRowResponse::roomNo, Comparator.nullsLast(String::compareToIgnoreCase)));
        return rows;
    }

    @Transactional
    public List<DashboardTenantRowResponse> getTenantRows(String email, Integer warningDaysOverride) {
        invoiceService.syncActiveTenancyBills(email);
        int warningDays = resolveWarningDays(email, warningDaysOverride);

        List<Tenant> ownerTenants = tenants.findByOwnerEmailAndDeletedFalseOrderByCreatedAtDesc(email);
        List<InvoiceItem> allItems = invoiceItems.findAllByOwnerEmail(email);

        Map<Long, List<InvoiceItem>> itemsByTenant = new HashMap<>();
        for (InvoiceItem item : allItems) {
            Long tid = item.getInvoice().getTenancy().getTenant().getTenantId();
            itemsByTenant.computeIfAbsent(tid, k -> new ArrayList<>()).add(item);
        }

        List<DashboardTenantRowResponse> rows = new ArrayList<>();
        for (Tenant tenant : ownerTenants) {
            Tenancy active = tenancies.findFirstByTenantTenantIdAndStatus(tenant.getTenantId(), "ACTIVE").orElse(null);
            List<InvoiceItem> tItems = itemsByTenant.getOrDefault(tenant.getTenantId(), List.of());

            BigDecimal dueRent = BigDecimal.ZERO;
            BigDecimal extraDue = BigDecimal.ZERO;
            BigDecimal totalBilled = BigDecimal.ZERO;
            BigDecimal totalPaid = BigDecimal.ZERO;
            boolean hasOverdue = false;

            for (InvoiceItem it : tItems) {
                BigDecimal amt = it.getAmount() != null ? it.getAmount() : BigDecimal.ZERO;
                BigDecimal paid = it.getPaidAmount() != null ? it.getPaidAmount() : BigDecimal.ZERO;
                BigDecimal due = amt.subtract(paid).max(BigDecimal.ZERO);
                totalBilled = totalBilled.add(amt);
                totalPaid = totalPaid.add(paid);
                if ("RENT".equalsIgnoreCase(it.getChargeType().getChargeName())) {
                    dueRent = dueRent.add(due);
                } else {
                    extraDue = extraDue.add(due);
                }
                if (due.signum() > 0 && "OVERDUE".equals(
                        InvoiceService.resolveStatus(amt, paid, it.getInvoice().getDueDate()))) {
                    hasOverdue = true;
                }
            }

            BigDecimal totalDue = dueRent.add(extraDue).setScale(2, RoundingMode.HALF_UP);
            if (active == null && totalDue.signum() == 0 && !"ACTIVE".equalsIgnoreCase(tenant.getStatus())) {
                continue;
            }

            String paymentStatus;
            if (totalBilled.signum() == 0) {
                paymentStatus = active != null ? "PENDING" : "PAID";
            } else if (totalDue.signum() == 0) {
                paymentStatus = "PAID";
            } else if (hasOverdue) {
                paymentStatus = "OVERDUE";
            } else if (totalPaid.signum() > 0) {
                paymentStatus = "PARTIALLY_PAID";
            } else {
                paymentStatus = "PENDING";
            }

            rows.add(new DashboardTenantRowResponse(
                    tenant.getTenantId(),
                    tenant.getName(),
                    tenant.getPhone(),
                    active != null ? active.getTenancyId() : null,
                    active != null ? active.getRoom().getRoomId() : null,
                    active != null ? active.getRoom().getRoomNo() : null,
                    active != null ? active.getMonthlyRent() : BigDecimal.ZERO,
                    dueRent.setScale(2, RoundingMode.HALF_UP),
                    extraDue.setScale(2, RoundingMode.HALF_UP),
                    totalDue,
                    active != null ? active.getStartDate() : null,
                    active != null ? active.getExpiryDate() : null,
                    active != null ? TenantService.computeRemainingDays(active) : null,
                    active != null ? TenantService.computeExpiryStatus(active, warningDays) : "UNASSIGNED",
                    paymentStatus
            ));
        }

        return rows;
    }

    private int resolveWarningDays(String email, Integer override) {
        if (override != null && override > 0 && override <= 90) {
            return override;
        }
        return users.findByEmail(email)
                .map(User::getExpiryWarningDays)
                .orElse(TenantService.DEFAULT_EXPIRY_WARNING_DAYS);
    }
}
