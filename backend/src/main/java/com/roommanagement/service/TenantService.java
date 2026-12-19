package com.roommanagement.service;

import com.roommanagement.dto.*;
import com.roommanagement.dto.TenantProfileResponse.ChargeSummaryRow;
import com.roommanagement.dto.TenantProfileResponse.RentHistoryRow;
import com.roommanagement.entity.*;
import com.roommanagement.repository.*;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
public class TenantService {

    public static final int DEFAULT_EXPIRY_WARNING_DAYS = 7;

    private final TenantRepository tenants;
    private final TenancyRepository tenancies;
    private final RoomRepository rooms;
    private final UserRepository users;
    private final InvoiceItemRepository invoiceItems;
    private final PaymentRepository payments;
    private final UtilityService utilityService;
    private final InvoiceService invoiceService;
    private final AadhaarStorageService aadhaarStorage;

    public TenantService(
            TenantRepository tenants,
            TenancyRepository tenancies,
            RoomRepository rooms,
            UserRepository users,
            InvoiceItemRepository invoiceItems,
            PaymentRepository payments,
            UtilityService utilityService,
            InvoiceService invoiceService,
            AadhaarStorageService aadhaarStorage
    ) {
        this.tenants = tenants;
        this.tenancies = tenancies;
        this.rooms = rooms;
        this.users = users;
        this.invoiceItems = invoiceItems;
        this.payments = payments;
        this.utilityService = utilityService;
        this.invoiceService = invoiceService;
        this.aadhaarStorage = aadhaarStorage;
    }

    @Transactional
    public List<TenantResponse> listTenants(String email) {
        int warningDays = getWarningDays(email);
        invoiceService.syncActiveTenancyBills(email);
        return tenants.findByOwnerEmailAndDeletedFalseOrderByCreatedAtDesc(email)
                .stream()
                .map(t -> toTenantResponse(t, email, warningDays))
                .toList();
    }

    @Transactional(readOnly = true)
    public TenantResponse getTenant(Long id, String email) {
        int warningDays = getWarningDays(email);
        Tenant tenant = tenants.findByTenantIdAndOwnerEmailAndDeletedFalse(id, email)
                .orElseThrow(() -> new NoSuchElementException("Tenant not found"));
        return toTenantResponse(tenant, email, warningDays);
    }

    @Transactional
    public TenantResponse createTenant(TenantRequest req, String email) {
        User owner = users.findByEmail(email)
                .orElseThrow(() -> new NoSuchElementException("Owner not found"));

        Tenant t = new Tenant();
        t.setOwner(owner);
        applyTenantFields(t, req, false);
        t.setStatus("ACTIVE");
        t.setDeleted(false);

        Tenant saved = tenants.save(t);

        // Atomic inline room assignment if roomId is provided
        if (req.roomId() != null) {
            TenancyRequest assignReq = new TenancyRequest(
                    req.roomId(),
                    saved.getTenantId(),
                    req.moveInDate(),
                    req.expiryDate(),
                    req.durationMonths(),
                    req.monthlyRent(),
                    req.tenancyNotes(),
                    req.generateInitialInvoice()
            );
            assignRoom(assignReq, email);
        }

        return toTenantResponse(saved, email, owner.getExpiryWarningDays());
    }

    @Transactional
    public TenantResponse updateTenant(Long id, TenantRequest req, String email) {
        Tenant t = tenants.findByTenantIdAndOwnerEmailAndDeletedFalse(id, email)
                .orElseThrow(() -> new NoSuchElementException("Tenant not found"));

        applyTenantFields(t, req, true);

        if (req.status() != null && !req.status().isBlank()) {
            String newStatus = req.status().trim().toUpperCase();
            if (!newStatus.equals("ACTIVE") && !newStatus.equals("INACTIVE")) {
                throw new IllegalArgumentException("Tenant status must be ACTIVE or INACTIVE");
            }
            if (newStatus.equals("INACTIVE") && tenancies.existsByTenantTenantIdAndStatus(id, "ACTIVE")) {
                throw new IllegalArgumentException("Cannot mark tenant INACTIVE while an active tenancy exists. Vacate first.");
            }
            t.setStatus(newStatus);
        }

        return toTenantResponse(tenants.save(t), email, getWarningDays(email));
    }

