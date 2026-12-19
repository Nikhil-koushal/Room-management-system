package com.roommanagement.repository;

import com.roommanagement.entity.Payment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PaymentRepository extends JpaRepository<Payment, Long> {
    List<Payment> findByInvoiceTenancyRoomOwnerEmailOrderByPaymentDateDescPaymentIdDesc(String email);
    List<Payment> findByInvoiceInvoiceIdOrderByPaymentDateDescPaymentIdDesc(Long invoiceId);
    List<Payment> findByInvoiceTenancyTenantTenantIdAndInvoiceTenancyRoomOwnerEmailOrderByPaymentDateDescPaymentIdDesc(
            Long tenantId, String email
    );
    Optional<Payment> findByPaymentIdAndInvoiceTenancyRoomOwnerEmail(Long paymentId, String email);
    Optional<Payment> findByIdempotencyKey(String idempotencyKey);
    Optional<Payment> findByIdempotencyKeyAndInvoiceTenancyRoomOwnerEmail(String idempotencyKey, String email);
    List<Payment> findTop15ByInvoiceTenancyRoomOwnerEmailOrderByCreatedAtDesc(String email);
}
