package com.roommanagement.service;

import com.roommanagement.dto.RoomChargeConfigResponse;
import com.roommanagement.dto.RoomDeleteResponse;
import com.roommanagement.dto.RoomRequest;
import com.roommanagement.dto.RoomResponse;
import com.roommanagement.entity.Room;
import com.roommanagement.entity.RoomChargeConfig;
import com.roommanagement.entity.Tenancy;
import com.roommanagement.entity.User;
import com.roommanagement.repository.MeterReadingRepository;
import com.roommanagement.repository.RoomChargeConfigRepository;
import com.roommanagement.repository.RoomRepository;
import com.roommanagement.repository.TenancyRepository;
import com.roommanagement.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.NoSuchElementException;

@Service
public class RoomService {

    private final RoomRepository rooms;
    private final UserRepository users;
    private final TenancyRepository tenancies;
    private final MeterReadingRepository meterReadings;
    private final RoomChargeConfigRepository chargeConfigs;
    private final UtilityService utilityService;

    public RoomService(
            RoomRepository rooms,
            UserRepository users,
            TenancyRepository tenancies,
            MeterReadingRepository meterReadings,
            RoomChargeConfigRepository chargeConfigs,
            UtilityService utilityService
    ) {
        this.rooms = rooms;
        this.users = users;
        this.tenancies = tenancies;
        this.meterReadings = meterReadings;
        this.chargeConfigs = chargeConfigs;
        this.utilityService = utilityService;
    }

    @Transactional(readOnly = true)
    public List<RoomResponse> list(String email) {
        return rooms.findByOwnerEmailAndArchivedFalseOrderByCreatedAtDesc(email)
                .stream()
                .map(r -> response(r, email))
                .toList();
    }

    @Transactional
    public RoomResponse create(RoomRequest req, String email, boolean copyLatest) {
        User owner = users.findByEmail(email)
                .orElseThrow(() -> new NoSuchElementException("Owner not found"));

        Room room = new Room();

        if (copyLatest) {
            rooms.findTopByOwnerEmailAndArchivedFalseOrderByCreatedAtDescRoomIdDesc(email)
                    .ifPresent(previous -> {
                        room.setRent(previous.getRent());
                        room.setDescription(previous.getDescription());
                    });
        }

        room.setOwner(owner);
        room.setRoomNo(req.roomNo().trim());

        if (req.rent() != null) {
            room.setRent(req.rent());
        }
        if (req.description() != null) {
            room.setDescription(req.description());
        }

        room.setRentEffectiveDate(req.rentEffectiveDate() != null ? req.rentEffectiveDate() : LocalDate.now());
        if (req.createdDate() != null) {
            room.setCreatedAt(req.createdDate().atTime(LocalTime.NOON));
        }

        room.setStatus("AVAILABLE");
        room.setArchived(false);
        validateRent(room.getRent());

        if (rooms.existsByOwnerUserIdAndRoomNo(owner.getUserId(), room.getRoomNo())) {
            throw new IllegalArgumentException("Room number already exists for this owner");
        }

        Room saved = rooms.save(room);
        if (req.charges() != null && !req.charges().isEmpty()) {
            utilityService.saveRoomCharges(saved, req.charges(), email);
        }

        return response(saved, email);
    }

