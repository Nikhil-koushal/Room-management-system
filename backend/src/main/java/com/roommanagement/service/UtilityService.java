package com.roommanagement.service;

import com.roommanagement.dto.*;
import com.roommanagement.entity.*;
import com.roommanagement.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import java.util.NoSuchElementException;

@Service
public class UtilityService {

    private final ChargeTypeRepository chargeTypes;
    private final RoomChargeConfigRepository configs;
    private final MeterReadingRepository meterReadings;
    private final RoomRepository rooms;
    private final UserRepository users;
    private final TenancyRepository tenancies;
    private final InvoiceRepository invoices;
    private final InvoiceItemRepository invoiceItems;

    public UtilityService(
            ChargeTypeRepository chargeTypes,
            RoomChargeConfigRepository configs,
            MeterReadingRepository meterReadings,
            RoomRepository rooms,
            UserRepository users,
            TenancyRepository tenancies,
            InvoiceRepository invoices,
            InvoiceItemRepository invoiceItems
    ) {
        this.chargeTypes = chargeTypes;
        this.configs = configs;
        this.meterReadings = meterReadings;
        this.rooms = rooms;
        this.users = users;
        this.tenancies = tenancies;
        this.invoices = invoices;
        this.invoiceItems = invoiceItems;
    }

    @Transactional(readOnly = true)
    public List<ChargeTypeResponse> listChargeTypes(String email) {
        return chargeTypes.findAvailableForOwner(email)
                .stream()
                .map(c -> new ChargeTypeResponse(
                        c.getChargeTypeId(),
                        c.getChargeName(),
                        c.getCalculationType(),
                        c.getOwner() == null
                ))
                .toList();
    }

    @Transactional
    public ChargeTypeResponse createChargeType(ChargeTypeRequest req, String email) {
        User owner = users.findByEmail(email)
                .orElseThrow(() -> new NoSuchElementException("Owner not found"));

        String name = req.chargeName().trim().toUpperCase();
        String calcType = req.calculationType().trim().toUpperCase();
        if (!calcType.equals("FIXED") && !calcType.equals("METERED")) {
            throw new IllegalArgumentException("Calculation type must be FIXED or METERED");
        }

        if (chargeTypes.findByOwnerIsNullAndChargeNameIgnoreCase(name).isPresent()
                || chargeTypes.existsByOwnerUserIdAndChargeNameIgnoreCase(owner.getUserId(), name)) {
            throw new IllegalArgumentException("Charge type already exists");
        }

        ChargeType ct = new ChargeType();
        ct.setOwner(owner);
        ct.setChargeName(name);
        ct.setCalculationType(calcType);
        ChargeType saved = chargeTypes.save(ct);

        return new ChargeTypeResponse(
                saved.getChargeTypeId(),
                saved.getChargeName(),
                saved.getCalculationType(),
                false
        );
    }

