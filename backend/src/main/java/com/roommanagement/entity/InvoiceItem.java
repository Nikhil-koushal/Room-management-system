package com.roommanagement.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "invoice_items")
public class InvoiceItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long itemId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "invoice_id", nullable = false)
    private Invoice invoice;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "charge_type_id", nullable = false)
    private ChargeType chargeType;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "previous_reading_id")
    private MeterReading previousReading;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "current_reading_id")
    private MeterReading currentReading;

    @Column(length = 255)
    private String description;

    @Column(precision = 14, scale = 3)
    private BigDecimal units;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;

    @Column(precision = 12, scale = 2)
    private BigDecimal paidAmount = BigDecimal.ZERO;

    @Column(precision = 12, scale = 2)
    private BigDecimal perUnitCharge;

    public Long getItemId() { return itemId; }
    public void setItemId(Long v) { itemId = v; }

    public Invoice getInvoice() { return invoice; }
    public void setInvoice(Invoice v) { invoice = v; }

    public ChargeType getChargeType() { return chargeType; }
    public void setChargeType(ChargeType v) { chargeType = v; }

    public MeterReading getPreviousReading() { return previousReading; }
    public void setPreviousReading(MeterReading v) { previousReading = v; }

    public MeterReading getCurrentReading() { return currentReading; }
    public void setCurrentReading(MeterReading v) { currentReading = v; }

    public String getDescription() { return description; }
    public void setDescription(String v) { description = v; }

    public BigDecimal getUnits() { return units; }
    public void setUnits(BigDecimal v) { units = v; }

    public BigDecimal getAmount() { return amount; }
    public void setAmount(BigDecimal v) { amount = v; }

    public BigDecimal getPaidAmount() { return paidAmount != null ? paidAmount : BigDecimal.ZERO; }
    public void setPaidAmount(BigDecimal v) { paidAmount = v; }

    public BigDecimal getPerUnitCharge() { return perUnitCharge; }
    public void setPerUnitCharge(BigDecimal v) { perUnitCharge = v; }
}
