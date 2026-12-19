package com.roommanagement.config;

import com.roommanagement.entity.ChargeType;
import com.roommanagement.entity.Invoice;
import com.roommanagement.entity.InvoiceItem;
import com.roommanagement.repository.ChargeTypeRepository;
import com.roommanagement.repository.InvoiceItemRepository;
import com.roommanagement.repository.InvoiceRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Configuration
public class ChargeTypeInitializer {

    @Bean
    CommandLineRunner seedDefaultChargeTypes(
            ChargeTypeRepository chargeTypes,
            InvoiceRepository invoices,
            InvoiceItemRepository invoiceItems
    ) {
        return args -> {
            List<String[]> defaults = List.of(
                    new String[]{"RENT", "FIXED"},
                    new String[]{"ELECTRICITY", "METERED"},
                    new String[]{"WATER", "FIXED"},
                    new String[]{"GARBAGE", "FIXED"},
                    new String[]{"MAINTENANCE", "FIXED"},
                    new String[]{"CLEANING", "FIXED"},
                    new String[]{"PARKING", "FIXED"}
            );

            for (String[] pair : defaults) {
                if (chargeTypes.findByOwnerIsNullAndChargeNameIgnoreCase(pair[0]).isEmpty()) {
                    ChargeType ct = new ChargeType();
                    ct.setOwner(null);
                    ct.setChargeName(pair[0]);
                    ct.setCalculationType(pair[1]);
                    chargeTypes.save(ct);
                }
            }

            reconcileLegacyInvoiceItems(invoices, invoiceItems);
        };
    }

    @Transactional
    void reconcileLegacyInvoiceItems(InvoiceRepository invoices, InvoiceItemRepository invoiceItems) {
        for (Invoice inv : invoices.findAll()) {
            BigDecimal invPaid = inv.getAmountPaid() != null ? inv.getAmountPaid() : BigDecimal.ZERO;
            if (invPaid.signum() <= 0) continue;

            List<InvoiceItem> items = invoiceItems.findByInvoiceInvoiceIdOrderByItemIdAsc(inv.getInvoiceId());
            BigDecimal itemsPaidSum = items.stream()
                    .map(InvoiceItem::getPaidAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            if (itemsPaidSum.signum() == 0 && !items.isEmpty()) {
                BigDecimal remaining = invPaid;
                for (InvoiceItem item : items) {
                    if (remaining.signum() <= 0) break;
                    BigDecimal alloc = remaining.min(item.getAmount());
                    item.setPaidAmount(alloc);
                    remaining = remaining.subtract(alloc);
                }
                invoiceItems.saveAll(items);
            }
        }
    }
}
