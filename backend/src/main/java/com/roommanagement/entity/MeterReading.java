package com.roommanagement.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "meter_readings")
public class MeterReading {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long readingId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "room_id", nullable = false)
    private Room room;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "charge_type_id")
    private ChargeType chargeType;

    @Column(nullable = false)
    private LocalDate billingMonth;

    @Column(nullable = false)
    private LocalDate readingDate;

    @Column(nullable = false, precision = 14, scale = 3)
    private BigDecimal previousReading = BigDecimal.ZERO;

    @Column(nullable = false, precision = 14, scale = 3)
    private BigDecimal readingValue;

    @Column(nullable = false, precision = 14, scale = 3)
    private BigDecimal unitsConsumed = BigDecimal.ZERO;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal ratePerUnit = BigDecimal.ZERO;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal totalCharge = BigDecimal.ZERO;

    @Column(length = 300)
    private String notes;

    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }

    public Long getReadingId() { return readingId; }
    public void setReadingId(Long v) { readingId = v; }

    public Room getRoom() { return room; }
    public void setRoom(Room v) { room = v; }

    public ChargeType getChargeType() { return chargeType; }
    public void setChargeType(ChargeType v) { chargeType = v; }

    public LocalDate getBillingMonth() { return billingMonth; }
    public void setBillingMonth(LocalDate v) { billingMonth = v; }

    public LocalDate getReadingDate() { return readingDate; }
    public void setReadingDate(LocalDate v) { readingDate = v; }

    public BigDecimal getPreviousReading() { return previousReading; }
    public void setPreviousReading(BigDecimal v) { previousReading = v; }

    public BigDecimal getReadingValue() { return readingValue; }
    public void setReadingValue(BigDecimal v) { readingValue = v; }

    public BigDecimal getUnitsConsumed() { return unitsConsumed; }
    public void setUnitsConsumed(BigDecimal v) { unitsConsumed = v; }

    public BigDecimal getRatePerUnit() { return ratePerUnit; }
    public void setRatePerUnit(BigDecimal v) { ratePerUnit = v; }

    public BigDecimal getTotalCharge() { return totalCharge; }
    public void setTotalCharge(BigDecimal v) { totalCharge = v; }

    public String getNotes() { return notes; }
    public void setNotes(String v) { notes = v; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime v) { createdAt = v; }
}
