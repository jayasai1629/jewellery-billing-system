package com.sivagold.jewellerybilling.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "orders")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Order {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "order_id")
    private Integer orderId;

    @Column(name = "bill_number", length = 30, unique = true)
    private String billNumber;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_id", nullable = false)
    private Customer customer;

    @Column(name = "order_date")
    private LocalDateTime orderDate;

    @Column(name = "gold_rate", precision = 12, scale = 2, nullable = false)
    private BigDecimal goldRate = BigDecimal.ZERO;

    @Column(name = "total_net_weight", precision = 10, scale = 3, nullable = false)
    private BigDecimal totalNetWeight = BigDecimal.ZERO;

    @Column(name = "total_wastage_weight", precision = 10, scale = 3, nullable = false)
    private BigDecimal totalWastageWeight = BigDecimal.ZERO;

    @Column(name = "total_weight", precision = 10, scale = 3, nullable = false)
    private BigDecimal totalWeight = BigDecimal.ZERO;

    @Column(name = "old_gold_weight", precision = 10, scale = 3, nullable = false)
    private BigDecimal oldGoldWeight = BigDecimal.ZERO;

    @Column(name = "payable_weight", precision = 10, scale = 3, nullable = false)
    private BigDecimal payableWeight = BigDecimal.ZERO;

    @Column(name = "stone_total", precision = 12, scale = 2, nullable = false)
    private BigDecimal stoneTotal = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(name = "order_status", nullable = false)
    private OrderStatus orderStatus = OrderStatus.DRAFT;

    @Column(name = "total_amount", precision = 12, scale = 2, nullable = false)
    private BigDecimal totalAmount = BigDecimal.ZERO;

    @PrePersist
    protected void onCreate() {
        if (orderDate == null) {
            orderDate = LocalDateTime.now();
        }
    }

    public enum OrderStatus {
        DRAFT,
        COMPLETED,
        CANCELLED
    }
}