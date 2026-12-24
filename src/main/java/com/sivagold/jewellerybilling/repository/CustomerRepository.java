package com.sivagold.jewellerybilling.repository;

import com.sivagold.jewellerybilling.entity.Customer;

import org.springframework.data.jpa.repository.JpaRepository;

public interface CustomerRepository
        extends JpaRepository<Customer, Integer> {

    boolean existsByPhone(String phone);
}