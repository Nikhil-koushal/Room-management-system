package com.roommanagement.service;

import com.roommanagement.dto.RegisterRequest;
import com.roommanagement.dto.UserProfileResponse;
import com.roommanagement.dto.UserSettingsRequest;
import com.roommanagement.entity.User;
import com.roommanagement.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.NoSuchElementException;

@Service
public class AuthService {

    private final UserRepository users;
    private final PasswordEncoder encoder;

    public AuthService(UserRepository users, PasswordEncoder encoder) {
        this.users = users;
        this.encoder = encoder;
    }

    @Transactional
    public User register(RegisterRequest r) {
        String email = r.email().trim().toLowerCase();

        if (users.findByEmail(email).isPresent()) {
            throw new IllegalArgumentException("Email is already registered");
        }

        User u = new User();
        u.setName(r.name().trim());
        u.setEmail(email);
        u.setAddress(r.address() != null ? r.address().trim() : null);
        u.setPasswordHash(encoder.encode(r.password()));

        return users.save(u);
    }

    @Transactional(readOnly = true)
    public UserProfileResponse getProfile(String email) {
        User u = users.findByEmail(email)
                .orElseThrow(() -> new NoSuchElementException("Owner not found"));
        return new UserProfileResponse(
                u.getUserId(),
                u.getName(),
                u.getEmail(),
                u.getAddress(),
                u.getExpiryWarningDays(),
                u.getCreatedAt()
        );
    }

    @Transactional
    public UserProfileResponse updateSettings(String email, UserSettingsRequest req) {
        User u = users.findByEmail(email)
                .orElseThrow(() -> new NoSuchElementException("Owner not found"));
        u.setExpiryWarningDays(req.expiryWarningDays());
        User saved = users.save(u);
        return new UserProfileResponse(
                saved.getUserId(),
                saved.getName(),
                saved.getEmail(),
                saved.getAddress(),
                saved.getExpiryWarningDays(),
                saved.getCreatedAt()
        );
    }

    @Transactional(readOnly = true)
    public int getExpiryWarningDays(String email) {
        return users.findByEmail(email)
                .map(User::getExpiryWarningDays)
                .orElse(7);
    }
}
