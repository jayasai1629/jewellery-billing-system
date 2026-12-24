package com.sivagold.jewellerybilling.service;

import com.itextpdf.io.font.constants.StandardFonts;
import com.itextpdf.kernel.font.PdfFont;
import com.itextpdf.kernel.font.PdfFontFactory;
import com.itextpdf.kernel.pdf.PdfDocument;
import com.itextpdf.kernel.pdf.PdfWriter;
import com.itextpdf.layout.Document;
import com.itextpdf.layout.element.Cell;
import com.itextpdf.layout.element.Paragraph;
import com.itextpdf.layout.element.Table;
import com.itextpdf.layout.properties.TextAlignment;
import com.itextpdf.layout.properties.UnitValue;

import com.sivagold.jewellerybilling.entity.Order;
import com.sivagold.jewellerybilling.entity.OrderItem;
import com.sivagold.jewellerybilling.entity.Payment;
import com.sivagold.jewellerybilling.exception.OrderNotFoundException;
import com.sivagold.jewellerybilling.repository.OrderItemRepository;
import com.sivagold.jewellerybilling.repository.OrderRepository;
import com.sivagold.jewellerybilling.repository.PaymentRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.format.DateTimeFormatter;
import java.util.List;

@Service
public class InvoicePdfService {

    private static final int MONEY_SCALE = 2;
    private static final int WEIGHT_SCALE = 3;

    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final PaymentRepository paymentRepository;

    public InvoicePdfService(
            OrderRepository orderRepository,
            OrderItemRepository orderItemRepository,
            PaymentRepository paymentRepository) {

        this.orderRepository = orderRepository;
        this.orderItemRepository = orderItemRepository;
        this.paymentRepository = paymentRepository;
    }

    // =========================================================
    // GENERATE INVOICE PDF
    // =========================================================

