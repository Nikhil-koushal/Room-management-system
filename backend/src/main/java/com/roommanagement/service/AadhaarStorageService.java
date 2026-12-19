package com.roommanagement.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Set;
import java.util.UUID;

@Service
public class AadhaarStorageService {

    private static final long MAX_BYTES = 5L * 1024L * 1024L; // 5 MB
    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "image/jpeg",
            "image/jpg",
            "image/png",
            "image/webp",
            "application/pdf"
    );

    private final Path uploadRoot;

    public AadhaarStorageService(@Value("${app.upload.dir:./uploads/aadhaar}") String uploadDir) {
        this.uploadRoot = Paths.get(uploadDir).toAbsolutePath().normalize();
    }

    public StoredFile store(MultipartFile file, Long ownerId, Long tenantId) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Aadhaar document file is empty");
        }
        if (file.getSize() > MAX_BYTES) {
            throw new IllegalArgumentException("Aadhaar document must be 5 MB or smaller");
        }
        String contentType = file.getContentType() != null ? file.getContentType().toLowerCase() : "";
        if (!ALLOWED_CONTENT_TYPES.contains(contentType)) {
            throw new IllegalArgumentException("Only JPG, PNG, WEBP images or PDF files are allowed for Aadhaar documents");
        }

        String originalName = sanitizeFilename(file.getOriginalFilename());
        String ext = extensionFor(contentType, originalName);
        String storedFileName = "owner-" + ownerId + "-tenant-" + tenantId + "-" + UUID.randomUUID() + ext;

        try {
            Files.createDirectories(uploadRoot);
            Path target = uploadRoot.resolve(storedFileName).normalize();
            if (!target.startsWith(uploadRoot)) {
                throw new IllegalArgumentException("Invalid file path");
            }
            Files.copy(file.getInputStream(), target, StandardCopyOption.REPLACE_EXISTING);
            return new StoredFile(storedFileName, originalName, contentType);
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to store Aadhaar document securely");
        }
    }

    public Resource load(String storedFileName) {
        if (storedFileName == null || storedFileName.isBlank()) {
            throw new IllegalArgumentException("No Aadhaar document found");
        }
        try {
            Path target = uploadRoot.resolve(storedFileName).normalize();
            if (!target.startsWith(uploadRoot) || !Files.exists(target)) {
                throw new IllegalArgumentException("Aadhaar document file is missing");
            }
            return new UrlResource(target.toUri());
        } catch (IOException ex) {
            throw new IllegalStateException("Unable to read Aadhaar document");
        }
    }

    public void deleteQuietly(String storedFileName) {
        if (storedFileName == null || storedFileName.isBlank()) return;
        try {
            Path target = uploadRoot.resolve(storedFileName).normalize();
            if (target.startsWith(uploadRoot)) {
                Files.deleteIfExists(target);
            }
        } catch (IOException ignored) {
            // Do not log file names or sensitive info
        }
    }

    private String sanitizeFilename(String raw) {
        if (raw == null || raw.isBlank()) return "aadhaar-document";
        String base = Paths.get(raw).getFileName().toString();
        String cleaned = base.replaceAll("[^a-zA-Z0-9._-]", "_");
        return cleaned.length() > 100 ? cleaned.substring(cleaned.length() - 100) : cleaned;
    }

    private String extensionFor(String contentType, String originalName) {
        return switch (contentType) {
            case "application/pdf" -> ".pdf";
            case "image/png" -> ".png";
            case "image/webp" -> ".webp";
            default -> ".jpg";
        };
    }

    public record StoredFile(String storedFileName, String originalFileName, String contentType) {}
}
