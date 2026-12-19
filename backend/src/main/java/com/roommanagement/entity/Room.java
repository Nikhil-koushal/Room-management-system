package com.roommanagement.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(
        name = "rooms",
        uniqueConstraints = {
                @UniqueConstraint(
                        columnNames = {"owner_id", "room_no"}
                )
        }
)
public class Room {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long roomId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_id", nullable = false)
    private User owner;

    @Column(name = "room_no", nullable = false, length = 50)
    private String roomNo;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal rent;

    @Column(precision = 12, scale = 2)
    private BigDecimal previousRent;

    private LocalDate rentEffectiveDate;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(nullable = false)
    private String status = "AVAILABLE";

    @Column(nullable = false)
    private boolean archived = false;

    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }

    public Long getRoomId() { return roomId; }
    public void setRoomId(Long v) { roomId = v; }

    public User getOwner() { return owner; }
    public void setOwner(User v) { owner = v; }

    public String getRoomNo() { return roomNo; }
    public void setRoomNo(String v) { roomNo = v; }

    public BigDecimal getRent() { return rent; }
    public void setRent(BigDecimal v) { rent = v; }

    public BigDecimal getPreviousRent() { return previousRent; }
    public void setPreviousRent(BigDecimal v) { previousRent = v; }

    public LocalDate getRentEffectiveDate() { return rentEffectiveDate; }
    public void setRentEffectiveDate(LocalDate v) { rentEffectiveDate = v; }

    public String getDescription() { return description; }
    public void setDescription(String v) { description = v; }

    public String getStatus() { return status; }
    public void setStatus(String v) { status = v; }

    public boolean isArchived() { return archived; }
    public void setArchived(boolean v) { archived = v; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime v) { createdAt = v; }
}
