package com.sivagold.jewellerybilling.repository;

import com.sivagold.jewellerybilling.entity.Payment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;

public interface PaymentRepository extends JpaRepository<Payment, Integer> {

    List<Payment> findByOrderOrderId(Integer orderId);

    @Query("""
           SELECT COALESCE(SUM(p.amount), 0)
           FROM Payment p
           WHERE p.order.orderId = :orderId
           """)
    BigDecimal getTotalPaidAmount(@Param("orderId") Integer orderId);
}