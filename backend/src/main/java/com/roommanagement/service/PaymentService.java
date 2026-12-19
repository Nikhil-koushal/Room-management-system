package com.roommanagement.service;

import com.roommanagement.dto.AdditionalChargePaymentRequest;
import com.roommanagement.dto.BulkPaymentRequest;
import com.roommanagement.dto.PaymentRequest;
import com.roommanagement.dto.PaymentResponse;
import com.roommanagement.dto.RentPaymentRequest;
import com.roommanagement.entity.*;
import com.roommanagement.repository.InvoiceItemRepository;
import com.roommanagement.repository.InvoiceRepository;
import com.roommanagement.repository.PaymentRepository;
import com.roommanagement.repository.TenancyRepository;
import com.roommanagement.repository.TenantRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.*;

@Service
public class PaymentService {

    private static final Set<String> ALLOWED_METHODS = Set.of("CASH", "UPI", "BANK_TRANSFER", "OTHER");

    private final PaymentRepository payments;
    private final InvoiceRepository invoices;
    private final InvoiceItemRepository invoiceItems;
    private final TenantRepository tenants;
    private final TenancyRepository tenancies;
    private final InvoiceService invoiceService;

    public PaymentService(
            PaymentRepository payments,
            InvoiceRepository invoices,
            InvoiceItemRepository invoiceItems,
            TenantRepository tenants,
            TenancyRepository tenancies,
            InvoiceService invoiceService
    ) {
        this.payments = payments;
        this.invoices = invoices;
        this.invoiceItems = invoiceItems;
        this.tenants = tenants;
        this.tenancies = tenancies;
        this.invoiceService = invoiceService;
    }

