package com.sivagold.jewellerybilling.controller;

import com.sivagold.jewellerybilling.dto.OrderDetailResponse;
import com.sivagold.jewellerybilling.entity.Order;
import com.sivagold.jewellerybilling.entity.OrderItem;
import com.sivagold.jewellerybilling.entity.OrderItemCharge;
import com.sivagold.jewellerybilling.entity.OldGoldExchange;
import com.sivagold.jewellerybilling.entity.Customer;
import com.sivagold.jewellerybilling.repository.OrderItemRepository;
import com.sivagold.jewellerybilling.repository.OrderRepository;
import com.sivagold.jewellerybilling.repository.OldGoldExchangeRepository;
import com.sivagold.jewellerybilling.repository.OrderItemChargeRepository;
import com.sivagold.jewellerybilling.repository.CustomerRepository;
import com.sivagold.jewellerybilling.service.OrderService;
import com.sivagold.jewellerybilling.exception.OrderNotFoundException;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final OldGoldExchangeRepository oldGoldExchangeRepository;
    private final OrderItemChargeRepository orderItemChargeRepository;
    private final OrderService orderService;
    private final CustomerRepository customerRepository;

    public OrderController(
            OrderRepository orderRepository,
            OrderItemRepository orderItemRepository,
            OldGoldExchangeRepository oldGoldExchangeRepository,
            OrderItemChargeRepository orderItemChargeRepository,
            OrderService orderService,
            CustomerRepository customerRepository) {

        this.orderRepository = orderRepository;
        this.orderItemRepository = orderItemRepository;
        this.oldGoldExchangeRepository = oldGoldExchangeRepository;
        this.orderItemChargeRepository = orderItemChargeRepository;
        this.orderService = orderService;
        this.customerRepository = customerRepository;
    }

    // =========================================================
    // CREATE ORDER
    // =========================================================

    @PostMapping
    @Transactional
    public ResponseEntity<Order> createOrder(
            @RequestBody CreateOrderRequest request) {

        if (request == null || request.order() == null) {

            throw new IllegalArgumentException(
                    "Order details are required"
            );
        }

        if (request.items() == null ||
                request.items().isEmpty()) {

            throw new IllegalArgumentException(
                    "At least one order item is required"
            );
        }

        Order order = request.order();

        order.setOrderStatus(Order.OrderStatus.DRAFT);

        List<OrderItem> items = request.items();

        if (order.getCustomer() == null ||
                order.getCustomer().getCustomerId() == null) {

            throw new IllegalArgumentException(
                    "Customer ID is required"
            );
        }

        Integer customerId =
                order.getCustomer().getCustomerId();

        Customer customer =
                customerRepository.findById(customerId)
                        .orElseThrow(() ->
                                new IllegalArgumentException(
                                        "Customer not found: "
                                                + customerId
                                )
                        );

        order.setCustomer(customer);

        for (OrderItem item : items) {

            if (item == null) {

                throw new IllegalArgumentException(
                        "Order item cannot be null"
                );
            }

            item.setOrder(order);
        }

        BigDecimal oldGoldWeight =
                request.oldGoldWeight();

        Order calculatedOrder =
                orderService.calculateOrder(
                        order,
                        items,
                        oldGoldWeight
                );

        Order savedOrder =
                orderRepository.save(calculatedOrder);

        for (OrderItem item : items) {
            item.setOrder(savedOrder);
        }

        orderItemRepository.saveAll(items);

        if (oldGoldWeight != null &&
                oldGoldWeight.compareTo(BigDecimal.ZERO) > 0) {

            OldGoldExchange oldGold =
                    new OldGoldExchange();

            oldGold.setOrder(savedOrder);
            oldGold.setOldGoldWeight(oldGoldWeight);

            oldGoldExchangeRepository.save(oldGold);
        }

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(savedOrder);
    }

    // =========================================================
    // GET ALL ORDERS
    // =========================================================

    @GetMapping
    public ResponseEntity<List<Order>> getAllOrders() {

        return ResponseEntity.ok(
                orderRepository.findAll()
        );
    }

    // =========================================================
    // GET ORDERS BY CUSTOMER
    // =========================================================

    @GetMapping("/customer/{customerId}")
    public ResponseEntity<List<Order>> getOrdersByCustomer(
            @PathVariable Integer customerId) {

        if (!customerRepository.existsById(customerId)) {

            throw new IllegalArgumentException(
                    "Customer not found: " + customerId
            );
        }

        List<Order> orders =
                orderRepository
                        .findByCustomer_CustomerIdOrderByOrderDateDesc(
                                customerId
                        );

        return ResponseEntity.ok(orders);
    }

    // =========================================================
    // GET ORDER DETAILS BY ID
    // =========================================================

    @GetMapping("/{id}")
    @Transactional(readOnly = true)
    public ResponseEntity<OrderDetailResponse> getOrderById(
            @PathVariable Integer id) {

        Order order =
                orderRepository.findById(id)
                        .orElseThrow(() ->
                                new OrderNotFoundException(id)
                        );

        List<OrderItem> items =
                orderItemRepository.findByOrderOrderId(id);

        OrderDetailResponse response =
                OrderDetailResponse.from(order, items);

        return ResponseEntity.ok(response);
    }

    // =========================================================
    // GET ADDITIONAL CHARGES BY ORDER
    // =========================================================

    @GetMapping("/{id}/charges")
    @Transactional(readOnly = true)
    public ResponseEntity<List<Map<String, Object>>> getAdditionalCharges(
            @PathVariable Integer id) {

        if (!orderRepository.existsById(id)) {

            throw new OrderNotFoundException(id);
        }

        List<OrderItemCharge> charges =
                orderItemChargeRepository
                        .findByOrderItem_Order_OrderId(id);

        List<Map<String, Object>> response =
                charges.stream()
                        .map(charge -> {

                            Map<String, Object> item =
                                    new LinkedHashMap<>();

                            item.put(
                                    "chargeId",
                                    charge.getChargeId()
                            );

                            item.put(
                                    "orderItemId",
                                    charge.getOrderItem()
                                            .getOrderItemId()
                            );

                            item.put(
                                    "chargeName",
                                    charge.getChargeName()
                            );

                            item.put(
                                    "amount",
                                    charge.getAmount()
                            );

                            return item;
                        })
                        .toList();

        return ResponseEntity.ok(response);
    }

    // =========================================================
    // COMPLETE ORDER
    // =========================================================

    @PutMapping("/{id}/complete")
    public ResponseEntity<?> completeOrder(
            @PathVariable Integer id) {

        try {

            Order completedOrder =
                    orderService.completeOrder(id);

            return ResponseEntity.ok(
                    Map.of(
                            "message",
                            "Order completed successfully",

                            "orderId",
                            completedOrder.getOrderId(),

                            "billNumber",
                            completedOrder.getBillNumber(),

                            "orderStatus",
                            completedOrder.getOrderStatus(),

                            "totalAmount",
                            completedOrder.getTotalAmount()
                    )
            );

        } catch (IllegalArgumentException e) {

            if (e.getMessage() != null &&
                    e.getMessage()
                            .startsWith("Order not found:")) {

                return ResponseEntity
                        .status(HttpStatus.NOT_FOUND)
                        .body(
                                Map.of(
                                        "status",
                                        404,

                                        "error",
                                        "Not Found",

                                        "message",
                                        e.getMessage()
                                )
                        );
            }

            return ResponseEntity
                    .badRequest()
                    .body(
                            Map.of(
                                    "status",
                                    400,

                                    "error",
                                    "Bad Request",

                                    "message",
                                    e.getMessage()
                            )
                    );
        }
    }

    // =========================================================
    // CANCEL ORDER
    // =========================================================

    @PutMapping("/{id}/cancel")
    @Transactional
    public ResponseEntity<?> cancelOrder(
            @PathVariable Integer id) {

        Order order =
                orderRepository.findById(id)
                        .orElseThrow(() ->
                                new OrderNotFoundException(id)
                        );

        if (order.getOrderStatus() == null) {

            return ResponseEntity
                    .badRequest()
                    .body(
                            Map.of(
                                    "status",
                                    400,

                                    "error",
                                    "Bad Request",

                                    "message",
                                    "Order status is missing"
                            )
                    );
        }

        if (order.getOrderStatus() ==
                Order.OrderStatus.COMPLETED) {

            return ResponseEntity
                    .badRequest()
                    .body(
                            Map.of(
                                    "status",
                                    400,

                                    "error",
                                    "Bad Request",

                                    "message",
                                    "Completed order cannot be cancelled"
                            )
                    );
        }

        if (order.getOrderStatus() ==
                Order.OrderStatus.CANCELLED) {

            return ResponseEntity
                    .badRequest()
                    .body(
                            Map.of(
                                    "status",
                                    400,

                                    "error",
                                    "Bad Request",

                                    "message",
                                    "Order is already cancelled"
                            )
                    );
        }

        order.setOrderStatus(
                Order.OrderStatus.CANCELLED
        );

        Order savedOrder =
                orderRepository.save(order);

        return ResponseEntity.ok(
                Map.of(
                        "message",
                        "Order cancelled successfully",

                        "orderId",
                        savedOrder.getOrderId(),

                        "billNumber",
                        savedOrder.getBillNumber() == null
                                ? ""
                                : savedOrder.getBillNumber(),

                        "orderStatus",
                        savedOrder.getOrderStatus(),

                        "totalAmount",
                        savedOrder.getTotalAmount()
                )
        );
    }

    // =========================================================
    // CREATE ORDER REQUEST
    // =========================================================

    public record CreateOrderRequest(
            Order order,
            List<OrderItem> items,
            BigDecimal oldGoldWeight
    ) {
    }
}