package com.roommanagement.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(
        name = "room_charge_configs",
        uniqueConstraints = @UniqueConstraint(columnNames = {"room_id", "charge_type_id"})
)
public class RoomChargeConfig {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long configId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "room_id", nullable = false)
    private Room room;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "charge_type_id", nullable = false)
    private ChargeType chargeType;

    @Column(precision = 12, scale = 2)
    private BigDecimal fixedAmount;

    @Column(precision = 12, scale = 2)
    private BigDecimal perUnitCharge;

    @Column(length = 20)
    private String billingFrequency = "MONTHLY"; // MONTHLY or ONE_TIME

    @Column(nullable = false)
    private boolean active = true;

    public Long getConfigId() { return configId; }
    public void setConfigId(Long v) { configId = v; }

    public Room getRoom() { return room; }
    public void setRoom(Room v) { room = v; }

    public ChargeType getChargeType() { return chargeType; }
    public void setChargeType(ChargeType v) { chargeType = v; }

    public BigDecimal getFixedAmount() { return fixedAmount; }
    public void setFixedAmount(BigDecimal v) { fixedAmount = v; }

    public BigDecimal getPerUnitCharge() { return perUnitCharge; }
    public void setPerUnitCharge(BigDecimal v) { perUnitCharge = v; }

    public String getBillingFrequency() { return billingFrequency != null ? billingFrequency : "MONTHLY"; }
    public void setBillingFrequency(String v) { billingFrequency = v; }

    public boolean isActive() { return active; }
    public void setActive(boolean v) { active = v; }
}