    @Transactional(readOnly = true)
    public byte[] generateInvoicePdf(Integer orderId) {

        // -----------------------------------------------------
        // 1. Find Order
        // -----------------------------------------------------

        Order order =
                orderRepository.findById(orderId)
                        .orElseThrow(() ->
                                new OrderNotFoundException(orderId)
                        );

        // -----------------------------------------------------
        // 2. Invoice Only For COMPLETED Orders
        // -----------------------------------------------------

        if (order.getOrderStatus() !=
                Order.OrderStatus.COMPLETED) {

            throw new IllegalArgumentException(
                    "Invoice PDF can be generated only for completed orders"
            );
        }

        // -----------------------------------------------------
        // 3. Get Items
        // -----------------------------------------------------

        List<OrderItem> items =
                orderItemRepository.findByOrderOrderId(orderId);

        if (items == null || items.isEmpty()) {

            throw new IllegalArgumentException(
                    "Cannot generate invoice PDF because order has no items"
            );
        }

        // -----------------------------------------------------
        // 4. Get Payments
        // -----------------------------------------------------

        List<Payment> payments =
                paymentRepository.findByOrderOrderId(orderId);

        // -----------------------------------------------------
        // 5. Calculate Payment Summary
        // -----------------------------------------------------

        BigDecimal totalAmount =
                money(order.getTotalAmount());

        BigDecimal paidAmount =
                payments.stream()
                        .map(Payment::getAmount)
                        .filter(amount -> amount != null)
                        .reduce(
                                BigDecimal.ZERO,
                                BigDecimal::add
                        )
                        .setScale(
                                MONEY_SCALE,
                                RoundingMode.HALF_UP
                        );

        BigDecimal balanceAmount =
                totalAmount
                        .subtract(paidAmount)
                        .setScale(
                                MONEY_SCALE,
                                RoundingMode.HALF_UP
                        );

        if (balanceAmount.compareTo(BigDecimal.ZERO) < 0) {
            balanceAmount = BigDecimal.ZERO
                    .setScale(
                            MONEY_SCALE,
                            RoundingMode.HALF_UP
                    );
        }

        // -----------------------------------------------------
        // 6. Create PDF
        // -----------------------------------------------------

        try {

            ByteArrayOutputStream outputStream =
                    new ByteArrayOutputStream();

            PdfWriter writer =
                    new PdfWriter(outputStream);

            PdfDocument pdf =
                    new PdfDocument(writer);

            Document document =
                    new Document(pdf);

            PdfFont normalFont =
                    PdfFontFactory.createFont(
                            StandardFonts.HELVETICA
                    );

            PdfFont boldFont =
                    PdfFontFactory.createFont(
                            StandardFonts.HELVETICA_BOLD
                    );

            // -------------------------------------------------
            // SHOP HEADER
            // -------------------------------------------------

            Paragraph shopName =
                    new Paragraph("SIVA GOLD")
                            .setFont(boldFont)
                            .setFontSize(22)
                            .setTextAlignment(
                                    TextAlignment.CENTER
                            );

            document.add(shopName);

            Paragraph invoiceTitle =
                    new Paragraph("JEWELLERY INVOICE")
                            .setFont(boldFont)
                            .setFontSize(14)
                            .setTextAlignment(
                                    TextAlignment.CENTER
                            );

            document.add(invoiceTitle);

            document.add(
                    new Paragraph(" ")
                            .setFont(normalFont)
            );

            // -------------------------------------------------
            // BILL INFORMATION
            // -------------------------------------------------

            Table billTable =
                    new Table(
                            UnitValue.createPercentArray(
                                    new float[]{50, 50}
                            )
                    )
                    .useAllAvailableWidth();

            billTable.addCell(
                    cell(
                            "Bill Number: " +
                                    safe(order.getBillNumber()),
                            boldFont
                    )
            );

            billTable.addCell(
                    cell(
                            "Order ID: " +
                                    order.getOrderId(),
                            normalFont
                    )
            );

            String orderDate = "";

            if (order.getOrderDate() != null) {

                orderDate =
                        order.getOrderDate()
                                .format(
                                        DateTimeFormatter.ofPattern(
                                                "dd-MM-yyyy HH:mm"
                                        )
                                );
            }

            billTable.addCell(
                    cell(
                            "Bill Date: " + orderDate,
                            normalFont
                    )
            );

            billTable.addCell(
                    cell(
                            "Status: " +
                                    order.getOrderStatus(),
                            normalFont
                    )
            );

            document.add(billTable);

            // -------------------------------------------------
            // CUSTOMER DETAILS
            // -------------------------------------------------

            document.add(
                    new Paragraph("Customer Details")
                            .setFont(boldFont)
                            .setFontSize(12)
            );

            Table customerTable =
                    new Table(
                            UnitValue.createPercentArray(
                                    new float[]{30, 70}
                            )
                    )
                    .useAllAvailableWidth();

            customerTable.addCell(
                    cell("Name", boldFont)
            );

            customerTable.addCell(
                    cell(
                            safe(
                                    order.getCustomer()
                                            .getCustomerName()
                            ),
                            normalFont
                    )
            );

            customerTable.addCell(
                    cell("Phone", boldFont)
            );

            customerTable.addCell(
                    cell(
                            safe(
                                    order.getCustomer()
                                            .getPhone()
                            ),
                            normalFont
                    )
            );

            customerTable.addCell(
                    cell("Email", boldFont)
            );

            customerTable.addCell(
                    cell(
                            safe(
                                    order.getCustomer()
                                            .getEmail()
                            ),
                            normalFont
                    )
            );

            customerTable.addCell(
                    cell("Address", boldFont)
            );

            customerTable.addCell(
                    cell(
                            safe(
                                    order.getCustomer()
                                            .getAddress()
                            ),
                            normalFont
                    )
            );

            document.add(customerTable);

            // -------------------------------------------------
            // ITEMS
            // -------------------------------------------------

            document.add(
                    new Paragraph(" ")
            );

            document.add(
                    new Paragraph("Item Details")
                            .setFont(boldFont)
                            .setFontSize(12)
            );

            Table itemTable =
                    new Table(
                            UnitValue.createPercentArray(
                                    new float[]{
                                            5, 18, 9, 10, 10,
                                            10, 10, 10, 18
                                    }
                            )
                    )
                    .useAllAvailableWidth();

            addHeader(itemTable, "#", boldFont);
            addHeader(itemTable, "Item", boldFont);
            addHeader(itemTable, "Purity", boldFont);
            addHeader(itemTable, "Gross", boldFont);
            addHeader(itemTable, "Stone", boldFont);
            addHeader(itemTable, "Net", boldFont);
            addHeader(itemTable, "Wastage", boldFont);
            addHeader(itemTable, "Total Wt", boldFont);
            addHeader(itemTable, "Item Total", boldFont);

            int itemNumber = 1;

            for (OrderItem item : items) {

                itemTable.addCell(
                        cell(
                                String.valueOf(itemNumber++),
                                normalFont
                        )
                );

                itemTable.addCell(
                        cell(
                                safe(item.getItemName()),
                                normalFont
                        )
                );

                itemTable.addCell(
                        cell(
                                safe(item.getPurity()),
                                normalFont
                        )
                );

                itemTable.addCell(
                        cell(
                                formatWeight(
                                        item.getGrossWeight()
                                ),
                                normalFont
                        )
                );

                itemTable.addCell(
                        cell(
                                formatWeight(
                                        item.getStoneWeight()
                                ),
                                normalFont
                        )
                );

                itemTable.addCell(
                        cell(
                                formatWeight(
                                        item.getNetWeight()
                                ),
                                normalFont
                        )
                );

                itemTable.addCell(
                        cell(
                                formatWeight(
                                        item.getWastageWeight()
                                ),
                                normalFont
                        )
                );

                itemTable.addCell(
                        cell(
                                formatWeight(
                                        item.getTotalWeight()
                                ),
                                normalFont
                        )
                );

                itemTable.addCell(
                        cell(
                                formatMoney(
                                        item.getItemTotal()
                                ),
                                normalFont
                        )
                );
            }

            document.add(itemTable);

            // -------------------------------------------------
            // CALCULATION SUMMARY
            // -------------------------------------------------

            document.add(
                    new Paragraph(" ")
            );

            document.add(
                    new Paragraph("Bill Summary")
                            .setFont(boldFont)
                            .setFontSize(12)
            );

            Table summaryTable =
                    new Table(
                            UnitValue.createPercentArray(
                                    new float[]{60, 40}
                            )
                    )
                    .useAllAvailableWidth();

            addSummaryRow(
                    summaryTable,
                    "Gold Rate",
                    formatMoney(order.getGoldRate()),
                    normalFont,
                    boldFont
            );

            addSummaryRow(
                    summaryTable,
                    "Total Net Weight",
                    formatWeight(
                            order.getTotalNetWeight()
                    ),
                    normalFont,
                    boldFont
            );

            addSummaryRow(
                    summaryTable,
                    "Total Wastage Weight",
                    formatWeight(
                            order.getTotalWastageWeight()
                    ),
                    normalFont,
                    boldFont
            );

            addSummaryRow(
                    summaryTable,
                    "Total Weight",
                    formatWeight(
                            order.getTotalWeight()
                    ),
                    normalFont,
                    boldFont
            );

            addSummaryRow(
                    summaryTable,
                    "Old Metal Weight",
                    formatWeight(
                            order.getOldGoldWeight()
                    ),
                    normalFont,
                    boldFont
            );

            addSummaryRow(
                    summaryTable,
                    "Payable Weight",
                    formatWeight(
                            order.getPayableWeight()
                    ),
                    normalFont,
                    boldFont
            );

            addSummaryRow(
                    summaryTable,
                    "Stone Total",
                    formatMoney(
                            order.getStoneTotal()
                    ),
                    normalFont,
                    boldFont
            );

            addSummaryRow(
                    summaryTable,
                    "Total Amount",
                    formatMoney(totalAmount),
                    normalFont,
                    boldFont
            );

            addSummaryRow(
                    summaryTable,
                    "Paid Amount",
                    formatMoney(paidAmount),
                    normalFont,
                    boldFont
            );

            addSummaryRow(
                    summaryTable,
                    "Balance Amount",
                    formatMoney(balanceAmount),
                    normalFont,
                    boldFont
            );

            document.add(summaryTable);

            // -------------------------------------------------
            // PAYMENT DETAILS
            // -------------------------------------------------

            document.add(
                    new Paragraph(" ")
            );

            document.add(
                    new Paragraph("Payment Details")
                            .setFont(boldFont)
                            .setFontSize(12)
            );

            Table paymentTable =
                    new Table(
                            UnitValue.createPercentArray(
                                    new float[]{
                                            10, 20, 20, 25, 25
                                    }
                            )
                    )
                    .useAllAvailableWidth();

            addHeader(
                    paymentTable,
                    "#",
                    boldFont
            );

            addHeader(
                    paymentTable,
                    "Amount",
                    boldFont
            );

            addHeader(
                    paymentTable,
                    "Method",
                    boldFont
            );

            addHeader(
                    paymentTable,
                    "Reference",
                    boldFont
            );

            addHeader(
                    paymentTable,
                    "Date",
                    boldFont
            );

            int paymentNumber = 1;

            for (Payment payment : payments) {

                paymentTable.addCell(
                        cell(
                                String.valueOf(paymentNumber++),
                                normalFont
                        )
                );

                paymentTable.addCell(
                        cell(
                                formatMoney(
                                        payment.getAmount()
                                ),
                                normalFont
                        )
                );

                paymentTable.addCell(
                        cell(
                                payment.getPaymentMethod() == null
                                        ? ""
                                        : payment.getPaymentMethod()
                                                .name(),
                                normalFont
                        )
                );

                paymentTable.addCell(
                        cell(
                                safe(
                                        payment.getReferenceNumber()
                                ),
                                normalFont
                        )
                );

                String paymentDate = "";

                if (payment.getPaymentDate() != null) {

                    paymentDate =
                            payment.getPaymentDate()
                                    .format(
                                            DateTimeFormatter.ofPattern(
                                                    "dd-MM-yyyy HH:mm"
                                            )
                                    );
                }

                paymentTable.addCell(
                        cell(
                                paymentDate,
                                normalFont
                        )
                );
            }

            document.add(paymentTable);

            // -------------------------------------------------
            // FOOTER
            // -------------------------------------------------

            document.add(
                    new Paragraph(" ")
            );

            document.add(
                    new Paragraph(
                            "Thank you for shopping with SIVA GOLD."
                    )
                            .setFont(boldFont)
                            .setTextAlignment(
                                    TextAlignment.CENTER
                            )
            );

            document.add(
                    new Paragraph(
                            "This is a computer generated invoice."
                    )
                            .setFontSize(9)
                            .setTextAlignment(
                                    TextAlignment.CENTER
                            )
            );

            document.close();

            return outputStream.toByteArray();

        } catch (Exception e) {

            throw new IllegalStateException(
                    "Failed to generate invoice PDF",
                    e
            );
        }
    }