    /**
     * Safe tenant deletion (Master Requirement Section 10):
     * - Anonymizes tenant personal information & removes Aadhaar document file.
     * - Ends all active tenancies for the tenant safely.
     * - Marks affected room(s) AVAILABLE again.
     * - NEVER deletes the room, room configuration, invoices, or payment records.
     */
    @Transactional
    public Map<String, Object> deleteTenant(Long id, String email) {
        Tenant tenant = tenants.findByTenantIdAndOwnerEmailAndDeletedFalse(id, email)
                .orElseThrow(() -> new NoSuchElementException("Tenant not found"));

        List<Tenancy> tenantTenancies = tenancies
                .findByTenantTenantIdAndRoomOwnerEmailOrderByStartDateDescTenancyIdDesc(id, email);

        List<String> freedRooms = new ArrayList<>();
        for (Tenancy tenancy : tenantTenancies) {
            if ("ACTIVE".equalsIgnoreCase(tenancy.getStatus())) {
                tenancy.setStatus("ENDED");
                tenancy.setEndDate(LocalDate.now());
                String note = tenancy.getNotes();
                tenancy.setNotes((note != null && !note.isBlank() ? note + " | " : "") + "Tenancy closed on tenant deletion");
                tenancies.save(tenancy);

                Room room = tenancy.getRoom();
                if (!tenancies.existsByRoomRoomIdAndStatus(room.getRoomId(), "ACTIVE")) {
                    room.setStatus("AVAILABLE");
                    rooms.save(room);
                    freedRooms.add(room.getRoomNo());
                }
            }
        }

        // Delete Aadhaar document securely from disk if present
        if (tenant.hasAadhaarDocument()) {
            aadhaarStorage.deleteQuietly(tenant.getAadhaarDocumentPath());
        }

        // Anonymize personal data while preserving financial/historical records intact
        tenant.setName("Former Tenant #" + tenant.getTenantId());
        tenant.setPhone("DELETED");
        tenant.setEmail(null);
        tenant.setAddress(null);
        tenant.setEmergencyContact(null);
        tenant.setIdProofType(null);
        tenant.setIdProofNumber(null);
        tenant.setAadhaarDocumentPath(null);
        tenant.setAadhaarDocumentName(null);
        tenant.setAadhaarDocumentContentType(null);
        tenant.setStatus("DELETED");
        tenant.setDeleted(true);
        tenant.setDeletedAt(LocalDateTime.now());
        tenants.save(tenant);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("deleted", true);
        result.put("tenantId", id);
        result.put("freedRooms", freedRooms);
        result.put("message", freedRooms.isEmpty()
                ? "Tenant removed safely. Personal data anonymized and historical financial records preserved."
                : "Tenant removed safely. Room(s) " + String.join(", ", freedRooms)
                  + " are now AVAILABLE again. Room configurations and historical financial records preserved.");
        return result;
    }

    @Transactional(readOnly = true)
    public Map<String, String> revealAadhaar(Long id, String email) {
        Tenant tenant = tenants.findByTenantIdAndOwnerEmailAndDeletedFalse(id, email)
                .orElseThrow(() -> new NoSuchElementException("Tenant not found"));
        Map<String, String> map = new LinkedHashMap<>();
        map.put("idProofType", tenant.getIdProofType() != null ? tenant.getIdProofType() : "Aadhaar");
        map.put("idProofNumber", tenant.getIdProofNumber() != null ? tenant.getIdProofNumber() : "");
        return map;
    }

    @Transactional
    public TenantResponse uploadAadhaarDocument(Long id, MultipartFile file, String email) {
        Tenant tenant = tenants.findByTenantIdAndOwnerEmailAndDeletedFalse(id, email)
                .orElseThrow(() -> new NoSuchElementException("Tenant not found"));

        if (tenant.hasAadhaarDocument()) {
            aadhaarStorage.deleteQuietly(tenant.getAadhaarDocumentPath());
        }

        AadhaarStorageService.StoredFile stored = aadhaarStorage.store(
                file, tenant.getOwner().getUserId(), tenant.getTenantId());
        tenant.setAadhaarDocumentPath(stored.storedFileName());
        tenant.setAadhaarDocumentName(stored.originalFileName());
        tenant.setAadhaarDocumentContentType(stored.contentType());
        if (tenant.getIdProofType() == null || tenant.getIdProofType().isBlank()) {
            tenant.setIdProofType("Aadhaar");
        }
        return toTenantResponse(tenants.save(tenant), email, getWarningDays(email));
    }