    @Transactional
    public RoomResponse update(Long id, RoomRequest req, String email) {
        Room room = rooms.findByRoomIdAndOwnerEmailAndArchivedFalse(id, email)
                .orElseThrow(() -> new NoSuchElementException("Room not found"));

        String newRoomNo = req.roomNo().trim();
        if (rooms.existsByOwnerUserIdAndRoomNoAndRoomIdNot(room.getOwner().getUserId(), newRoomNo, id)) {
            throw new IllegalArgumentException("Room number already exists for this owner");
        }

        validateRent(req.rent());

        // Track rent change with effective date without modifying existing tenancies or historical bills
        if (room.getRent() != null && req.rent().compareTo(room.getRent()) != 0) {
            room.setPreviousRent(room.getRent());
        }
        room.setRent(req.rent());
        if (req.rentEffectiveDate() != null) {
            room.setRentEffectiveDate(req.rentEffectiveDate());
        } else if (room.getRentEffectiveDate() == null) {
            room.setRentEffectiveDate(LocalDate.now());
        }

        if (req.createdDate() != null) {
            LocalTime timePart = room.getCreatedAt() != null ? room.getCreatedAt().toLocalTime() : LocalTime.NOON;
            room.setCreatedAt(req.createdDate().atTime(timePart));
        }

        room.setRoomNo(newRoomNo);
        room.setDescription(req.description());

        if (req.status() != null && !req.status().isBlank()) {
            String newStatus = req.status().trim().toUpperCase();
            if (!newStatus.equals("AVAILABLE") && !newStatus.equals("OCCUPIED") && !newStatus.equals("INACTIVE")) {
                throw new IllegalArgumentException("Status must be AVAILABLE, OCCUPIED, or INACTIVE");
            }
            if ((newStatus.equals("AVAILABLE") || newStatus.equals("INACTIVE"))
                    && tenancies.existsByRoomRoomIdAndStatus(id, "ACTIVE")) {
                throw new IllegalArgumentException("Cannot change status while an active tenant occupies this room. Vacate the tenant first.");
            }
            room.setStatus(newStatus);
        }

        Room saved = rooms.save(room);
        if (req.charges() != null) {
            utilityService.saveRoomCharges(saved, req.charges(), email);
        }

        return response(saved, email);
    }

    @Transactional
    public RoomDeleteResponse delete(Long id, String email) {
        Room room = rooms.findByRoomIdAndOwnerEmailAndArchivedFalse(id, email)
                .orElseThrow(() -> new NoSuchElementException("Room not found"));

        if (tenancies.existsByRoomRoomIdAndStatus(id, "ACTIVE")) {
            throw new IllegalArgumentException(
                    "Cannot delete room with an active tenant. Please vacate the active tenancy first."
            );
        }

        // Preserve historical records via safe archive/soft-delete if any tenancies or meter readings exist
        if (tenancies.existsByRoomRoomId(id) || meterReadings.existsByRoomRoomId(id)) {
            room.setArchived(true);
            room.setStatus("ARCHIVED");
            rooms.save(room);
            return new RoomDeleteResponse(
                    true,
                    "Room " + room.getRoomNo() + " archived safely; historical bills and tenancy records preserved."
            );
        }

        List<RoomChargeConfig> roomConfigs =
                chargeConfigs.findByRoomOwnerEmailOrderByRoomRoomNoAsc(email).stream()
                        .filter(c -> c.getRoom().getRoomId().equals(id))
                        .toList();
        if (!roomConfigs.isEmpty()) {
            chargeConfigs.deleteAll(roomConfigs);
        }

        rooms.delete(room);
        return new RoomDeleteResponse(false, "Room " + room.getRoomNo() + " permanently deleted.");
    }

    private void validateRent(BigDecimal rent) {
        if (rent == null || rent.signum() <= 0) {
            throw new IllegalArgumentException("Rent must be greater than zero");
        }
    }

    private RoomResponse response(Room room, String email) {
        Tenancy active = tenancies.findFirstByRoomRoomIdAndStatus(room.getRoomId(), "ACTIVE").orElse(null);
        List<RoomChargeConfigResponse> charges = utilityService.listAllRoomCharges(room.getRoomId(), email);
        return new RoomResponse(
                room.getRoomId(),
                room.getRoomNo(),
                room.getRent(),
                room.getPreviousRent(),
                room.getRentEffectiveDate(),
                room.getDescription(),
                room.getStatus(),
                room.isArchived(),
                room.getCreatedAt(),
                active != null ? active.getTenancyId() : null,
                active != null ? active.getTenant().getTenantId() : null,
                active != null ? active.getTenant().getName() : null,
                charges
        );
    }
}
