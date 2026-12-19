package com.roommanagement.repository;

import com.roommanagement.entity.RoomChargeConfig;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface RoomChargeConfigRepository extends JpaRepository<RoomChargeConfig, Long> {
    List<RoomChargeConfig> findByRoomOwnerEmailOrderByRoomRoomNoAsc(String email);
    List<RoomChargeConfig> findByRoomRoomIdAndRoomOwnerEmailAndActiveTrue(Long roomId, String email);
    Optional<RoomChargeConfig> findByRoomRoomIdAndChargeTypeChargeTypeId(Long roomId, Long chargeTypeId);
    Optional<RoomChargeConfig> findByConfigIdAndRoomOwnerEmail(Long configId, String email);
    boolean existsByRoomRoomId(Long roomId);
}
