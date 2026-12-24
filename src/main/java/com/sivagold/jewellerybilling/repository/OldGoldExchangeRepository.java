package com.sivagold.jewellerybilling.repository;

import com.sivagold.jewellerybilling.entity.OldGoldExchange;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface OldGoldExchangeRepository extends JpaRepository<OldGoldExchange, Integer> {

    Optional<OldGoldExchange> findByOrderOrderId(Integer orderId);
}