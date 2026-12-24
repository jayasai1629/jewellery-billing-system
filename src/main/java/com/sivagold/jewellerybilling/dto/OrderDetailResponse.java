package com.sivagold.jewellerybilling.dto;

import com.sivagold.jewellerybilling.entity.Order;
import com.sivagold.jewellerybilling.entity.OrderItem;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record OrderDetailResponse(
        Integer orderId,
        String billNumber,
        CustomerResponse customer,
        LocalDateTime orderDate,
        BigDecimal goldRate,
        BigDecimal totalNetWeight,
        BigDecimal totalWastageWeight,
        BigDecimal totalWeight,
        BigDecimal oldGoldWeight,
        BigDecimal payableWeight,
        BigDecimal stoneTotal,
        Order.OrderStatus orderStatus,
        BigDecimal totalAmount,
        List<OrderItemResponse> items
) {

    public static OrderDetailResponse from(
            Order order,
            List<OrderItem> items) {

        List<OrderItemResponse> itemResponses =
                items.stream()
                        .map(OrderItemResponse::from)
                        .toList();

        return new OrderDetailResponse(
                order.getOrderId(),
                order.getBillNumber(),
                CustomerResponse.from(order.getCustomer()),
                order.getOrderDate(),
                order.getGoldRate(),
                order.getTotalNetWeight(),
                order.getTotalWastageWeight(),
                order.getTotalWeight(),
                order.getOldGoldWeight(),
                order.getPayableWeight(),
                order.getStoneTotal(),
                order.getOrderStatus(),
                order.getTotalAmount(),
                itemResponses
        );
    }
}