package com.roommanagement.repository;

import com.roommanagement.entity.Invoice;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface InvoiceRepository extends JpaRepository<Invoice, Long> {
    List<Invoice> findByTenancyRoomOwnerEmailOrderByBillingMonthDescInvoiceIdDesc(String email);
    List<Invoice> findByTenancyTenantTenantIdAndTenancyRoomOwnerEmailOrderByBillingMonthDescInvoiceIdDesc(
            Long tenantId, String email
    );
    Optional<Invoice> findByTenancyTenancyIdAndBillingMonth(Long tenancyId, LocalDate billingMonth);
    Optional<Invoice> findByInvoiceIdAndTenancyRoomOwnerEmail(Long invoiceId, String email);
    boolean existsByTenancyTenancyIdAndBillingMonth(Long tenancyId, LocalDate billingMonth);
    boolean existsByTenancyRoomRoomIdAndTenancyTenantTenantIdAndBillingMonth(Long roomId, Long tenantId, LocalDate billingMonth);
    List<Invoice> findTop15ByTenancyRoomOwnerEmailOrderByCreatedAtDesc(String email);
    long countByTenancyRoomOwnerEmail(String email);
}
