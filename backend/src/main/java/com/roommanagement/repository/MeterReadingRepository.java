package com.roommanagement.repository;

import com.roommanagement.entity.MeterReading;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface MeterReadingRepository extends JpaRepository<MeterReading, Long> {
    boolean existsByRoomRoomId(Long roomId);
    List<MeterReading> findByRoomOwnerEmailOrderByBillingMonthDescReadingDateDescReadingIdDesc(String email);
    List<MeterReading> findByRoomRoomIdAndRoomOwnerEmailOrderByReadingDateDescReadingIdDesc(Long roomId, String email);
    Optional<MeterReading> findTopByRoomRoomIdAndRoomOwnerEmailOrderByReadingDateDescReadingIdDesc(Long roomId, String email);
    Optional<MeterReading> findTopByRoomRoomIdAndChargeTypeChargeTypeIdAndRoomOwnerEmailOrderByReadingDateDescReadingIdDesc(
            Long roomId, Long chargeTypeId, String email
    );
    Optional<MeterReading> findFirstByRoomRoomIdAndBillingMonthAndRoomOwnerEmailOrderByReadingIdDesc(
            Long roomId, LocalDate billingMonth, String email
    );
    List<MeterReading> findByRoomRoomIdAndBillingMonthAndRoomOwnerEmailOrderByReadingIdAsc(
            Long roomId, LocalDate billingMonth, String email
    );
    Optional<MeterReading> findByReadingIdAndRoomOwnerEmail(Long readingId, String email);
}
