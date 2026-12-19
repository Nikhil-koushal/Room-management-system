package com.roommanagement.entity;

import jakarta.persistence.*;

@Entity
@Table(
        name = "charge_types",
        uniqueConstraints = @UniqueConstraint(columnNames = {"owner_id", "charge_name"})
)
public class ChargeType {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long chargeTypeId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "owner_id")
    private User owner; // null = system default charge type

    @Column(name = "charge_name", nullable = false, length = 80)
    private String chargeName;

    @Column(nullable = false, length = 20)
    private String calculationType; // FIXED or METERED

    public Long getChargeTypeId() { return chargeTypeId; }
    public void setChargeTypeId(Long v) { chargeTypeId = v; }

    public User getOwner() { return owner; }
    public void setOwner(User v) { owner = v; }

    public String getChargeName() { return chargeName; }
    public void setChargeName(String v) { chargeName = v; }

    public String getCalculationType() { return calculationType; }
    public void setCalculationType(String v) { calculationType = v; }
}
