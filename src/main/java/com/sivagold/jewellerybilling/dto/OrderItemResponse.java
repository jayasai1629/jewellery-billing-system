package com.sivagold.jewellerybilling.dto;

import com.sivagold.jewellerybilling.entity.OrderItem;

import java.math.BigDecimal;

public record OrderItemResponse(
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

    public static OrderItemResponse from(OrderItem item) {

        return new OrderItemResponse(
                item.getOrderItemId(),
                item.getItemName(),
                item.getPurity(),
                item.getGrossWeight(),
                item.getStoneWeight(),
                item.getNetWeight(),
                item.getWastagePercent(),
                item.getWastageWeight(),
                item.getTotalWeight(),
                item.getStoneCost(),
                item.getGoldAmount(),
                item.getItemTotal()
        );
    }
}