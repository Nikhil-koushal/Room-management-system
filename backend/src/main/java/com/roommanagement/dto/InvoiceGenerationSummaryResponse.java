package com.roommanagement.dto;

import java.util.List;

public record InvoiceGenerationSummaryResponse(
        int generatedCount,
        int skippedCount,
        List<InvoiceResponse> generatedInvoices
) {}
