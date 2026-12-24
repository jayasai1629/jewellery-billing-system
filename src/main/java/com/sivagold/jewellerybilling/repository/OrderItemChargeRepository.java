package com.sivagold.jewellerybilling.repository;

import com.sivagold.jewellerybilling.entity.OrderItemCharge;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface OrderItemChargeRepository extends JpaRepository<OrderItemCharge, Integer> {

    List<OrderItemCharge> findByOrderItem_Order_OrderId(Integer orderId);
}