    @Transactional(readOnly = true)
    public List<RoomChargeConfigResponse> listConfigs(String email, Long roomId) {
        List<RoomChargeConfig> list = roomId != null
                ? configs.findByRoomRoomIdAndRoomOwnerEmailAndActiveTrue(roomId, email)
                : configs.findByRoomOwnerEmailOrderByRoomRoomNoAsc(email);

        return list.stream().map(this::toConfigResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<RoomChargeConfigResponse> listAllRoomCharges(Long roomId, String email) {
        rooms.findByRoomIdAndOwnerEmail(roomId, email)
                .orElseThrow(() -> new NoSuchElementException("Room not found"));
        return configs.findByRoomOwnerEmailOrderByRoomRoomNoAsc(email).stream()
                .filter(c -> c.getRoom().getRoomId().equals(roomId))
                .map(this::toConfigResponse)
                .toList();
    }

    @Transactional
    public List<RoomChargeConfigResponse> saveRoomCharges(Room room, List<RoomChargeInput> inputs, String email) {
        if (inputs == null) {
            return listAllRoomCharges(room.getRoomId(), email);
        }

        User owner = room.getOwner();
        List<RoomChargeConfig> existingConfigs = configs.findByRoomOwnerEmailOrderByRoomRoomNoAsc(email).stream()
                .filter(c -> c.getRoom().getRoomId().equals(room.getRoomId()))
                .toList();

        List<RoomChargeConfigResponse> savedList = new ArrayList<>();
        java.util.Set<Long> retainedConfigIds = new java.util.HashSet<>();

        for (RoomChargeInput input : inputs) {
            ChargeType ct = resolveOrCreateChargeType(input, owner, email);
            if ("RENT".equalsIgnoreCase(ct.getChargeName())) {
                continue;
            }

            boolean isActive = input.active() == null || input.active();
            RoomChargeConfig cfg = configs
                    .findByRoomRoomIdAndChargeTypeChargeTypeId(room.getRoomId(), ct.getChargeTypeId())
                    .orElseGet(RoomChargeConfig::new);

            cfg.setRoom(room);
            cfg.setChargeType(ct);
            cfg.setActive(isActive);
            cfg.setBillingFrequency(normalizeFrequency(input.billingFrequency()));

            if ("METERED".equalsIgnoreCase(ct.getCalculationType())) {
                BigDecimal rate = input.perUnitCharge() != null ? input.perUnitCharge() : input.fixedAmount();
                if (isActive && (rate == null || rate.signum() <= 0)) {
                    throw new IllegalArgumentException(ct.getChargeName() + " rate per unit must be greater than zero");
                }
                cfg.setPerUnitCharge(rate);
                cfg.setFixedAmount(null);
            } else {
                BigDecimal amt = input.fixedAmount() != null ? input.fixedAmount() : input.perUnitCharge();
                if (isActive && (amt == null || amt.signum() < 0)) {
                    throw new IllegalArgumentException(ct.getChargeName() + " amount cannot be negative");
                }
                cfg.setFixedAmount(amt != null ? amt : BigDecimal.ZERO);
                cfg.setPerUnitCharge(null);
            }

            RoomChargeConfig savedCfg = configs.save(cfg);
            retainedConfigIds.add(savedCfg.getConfigId());
            savedList.add(toConfigResponse(savedCfg));
        }

        // Remove any room charge configs that were removed from the room editor
        List<RoomChargeConfig> toRemove = existingConfigs.stream()
                .filter(c -> !retainedConfigIds.contains(c.getConfigId()))
                .toList();
        if (!toRemove.isEmpty()) {
            configs.deleteAll(toRemove);
        }

        return savedList;
    }

    @Transactional
    public RoomChargeConfigResponse updateConfigById(Long configId, RoomChargeConfigRequest req, String email) {
        RoomChargeConfig cfg = configs.findByConfigIdAndRoomOwnerEmail(configId, email)
                .orElseThrow(() -> new NoSuchElementException("Charge configuration not found"));

        cfg.setBillingFrequency(normalizeFrequency(req.billingFrequency()));
        if (req.active() != null) {
            cfg.setActive(req.active());
        }
        if ("METERED".equalsIgnoreCase(cfg.getChargeType().getCalculationType())) {
            if (req.perUnitCharge() != null) {
                if (req.perUnitCharge().signum() <= 0) {
                    throw new IllegalArgumentException("Rate per unit must be greater than zero");
                }
                cfg.setPerUnitCharge(req.perUnitCharge());
            }
        } else {
            if (req.fixedAmount() != null) {
                if (req.fixedAmount().signum() < 0) {
                    throw new IllegalArgumentException("Fixed amount cannot be negative");
                }
                cfg.setFixedAmount(req.fixedAmount());
            }
        }
        return toConfigResponse(configs.save(cfg));
    }

    @Transactional
    public RoomChargeConfigResponse saveConfig(RoomChargeConfigRequest req, String email) {
        Room room = rooms.findByRoomIdAndOwnerEmail(req.roomId(), email)
                .orElseThrow(() -> new NoSuchElementException("Room not found"));

        ChargeType chargeType = chargeTypes.findAccessibleById(req.chargeTypeId(), email)
                .orElseThrow(() -> new NoSuchElementException("Charge type not found"));

        if ("RENT".equalsIgnoreCase(chargeType.getChargeName())) {
            throw new IllegalArgumentException("Base room rent is managed on the Room or Tenancy record");
        }

        RoomChargeConfig cfg = configs
                .findByRoomRoomIdAndChargeTypeChargeTypeId(room.getRoomId(), chargeType.getChargeTypeId())
                .orElseGet(RoomChargeConfig::new);

        cfg.setRoom(room);
        cfg.setChargeType(chargeType);
        cfg.setFixedAmount(req.fixedAmount());
        cfg.setPerUnitCharge(req.perUnitCharge());
        cfg.setBillingFrequency(normalizeFrequency(req.billingFrequency()));
        cfg.setActive(req.active() == null || req.active());

        if ("FIXED".equalsIgnoreCase(chargeType.getCalculationType())) {
            if (cfg.getFixedAmount() == null || cfg.getFixedAmount().signum() < 0) {
                throw new IllegalArgumentException("Fixed amount must be zero or greater");
            }
        } else {
            if (cfg.getPerUnitCharge() == null || cfg.getPerUnitCharge().signum() <= 0) {
                throw new IllegalArgumentException("Rate per unit must be greater than zero for metered charges");
            }
        }

        return toConfigResponse(configs.save(cfg));
    }

    @Transactional
    public List<RoomChargeConfigResponse> applyBulkFixedConfig(BulkChargeConfigRequest req, String email) {
        ChargeType chargeType = chargeTypes.findAccessibleById(req.chargeTypeId(), email)
                .orElseThrow(() -> new NoSuchElementException("Charge type not found"));

        if (!"FIXED".equalsIgnoreCase(chargeType.getCalculationType()) || "RENT".equalsIgnoreCase(chargeType.getChargeName())) {
            throw new IllegalArgumentException("Bulk assignment is only supported for fixed utility or other charges");
        }

        List<Room> ownerRooms = rooms.findByOwnerEmailAndArchivedFalseOrderByCreatedAtDesc(email);
        if (ownerRooms.isEmpty()) {
            throw new IllegalArgumentException("No rooms exist to apply charges to");
        }

        boolean isActive = req.active() == null || req.active();
        return ownerRooms.stream().map(room -> {
            RoomChargeConfig cfg = configs
                    .findByRoomRoomIdAndChargeTypeChargeTypeId(room.getRoomId(), chargeType.getChargeTypeId())
                    .orElseGet(RoomChargeConfig::new);
            cfg.setRoom(room);
            cfg.setChargeType(chargeType);
            cfg.setFixedAmount(req.fixedAmount());
            cfg.setPerUnitCharge(null);
            cfg.setBillingFrequency("MONTHLY");
            cfg.setActive(isActive);
            return toConfigResponse(configs.save(cfg));
        }).toList();
    }

    @Transactional(readOnly = true)
    public List<MeterReadingResponse> listMeterReadings(String email, Long roomId, String month) {
        List<MeterReading> list = roomId != null
                ? meterReadings.findByRoomRoomIdAndRoomOwnerEmailOrderByReadingDateDescReadingIdDesc(roomId, email)
                : meterReadings.findByRoomOwnerEmailOrderByBillingMonthDescReadingDateDescReadingIdDesc(email);

        if (month != null && !month.isBlank()) {
            LocalDate targetMonth = parseMonth(month);
            list = list.stream().filter(m -> targetMonth.equals(m.getBillingMonth())).toList();
        }

        return list.stream().map(this::toReadingResponse).toList();
    }

    @Transactional
    public MeterReadingResponse recordMeterReading(MeterReadingRequest req, String email) {
        Room room = rooms.findByRoomIdAndOwnerEmail(req.roomId(), email)
                .orElseThrow(() -> new NoSuchElementException("Room not found"));

        ChargeType chargeType;
        if (req.chargeTypeId() != null) {
            chargeType = chargeTypes.findAccessibleById(req.chargeTypeId(), email)
                    .orElseThrow(() -> new NoSuchElementException("Charge type not found"));
        } else {
            chargeType = chargeTypes.findByOwnerIsNullAndChargeNameIgnoreCase("ELECTRICITY")
                    .orElseThrow(() -> new NoSuchElementException("Default ELECTRICITY charge type missing"));
        }

        if (!"METERED".equalsIgnoreCase(chargeType.getCalculationType())) {
            throw new IllegalArgumentException("Meter readings can only be recorded for METERED charge types");
        }

        LocalDate billingMonth = parseMonth(req.billingMonth());
        LocalDate readingDate = req.readingDate() != null ? req.readingDate() : LocalDate.now();

        MeterReading latest = meterReadings
                .findTopByRoomRoomIdAndChargeTypeChargeTypeIdAndRoomOwnerEmailOrderByReadingDateDescReadingIdDesc(
                        room.getRoomId(), chargeType.getChargeTypeId(), email)
                .orElse(null);

        BigDecimal prev = req.previousReading() != null
                ? req.previousReading()
                : (latest != null ? latest.getReadingValue() : BigDecimal.ZERO);

        if (latest != null && req.previousReading() != null && req.previousReading().compareTo(latest.getReadingValue()) < 0) {
            throw new IllegalArgumentException(
                    "Previous reading (" + req.previousReading() + ") cannot be lower than last recorded reading (" + latest.getReadingValue() + ")"
            );
        }

        BigDecimal current = req.readingValue();
        if (current.compareTo(prev) < 0) {
            throw new IllegalArgumentException(
                    "Current reading (" + current + ") cannot be lower than previous reading (" + prev + ")"
            );
        }

        BigDecimal rate = req.ratePerUnit();
        if (rate == null) {
            rate = configs.findByRoomRoomIdAndChargeTypeChargeTypeId(room.getRoomId(), chargeType.getChargeTypeId())
                    .filter(RoomChargeConfig::isActive)
                    .map(RoomChargeConfig::getPerUnitCharge)
                    .orElse(null);
        }
        if (rate == null || rate.signum() <= 0) {
            throw new IllegalArgumentException("Rate per unit must be greater than zero");
        }
        final BigDecimal effectiveRate = rate;

        BigDecimal units = current.subtract(prev).setScale(3, RoundingMode.HALF_UP);
        BigDecimal total = units.multiply(effectiveRate).setScale(2, RoundingMode.HALF_UP);

        MeterReading mr = new MeterReading();
        mr.setRoom(room);
        mr.setChargeType(chargeType);
        mr.setBillingMonth(billingMonth);
        mr.setReadingDate(readingDate);
        mr.setPreviousReading(prev);
        mr.setReadingValue(current);
        mr.setUnitsConsumed(units);
        mr.setRatePerUnit(effectiveRate);
        mr.setTotalCharge(total);
        mr.setNotes(req.notes() != null && !req.notes().isBlank() ? req.notes().trim() : null);

        MeterReading savedReading = meterReadings.save(mr);

        // If an invoice already exists for the active tenancy in this billingMonth, attach this charge automatically
        if (total.signum() > 0) {
            tenancies.findFirstByRoomRoomIdAndStatus(room.getRoomId(), "ACTIVE").ifPresent(activeTenancy ->
                    invoices.findByTenancyTenancyIdAndBillingMonth(activeTenancy.getTenancyId(), billingMonth)
                            .ifPresent(existingInvoice -> {
                                InvoiceItem meterItem = new InvoiceItem();
                                meterItem.setInvoice(existingInvoice);
                                meterItem.setChargeType(chargeType);
                                meterItem.setCurrentReading(savedReading);
                                meterItem.setUnits(units);
                                meterItem.setPerUnitCharge(effectiveRate);
                                meterItem.setAmount(total);
                                meterItem.setPaidAmount(BigDecimal.ZERO);
                                meterItem.setDescription(chargeType.getChargeName() + " (" + units + " units @ ₹" + effectiveRate + ")");
                                invoiceItems.save(meterItem);

                                BigDecimal newTotal = existingInvoice.getTotalAmount().add(total).setScale(2, RoundingMode.HALF_UP);
                                existingInvoice.setTotalAmount(newTotal);
                                existingInvoice.setStatus(InvoiceService.resolveStatus(
                                        newTotal,
                                        existingInvoice.getAmountPaid(),
                                        existingInvoice.getDueDate()
                                ));
                                invoices.save(existingInvoice);
                            })
            );
        }

        return toReadingResponse(savedReading);
    }

    private ChargeType resolveOrCreateChargeType(RoomChargeInput input, User owner, String email) {
        if (input.chargeTypeId() != null) {
            return chargeTypes.findAccessibleById(input.chargeTypeId(), email)
                    .orElseThrow(() -> new NoSuchElementException("Charge type not found"));
        }
        if (input.chargeName() == null || input.chargeName().isBlank()) {
            throw new IllegalArgumentException("Charge type or charge name is required");
        }
        String name = input.chargeName().trim().toUpperCase();
        return chargeTypes.findAvailableForOwner(email).stream()
                .filter(c -> c.getChargeName().equalsIgnoreCase(name))
                .findFirst()
                .orElseGet(() -> {
                    String calcType = input.calculationType() != null
                            ? input.calculationType().trim().toUpperCase()
                            : "FIXED";
                    if (!calcType.equals("FIXED") && !calcType.equals("METERED")) {
                        calcType = "FIXED";
                    }
                    ChargeType created = new ChargeType();
                    created.setOwner(owner);
                    created.setChargeName(name);
                    created.setCalculationType(calcType);
                    return chargeTypes.save(created);
                });
    }

    private String normalizeFrequency(String freq) {
        if (freq == null || freq.isBlank()) return "MONTHLY";
        String upper = freq.trim().toUpperCase();
        return (upper.equals("ONE_TIME") || upper.equals("MONTHLY")) ? upper : "MONTHLY";
    }

    public static LocalDate parseMonth(String value) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException("Billing month is required (YYYY-MM)");
        }
        String trimmed = value.trim();
        try {
            if (trimmed.length() == 7) {
                return YearMonth.parse(trimmed).atDay(1);
            }
            return LocalDate.parse(trimmed).withDayOfMonth(1);
        } catch (Exception ex) {
            throw new IllegalArgumentException("Invalid billing month format. Expected YYYY-MM.");
        }
    }

    public RoomChargeConfigResponse toConfigResponse(RoomChargeConfig cfg) {
        return new RoomChargeConfigResponse(
                cfg.getConfigId(),
                cfg.getRoom().getRoomId(),
                cfg.getRoom().getRoomNo(),
                cfg.getChargeType().getChargeTypeId(),
                cfg.getChargeType().getChargeName(),
                cfg.getChargeType().getCalculationType(),
                cfg.getFixedAmount(),
                cfg.getPerUnitCharge(),
                cfg.getBillingFrequency(),
                cfg.isActive()
        );
    }

    private MeterReadingResponse toReadingResponse(MeterReading m) {
        return new MeterReadingResponse(
                m.getReadingId(),
                m.getRoom().getRoomId(),
                m.getRoom().getRoomNo(),
                m.getChargeType() != null ? m.getChargeType().getChargeTypeId() : null,
                m.getChargeType() != null ? m.getChargeType().getChargeName() : "ELECTRICITY",
                m.getBillingMonth(),
                m.getReadingDate(),
                m.getPreviousReading(),
                m.getReadingValue(),
                m.getUnitsConsumed(),
                m.getRatePerUnit(),
                m.getTotalCharge(),
                m.getNotes(),
                m.getCreatedAt()
        );
    }
}
