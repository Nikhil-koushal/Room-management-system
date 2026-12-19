package com.roommanagement.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name="users", uniqueConstraints=@UniqueConstraint(columnNames="email"))
public class User {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long userId;
    @Column(nullable=false) private String name;
    @Column(nullable=false, unique=true) private String email;
    private String address;
    @Column(nullable=false) private String passwordHash;

    @Column(name = "expiry_warning_days")
    private Integer expiryWarningDays = 7;

    private LocalDateTime createdAt = LocalDateTime.now();

    public Long getUserId()
    {return userId;}
    public void setUserId(Long v)
    {userId=v;}
    public String getName(){return name;} public void setName(String v){name=v;}
    public String getEmail(){return email;} public void setEmail(String v){email=v;}
    public String getAddress(){return address;} public void setAddress(String v){address=v;}
    public String getPasswordHash(){return passwordHash;} public void setPasswordHash(String v){passwordHash=v;}
    public Integer getExpiryWarningDays(){return (expiryWarningDays != null && expiryWarningDays > 0) ? expiryWarningDays : 7;}
    public void setExpiryWarningDays(Integer v){expiryWarningDays = (v != null && v > 0) ? v : 7;}
    public LocalDateTime getCreatedAt(){return createdAt;} public void setCreatedAt(LocalDateTime v){createdAt=v;}
}
