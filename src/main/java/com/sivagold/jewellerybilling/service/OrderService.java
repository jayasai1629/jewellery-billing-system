package com.sivagold.jewellerybilling.service;

import com.sivagold.jewellerybilling.entity.Order;
import com.sivagold.jewellerybilling.entity.OrderItem;
import com.sivagold.jewellerybilling.entity.OrderItemCharge;
import com.sivagold.jewellerybilling.repository.OrderItemRepository;
import com.sivagold.jewellerybilling.repository.OrderRepository;
import com.sivagold.jewellerybilling.repository.PaymentRepository;
import com.sivagold.jewellerybilling.repository.OldGoldExchangeRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

@Service
public class OrderService {

    private static final int WEIGHT_SCALE = 3;
    private static final int MONEY_SCALE = 2;

    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final OldGoldExchangeRepository oldGoldExchangeRepository;
    private final PaymentRepository paymentRepository;

    public OrderService(
            OrderRepository orderRepository,
            OrderItemRepository orderItemRepository,
            OldGoldExchangeRepository oldGoldExchangeRepository,
            PaymentRepository paymentRepository) {

        this.orderRepository = orderRepository;
        this.orderItemRepository = orderItemRepository;
        this.oldGoldExchangeRepository = oldGoldExchangeRepository;
        this.paymentRepository = paymentRepository;
    }

