package com.sivagold.jewellerybilling.exception;

public class CustomerNotFoundException extends RuntimeException {

    public CustomerNotFoundException(Integer customerId) {
        super("Customer not found: " + customerId);
    }
}