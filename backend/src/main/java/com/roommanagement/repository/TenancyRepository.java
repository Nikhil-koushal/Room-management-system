package com.roommanagement.repository;

import com.roommanagement.entity.Tenancy;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TenancyRepository extends JpaRepository<Tenancy, Long> {
    List<Tenancy> findByRoomOwnerEmailOrderByStartDateDescTenancyIdDesc(String email);
    List<Tenancy> findByRoomOwnerEmailAndStatusOrderByStartDateDescTenancyIdDesc(String email, String status);
    Optional<Tenancy> findByTenancyIdAndRoomOwnerEmail(Long tenancyId, String email);
    Optional<Tenancy> findFirstByRoomRoomIdAndStatus(Long roomId, String status);
    Optional<Tenancy> findFirstByTenantTenantIdAndStatus(Long tenantId, String status);
    List<Tenancy> findByTenantTenantIdAndRoomOwnerEmailOrderByStartDateDescTenancyIdDesc(Long tenantId, String email);
    List<Tenancy> findByRoomRoomIdAndRoomOwnerEmailOrderByStartDateDescTenancyIdDesc(Long roomId, String email);
    boolean existsByRoomRoomIdAndStatus(Long roomId, String status);
    boolean existsByTenantTenantIdAndStatus(Long tenantId, String status);
    boolean existsByRoomRoomId(Long roomId);
    List<Tenancy> findTop15ByRoomOwnerEmailOrderByCreatedAtDesc(String email);
}