    @Transactional
    public Order calculateOrder(
            Order order,
            List<OrderItem> items,
            BigDecimal oldGoldWeight) {

        // -----------------------------
        // ORDER VALIDATION
        // -----------------------------

        if (order == null) {
            throw new IllegalArgumentException(
                    "Order cannot be null");
        }

        if (items == null || items.isEmpty()) {
            throw new IllegalArgumentException(
                    "At least one item is required");
        }

        if (order.getGoldRate() == null ||
                order.getGoldRate().compareTo(BigDecimal.ZERO) <= 0) {

            throw new IllegalArgumentException(
                    "Gold rate must be greater than zero");
        }

        // New orders must always start as DRAFT.
        order.setOrderStatus(Order.OrderStatus.DRAFT);

        // -----------------------------
        // TOTALS
        // -----------------------------

        BigDecimal totalNetWeight = BigDecimal.ZERO;
        BigDecimal totalWastageWeight = BigDecimal.ZERO;
        BigDecimal totalWeight = BigDecimal.ZERO;
        BigDecimal stoneTotal = BigDecimal.ZERO;
        BigDecimal additionalChargesTotal = BigDecimal.ZERO;

        // -----------------------------
        // ITEM CALCULATION
        // -----------------------------

        for (OrderItem item : items) {

            validateItem(item);

            // Net Weight = Gross Weight - Stone Weight
            BigDecimal netWeight = item.getGrossWeight()
                    .subtract(item.getStoneWeight())
                    .setScale(
                            WEIGHT_SCALE,
                            RoundingMode.HALF_UP
                    );

            if (netWeight.compareTo(BigDecimal.ZERO) <= 0) {
                throw new IllegalArgumentException(
                        "Net weight must be greater than zero for "
                                + item.getItemName());
            }

            // Wastage Weight
            // = Net Weight × Wastage % / 100
            BigDecimal wastageWeight = netWeight
                    .multiply(item.getWastagePercent())
                    .divide(
                            BigDecimal.valueOf(100),
                            WEIGHT_SCALE,
                            RoundingMode.HALF_UP
                    );

            // Total Weight
            // = Net Weight + Wastage Weight
            BigDecimal itemTotalWeight = netWeight
                    .add(wastageWeight)
                    .setScale(
                            WEIGHT_SCALE,
                            RoundingMode.HALF_UP
                    );

            // Gold Amount
            // = Total Weight × Gold Rate
            BigDecimal goldAmount = itemTotalWeight
                    .multiply(order.getGoldRate())
                    .setScale(
                            MONEY_SCALE,
                            RoundingMode.HALF_UP
                    );

            // Stone Cost
            BigDecimal stoneCost = item.getStoneCost()
                    .setScale(
                            MONEY_SCALE,
                            RoundingMode.HALF_UP
                    );

            // Additional Charges
            BigDecimal itemAdditionalCharges = BigDecimal.ZERO;

            if (item.getAdditionalCharges() == null) {
                item.setAdditionalCharges(new java.util.ArrayList<>());
            }

            for (OrderItemCharge charge : item.getAdditionalCharges()) {
                if (charge == null) {
                    throw new IllegalArgumentException(
                            "Additional charge cannot be null for " + item.getItemName());
                }

                if (charge.getChargeName() == null ||
                        charge.getChargeName().trim().isEmpty()) {
                    throw new IllegalArgumentException(
                            "Additional charge name is required for " + item.getItemName());
                }

                if (charge.getAmount() == null ||
                        charge.getAmount().compareTo(BigDecimal.ZERO) <= 0) {
                    throw new IllegalArgumentException(
                            "Additional charge amount must be greater than zero for " + item.getItemName());
                }

                charge.setChargeName(charge.getChargeName().trim());
                charge.setAmount(charge.getAmount().setScale(
                        MONEY_SCALE, RoundingMode.HALF_UP));
                charge.setOrderItem(item);
                itemAdditionalCharges = itemAdditionalCharges.add(charge.getAmount());
            }

            itemAdditionalCharges = itemAdditionalCharges.setScale(
                    MONEY_SCALE, RoundingMode.HALF_UP);

            // Item Total
            BigDecimal itemTotal = goldAmount
                    .add(stoneCost)
                    .add(itemAdditionalCharges)
                    .setScale(
                            MONEY_SCALE,
                            RoundingMode.HALF_UP
                    );

            // -----------------------------
            // SET CALCULATED ITEM VALUES
            // -----------------------------

            item.setNetWeight(netWeight);
            item.setWastageWeight(wastageWeight);
            item.setTotalWeight(itemTotalWeight);
            item.setGoldAmount(goldAmount);
            item.setStoneCost(stoneCost);
            item.setItemTotal(itemTotal);

            // -----------------------------
            // ADD TO ORDER TOTALS
            // -----------------------------

            totalNetWeight = totalNetWeight.add(netWeight);

            totalWastageWeight =
                    totalWastageWeight.add(wastageWeight);

            totalWeight =
                    totalWeight.add(itemTotalWeight);

            stoneTotal =
                    stoneTotal.add(stoneCost);

            additionalChargesTotal =
                    additionalChargesTotal.add(itemAdditionalCharges);
        }

        // -----------------------------
        // ROUND TOTALS
        // -----------------------------

        totalNetWeight = totalNetWeight.setScale(
                WEIGHT_SCALE,
                RoundingMode.HALF_UP
        );

        totalWastageWeight = totalWastageWeight.setScale(
                WEIGHT_SCALE,
                RoundingMode.HALF_UP
        );

        totalWeight = totalWeight.setScale(
                WEIGHT_SCALE,
                RoundingMode.HALF_UP
        );

        stoneTotal = stoneTotal.setScale(
                MONEY_SCALE,
                RoundingMode.HALF_UP
        );

        additionalChargesTotal = additionalChargesTotal.setScale(
                MONEY_SCALE,
                RoundingMode.HALF_UP
        );

        // -----------------------------
        // OLD Metal
        // -----------------------------

        if (oldGoldWeight == null) {
            oldGoldWeight = BigDecimal.ZERO;
        }

        oldGoldWeight = oldGoldWeight.setScale(
                WEIGHT_SCALE,
                RoundingMode.HALF_UP
        );

        if (oldGoldWeight.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException(
                    "Old Metal weight cannot be negative");
        }

        if (oldGoldWeight.compareTo(totalWeight) > 0) {
            throw new IllegalArgumentException(
                    "Old Metal weight cannot be greater than total weight");
        }

        // -----------------------------
        // PAYABLE WEIGHT
        // -----------------------------

        BigDecimal payableWeight = totalWeight
                .subtract(oldGoldWeight)
                .setScale(
                        WEIGHT_SCALE,
                        RoundingMode.HALF_UP
                );

        // -----------------------------
        // FINAL GOLD AMOUNT
        // -----------------------------

        BigDecimal goldAmount = payableWeight
                .multiply(order.getGoldRate())
                .setScale(
                        MONEY_SCALE,
                        RoundingMode.HALF_UP
                );

        // -----------------------------
        // FINAL ORDER AMOUNT
        // -----------------------------

        BigDecimal totalAmount = goldAmount
                .add(stoneTotal)
                .add(additionalChargesTotal)
                .setScale(
                        MONEY_SCALE,
                        RoundingMode.HALF_UP
                );

        // -----------------------------
        // SET ORDER TOTALS
        // -----------------------------

        order.setTotalNetWeight(totalNetWeight);
        order.setTotalWastageWeight(totalWastageWeight);
        order.setTotalWeight(totalWeight);
        order.setOldGoldWeight(oldGoldWeight);
        order.setPayableWeight(payableWeight);
        order.setStoneTotal(stoneTotal);
        order.setTotalAmount(totalAmount);

        return order;
    }