    @Transactional(readOnly = true)
    public AadhaarDocumentPayload getAadhaarDocument(Long id, String email) {
        Tenant tenant = tenants.findByTenantIdAndOwnerEmailAndDeletedFalse(id, email)
                .orElseThrow(() -> new NoSuchElementException("Tenant not found"));
        if (!tenant.hasAadhaarDocument()) {
            throw new NoSuchElementException("No Aadhaar document uploaded for this tenant");
        }
        Resource resource = aadhaarStorage.load(tenant.getAadhaarDocumentPath());
        String contentType = tenant.getAadhaarDocumentContentType() != null
                ? tenant.getAadhaarDocumentContentType()
                : "application/octet-stream";
        String fileName = tenant.getAadhaarDocumentName() != null
                ? tenant.getAadhaarDocumentName()
                : "aadhaar-document";
        return new AadhaarDocumentPayload(resource, contentType, fileName);
    }

    public record AadhaarDocumentPayload(Resource resource, String contentType, String fileName) {}

    @Transactional(readOnly = true)
    public List<TenancyResponse> getTenantHistory(Long tenantId, String email) {
        tenants.findByTenantIdAndOwnerEmail(tenantId, email)
                .orElseThrow(() -> new NoSuchElementException("Tenant not found"));

        int warningDays = getWarningDays(email);
        return tenancies.findByTenantTenantIdAndRoomOwnerEmailOrderByStartDateDescTenancyIdDesc(tenantId, email)
                .stream()
                .map(t -> toTenancyResponse(t, warningDays))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<TenancyResponse> listTenancies(String email, String status) {
        int warningDays = getWarningDays(email);
        List<Tenancy> list = (status != null && !status.isBlank())
                ? tenancies.findByRoomOwnerEmailAndStatusOrderByStartDateDescTenancyIdDesc(email, status.trim().toUpperCase())
                : tenancies.findByRoomOwnerEmailOrderByStartDateDescTenancyIdDesc(email);
        return list.stream().map(t -> toTenancyResponse(t, warningDays)).toList();
    }

    @Transactional
    public TenancyResponse assignRoom(TenancyRequest req, String email) {
        // Pessimistic write lock prevents concurrent double-booking of the same room
        Room room = rooms.findByRoomIdAndOwnerEmailForUpdate(req.roomId(), email)
                .orElseThrow(() -> new NoSuchElementException("Room not found"));

        Tenant tenant = tenants.findByTenantIdAndOwnerEmailAndDeletedFalse(req.tenantId(), email)
                .orElseThrow(() -> new NoSuchElementException("Tenant not found"));

        if (!"ACTIVE".equalsIgnoreCase(tenant.getStatus())) {
            throw new IllegalArgumentException("Only ACTIVE tenants can be assigned to a room");
        }
        if (room.isArchived() || !"AVAILABLE".equalsIgnoreCase(room.getStatus())
                || tenancies.existsByRoomRoomIdAndStatus(room.getRoomId(), "ACTIVE")) {
            throw new IllegalArgumentException("Room is already occupied or unavailable");
        }
        if (tenancies.existsByTenantTenantIdAndStatus(tenant.getTenantId(), "ACTIVE")) {
            throw new IllegalArgumentException("Tenant already has an active room assignment");
        }

        BigDecimal agreedRent = req.monthlyRent() != null ? req.monthlyRent() : room.getRent();
        if (agreedRent == null || agreedRent.signum() <= 0) {
            throw new IllegalArgumentException("Monthly rent must be greater than zero");
        }

        LocalDate startDate = req.startDate() != null ? req.startDate() : LocalDate.now();
        Integer duration = req.durationMonths() != null ? req.durationMonths() : 1;
        LocalDate expiryDate = req.expiryDate() != null ? req.expiryDate() : startDate.plusMonths(duration);
        if (expiryDate.isBefore(startDate)) {
            throw new IllegalArgumentException("Expiry date cannot be earlier than move-in date");
        }

        Tenancy tenancy = new Tenancy();
        tenancy.setRoom(room);
        tenancy.setTenant(tenant);
        tenancy.setStartDate(startDate);
        tenancy.setExpiryDate(expiryDate);
        tenancy.setDurationMonths(duration);
        tenancy.setMonthlyRent(agreedRent.setScale(2, RoundingMode.HALF_UP));
        tenancy.setNotes(trimOrNull(req.notes()));
        tenancy.setStatus("ACTIVE");

        room.setStatus("OCCUPIED");
        rooms.save(room);

        Tenancy saved = tenancies.save(tenancy);

        if (Boolean.TRUE.equals(req.generateInitialInvoice())) {
            invoiceService.ensureMonthlyBillsUpToCurrent(saved, email);
            // If startDate is in a future month, still honor explicit initial invoice request
            LocalDate billingMonth = startDate.withDayOfMonth(1);
            if (!billingMonth.isBefore(LocalDate.now().withDayOfMonth(1).plusMonths(1))) {
                LocalDate dueDate = billingMonth.withDayOfMonth(Math.min(10, billingMonth.lengthOfMonth()));
                if (dueDate.isBefore(startDate)) {
                    dueDate = startDate.plusDays(5);
                }
                invoiceService.createSingleInvoice(saved, billingMonth, dueDate, true, null, null, email);
            }
        }

        return toTenancyResponse(saved, getWarningDays(email));
    }

    @Transactional
    public TenancyResponse renewTenancy(Long tenancyId, RenewTenancyRequest req, String email) {
        Tenancy oldTenancy = tenancies.findByTenancyIdAndRoomOwnerEmail(tenancyId, email)
                .orElseThrow(() -> new NoSuchElementException("Tenancy not found"));

        if (!"ACTIVE".equalsIgnoreCase(oldTenancy.getStatus())) {
            throw new IllegalArgumentException("Only ACTIVE tenancies can be renewed");
        }

        LocalDate newStart = (req != null && req.startDate() != null)
                ? req.startDate()
                : (oldTenancy.getExpiryDate() != null ? oldTenancy.getExpiryDate() : LocalDate.now());
        int duration = (req != null && req.durationMonths() != null)
                ? req.durationMonths()
                : (oldTenancy.getDurationMonths() != null ? oldTenancy.getDurationMonths() : 1);
        LocalDate newExpiry = (req != null && req.expiryDate() != null)
                ? req.expiryDate()
                : newStart.plusMonths(duration);

        if (newExpiry.isBefore(newStart)) {
            throw new IllegalArgumentException("New expiry date cannot be earlier than start date");
        }

        BigDecimal newRent = (req != null && req.monthlyRent() != null)
                ? req.monthlyRent().setScale(2, RoundingMode.HALF_UP)
                : oldTenancy.getMonthlyRent();
        if (newRent == null || newRent.signum() <= 0) {
            throw new IllegalArgumentException("Monthly rent must be greater than zero");
        }

        // Preserve old tenancy record explicitly
        oldTenancy.setStatus("RENEWED");
        oldTenancy.setEndDate(LocalDate.now());
        tenancies.save(oldTenancy);

        Tenancy renewed = new Tenancy();
        renewed.setRoom(oldTenancy.getRoom());
        renewed.setTenant(oldTenancy.getTenant());
        renewed.setStartDate(newStart);
        renewed.setExpiryDate(newExpiry);
        renewed.setDurationMonths(duration);
        renewed.setMonthlyRent(newRent);
        renewed.setNotes(req != null && req.notes() != null && !req.notes().isBlank()
                ? req.notes().trim()
                : "Renewed from tenancy #" + oldTenancy.getTenancyId());
        renewed.setStatus("ACTIVE");

        Tenancy saved = tenancies.save(renewed);

        if (req != null && Boolean.TRUE.equals(req.generateInitialInvoice())) {
            invoiceService.ensureMonthlyBillsUpToCurrent(saved, email);
        }

        return toTenancyResponse(saved, getWarningDays(email));
    }

    @Transactional
    public TenancyResponse vacateTenancy(Long tenancyId, VacateRequest req, String email) {
        Tenancy tenancy = tenancies.findByTenancyIdAndRoomOwnerEmail(tenancyId, email)
                .orElseThrow(() -> new NoSuchElementException("Tenancy not found"));

        if (!"ACTIVE".equalsIgnoreCase(tenancy.getStatus())) {
            throw new IllegalArgumentException("Tenancy is already ended");
        }

        LocalDate endDate = (req != null && req.endDate() != null) ? req.endDate() : LocalDate.now();
        if (tenancy.getStartDate() != null && endDate.isBefore(tenancy.getStartDate())) {
            throw new IllegalArgumentException("Vacate date cannot be earlier than move-in date");
        }

        tenancy.setEndDate(endDate);
        tenancy.setStatus("ENDED");
        if (req != null && req.notes() != null && !req.notes().isBlank()) {
            tenancy.setNotes(req.notes().trim());
        }

        Tenancy saved = tenancies.save(tenancy);

        Room room = tenancy.getRoom();
        if (!tenancies.existsByRoomRoomIdAndStatus(room.getRoomId(), "ACTIVE")) {
            room.setStatus("AVAILABLE");
            rooms.save(room);
        }

        return toTenancyResponse(saved, getWarningDays(email));
    }

    @Transactional
    public TenantProfileResponse getTenantProfile(Long tenantId, String email) {
        Tenant tenant = tenants.findByTenantIdAndOwnerEmail(tenantId, email)
                .orElseThrow(() -> new NoSuchElementException("Tenant not found"));

        int warningDays = getWarningDays(email);
        Tenancy active = tenancies.findFirstByTenantTenantIdAndStatus(tenantId, "ACTIVE").orElse(null);

        // Automatically ensure monthly rent bills exist through current month (including expired subscriptions!)
        if (active != null) {
            invoiceService.ensureMonthlyBillsUpToCurrent(active, email);
        }

        Room room = active != null ? active.getRoom() : null;

        List<RoomChargeConfigResponse> applicableCharges = room != null
                ? utilityService.listConfigs(email, room.getRoomId())
                : List.of();
        List<RoomChargeConfigResponse> allRoomCharges = room != null
                ? utilityService.listAllRoomCharges(room.getRoomId(), email)
                : List.of();

        List<InvoiceItem> allItems = invoiceItems.findByTenantIdAndOwnerEmail(tenantId, email);
        List<PaymentResponse> tenantPayments = payments
                .findByInvoiceTenancyTenantTenantIdAndInvoiceTenancyRoomOwnerEmailOrderByPaymentDateDescPaymentIdDesc(
                        tenantId, email)
                .stream()
                .map(PaymentService::toPaymentResponse)
                .toList();

        BigDecimal totalRentBilled = BigDecimal.ZERO;
        BigDecimal totalRentPaid = BigDecimal.ZERO;
        BigDecimal totalAdditionalBilled = BigDecimal.ZERO;
        BigDecimal totalAdditionalPaid = BigDecimal.ZERO;

        List<InvoiceItemResponse> allBillItems = new ArrayList<>();
        List<InvoiceItemResponse> additionalCharges = new ArrayList<>();
        List<RentHistoryRow> rentHistory = new ArrayList<>();

        // Aggregate per charge type for Section 7 Charge & Payment Table
        Map<String, List<InvoiceItemResponse>> groupedByCharge = new LinkedHashMap<>();
        Map<String, String> calcTypeByCharge = new HashMap<>();

        for (InvoiceItem item : allItems) {
            BigDecimal amt = item.getAmount() != null ? item.getAmount() : BigDecimal.ZERO;
            BigDecimal paid = item.getPaidAmount() != null ? item.getPaidAmount() : BigDecimal.ZERO;
            BigDecimal due = amt.subtract(paid).max(BigDecimal.ZERO);
            Invoice inv = item.getInvoice();
            InvoiceItemResponse itemDto = invoiceService.toInvoiceItemResponse(item);
            allBillItems.add(itemDto);

            String chargeName = item.getChargeType().getChargeName().toUpperCase();
            groupedByCharge.computeIfAbsent(chargeName, k -> new ArrayList<>()).add(itemDto);
            calcTypeByCharge.putIfAbsent(chargeName, item.getChargeType().getCalculationType());

            if ("RENT".equalsIgnoreCase(chargeName)) {
                totalRentBilled = totalRentBilled.add(amt);
                totalRentPaid = totalRentPaid.add(paid);

                LocalDate lastRentPayDate = tenantPayments.stream()
                        .filter(p -> Objects.equals(p.invoiceId(), inv.getInvoiceId())
                                && ("RENT".equalsIgnoreCase(p.paymentCategory()) || Objects.equals(p.invoiceItemId(), item.getItemId())))
                        .map(PaymentResponse::paymentDate)
                        .findFirst()
                        .orElse(null);

                rentHistory.add(new RentHistoryRow(
                        item.getItemId(),
                        inv.getInvoiceId(),
                        inv.getInvoiceNumber(),
                        inv.getBillingMonth(),
                        inv.getDueDate(),
                        amt.setScale(2, RoundingMode.HALF_UP),
                        paid.setScale(2, RoundingMode.HALF_UP),
                        due.setScale(2, RoundingMode.HALF_UP),
                        lastRentPayDate,
                        InvoiceService.resolveStatus(amt, paid, inv.getDueDate())
                ));
            } else {
                totalAdditionalBilled = totalAdditionalBilled.add(amt);
                totalAdditionalPaid = totalAdditionalPaid.add(paid);
                additionalCharges.add(itemDto);
            }
        }

        // Include applicable active room charges that don't yet have a bill so owner sees them cleanly
        for (RoomChargeConfigResponse cfg : applicableCharges) {
            String cname = cfg.chargeName().toUpperCase();
            if (!groupedByCharge.containsKey(cname)) {
                groupedByCharge.put(cname, List.of());
                calcTypeByCharge.put(cname, cfg.calculationType());
            }
        }

        List<ChargeSummaryRow> chargeSummaries = buildChargeSummaries(groupedByCharge, calcTypeByCharge);

        BigDecimal totalRentDue = totalRentBilled.subtract(totalRentPaid).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        BigDecimal totalAdditionalDue = totalAdditionalBilled.subtract(totalAdditionalPaid).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        BigDecimal totalBilled = totalRentBilled.add(totalAdditionalBilled).setScale(2, RoundingMode.HALF_UP);
        BigDecimal totalPaid = totalRentPaid.add(totalAdditionalPaid).setScale(2, RoundingMode.HALF_UP);
        BigDecimal grandTotalDue = totalRentDue.add(totalAdditionalDue).setScale(2, RoundingMode.HALF_UP);

        List<TenancyResponse> tenancyHistory = getTenantHistory(tenantId, email);

        return new TenantProfileResponse(
                tenant.getTenantId(),
                tenant.getName(),
                tenant.getPhone(),
                tenant.getEmail(),
                tenant.getAddress(),
                tenant.getEmergencyContact(),
                tenant.getIdProofType(),
                Tenant.maskIdProof(tenant.getIdProofType(), tenant.getIdProofNumber()),
                tenant.hasAadhaarDocument(),
                tenant.getAadhaarDocumentName(),
                tenant.getStatus(),
                tenant.getCreatedAt(),
                active != null ? active.getTenancyId() : null,
                room != null ? room.getRoomId() : null,
                room != null ? room.getRoomNo() : null,
                room != null ? room.getStatus() : null,
                room != null ? room.getDescription() : null,
                room != null ? room.getRent() : null,
                room != null ? room.getRentEffectiveDate() : null,
                active != null ? active.getStartDate() : null,
                active != null ? active.getExpiryDate() : null,
                active != null ? active.getDurationMonths() : null,
                active != null ? computeRemainingDays(active) : null,
                active != null ? computeExpiryStatus(active, warningDays) : null,
                active != null ? active.getMonthlyRent() : null,
                applicableCharges,
                allRoomCharges,
                totalRentBilled.setScale(2, RoundingMode.HALF_UP),
                totalRentPaid.setScale(2, RoundingMode.HALF_UP),
                totalRentDue,
                totalAdditionalBilled.setScale(2, RoundingMode.HALF_UP),
                totalAdditionalPaid.setScale(2, RoundingMode.HALF_UP),
                totalAdditionalDue,
                totalBilled,
                totalPaid,
                grandTotalDue,
                chargeSummaries,
                allBillItems,
                additionalCharges,
                rentHistory,
                tenantPayments,
                tenancyHistory
        );
    }

    private List<ChargeSummaryRow> buildChargeSummaries(
            Map<String, List<InvoiceItemResponse>> grouped,
            Map<String, String> calcTypeByCharge
    ) {
        List<String> preferredOrder = List.of("RENT", "ELECTRICITY", "WATER", "GARBAGE", "CLEANING", "MAINTENANCE", "PARKING");
        List<String> keys = new ArrayList<>(grouped.keySet());
        keys.sort((a, b) -> {
            int ia = preferredOrder.indexOf(a);
            int ib = preferredOrder.indexOf(b);
            if (ia >= 0 && ib >= 0) return Integer.compare(ia, ib);
            if (ia >= 0) return -1;
            if (ib >= 0) return 1;
            return a.compareTo(b);
        });

        List<ChargeSummaryRow> rows = new ArrayList<>();
        for (String key : keys) {
            List<InvoiceItemResponse> list = grouped.get(key);
            BigDecimal billed = BigDecimal.ZERO;
            BigDecimal paid = BigDecimal.ZERO;
            BigDecimal due = BigDecimal.ZERO;
            int unpaidCount = 0;
            boolean hasOverdue = false;

            for (InvoiceItemResponse it : list) {
                billed = billed.add(it.amount() != null ? it.amount() : BigDecimal.ZERO);
                paid = paid.add(it.paidAmount() != null ? it.paidAmount() : BigDecimal.ZERO);
                BigDecimal itemDue = it.dueAmount() != null ? it.dueAmount() : BigDecimal.ZERO;
                due = due.add(itemDue);
                if (itemDue.signum() > 0) {
                    unpaidCount++;
                    if ("OVERDUE".equalsIgnoreCase(it.status())) {
                        hasOverdue = true;
                    }
                }
            }

            String status;
            if (billed.signum() == 0) {
                status = "PENDING";
            } else if (due.signum() == 0) {
                status = "PAID";
            } else if (hasOverdue) {
                status = "OVERDUE";
            } else if (paid.signum() > 0) {
                status = "PARTIALLY_PAID";
            } else {
                status = "PENDING";
            }

            rows.add(new ChargeSummaryRow(
                    key,
                    calcTypeByCharge.getOrDefault(key, "FIXED"),
                    billed.setScale(2, RoundingMode.HALF_UP),
                    paid.setScale(2, RoundingMode.HALF_UP),
                    due.setScale(2, RoundingMode.HALF_UP),
                    status,
                    unpaidCount,
                    list
            ));
        }
        return rows;
    }

    public static Long computeRemainingDays(Tenancy tenancy) {
        if (tenancy == null || tenancy.getExpiryDate() == null) return null;
        return ChronoUnit.DAYS.between(LocalDate.now(), tenancy.getExpiryDate());
    }

    public static String computeExpiryStatus(Tenancy tenancy) {
        return computeExpiryStatus(tenancy, DEFAULT_EXPIRY_WARNING_DAYS);
    }

    public static String computeExpiryStatus(Tenancy tenancy, int warningDays) {
        if (tenancy == null) return null;
        if (!"ACTIVE".equalsIgnoreCase(tenancy.getStatus())) {
            return tenancy.getStatus();
        }
        if (tenancy.getExpiryDate() == null) {
            return "ACTIVE";
        }
        int safeWarningDays = warningDays > 0 ? warningDays : DEFAULT_EXPIRY_WARNING_DAYS;
        LocalDate today = LocalDate.now();
        if (today.isAfter(tenancy.getExpiryDate())) {
            return "EXPIRED";
        }
        if (!today.plusDays(safeWarningDays).isBefore(tenancy.getExpiryDate())) {
            return "EXPIRING_SOON";
        }
        return "ACTIVE";
    }

    private int getWarningDays(String email) {
        return users.findByEmail(email)
                .map(User::getExpiryWarningDays)
                .orElse(DEFAULT_EXPIRY_WARNING_DAYS);
    }

    private void applyTenantFields(Tenant t, TenantRequest req, boolean isUpdate) {
        t.setName(req.name().trim());
        t.setPhone(req.phone().trim());
        t.setEmail(trimOrNull(req.email()));
        t.setAddress(trimOrNull(req.address()));
        t.setEmergencyContact(trimOrNull(req.emergencyContact()));

        String rawType = trimOrNull(req.idProofType());
        String rawNum = trimOrNull(req.idProofNumber());

        // On update, preserve existing raw Aadhaar if frontend sent back a masked value or blank
        if (isUpdate && rawNum != null && rawNum.toUpperCase().startsWith("XXXX")) {
            if (rawType != null) t.setIdProofType(rawType);
            return;
        }
        if (isUpdate && rawNum == null && t.getIdProofNumber() != null) {
            if (rawType != null) t.setIdProofType(rawType);
            return;
        }

        if (rawNum != null && (rawType == null || rawType.equalsIgnoreCase("Aadhaar"))) {
            String digits = rawNum.replaceAll("[\\s-]+", "");
            if (!digits.matches("\\d{12}")) {
                throw new IllegalArgumentException("Aadhaar number must be exactly 12 digits");
            }
            t.setIdProofType("Aadhaar");
            t.setIdProofNumber(digits);
        } else {
            t.setIdProofType(rawType);
            t.setIdProofNumber(rawNum);
        }
    }

    private String trimOrNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private TenantResponse toTenantResponse(Tenant t, String email, int warningDays) {
        Tenancy active = tenancies.findFirstByTenantTenantIdAndStatus(t.getTenantId(), "ACTIVE").orElse(null);

        List<InvoiceItem> items = invoiceItems.findByTenantIdAndOwnerEmail(t.getTenantId(), email);
        BigDecimal dueRent = BigDecimal.ZERO;
        BigDecimal extraDue = BigDecimal.ZERO;
        for (InvoiceItem it : items) {
            BigDecimal due = it.getAmount().subtract(it.getPaidAmount()).max(BigDecimal.ZERO);
            if ("RENT".equalsIgnoreCase(it.getChargeType().getChargeName())) {
                dueRent = dueRent.add(due);
            } else {
                extraDue = extraDue.add(due);
            }
        }
        BigDecimal totalDue = dueRent.add(extraDue).setScale(2, RoundingMode.HALF_UP);

        return new TenantResponse(
                t.getTenantId(),
                t.getName(),
                t.getPhone(),
                t.getEmail(),
                t.getAddress(),
                t.getEmergencyContact(),
                t.getIdProofType(),
                Tenant.maskIdProof(t.getIdProofType(), t.getIdProofNumber()),
                t.hasAadhaarDocument(),
                t.getStatus(),
                t.getCreatedAt(),
                active != null ? active.getTenancyId() : null,
                active != null ? active.getRoom().getRoomId() : null,
                active != null ? active.getRoom().getRoomNo() : null,
                active != null ? active.getStartDate() : null,
                active != null ? active.getExpiryDate() : null,
                active != null ? active.getDurationMonths() : null,
                active != null ? computeRemainingDays(active) : null,
                active != null ? computeExpiryStatus(active, warningDays) : null,
                active != null ? active.getMonthlyRent() : null,
                dueRent.setScale(2, RoundingMode.HALF_UP),
                extraDue.setScale(2, RoundingMode.HALF_UP),
                totalDue
        );
    }

    private TenancyResponse toTenancyResponse(Tenancy tenancy, int warningDays) {
        return new TenancyResponse(
                tenancy.getTenancyId(),
                tenancy.getRoom().getRoomId(),
                tenancy.getRoom().getRoomNo(),
                tenancy.getTenant().getTenantId(),
                tenancy.getTenant().getName(),
                tenancy.getTenant().getPhone(),
                tenancy.getStartDate(),
                tenancy.getEndDate(),
                tenancy.getExpiryDate(),
                tenancy.getDurationMonths(),
                computeRemainingDays(tenancy),
                computeExpiryStatus(tenancy, warningDays),
                tenancy.getMonthlyRent(),
                tenancy.getNotes(),
                tenancy.getStatus(),
                tenancy.getCreatedAt()
        );
    }
}
