package com.sivagold.jewellerybilling.exception;

public class OrderNotFoundException extends RuntimeException {

    public OrderNotFoundException(Integer orderId) {
        super("Order not found: " + orderId);
    }
}