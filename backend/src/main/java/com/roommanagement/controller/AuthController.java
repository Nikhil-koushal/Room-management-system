package com.roommanagement.controller;

import com.roommanagement.dto.RegisterRequest;
import com.roommanagement.dto.UserProfileResponse;
import com.roommanagement.dto.UserSettingsRequest;
import com.roommanagement.entity.User;
import com.roommanagement.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService service;

    public AuthController(AuthService service) {
        this.service = service;
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(@Valid @RequestBody RegisterRequest request) {
        User u = service.register(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(Map.of(
                        "userId", u.getUserId(),
                        "name", u.getName(),
                        "email", u.getEmail()
                ));
    }

    @GetMapping("/me")
    public UserProfileResponse me(Principal principal) {
        return service.getProfile(principal.getName());
    }

    @PutMapping("/settings")
    public UserProfileResponse updateSettings(
            @Valid @RequestBody UserSettingsRequest request,
            Principal principal
    ) {
        return service.updateSettings(principal.getName(), request);
    }
}
