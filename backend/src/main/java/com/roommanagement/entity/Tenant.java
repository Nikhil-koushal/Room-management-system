package com.roommanagement.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "tenants")
public class Tenant {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long tenantId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_id", nullable = false)
    private User owner;

    @Column(nullable = false, length = 150)
    private String name;

    @Column(nullable = false, length = 30)
    private String phone;

    @Column(length = 150)
    private String email;

    @Column(length = 500)
    private String address;

    @Column(length = 150)
    private String emergencyContact;

    @Column(length = 50)
    private String idProofType;

    @Column(length = 100)
    private String idProofNumber;

    @Column(length = 255)
    private String aadhaarDocumentPath;

    @Column(length = 255)
    private String aadhaarDocumentName;

    @Column(length = 100)
    private String aadhaarDocumentContentType;

    @Column(nullable = false, length = 20)
    private String status = "ACTIVE";

    @Column(nullable = false)
    private Boolean deleted = false;

    private LocalDateTime deletedAt;

    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }

    public Long getTenantId() { return tenantId; }
    public void setTenantId(Long v) { tenantId = v; }

    public User getOwner() { return owner; }
    public void setOwner(User v) { owner = v; }

    public String getName() { return name; }
    public void setName(String v) { name = v; }

    public String getPhone() { return phone; }
    public void setPhone(String v) { phone = v; }

    public String getEmail() { return email; }
    public void setEmail(String v) { email = v; }

    public String getAddress() { return address; }
    public void setAddress(String v) { address = v; }

    public String getEmergencyContact() { return emergencyContact; }
    public void setEmergencyContact(String v) { emergencyContact = v; }

    public String getIdProofType() { return idProofType; }
    public void setIdProofType(String v) { idProofType = v; }

    public String getIdProofNumber() { return idProofNumber; }
    public void setIdProofNumber(String v) { idProofNumber = v; }

    public String getAadhaarDocumentPath() { return aadhaarDocumentPath; }
    public void setAadhaarDocumentPath(String v) { aadhaarDocumentPath = v; }

    public String getAadhaarDocumentName() { return aadhaarDocumentName; }
    public void setAadhaarDocumentName(String v) { aadhaarDocumentName = v; }

    public String getAadhaarDocumentContentType() { return aadhaarDocumentContentType; }
    public void setAadhaarDocumentContentType(String v) { aadhaarDocumentContentType = v; }

    public String getStatus() { return status; }
    public void setStatus(String v) { status = v; }

    public boolean isDeleted() { return Boolean.TRUE.equals(deleted); }
    public void setDeleted(boolean v) { deleted = v; }

    public LocalDateTime getDeletedAt() { return deletedAt; }
    public void setDeletedAt(LocalDateTime v) { deletedAt = v; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime v) { createdAt = v; }

    public boolean hasAadhaarDocument() {
        return aadhaarDocumentPath != null && !aadhaarDocumentPath.isBlank();
    }

    public static String maskIdProof(String type, String raw) {
        if (raw == null || raw.isBlank()) return null;
        String clean = raw.replaceAll("[\\s-]+", "");
        if (clean.length() <= 4) return "XXXX";
        String last4 = clean.substring(clean.length() - 4);
        if (type == null || type.isBlank() || type.equalsIgnoreCase("Aadhaar")) {
            return "XXXX-XXXX-" + last4;
        }
        return "X".repeat(Math.min(clean.length() - 4, 8)) + last4;
    }
}
