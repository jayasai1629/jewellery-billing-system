package com.sivagold.jewellerybilling.dto;

import com.sivagold.jewellerybilling.entity.Order;
import com.sivagold.jewellerybilling.entity.OrderItem;
import com.sivagold.jewellerybilling.entity.Payment;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.List;

public record InvoiceResponse(

        Integer orderId,
        String billNumber,

        LocalDateTime orderDate,

        CustomerDetails customer,

        BigDecimal goldRate,

        BigDecimal totalNetWeight,
        BigDecimal totalWastageWeight,
        BigDecimal totalWeight,

        BigDecimal oldGoldWeight,
        BigDecimal payableWeight,

        BigDecimal stoneTotal,

        BigDecimal totalAmount,
        BigDecimal paidAmount,
        BigDecimal balanceAmount,

        String orderStatus,

        List<ItemDetails> items,
        List<PaymentDetails> payments

) {

    private static final int MONEY_SCALE = 2;
    private static final int WEIGHT_SCALE = 3;

    public static InvoiceResponse from(
            Order order,
            List<OrderItem> items,
            List<Payment> payments) {

        BigDecimal totalAmount = money(
                order.getTotalAmount()
        );

        BigDecimal paidAmount = payments.stream()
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

        BigDecimal balanceAmount = totalAmount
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

        CustomerDetails customerDetails =
                new CustomerDetails(
                        order.getCustomer().getCustomerId(),
                        order.getCustomer().getCustomerName(),
                        order.getCustomer().getPhone(),
                        order.getCustomer().getEmail(),
                        order.getCustomer().getAddress()
                );

        List<ItemDetails> itemDetails =
                items.stream()
                        .map(ItemDetails::from)
                        .toList();

        List<PaymentDetails> paymentDetails =
                payments.stream()
                        .map(PaymentDetails::from)
                        .toList();

        return new InvoiceResponse(

                order.getOrderId(),

                order.getBillNumber(),

                order.getOrderDate(),

                customerDetails,

                money(order.getGoldRate()),

                weight(order.getTotalNetWeight()),
                weight(order.getTotalWastageWeight()),
                weight(order.getTotalWeight()),

                weight(order.getOldGoldWeight()),
                weight(order.getPayableWeight()),

                money(order.getStoneTotal()),

                totalAmount,
                paidAmount,
                balanceAmount,

                order.getOrderStatus().name(),

                itemDetails,
                paymentDetails
        );
    }

    

    private static BigDecimal money(BigDecimal value) {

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

    private static BigDecimal weight(BigDecimal value) {

        if (value == null) {
            return BigDecimal.ZERO.setScale(
                    WEIGHT_SCALE,
                    RoundingMode.HALF_UP
            );
        }

        return value.setScale(
                WEIGHT_SCALE,
                RoundingMode.HALF_UP
        );
    }

    public record CustomerDetails(

            Integer customerId,
            String customerName,
            String phone,
            String email,
            String address

    ) {
    }

    public record ItemDetails(

            Integer orderItemId,
            String itemName,
            String purity,

            BigDecimal grossWeight,
            BigDecimal stoneWeight,
            BigDecimal netWeight,

            BigDecimal wastagePercent,
            BigDecimal wastageWeight,
            BigDecimal totalWeight,

            BigDecimal stoneCost,
            BigDecimal goldAmount,
            BigDecimal itemTotal

    ) {

        public static ItemDetails from(OrderItem item) {

            return new ItemDetails(

                    item.getOrderItemId(),

                    item.getItemName(),

                    item.getPurity(),

                    weight(item.getGrossWeight()),
                    weight(item.getStoneWeight()),
                    weight(item.getNetWeight()),

                    percent(item.getWastagePercent()),

                    weight(item.getWastageWeight()),
                    weight(item.getTotalWeight()),

                    money(item.getStoneCost()),
                    money(item.getGoldAmount()),
                    money(item.getItemTotal())
            );
        }

        private static BigDecimal money(BigDecimal value) {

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

        private static BigDecimal weight(BigDecimal value) {

            if (value == null) {
                return BigDecimal.ZERO.setScale(
                        WEIGHT_SCALE,
                        RoundingMode.HALF_UP
                );
            }

            return value.setScale(
                    WEIGHT_SCALE,
                    RoundingMode.HALF_UP
                );
        }

        private static BigDecimal percent(BigDecimal value) {

            if (value == null) {
                return BigDecimal.ZERO.setScale(
                        2,
                        RoundingMode.HALF_UP
                );
            }

            return value.setScale(
                    2,
                    RoundingMode.HALF_UP
            );
        }
    }

    public record PaymentDetails(

            Integer paymentId,
            BigDecimal amount,
            String paymentMethod,
            String referenceNumber,
            LocalDateTime paymentDate,
            String notes

    ) {

        public static PaymentDetails from(Payment payment) {

            return new PaymentDetails(

                    payment.getPaymentId(),

                    money(payment.getAmount()),

                    payment.getPaymentMethod() == null
                            ? null
                            : payment.getPaymentMethod().name(),

                    payment.getReferenceNumber(),

                    payment.getPaymentDate(),

                    payment.getNotes()
            );
        }

        private static BigDecimal money(BigDecimal value) {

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
    }
}