    // =========================================================
    // COMPLETE ORDER
    // =========================================================

    @Transactional
    public Order completeOrder(Integer id) {

        Order order = orderRepository.findById(id)
                .orElseThrow(() ->
                        new IllegalArgumentException(
                                "Order not found: " + id)
                );

        if (order.getOrderStatus() == null) {
            throw new IllegalArgumentException(
                    "Order status is missing");
        }

        if (order.getOrderStatus() == Order.OrderStatus.CANCELLED) {
            throw new IllegalArgumentException(
                    "Cancelled order cannot be completed");
        }

        if (order.getOrderStatus() == Order.OrderStatus.COMPLETED) {
            return order;
        }

        if (order.getTotalAmount() == null) {
            throw new IllegalArgumentException(
                    "Order total amount is not available");
        }

        BigDecimal totalAmount = order.getTotalAmount()
                .setScale(MONEY_SCALE, RoundingMode.HALF_UP);

        BigDecimal paidAmount = paymentRepository
                .getTotalPaidAmount(id);

        if (paidAmount == null) {
            paidAmount = BigDecimal.ZERO;
        }

        paidAmount = paidAmount.setScale(
                MONEY_SCALE, RoundingMode.HALF_UP);

        BigDecimal balanceAmount = totalAmount
                .subtract(paidAmount)
                .setScale(MONEY_SCALE, RoundingMode.HALF_UP);

        if (balanceAmount.compareTo(BigDecimal.ZERO) > 0) {
            throw new IllegalArgumentException(
                    "Order cannot be completed. Remaining balance: "
                            + balanceAmount);
        }

        order.setOrderStatus(Order.OrderStatus.COMPLETED);

        return orderRepository.save(order);
    }

    // =========================================================
    // ITEM VALIDATION
    // =========================================================

    private void validateItem(OrderItem item) {

        if (item == null) {
            throw new IllegalArgumentException(
                    "Item cannot be null");
        }

        if (item.getItemName() == null ||
                item.getItemName().isBlank()) {

            throw new IllegalArgumentException(
                    "Item name is required");
        }

        if (item.getPurity() == null ||
                item.getPurity().isBlank()) {

            throw new IllegalArgumentException(
                    "Purity is required");
        }

        if (item.getGrossWeight() == null ||
                item.getGrossWeight().compareTo(BigDecimal.ZERO) <= 0) {

            throw new IllegalArgumentException(
                    "Gross weight must be greater than zero");
        }

        if (item.getStoneWeight() == null ||
                item.getStoneWeight().compareTo(BigDecimal.ZERO) < 0) {

            throw new IllegalArgumentException(
                    "Stone weight cannot be negative");
        }

        if (item.getStoneWeight() != null &&
                item.getGrossWeight() != null &&
                item.getStoneWeight()
                        .compareTo(item.getGrossWeight()) > 0) {

            throw new IllegalArgumentException(
                    "Stone weight cannot be greater than gross weight for "
                            + item.getItemName());
        }

        if (item.getWastagePercent() == null ||
                item.getWastagePercent().compareTo(BigDecimal.ZERO) < 0 ||
                item.getWastagePercent()
                        .compareTo(BigDecimal.valueOf(100)) > 0) {

            throw new IllegalArgumentException(
                    "Wastage percentage must be between 0 and 100");
        }

        if (item.getStoneCost() == null ||
                item.getStoneCost().compareTo(BigDecimal.ZERO) < 0) {

            throw new IllegalArgumentException(
                    "Stone cost cannot be negative");
        }
    }
}