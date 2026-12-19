package com.roommanagement.controller;

import com.roommanagement.dto.*;
import com.roommanagement.service.InvoiceService;
import com.roommanagement.service.PaymentService;
import com.roommanagement.service.TenantService;
import jakarta.validation.Valid;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.security.Principal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/tenants")
public class TenantController {

    private final TenantService service;
    private final PaymentService paymentService;
    private final InvoiceService invoiceService;

    public TenantController(
            TenantService service,
            PaymentService paymentService,
            InvoiceService invoiceService
    ) {
        this.service = service;
        this.paymentService = paymentService;
        this.invoiceService = invoiceService;
    }

    @GetMapping
    public List<TenantResponse> list(Principal principal) {
        return service.listTenants(principal.getName());
    }

    @GetMapping("/{id}")
    public TenantResponse get(@PathVariable Long id, Principal principal) {
        return service.getTenant(id, principal.getName());
    }

    @GetMapping("/{id}/profile")
    public TenantProfileResponse profile(@PathVariable Long id, Principal principal) {
        return service.getTenantProfile(id, principal.getName());
    }

    @PostMapping
    public ResponseEntity<TenantResponse> create(
            @Valid @RequestBody TenantRequest request,
            Principal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.createTenant(request, principal.getName()));
    }

    @PutMapping("/{id}")
    public TenantResponse update(
            @PathVariable Long id,
            @Valid @RequestBody TenantRequest request,
            Principal principal
    ) {
        return service.updateTenant(id, request, principal.getName());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, Object>> delete(
            @PathVariable Long id,
            Principal principal
    ) {
        return ResponseEntity.ok(service.deleteTenant(id, principal.getName()));
    }

    @GetMapping("/{id}/aadhaar")
    public Map<String, String> revealAadhaar(@PathVariable Long id, Principal principal) {
        return service.revealAadhaar(id, principal.getName());
    }

    @PostMapping(value = "/{id}/aadhaar-document", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public TenantResponse uploadAadhaarDocument(
            @PathVariable Long id,
            @RequestParam("file") MultipartFile file,
            Principal principal
    ) {
        return service.uploadAadhaarDocument(id, file, principal.getName());
    }

    @GetMapping("/{id}/aadhaar-document")
    public ResponseEntity<Resource> downloadAadhaarDocument(
            @PathVariable Long id,
            Principal principal
    ) {
        TenantService.AadhaarDocumentPayload doc = service.getAadhaarDocument(id, principal.getName());
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(doc.contentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + doc.fileName().replace("\"", "") + "\"")
                .header("X-Content-Type-Options", "nosniff")
                .body(doc.resource());
    }

    @GetMapping("/{id}/history")
    public List<TenancyResponse> history(@PathVariable Long id, Principal principal) {
        return service.getTenantHistory(id, principal.getName());
    }

    @GetMapping("/{id}/payments")
    public List<PaymentResponse> payments(@PathVariable Long id, Principal principal) {
        return paymentService.listTenantPayments(id, principal.getName());
    }

    @PostMapping("/{id}/charges")
    public ResponseEntity<InvoiceItemResponse> addCharge(
            @PathVariable Long id,
            @Valid @RequestBody AddTenantChargeRequest request,
            Principal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(invoiceService.addChargeToTenant(id, request, principal.getName()));
    }
}
