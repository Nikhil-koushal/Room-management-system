package com.roommanagement.repository;

import com.roommanagement.entity.ChargeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ChargeTypeRepository extends JpaRepository<ChargeType, Long> {
    Optional<ChargeType> findByOwnerIsNullAndChargeNameIgnoreCase(String chargeName);

    @Query("SELECT c FROM ChargeType c LEFT JOIN c.owner o WHERE o IS NULL OR o.email = :email ORDER BY c.chargeTypeId ASC")
    List<ChargeType> findAvailableForOwner(@Param("email") String email);

    @Query("SELECT c FROM ChargeType c LEFT JOIN c.owner o WHERE c.chargeTypeId = :id AND (o IS NULL OR o.email = :email)")
    Optional<ChargeType> findAccessibleById(@Param("id") Long id, @Param("email") String email);

    boolean existsByOwnerUserIdAndChargeNameIgnoreCase(Long userId, String chargeName);
}
