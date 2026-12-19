package com.roommanagement.repository;

import com.roommanagement.entity.InvoiceItem;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface InvoiceItemRepository extends JpaRepository<InvoiceItem, Long> {
    List<InvoiceItem> findByInvoiceInvoiceIdOrderByItemIdAsc(Long invoiceId);

    @Query("SELECT ii FROM InvoiceItem ii WHERE ii.itemId = :itemId AND ii.invoice.tenancy.room.owner.email = :email")
    Optional<InvoiceItem> findByItemIdAndOwnerEmail(@Param("itemId") Long itemId, @Param("email") String email);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT ii FROM InvoiceItem ii WHERE ii.itemId = :itemId AND ii.invoice.tenancy.room.owner.email = :email")
    Optional<InvoiceItem> findByItemIdAndOwnerEmailForUpdate(@Param("itemId") Long itemId, @Param("email") String email);

    @Query("SELECT ii FROM InvoiceItem ii WHERE ii.invoice.tenancy.tenant.tenantId = :tenantId AND ii.invoice.tenancy.room.owner.email = :email ORDER BY ii.invoice.billingMonth DESC, ii.itemId ASC")
    List<InvoiceItem> findByTenantIdAndOwnerEmail(@Param("tenantId") Long tenantId, @Param("email") String email);

    @Query("SELECT ii FROM InvoiceItem ii WHERE ii.invoice.tenancy.room.owner.email = :email")
    List<InvoiceItem> findAllByOwnerEmail(@Param("email") String email);
}
