package com.sivagold.jewellerybilling.repository;

import com.sivagold.jewellerybilling.entity.Order;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface OrderRepository extends JpaRepository<Order, Integer> {

    boolean existsByBillNumber(String billNumber);

    boolean existsByCustomer_CustomerId(Integer customerId);

    List<Order> findByCustomer_CustomerIdOrderByOrderDateDesc(
            Integer customerId
    );
}