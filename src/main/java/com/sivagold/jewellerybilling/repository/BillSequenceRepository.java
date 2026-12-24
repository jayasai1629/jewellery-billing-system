package com.sivagold.jewellerybilling.repository;

import com.sivagold.jewellerybilling.entity.BillSequence;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import jakarta.persistence.LockModeType;

import java.util.Optional;

public interface BillSequenceRepository
        extends JpaRepository<BillSequence, Integer> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<BillSequence> findByBillYear(Integer billYear);
}