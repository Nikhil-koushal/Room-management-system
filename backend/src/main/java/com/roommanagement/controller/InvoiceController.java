package com.roommanagement.controller;

import com.roommanagement.dto.InvoiceGenerateRequest;
import com.roommanagement.dto.InvoiceGenerationSummaryResponse;
import com.roommanagement.dto.InvoiceResponse;
import com.roommanagement.service.InvoiceService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;

@RestController
@RequestMapping("/api/invoices")
public class InvoiceController {

    private final InvoiceService service;

    public InvoiceController(InvoiceService service) {
        this.service = service;
    }

    @GetMapping
    public List<InvoiceResponse> list(
            @RequestParam(required = false) Integer month,
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) Long tenantId,
            @RequestParam(required = false) Long roomId,
            Principal principal
    ) {
        return service.listInvoices(principal.getName(), month, year, status, tenantId, roomId);
    }

    @GetMapping("/{id}")
    public InvoiceResponse get(@PathVariable Long id, Principal principal) {
        return service.getInvoice(id, principal.getName());
    }

    @PostMapping("/generate")
    public ResponseEntity<InvoiceGenerationSummaryResponse> generate(
            @Valid @RequestBody InvoiceGenerateRequest request,
            Principal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.generateInvoices(request, principal.getName()));
    }
}
