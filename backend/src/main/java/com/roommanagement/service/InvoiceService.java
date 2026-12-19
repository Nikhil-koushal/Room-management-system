package com.roommanagement.service;

import com.roommanagement.dto.*;
import com.roommanagement.entity.*;
import com.roommanagement.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class InvoiceService {

    private static final DateTimeFormatter MONTH_CODE_FMT = DateTimeFormatter.ofPattern("yyyyMM");

    private final InvoiceRepository invoices;
    private final InvoiceItemRepository invoiceItems;
    private final PaymentRepository payments;
    private final TenancyRepository tenancies;
    private final ChargeTypeRepository chargeTypes;
    private final RoomChargeConfigRepository configs;
    private final MeterReadingRepository meterReadings;

    public InvoiceService(
            InvoiceRepository invoices,
            InvoiceItemRepository invoiceItems,
            PaymentRepository payments,
            TenancyRepository tenancies,
            ChargeTypeRepository chargeTypes,
            RoomChargeConfigRepository configs,
            MeterReadingRepository meterReadings
    ) {
        this.invoices = invoices;
        this.invoiceItems = invoiceItems;
        this.payments = payments;
        this.tenancies = tenancies;
        this.chargeTypes = chargeTypes;
        this.configs = configs;
        this.meterReadings = meterReadings;
    }

    @Transactional(readOnly = true)
    public List<InvoiceResponse> listInvoices(
            String email,
            Integer month,
            Integer year,
            String status,
            Long tenantId,
            Long roomId
    ) {
        return invoices.findByTenancyRoomOwnerEmailOrderByBillingMonthDescInvoiceIdDesc(email)
                .stream()
                .map(this::toInvoiceResponse)
                .filter(inv -> month == null || inv.billingMonth().getMonthValue() == month)
                .filter(inv -> year == null || inv.billingMonth().getYear() == year)
                .filter(inv -> tenantId == null || Objects.equals(inv.tenantId(), tenantId))
                .filter(inv -> roomId == null || Objects.equals(inv.roomId(), roomId))
                .filter(inv -> status == null || status.isBlank()
                        || inv.status().equalsIgnoreCase(status.trim()))
                .toList();
    }

    @Transactional(readOnly = true)
    public InvoiceResponse getInvoice(Long invoiceId, String email) {
        Invoice invoice = invoices.findByInvoiceIdAndTenancyRoomOwnerEmail(invoiceId, email)
                .orElseThrow(() -> new NoSuchElementException("Invoice not found"));
        return toInvoiceResponse(invoice);
    }

    @Transactional
    public InvoiceGenerationSummaryResponse generateInvoices(InvoiceGenerateRequest req, String email) {
        LocalDate billingMonth = UtilityService.parseMonth(req.billingMonth());
        LocalDate dueDate = req.dueDate() != null
                ? req.dueDate()
                : billingMonth.withDayOfMonth(Math.min(10, billingMonth.lengthOfMonth()));
        boolean includeUtilities = req.includeUtilities() == null || req.includeUtilities();

        List<Tenancy> targetTenancies;
        boolean singleMode = req.tenancyId() != null;

        if (singleMode) {
            Tenancy tenancy = tenancies.findByTenancyIdAndRoomOwnerEmail(req.tenancyId(), email)
                    .orElseThrow(() -> new NoSuchElementException("Tenancy not found"));
            if (!"ACTIVE".equalsIgnoreCase(tenancy.getStatus())) {
                throw new IllegalArgumentException("Invoices can only be generated for ACTIVE tenancies");
            }
            if (invoices.existsByTenancyTenancyIdAndBillingMonth(tenancy.getTenancyId(), billingMonth)) {
                throw new IllegalArgumentException("Invoice already exists for this tenancy and billing month");
            }
            targetTenancies = List.of(tenancy);
        } else {
            targetTenancies = tenancies
                    .findByRoomOwnerEmailAndStatusOrderByStartDateDescTenancyIdDesc(email, "ACTIVE");
            if (targetTenancies.isEmpty()) {
                throw new IllegalArgumentException("No active tenancies found to generate invoices");
            }
        }

        List<InvoiceResponse> generated = new ArrayList<>();
        int skipped = 0;

        for (Tenancy tenancy : targetTenancies) {
            if (invoices.existsByTenancyTenancyIdAndBillingMonth(tenancy.getTenancyId(), billingMonth)) {
                skipped++;
                continue;
            }
            Invoice created = createSingleInvoice(
                    tenancy,
                    billingMonth,
                    dueDate,
                    includeUtilities,
                    singleMode ? req.extraItems() : null,
                    req.notes(),
                    email
            );
            generated.add(toInvoiceResponse(created));
        }

        return new InvoiceGenerationSummaryResponse(generated.size(), skipped, generated);
    }

    /**
     * Ensures every ACTIVE tenancy belonging to the owner has monthly bills generated
     * from its startDate month through the current month (even if subscription is EXPIRED,
     * because an expired subscription does not mean the tenant vacated).
     * Never creates duplicate bills for the same tenancy or same room+tenant+month.
     */
    @Transactional
    public void syncActiveTenancyBills(String email) {
        List<Tenancy> activeTenancies = tenancies
                .findByRoomOwnerEmailAndStatusOrderByStartDateDescTenancyIdDesc(email, "ACTIVE");
        for (Tenancy tenancy : activeTenancies) {
            ensureMonthlyBillsUpToCurrent(tenancy, email);
        }
    }

    @Transactional
    public int ensureMonthlyBillsUpToCurrent(Tenancy tenancy, String email) {
        if (tenancy == null || !"ACTIVE".equalsIgnoreCase(tenancy.getStatus()) || tenancy.getStartDate() == null) {
            return 0;
        }
        LocalDate startMonth = tenancy.getStartDate().withDayOfMonth(1);
        LocalDate currentMonth = LocalDate.now().withDayOfMonth(1);
        if (startMonth.isAfter(currentMonth)) {
            return 0;
        }

        // Safety bound: max 60 months back to avoid runaway generation on invalid historical dates
        LocalDate earliestAllowed = currentMonth.minusMonths(59);
        LocalDate month = startMonth.isBefore(earliestAllowed) ? earliestAllowed : startMonth;

        int createdCount = 0;
        Long roomId = tenancy.getRoom().getRoomId();
        Long tenantId = tenancy.getTenant().getTenantId();

        while (!month.isAfter(currentMonth)) {
            boolean existsForTenancy = invoices.existsByTenancyTenancyIdAndBillingMonth(tenancy.getTenancyId(), month);
            boolean existsForRoomTenantMonth = invoices
                    .existsByTenancyRoomRoomIdAndTenancyTenantTenantIdAndBillingMonth(roomId, tenantId, month);

            if (!existsForTenancy && !existsForRoomTenantMonth) {
                LocalDate dueDate = month.withDayOfMonth(Math.min(10, month.lengthOfMonth()));
                if (month.equals(startMonth) && dueDate.isBefore(tenancy.getStartDate())) {
                    dueDate = tenancy.getStartDate().plusDays(5);
                }
                createSingleInvoice(tenancy, month, dueDate, true, null, "Monthly rent & recurring charges", email);
                createdCount++;
            }
            month = month.plusMonths(1);
        }
        return createdCount;
    }

    @Transactional
    public Invoice createSingleInvoice(
            Tenancy tenancy,
            LocalDate billingMonth,
            LocalDate dueDate,
            boolean includeUtilities,
            List<ExtraChargeItemRequest> extraItems,
            String notes,
            String email
    ) {
        ChargeType rentType = chargeTypes.findByOwnerIsNullAndChargeNameIgnoreCase("RENT")
                .orElseThrow(() -> new NoSuchElementException("System RENT charge type missing"));

        Room room = tenancy.getRoom();
        BigDecimal rentAmount = resolveEffectiveRent(room, tenancy, billingMonth);
        if (rentAmount == null || rentAmount.signum() <= 0) {
            throw new IllegalArgumentException("Room rent must be greater than zero");
        }

        Invoice invoice = new Invoice();
        invoice.setInvoiceNumber(generateUniqueInvoiceNumber(billingMonth));
        invoice.setTenancy(tenancy);
        invoice.setBillingMonth(billingMonth);
        invoice.setDueDate(dueDate);
        invoice.setAmountPaid(BigDecimal.ZERO);
        invoice.setStatus("PENDING");
        invoice.setNotes(notes != null && !notes.isBlank() ? notes.trim() : null);

        Invoice savedInvoice = invoices.save(invoice);

        List<InvoiceItem> items = new ArrayList<>();

        // 1. Base Monthly Rent
        InvoiceItem rentItem = new InvoiceItem();
        rentItem.setInvoice(savedInvoice);
        rentItem.setChargeType(rentType);
        rentItem.setDescription("Monthly Rent (" + billingMonth.getMonth().name().substring(0, 3) + " " + billingMonth.getYear() + ")");
        rentItem.setAmount(rentAmount.setScale(2, RoundingMode.HALF_UP));
        rentItem.setPaidAmount(BigDecimal.ZERO);
        items.add(rentItem);

        if (includeUtilities) {
            // 2. Metered readings recorded for this room & billingMonth
            List<MeterReading> readings = meterReadings
                    .findByRoomRoomIdAndBillingMonthAndRoomOwnerEmailOrderByReadingIdAsc(
                            room.getRoomId(), billingMonth, email);

            for (MeterReading mr : readings) {
                if (mr.getTotalCharge() != null && mr.getTotalCharge().signum() > 0) {
                    ChargeType ct = mr.getChargeType() != null
                            ? mr.getChargeType()
                            : chargeTypes.findByOwnerIsNullAndChargeNameIgnoreCase("ELECTRICITY").orElse(rentType);

                    InvoiceItem meterItem = new InvoiceItem();
                    meterItem.setInvoice(savedInvoice);
                    meterItem.setChargeType(ct);
                    meterItem.setCurrentReading(mr);
                    meterItem.setUnits(mr.getUnitsConsumed());
                    meterItem.setPerUnitCharge(mr.getRatePerUnit());
                    meterItem.setAmount(mr.getTotalCharge().setScale(2, RoundingMode.HALF_UP));
                    meterItem.setPaidAmount(BigDecimal.ZERO);
                    meterItem.setDescription(ct.getChargeName() + " (" + mr.getUnitsConsumed() + " units @ ₹" + mr.getRatePerUnit() + ")");
                    items.add(meterItem);
                }
            }

            // 3. Active fixed RoomChargeConfigs (Water, Garbage, Maintenance, etc.)
            List<RoomChargeConfig> activeConfigs = configs
                    .findByRoomRoomIdAndRoomOwnerEmailAndActiveTrue(room.getRoomId(), email);

            for (RoomChargeConfig cfg : activeConfigs) {
                if ("FIXED".equalsIgnoreCase(cfg.getChargeType().getCalculationType())
                        && cfg.getFixedAmount() != null
                        && cfg.getFixedAmount().signum() > 0) {
                    boolean isOneTime = "ONE_TIME".equalsIgnoreCase(cfg.getBillingFrequency());
                    InvoiceItem cfgItem = new InvoiceItem();
                    cfgItem.setInvoice(savedInvoice);
                    cfgItem.setChargeType(cfg.getChargeType());
                    cfgItem.setAmount(cfg.getFixedAmount().setScale(2, RoundingMode.HALF_UP));
                    cfgItem.setPaidAmount(BigDecimal.ZERO);
                    cfgItem.setDescription(cfg.getChargeType().getChargeName() + (isOneTime ? " (One-time)" : " Charge"));
                    items.add(cfgItem);

                    // Deactivate one-time room charge config once billed so it isn't billed repeatedly next month
                    if (isOneTime) {
                        cfg.setActive(false);
                        configs.save(cfg);
                    }
                }
            }
        }

        // 4. Optional ad-hoc extra items for single-tenancy generation
        if (extraItems != null) {
            for (ExtraChargeItemRequest extra : extraItems) {
                ChargeType ct = chargeTypes.findAccessibleById(extra.chargeTypeId(), email)
                        .orElseThrow(() -> new NoSuchElementException("Charge type not found"));
                InvoiceItem extraItem = new InvoiceItem();
                extraItem.setInvoice(savedInvoice);
                extraItem.setChargeType(ct);
                extraItem.setAmount(extra.amount().setScale(2, RoundingMode.HALF_UP));
                extraItem.setPaidAmount(BigDecimal.ZERO);
                extraItem.setDescription(
                        extra.description() != null && !extra.description().isBlank()
                                ? extra.description().trim()
                                : ct.getChargeName()
                );
                items.add(extraItem);
            }
        }

        invoiceItems.saveAll(items);

        BigDecimal total = items.stream()
                .map(InvoiceItem::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        savedInvoice.setTotalAmount(total);
        savedInvoice.setStatus(resolveStatus(total, BigDecimal.ZERO, dueDate));
        return invoices.save(savedInvoice);
    }

    @Transactional
    public InvoiceItemResponse addChargeToTenant(Long tenantId, AddTenantChargeRequest req, String email) {
        Tenancy activeTenancy = tenancies.findFirstByTenantTenantIdAndStatus(tenantId, "ACTIVE")
                .filter(t -> t.getRoom().getOwner().getEmail().equalsIgnoreCase(email))
                .orElseThrow(() -> new IllegalArgumentException("Tenant does not have an active room assignment"));

        ChargeType ct = chargeTypes.findAccessibleById(req.chargeTypeId(), email)
                .orElseThrow(() -> new NoSuchElementException("Charge type not found"));

        if ("RENT".equalsIgnoreCase(ct.getChargeName())) {
            throw new IllegalArgumentException("Use Rent / Invoice generation to add monthly rent");
        }

        LocalDate billingMonth = (req.billingMonth() != null && !req.billingMonth().isBlank())
                ? UtilityService.parseMonth(req.billingMonth())
                : LocalDate.now().withDayOfMonth(1);

        Invoice invoice = invoices.findByTenancyTenancyIdAndBillingMonth(activeTenancy.getTenancyId(), billingMonth)
                .orElseGet(() -> createSingleInvoice(
                        activeTenancy,
                        billingMonth,
                        billingMonth.withDayOfMonth(Math.min(10, billingMonth.lengthOfMonth())),
                        true,
                        null,
                        null,
                        email
                ));

        BigDecimal amt = req.amount().setScale(2, RoundingMode.HALF_UP);
        InvoiceItem item = new InvoiceItem();
        item.setInvoice(invoice);
        item.setChargeType(ct);
        item.setAmount(amt);
        item.setPaidAmount(BigDecimal.ZERO);
        item.setDescription(req.description() != null && !req.description().isBlank()
                ? req.description().trim()
                : ct.getChargeName() + " Charge");
        InvoiceItem savedItem = invoiceItems.save(item);

        BigDecimal newTotal = invoice.getTotalAmount().add(amt).setScale(2, RoundingMode.HALF_UP);
        invoice.setTotalAmount(newTotal);
        invoice.setStatus(resolveStatus(newTotal, invoice.getAmountPaid(), invoice.getDueDate()));
        invoices.save(invoice);

        return toInvoiceItemResponse(savedItem);
    }

    public static String resolveStatus(BigDecimal totalAmount, BigDecimal amountPaid, LocalDate dueDate) {
        BigDecimal total = totalAmount != null ? totalAmount : BigDecimal.ZERO;
        BigDecimal paid = amountPaid != null ? amountPaid : BigDecimal.ZERO;

        if (total.signum() > 0 && paid.compareTo(total) >= 0) {
            return "PAID";
        }
        if (paid.signum() > 0) {
            if (dueDate != null && LocalDate.now().isAfter(dueDate)) {
                return "OVERDUE";
            }
            return "PARTIALLY_PAID";
        }
        if (dueDate != null && LocalDate.now().isAfter(dueDate)) {
            return "OVERDUE";
        }
        return "PENDING";
    }

    private String generateUniqueInvoiceNumber(LocalDate billingMonth) {
        String prefix = "INV-" + billingMonth.format(MONTH_CODE_FMT) + "-";
        String randomSuffix = UUID.randomUUID().toString().replace("-", "").substring(0, 8).toUpperCase();
        return prefix + randomSuffix;
    }

    public InvoiceItemResponse toInvoiceItemResponse(InvoiceItem it) {
        Invoice inv = it.getInvoice();
        BigDecimal amt = it.getAmount() != null ? it.getAmount() : BigDecimal.ZERO;
        BigDecimal paid = it.getPaidAmount() != null ? it.getPaidAmount() : BigDecimal.ZERO;
        BigDecimal due = amt.subtract(paid).max(BigDecimal.ZERO);
        String itemStatus = resolveStatus(amt, paid, inv.getDueDate());
        return new InvoiceItemResponse(
                it.getItemId(),
                inv.getInvoiceId(),
                inv.getInvoiceNumber(),
                it.getChargeType().getChargeTypeId(),
                it.getChargeType().getChargeName(),
                it.getChargeType().getCalculationType(),
                it.getDescription(),
                inv.getBillingMonth(),
                inv.getDueDate(),
                it.getUnits(),
                it.getPerUnitCharge(),
                amt,
                paid,
                due,
                itemStatus
        );
    }

    public InvoiceResponse toInvoiceResponse(Invoice inv) {
        Tenancy tenancy = inv.getTenancy();
        Room room = tenancy.getRoom();
        Tenant tenant = tenancy.getTenant();
        User owner = room.getOwner();

        List<InvoiceItem> rawItems = invoiceItems.findByInvoiceInvoiceIdOrderByItemIdAsc(inv.getInvoiceId());
        List<InvoiceItemResponse> itemDtos = rawItems.stream()
                .map(this::toInvoiceItemResponse)
                .toList();

        BigDecimal rentAmt = sumByChargeName(rawItems, "RENT");
        BigDecimal elecAmt = sumByChargeName(rawItems, "ELECTRICITY");
        BigDecimal waterAmt = sumByChargeName(rawItems, "WATER");
        BigDecimal garbageAmt = sumByChargeName(rawItems, "GARBAGE");
        BigDecimal otherAmt = rawItems.stream()
                .filter(it -> {
                    String n = it.getChargeType().getChargeName().toUpperCase();
                    return !n.equals("RENT") && !n.equals("ELECTRICITY")
                            && !n.equals("WATER") && !n.equals("GARBAGE");
                })
                .map(InvoiceItem::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal total = inv.getTotalAmount() != null ? inv.getTotalAmount() : BigDecimal.ZERO;
        BigDecimal paid = inv.getAmountPaid() != null ? inv.getAmountPaid() : BigDecimal.ZERO;
        BigDecimal outstanding = total.subtract(paid).max(BigDecimal.ZERO);
        String effectiveStatus = resolveStatus(total, paid, inv.getDueDate());

        List<PaymentResponse> paymentDtos = payments
                .findByInvoiceInvoiceIdOrderByPaymentDateDescPaymentIdDesc(inv.getInvoiceId())
                .stream()
                .map(PaymentService::toPaymentResponse)
                .toList();

        return new InvoiceResponse(
                inv.getInvoiceId(),
                inv.getInvoiceNumber(),
                tenancy.getTenancyId(),
                room.getRoomId(),
                room.getRoomNo(),
                tenant.getTenantId(),
                tenant.getName(),
                tenant.getPhone(),
                tenant.getEmail(),
                owner.getName(),
                owner.getEmail(),
                owner.getAddress(),
                inv.getBillingMonth(),
                inv.getDueDate(),
                rentAmt,
                elecAmt,
                waterAmt,
                garbageAmt,
                otherAmt,
                total,
                paid,
                outstanding,
                effectiveStatus,
                inv.getNotes(),
                inv.getCreatedAt(),
                itemDtos,
                paymentDtos
        );
    }

    private BigDecimal resolveEffectiveRent(Room room, Tenancy tenancy, LocalDate billingMonth) {
        // Always honor the tenant's agreed rent on the tenancy so editing the room's default rent
        // never silently alters an existing tenancy agreement or bills.
        if (tenancy.getMonthlyRent() != null && tenancy.getMonthlyRent().signum() > 0) {
            return tenancy.getMonthlyRent();
        }
        return room.getRent();
    }

    private BigDecimal sumByChargeName(List<InvoiceItem> items, String name) {
        return items.stream()
                .filter(it -> name.equalsIgnoreCase(it.getChargeType().getChargeName()))
                .map(InvoiceItem::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }
}
