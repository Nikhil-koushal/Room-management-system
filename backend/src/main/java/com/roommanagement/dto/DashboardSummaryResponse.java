package com.roommanagement.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record DashboardSummaryResponse(
        long totalRooms,
        long availableRooms,
        long occupiedRooms,
        double occupancyPercentage,
        long activeTenants,
        long totalTenants,
        long expiringSoonTenants,
        long expiredTenants,
        int expiryWarningDays,
        BigDecimal expectedMonthlyRent,
        BigDecimal totalDueRent,
        BigDecimal totalAdditionalChargesDue,
        BigDecimal totalDueAmount,
        BigDecimal totalBilled,
        BigDecimal amountReceived,
        BigDecimal outstandingAmount,
        List<MonthlyFinancialPoint> monthlyFinancials,
        List<RecentActivityItem> recentActivities
) {
    public record MonthlyFinancialPoint(
            String month,
            String label,
            BigDecimal billed,
            BigDecimal received,
            BigDecimal pending
    ) {}

    public record RecentActivityItem(
            String type,
            String title,
            String subtitle,
            LocalDateTime timestamp
    ) {}
}
