package com.sivagold.jewellerybilling.dto;

import com.sivagold.jewellerybilling.entity.Customer;

import java.time.LocalDateTime;

public record CustomerResponse(
        Integer customerId,
        String customerName,
        String phone,
        String email,
        String address,
        LocalDateTime createdAt
) {

    public static CustomerResponse from(Customer customer) {

        return new CustomerResponse(
                customer.getCustomerId(),
                customer.getCustomerName(),
                customer.getPhone(),
                customer.getEmail(),
                customer.getAddress(),
                customer.getCreatedAt()
        );
    }
}