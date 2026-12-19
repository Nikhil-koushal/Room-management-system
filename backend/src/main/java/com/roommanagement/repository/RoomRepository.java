package com.roommanagement.repository;

import com.roommanagement.entity.Room;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface RoomRepository extends JpaRepository<Room, Long> {

    List<Room> findByOwnerEmailOrderByCreatedAtDesc(String email);

    List<Room> findByOwnerEmailAndArchivedFalseOrderByCreatedAtDesc(String email);

    Optional<Room> findByRoomIdAndOwnerEmail(Long id, String email);

    Optional<Room> findByRoomIdAndOwnerEmailAndArchivedFalse(Long id, String email);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM Room r WHERE r.roomId = :id AND r.owner.email = :email")
    Optional<Room> findByRoomIdAndOwnerEmailForUpdate(@Param("id") Long id, @Param("email") String email);

    Optional<Room> findTopByOwnerEmailAndArchivedFalseOrderByCreatedAtDescRoomIdDesc(String email);

    boolean existsByOwnerUserIdAndRoomNo(Long userId, String roomNo);

    boolean existsByOwnerUserIdAndRoomNoAndRoomIdNot(Long userId, String roomNo, Long roomId);
}
