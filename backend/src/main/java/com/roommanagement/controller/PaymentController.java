package com.roommanagement.controller;

import com.roommanagement.dto.AdditionalChargePaymentRequest;
import com.roommanagement.dto.BulkPaymentRequest;
import com.roommanagement.dto.PaymentRequest;
import com.roommanagement.dto.PaymentResponse;
import com.roommanagement.dto.RentPaymentRequest;
import com.roommanagement.service.PaymentService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/payments")
public class PaymentController {

    private final PaymentService service;

    public PaymentController(PaymentService service) {
        this.service = service;
    }

    @GetMapping
    public List<PaymentResponse> list(
            @RequestParam(required = false) Long tenantId,
            @RequestParam(required = false) Long roomId,
            @RequestParam(required = false) String method,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            Principal principal
    ) {
        return service.listPayments(principal.getName(), tenantId, roomId, method, fromDate, toDate);
    }

    @PostMapping
    public ResponseEntity<PaymentResponse> record(
            @Valid @RequestBody PaymentRequest request,
            Principal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.recordPayment(request, principal.getName()));
    }

    @PostMapping("/rent")
    public ResponseEntity<PaymentResponse> recordRentPayment(
            @Valid @RequestBody RentPaymentRequest request,
            Principal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.recordRentPayment(request, principal.getName()));
    }

    @PostMapping("/additional")
    public ResponseEntity<PaymentResponse> recordAdditionalPayment(
            @Valid @RequestBody AdditionalChargePaymentRequest request,
            Principal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.recordAdditionalPayment(request, principal.getName()));
    }

    @PostMapping("/item")
    public ResponseEntity<PaymentResponse> recordSingleItemPayment(
            @Valid @RequestBody AdditionalChargePaymentRequest request,
            Principal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.recordSingleItemPayment(request, principal.getName()));
    }

    @PostMapping("/bulk")
    public ResponseEntity<List<PaymentResponse>> recordBulkPayment(
            @Valid @RequestBody BulkPaymentRequest request,
            Principal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.recordBulkPayment(request, principal.getName()));
    }
}
