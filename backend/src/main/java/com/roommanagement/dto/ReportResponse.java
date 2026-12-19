package com.roommanagement.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

public record ReportResponse(
        String reportType,
        String title,
        List<String> columns,
        List<Map<String, Object>> rows,
        Map<String, BigDecimal> totals
) {}
