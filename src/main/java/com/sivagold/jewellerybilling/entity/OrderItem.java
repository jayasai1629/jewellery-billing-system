package com.sivagold.jewellerybilling.entity;

import jakarta.persistence.*;
import com.fasterxml.jackson.annotation.JsonManagedReference;
import lombok.*;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "order_items")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class OrderItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "order_item_id")
    private Integer orderItemId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_id", nullable = false)
    private Order order;

    @Column(name = "item_name", nullable = false, length = 150)
    private String itemName;

    @Column(name = "purity", nullable = false, length = 20)
    private String purity;

    @Column(name = "gross_weight", precision = 10, scale = 3, nullable = false)
    private BigDecimal grossWeight = BigDecimal.ZERO;

    @Column(name = "stone_weight", precision = 10, scale = 3, nullable = false)
    private BigDecimal stoneWeight = BigDecimal.ZERO;

    @Column(name = "net_weight", precision = 10, scale = 3, nullable = false)
    private BigDecimal netWeight = BigDecimal.ZERO;

    @Column(name = "wastage_percent", precision = 5, scale = 2, nullable = false)
    private BigDecimal wastagePercent = BigDecimal.ZERO;

    @Column(name = "wastage_weight", precision = 10, scale = 3, nullable = false)
    private BigDecimal wastageWeight = BigDecimal.ZERO;

    @Column(name = "total_weight", precision = 10, scale = 3, nullable = false)
    private BigDecimal totalWeight = BigDecimal.ZERO;

    @Column(name = "stone_cost", precision = 12, scale = 2, nullable = false)
    private BigDecimal stoneCost = BigDecimal.ZERO;

    @Column(name = "gold_amount", precision = 12, scale = 2, nullable = false)
    private BigDecimal goldAmount = BigDecimal.ZERO;

    @Column(name = "item_total", precision = 12, scale = 2, nullable = false)
    private BigDecimal itemTotal = BigDecimal.ZERO;

    @OneToMany(
            mappedBy = "orderItem",
            cascade = CascadeType.ALL,
            orphanRemoval = true,
            fetch = FetchType.LAZY
    )
    @JsonManagedReference
    private List<OrderItemCharge> additionalCharges = new ArrayList<>();
}