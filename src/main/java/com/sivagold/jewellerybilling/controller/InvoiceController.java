package com.sivagold.jewellerybilling.controller;

import com.sivagold.jewellerybilling.dto.InvoiceResponse;
import com.sivagold.jewellerybilling.entity.Order;
import com.sivagold.jewellerybilling.entity.OrderItem;
import com.sivagold.jewellerybilling.entity.Payment;
import com.sivagold.jewellerybilling.exception.OrderNotFoundException;
import com.sivagold.jewellerybilling.repository.OrderItemRepository;
import com.sivagold.jewellerybilling.repository.OrderRepository;
import com.sivagold.jewellerybilling.repository.PaymentRepository;

import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/invoices")
public class InvoiceController {

    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final PaymentRepository paymentRepository;

    public InvoiceController(
            OrderRepository orderRepository,
            OrderItemRepository orderItemRepository,
            PaymentRepository paymentRepository) {

        this.orderRepository = orderRepository;
        this.orderItemRepository = orderItemRepository;
        this.paymentRepository = paymentRepository;
    }

    // =========================================================
    // GET INVOICE
    // =========================================================

    @GetMapping("/{orderId}")
    @Transactional(readOnly = true)
    public ResponseEntity<InvoiceResponse> getInvoice(
            @PathVariable Integer orderId) {

        // -----------------------------------------------------
        // 1. Find Order
        // -----------------------------------------------------

        Order order =
                orderRepository.findById(orderId)
                        .orElseThrow(() ->
                                new OrderNotFoundException(orderId)
                        );

        // -----------------------------------------------------
        // 2. Invoice Only For COMPLETED Orders
        // -----------------------------------------------------

        if (order.getOrderStatus() !=
                Order.OrderStatus.COMPLETED) {

            throw new IllegalArgumentException(
                    "Invoice can be generated only for completed orders"
            );
        }

        // -----------------------------------------------------
        // 3. Get Order Items
        // -----------------------------------------------------

        List<OrderItem> items =
                orderItemRepository.findByOrderOrderId(
                        orderId
                );

        if (items == null || items.isEmpty()) {

            throw new IllegalArgumentException(
                    "Cannot generate invoice because order has no items"
            );
        }

        // -----------------------------------------------------
        // 4. Get Payments
        // -----------------------------------------------------

        List<Payment> payments =
                paymentRepository.findByOrderOrderId(
                        orderId
                );

        // -----------------------------------------------------
        // 5. Build Invoice
        // -----------------------------------------------------

        InvoiceResponse invoice =
                InvoiceResponse.from(
                        order,
                        items,
                        payments
                );

        // -----------------------------------------------------
        // 6. Return Invoice
        // -----------------------------------------------------

        return ResponseEntity.ok(invoice);
    }
}