    @Transactional(readOnly = true)
    public List<PaymentResponse> listPayments(
            String email,
            Long tenantId,
            Long roomId,
            String method,
            LocalDate fromDate,
            LocalDate toDate
    ) {
        return payments.findByInvoiceTenancyRoomOwnerEmailOrderByPaymentDateDescPaymentIdDesc(email)
                .stream()
                .filter(p -> tenantId == null || Objects.equals(p.getInvoice().getTenancy().getTenant().getTenantId(), tenantId))
                .filter(p -> roomId == null || Objects.equals(p.getInvoice().getTenancy().getRoom().getRoomId(), roomId))
                .filter(p -> method == null || method.isBlank() || p.getPaymentMethod().equalsIgnoreCase(method.trim()))
                .filter(p -> fromDate == null || !p.getPaymentDate().isBefore(fromDate))
                .filter(p -> toDate == null || !p.getPaymentDate().isAfter(toDate))
                .map(PaymentService::toPaymentResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<PaymentResponse> listTenantPayments(Long tenantId, String email) {
        tenants.findByTenantIdAndOwnerEmail(tenantId, email)
                .orElseThrow(() -> new NoSuchElementException("Tenant not found"));
        return payments.findByInvoiceTenancyTenantTenantIdAndInvoiceTenancyRoomOwnerEmailOrderByPaymentDateDescPaymentIdDesc(
                        tenantId, email)
                .stream()
                .map(PaymentService::toPaymentResponse)
                .toList();
    }

    @Transactional
    public PaymentResponse recordPayment(PaymentRequest req, String email) {
        if (req.idempotencyKey() != null && !req.idempotencyKey().isBlank()) {
            PaymentResponse existing = checkIdempotency(req.idempotencyKey().trim(), email);
            if (existing != null) return existing;
        }

        Invoice invoice = invoices.findByInvoiceIdAndTenancyRoomOwnerEmail(req.invoiceId(), email)
                .orElseThrow(() -> new NoSuchElementException("Invoice not found"));

        String method = validateMethod(req.paymentMethod());
        BigDecimal amount = validateAmount(req.amountPaid());

        if (req.invoiceItemId() != null) {
            InvoiceItem item = invoiceItems.findByItemIdAndOwnerEmailForUpdate(req.invoiceItemId(), email)
                    .orElseThrow(() -> new NoSuchElementException("Invoice charge item not found"));
            if (!item.getInvoice().getInvoiceId().equals(invoice.getInvoiceId())) {
                throw new IllegalArgumentException("Charge item does not belong to the selected invoice");
            }
            return applyItemPayment(
                    invoice,
                    item,
                    "RENT".equalsIgnoreCase(item.getChargeType().getChargeName()) ? "RENT" : "ADDITIONAL",
                    amount,
                    req.paymentDate(),
                    method,
                    req.referenceNo(),
                    req.notes(),
                    req.idempotencyKey()
            );
        }

        BigDecimal total = invoice.getTotalAmount() != null ? invoice.getTotalAmount() : BigDecimal.ZERO;
        BigDecimal alreadyPaid = invoice.getAmountPaid() != null ? invoice.getAmountPaid() : BigDecimal.ZERO;
        BigDecimal outstanding = total.subtract(alreadyPaid);

        if (outstanding.signum() <= 0) {
            throw new IllegalArgumentException("This invoice is already fully paid");
        }
        if (amount.compareTo(outstanding) > 0) {
            throw new IllegalArgumentException(
                    "Payment amount (" + amount + ") exceeds outstanding balance (" + outstanding + ")"
            );
        }

        // Allocate across unpaid items (RENT first, then additional items) so item-level balances stay exact
        List<InvoiceItem> items = invoiceItems.findByInvoiceInvoiceIdOrderByItemIdAsc(invoice.getInvoiceId());
        BigDecimal remainingToAllocate = amount;
        InvoiceItem primaryItem = null;

        // Sort RENT first while preserving order
        List<InvoiceItem> ordered = items.stream()
                .sorted(Comparator.comparingInt(it -> "RENT".equalsIgnoreCase(it.getChargeType().getChargeName()) ? 0 : 1))
                .toList();

        for (InvoiceItem item : ordered) {
            if (remainingToAllocate.signum() <= 0) break;
            BigDecimal itemDue = item.getAmount().subtract(item.getPaidAmount());
            if (itemDue.signum() > 0) {
                BigDecimal alloc = remainingToAllocate.min(itemDue);
                item.setPaidAmount(item.getPaidAmount().add(alloc).setScale(2, RoundingMode.HALF_UP));
                invoiceItems.save(item);
                if (primaryItem == null) primaryItem = item;
                remainingToAllocate = remainingToAllocate.subtract(alloc);
            }
        }

        Payment payment = new Payment();
        payment.setInvoice(invoice);
        payment.setInvoiceItem(primaryItem);
        payment.setPaymentCategory(primaryItem != null && "RENT".equalsIgnoreCase(primaryItem.getChargeType().getChargeName())
                ? "RENT" : "GENERAL");
        payment.setAmountPaid(amount);
        payment.setPaymentDate(req.paymentDate() != null ? req.paymentDate() : LocalDate.now());
        payment.setPaymentMethod(method);
        payment.setReferenceNo(trimOrNull(req.referenceNo()));
        payment.setNotes(trimOrNull(req.notes()));
        payment.setIdempotencyKey(trimOrNull(req.idempotencyKey()));

        Payment saved = payments.save(payment);
        syncInvoiceTotals(invoice);
        return toPaymentResponse(saved);
    }

    @Transactional
    public PaymentResponse recordRentPayment(RentPaymentRequest req, String email) {
        if (req.idempotencyKey() != null && !req.idempotencyKey().isBlank()) {
            PaymentResponse existing = checkIdempotency(req.idempotencyKey().trim(), email);
            if (existing != null) return existing;
        }

        Tenant tenant = tenants.findByTenantIdAndOwnerEmail(req.tenantId(), email)
                .orElseThrow(() -> new NoSuchElementException("Tenant not found"));

        String method = validateMethod(req.paymentMethod());
        BigDecimal amount = validateAmount(req.amountPaid());

        List<InvoiceItem> rentItems;
        if (req.invoiceId() != null) {
            Invoice inv = invoices.findByInvoiceIdAndTenancyRoomOwnerEmail(req.invoiceId(), email)
                    .orElseThrow(() -> new NoSuchElementException("Invoice not found"));
            if (!inv.getTenancy().getTenant().getTenantId().equals(tenant.getTenantId())) {
                throw new IllegalArgumentException("Invoice does not belong to this tenant");
            }
            rentItems = invoiceItems.findByInvoiceInvoiceIdOrderByItemIdAsc(inv.getInvoiceId()).stream()
                    .filter(it -> "RENT".equalsIgnoreCase(it.getChargeType().getChargeName()))
                    .toList();
        } else {
            // Ensure active tenancy has all monthly bills up to current month (including overdue periods)
            tenancies.findFirstByTenantTenantIdAndStatus(tenant.getTenantId(), "ACTIVE")
                    .ifPresent(active -> invoiceService.ensureMonthlyBillsUpToCurrent(active, email));

            // Oldest unpaid rent items first (FIFO)
            rentItems = invoiceItems.findByTenantIdAndOwnerEmail(tenant.getTenantId(), email).stream()
                    .filter(it -> "RENT".equalsIgnoreCase(it.getChargeType().getChargeName()))
                    .sorted(Comparator.comparing(it -> it.getInvoice().getBillingMonth()))
                    .toList();
        }

        List<InvoiceItem> unpaidRentItems = rentItems.stream()
                .filter(it -> it.getAmount().subtract(it.getPaidAmount()).signum() > 0)
                .toList();

        BigDecimal totalRentDue = unpaidRentItems.stream()
                .map(it -> it.getAmount().subtract(it.getPaidAmount()))
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        if (totalRentDue.signum() <= 0) {
            throw new IllegalArgumentException("No pending rent due for this tenant");
        }
        if (amount.compareTo(totalRentDue) > 0) {
            throw new IllegalArgumentException(
                    "Rent payment (" + amount + ") exceeds total outstanding rent (" + totalRentDue + ")"
            );
        }

        BigDecimal remaining = amount;
        Payment lastSaved = null;
        int idx = 0;

        for (InvoiceItem rentItem : unpaidRentItems) {
            if (remaining.signum() <= 0) break;
            BigDecimal itemDue = rentItem.getAmount().subtract(rentItem.getPaidAmount());
            BigDecimal alloc = remaining.min(itemDue).setScale(2, RoundingMode.HALF_UP);
            String key = (req.idempotencyKey() != null && !req.idempotencyKey().isBlank())
                    ? (idx == 0 ? req.idempotencyKey().trim() : req.idempotencyKey().trim() + "-" + idx)
                    : null;

            lastSaved = saveItemPaymentEntity(
                    rentItem.getInvoice(),
                    rentItem,
                    "RENT",
                    alloc,
                    req.paymentDate(),
                    method,
                    req.referenceNo(),
                    req.notes(),
                    key
            );
            remaining = remaining.subtract(alloc);
            idx++;
        }

        return toPaymentResponse(lastSaved);
    }

    @Transactional
    public PaymentResponse recordAdditionalPayment(AdditionalChargePaymentRequest req, String email) {
        if (req.idempotencyKey() != null && !req.idempotencyKey().isBlank()) {
            PaymentResponse existing = checkIdempotency(req.idempotencyKey().trim(), email);
            if (existing != null) return existing;
        }

        InvoiceItem item = invoiceItems.findByItemIdAndOwnerEmailForUpdate(req.invoiceItemId(), email)
                .orElseThrow(() -> new NoSuchElementException("Charge item not found"));

        if ("RENT".equalsIgnoreCase(item.getChargeType().getChargeName())) {
            throw new IllegalArgumentException("Use the rent payment endpoint for rent items");
        }

        String method = validateMethod(req.paymentMethod());
        BigDecimal amount = validateAmount(req.amountPaid());

        return applyItemPayment(
                item.getInvoice(),
                item,
                "ADDITIONAL",
                amount,
                req.paymentDate(),
                method,
                req.referenceNo(),
                req.notes(),
                req.idempotencyKey()
        );
    }

    @Transactional
    public PaymentResponse recordSingleItemPayment(AdditionalChargePaymentRequest req, String email) {
        if (req.idempotencyKey() != null && !req.idempotencyKey().isBlank()) {
            PaymentResponse existing = checkIdempotency(req.idempotencyKey().trim(), email);
            if (existing != null) return existing;
        }

        InvoiceItem item = invoiceItems.findByItemIdAndOwnerEmailForUpdate(req.invoiceItemId(), email)
                .orElseThrow(() -> new NoSuchElementException("Bill item not found"));

        String method = validateMethod(req.paymentMethod());
        BigDecimal amount = validateAmount(req.amountPaid());
        String category = "RENT".equalsIgnoreCase(item.getChargeType().getChargeName()) ? "RENT" : "ADDITIONAL";

        return applyItemPayment(
                item.getInvoice(),
                item,
                category,
                amount,
                req.paymentDate(),
                method,
                req.referenceNo(),
                req.notes(),
                req.idempotencyKey()
        );
    }

    @Transactional
    public List<PaymentResponse> recordBulkPayment(BulkPaymentRequest req, String email) {
        String baseKey = trimOrNull(req.idempotencyKey());
        if (baseKey != null) {
            PaymentResponse existing = checkIdempotency(baseKey, email);
            if (existing != null) return List.of(existing);
        }

        Tenant tenant = tenants.findByTenantIdAndOwnerEmail(req.tenantId(), email)
                .orElseThrow(() -> new NoSuchElementException("Tenant not found"));

        String method = validateMethod(req.paymentMethod());
        LocalDate payDate = req.paymentDate() != null ? req.paymentDate() : LocalDate.now();

        Set<Long> seenItemIds = new HashSet<>();
        List<PaymentResponse> results = new ArrayList<>();
        int idx = 0;

        for (BulkPaymentRequest.ItemPaymentAllocation alloc : req.items()) {
            if (!seenItemIds.add(alloc.invoiceItemId())) {
                throw new IllegalArgumentException("Duplicate charge item in payment request");
            }
            InvoiceItem item = invoiceItems.findByItemIdAndOwnerEmailForUpdate(alloc.invoiceItemId(), email)
                    .orElseThrow(() -> new NoSuchElementException("Charge item not found"));

            if (!item.getInvoice().getTenancy().getTenant().getTenantId().equals(tenant.getTenantId())) {
                throw new IllegalArgumentException("Charge item does not belong to the selected tenant");
            }

            BigDecimal amount = validateAmount(alloc.amountPaid());
            String category = "RENT".equalsIgnoreCase(item.getChargeType().getChargeName()) ? "RENT" : "ADDITIONAL";
            String itemKey = baseKey != null ? (idx == 0 ? baseKey : baseKey + "-" + idx) : null;

            results.add(applyItemPayment(
                    item.getInvoice(),
                    item,
                    category,
                    amount,
                    payDate,
                    method,
                    req.referenceNo(),
                    req.notes(),
                    itemKey
            ));
            idx++;
        }

        return results;
    }

    private PaymentResponse applyItemPayment(
            Invoice invoice,
            InvoiceItem item,
            String category,
            BigDecimal amount,
            LocalDate paymentDate,
            String method,
            String referenceNo,
            String notes,
            String idempotencyKey
    ) {
        BigDecimal itemDue = item.getAmount().subtract(item.getPaidAmount());
        if (itemDue.signum() <= 0) {
            throw new IllegalArgumentException(item.getChargeType().getChargeName() + " charge is already fully paid");
        }
        if (amount.compareTo(itemDue) > 0) {
            throw new IllegalArgumentException(
                    "Payment amount (" + amount + ") exceeds remaining due (" + itemDue + ") for " + item.getChargeType().getChargeName()
            );
        }

        Payment saved = saveItemPaymentEntity(
                invoice, item, category, amount, paymentDate, method, referenceNo, notes, trimOrNull(idempotencyKey)
        );
        return toPaymentResponse(saved);
    }

    private Payment saveItemPaymentEntity(
            Invoice invoice,
            InvoiceItem item,
            String category,
            BigDecimal amount,
            LocalDate paymentDate,
            String method,
            String referenceNo,
            String notes,
            String idempotencyKey
    ) {
        item.setPaidAmount(item.getPaidAmount().add(amount).setScale(2, RoundingMode.HALF_UP));
        invoiceItems.save(item);

        Payment payment = new Payment();
        payment.setInvoice(invoice);
        payment.setInvoiceItem(item);
        payment.setPaymentCategory(category);
        payment.setAmountPaid(amount);
        payment.setPaymentDate(paymentDate != null ? paymentDate : LocalDate.now());
        payment.setPaymentMethod(method);
        payment.setReferenceNo(trimOrNull(referenceNo));
        payment.setNotes(trimOrNull(notes));
        payment.setIdempotencyKey(idempotencyKey);

        Payment saved = payments.save(payment);
        syncInvoiceTotals(invoice);
        return saved;
    }

    private void syncInvoiceTotals(Invoice invoice) {
        List<InvoiceItem> items = invoiceItems.findByInvoiceInvoiceIdOrderByItemIdAsc(invoice.getInvoiceId());
        BigDecimal total = items.stream()
                .map(InvoiceItem::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal paid = items.stream()
                .map(InvoiceItem::getPaidAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        invoice.setTotalAmount(total);
        invoice.setAmountPaid(paid);
        invoice.setStatus(InvoiceService.resolveStatus(total, paid, invoice.getDueDate()));
        invoices.save(invoice);
    }

    private PaymentResponse checkIdempotency(String key, String email) {
        Optional<Payment> existingForOwner = payments.findByIdempotencyKeyAndInvoiceTenancyRoomOwnerEmail(key, email);
        if (existingForOwner.isPresent()) {
            return toPaymentResponse(existingForOwner.get());
        }
        if (payments.findByIdempotencyKey(key).isPresent()) {
            throw new IllegalStateException("Duplicate payment request key");
        }
        return null;
    }

    private String validateMethod(String rawMethod) {
        String method = rawMethod == null ? "" : rawMethod.trim().toUpperCase();
        if (!ALLOWED_METHODS.contains(method)) {
            throw new IllegalArgumentException("Payment method must be CASH, UPI, BANK_TRANSFER, or OTHER");
        }
        return method;
    }

    private BigDecimal validateAmount(BigDecimal rawAmount) {
        if (rawAmount == null || rawAmount.signum() <= 0) {
            throw new IllegalArgumentException("Payment amount must be greater than zero");
        }
        return rawAmount.setScale(2, RoundingMode.HALF_UP);
    }

    private String trimOrNull(String v) {
        if (v == null) return null;
        String t = v.trim();
        return t.isEmpty() ? null : t;
    }

    public static PaymentResponse toPaymentResponse(Payment p) {
        Invoice inv = p.getInvoice();
        Tenancy tenancy = inv.getTenancy();
        Room room = tenancy.getRoom();
        Tenant tenant = tenancy.getTenant();
        InvoiceItem item = p.getInvoiceItem();
        return new PaymentResponse(
                p.getPaymentId(),
                inv.getInvoiceId(),
                inv.getInvoiceNumber(),
                item != null ? item.getItemId() : null,
                item != null ? item.getChargeType().getChargeName() : null,
                p.getPaymentCategory() != null ? p.getPaymentCategory()
                        : (item != null && "RENT".equalsIgnoreCase(item.getChargeType().getChargeName()) ? "RENT" : "GENERAL"),
                tenancy.getTenancyId(),
                room.getRoomId(),
                room.getRoomNo(),
                tenant.getTenantId(),
                tenant.getName(),
                p.getAmountPaid(),
                p.getPaymentDate(),
                p.getPaymentMethod(),
                p.getReferenceNo(),
                p.getNotes(),
                p.getCreatedAt()
        );
    }
}