    // =========================================================
    // HELPER METHODS
    // =========================================================

    private static void addHeader(
            Table table,
            String text,
            PdfFont font) {

        table.addCell(
                new Cell()
                        .add(
                                new Paragraph(text)
                                        .setFont(font)
                                        .setFontSize(8)
                        )
                        .setTextAlignment(
                                TextAlignment.CENTER
                        )
        );
    }

    private static void addSummaryRow(
            Table table,
            String label,
            String value,
            PdfFont normalFont,
            PdfFont boldFont) {

        table.addCell(
                new Cell()
                        .add(
                                new Paragraph(label)
                                        .setFont(boldFont)
                        )
        );

        table.addCell(
                new Cell()
                        .add(
                                new Paragraph(value)
                                        .setFont(normalFont)
                        )
                        .setTextAlignment(
                                TextAlignment.RIGHT
                        )
        );
    }

    private static Cell cell(
            String text,
            PdfFont font) {

        return new Cell()
                .add(
                        new Paragraph(
                                text == null ? "" : text
                        )
                                .setFont(font)
                                .setFontSize(8)
                );
    }

    private static String safe(String value) {

        return value == null ? "" : value;
    }

    private static BigDecimal money(
            BigDecimal value) {

        if (value == null) {

            return BigDecimal.ZERO.setScale(
                    MONEY_SCALE,
                    RoundingMode.HALF_UP
            );
        }

        return value.setScale(
                MONEY_SCALE,
                RoundingMode.HALF_UP
        );
    }

    private static String formatMoney(
            BigDecimal value) {

        return money(value).toPlainString();
    }

    private static String formatWeight(
            BigDecimal value) {

        if (value == null) {

            return BigDecimal.ZERO
                    .setScale(
                            WEIGHT_SCALE,
                            RoundingMode.HALF_UP
                    )
                    .toPlainString();
        }

        return value
                .setScale(
                        WEIGHT_SCALE,
                        RoundingMode.HALF_UP
                )
                .toPlainString();
    }
}