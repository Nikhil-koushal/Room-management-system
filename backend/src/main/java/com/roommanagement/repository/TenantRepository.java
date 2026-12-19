package com.roommanagement.repository;

import com.roommanagement.entity.Tenant;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TenantRepository extends JpaRepository<Tenant, Long> {
    List<Tenant> findByOwnerEmailOrderByCreatedAtDesc(String email);
    List<Tenant> findByOwnerEmailAndDeletedFalseOrderByCreatedAtDesc(String email);
    Optional<Tenant> findByTenantIdAndOwnerEmail(Long tenantId, String email);
    Optional<Tenant> findByTenantIdAndOwnerEmailAndDeletedFalse(Long tenantId, String email);
    long countByOwnerEmailAndStatus(String email, String status);
    List<Tenant> findTop15ByOwnerEmailOrderByCreatedAtDesc(String email);
    List<Tenant> findTop15ByOwnerEmailAndDeletedFalseOrderByCreatedAtDesc(String email);
}
