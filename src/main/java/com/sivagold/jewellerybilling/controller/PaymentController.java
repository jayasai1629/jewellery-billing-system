package com.sivagold.jewellerybilling.controller;

import com.sivagold.jewellerybilling.entity.Order;
import com.sivagold.jewellerybilling.entity.Payment;
import com.sivagold.jewellerybilling.exception.OrderNotFoundException;
import com.sivagold.jewellerybilling.repository.OrderRepository;
import com.sivagold.jewellerybilling.repository.PaymentRepository;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/payments")
public class PaymentController {

    private static final int MONEY_SCALE = 2;

    private final PaymentRepository paymentRepository;
    private final OrderRepository orderRepository;

    public PaymentController(
            PaymentRepository paymentRepository,
            OrderRepository orderRepository) {

        this.paymentRepository = paymentRepository;
        this.orderRepository = orderRepository;
    }

    // =========================================================
    // CREATE PAYMENT
    // =========================================================

    @PostMapping
    @Transactional
    public ResponseEntity<?> createPayment(
            @RequestParam Integer orderId,
            @RequestBody Payment payment) {

        // -----------------------------------------------------
        // 1. Validate Payment Object
        // -----------------------------------------------------

        if (payment == null) {
            throw new IllegalArgumentException(
                    "Payment details are required"
            );
        }

        // -----------------------------------------------------
        // 2. Find Order
        // -----------------------------------------------------

        Order order = orderRepository.findById(orderId)
                .orElseThrow(() ->
                        new OrderNotFoundException(orderId)
                );

        // -----------------------------------------------------
        // 3. Check Order Status
        // -----------------------------------------------------

        if (order.getOrderStatus() == Order.OrderStatus.COMPLETED) {

            throw new IllegalArgumentException(
                    "Order is already completed. No further payment is required."
            );
        }

        // -----------------------------------------------------
        // 4. Cancelled Order Protection
        // -----------------------------------------------------

        if (order.getOrderStatus() == Order.OrderStatus.CANCELLED) {

            throw new IllegalArgumentException(
                    "Cancelled order cannot receive payment."
            );
        }

        // -----------------------------------------------------
        // 5. Validate Payment Amount
        // -----------------------------------------------------

        if (payment.getAmount() == null ||
                payment.getAmount().compareTo(BigDecimal.ZERO) <= 0) {

            throw new IllegalArgumentException(
                    "Payment amount must be greater than zero"
            );
        }

        // -----------------------------------------------------
        // 6. Validate Payment Method
        // -----------------------------------------------------

        if (payment.getPaymentMethod() == null) {

            throw new IllegalArgumentException(
                    "Payment method is required"
            );
        }

        // -----------------------------------------------------
        // 7. Validate Order Total
        // -----------------------------------------------------

        if (order.getTotalAmount() == null) {

            throw new IllegalArgumentException(
                    "Order total amount is not available"
            );
        }

        BigDecimal totalAmount = order.getTotalAmount()
                .setScale(
                        MONEY_SCALE,
                        RoundingMode.HALF_UP
                );

        // -----------------------------------------------------
        // 8. Get Already Paid Amount
        // -----------------------------------------------------

        BigDecimal alreadyPaid =
                paymentRepository.getTotalPaidAmount(orderId);

        if (alreadyPaid == null) {
            alreadyPaid = BigDecimal.ZERO;
        }

        alreadyPaid = alreadyPaid.setScale(
                MONEY_SCALE,
                RoundingMode.HALF_UP
        );

        // -----------------------------------------------------
        // 9. Calculate Remaining Amount
        // -----------------------------------------------------

        BigDecimal remainingAmount =
                totalAmount
                        .subtract(alreadyPaid)
                        .setScale(
                                MONEY_SCALE,
                                RoundingMode.HALF_UP
                        );

        // -----------------------------------------------------
        // 10. Fully Paid Safety Check
        // -----------------------------------------------------

        if (remainingAmount.compareTo(BigDecimal.ZERO) <= 0) {

            order.setOrderStatus(Order.OrderStatus.COMPLETED);
            orderRepository.save(order);

            throw new IllegalArgumentException(
                    "Order is already fully paid. No further payment is required."
            );
        }

        // -----------------------------------------------------
        // 11. Normalize Payment Amount
        // -----------------------------------------------------

        BigDecimal paymentAmount =
                payment.getAmount()
                        .setScale(
                                MONEY_SCALE,
                                RoundingMode.HALF_UP
                        );

        // -----------------------------------------------------
        // 12. Payment Cannot Exceed Balance
        // -----------------------------------------------------

        if (paymentAmount.compareTo(remainingAmount) > 0) {

            throw new IllegalArgumentException(
                    "Payment amount exceeds remaining balance. Remaining amount: "
                            + remainingAmount
            );
        }

        // -----------------------------------------------------
        // 13. Attach Payment To Order
        // -----------------------------------------------------

        payment.setOrder(order);
        payment.setAmount(paymentAmount);

        // -----------------------------------------------------
        // 14. Save Payment
        // -----------------------------------------------------

        Payment savedPayment =
                paymentRepository.save(payment);

        // -----------------------------------------------------
        // 15. Calculate Total Paid
        // -----------------------------------------------------

        BigDecimal totalPaid =
                alreadyPaid
                        .add(paymentAmount)
                        .setScale(
                                MONEY_SCALE,
                                RoundingMode.HALF_UP
                        );

        // -----------------------------------------------------
        // 16. Calculate Balance
        // -----------------------------------------------------

        BigDecimal balanceAmount =
                totalAmount
                        .subtract(totalPaid)
                        .setScale(
                                MONEY_SCALE,
                                RoundingMode.HALF_UP
                        );

        // -----------------------------------------------------
        // 17. Update Order Status
        // -----------------------------------------------------

        if (balanceAmount.compareTo(BigDecimal.ZERO) == 0) {

            order.setOrderStatus(
                    Order.OrderStatus.COMPLETED
            );

        } else {

            order.setOrderStatus(
                    Order.OrderStatus.DRAFT
            );
        }

        // -----------------------------------------------------
        // 18. Save Updated Order
        // -----------------------------------------------------

        orderRepository.save(order);

        // -----------------------------------------------------
        // 19. Return Payment Response
        // -----------------------------------------------------

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(
                        Map.of(
                                "paymentId",
                                savedPayment.getPaymentId(),

                                "orderId",
                                orderId,

                                "paymentAmount",
                                paymentAmount,

                                "totalAmount",
                                totalAmount,

                                "paidAmount",
                                totalPaid,

                                "balanceAmount",
                                balanceAmount,

                                "orderStatus",
                                order.getOrderStatus()
                        )
                );
    }

    // =========================================================
    // GET ALL PAYMENTS FOR AN ORDER
    // =========================================================

    @GetMapping("/order/{orderId}")
    public ResponseEntity<List<Payment>> getPaymentsByOrder(
            @PathVariable Integer orderId) {

        // Check whether order exists
        if (!orderRepository.existsById(orderId)) {

            throw new OrderNotFoundException(orderId);
        }

        return ResponseEntity.ok(
                paymentRepository.findByOrderOrderId(orderId)
        );
    }

    // =========================================================
    // GET PAYMENT BALANCE
    // =========================================================

    @GetMapping("/order/{orderId}/balance")
    @Transactional
    public ResponseEntity<?> getPaymentBalance(
            @PathVariable Integer orderId) {

        // -----------------------------------------------------
        // 1. Find Order
        // -----------------------------------------------------

        Order order = orderRepository.findById(orderId)
                .orElseThrow(() ->
                        new OrderNotFoundException(orderId)
                );

        // -----------------------------------------------------
        // 2. Validate Order Total
        // -----------------------------------------------------

        if (order.getTotalAmount() == null) {

            throw new IllegalArgumentException(
                    "Order total amount is not available"
            );
        }

        BigDecimal totalAmount =
                order.getTotalAmount()
                        .setScale(
                                MONEY_SCALE,
                                RoundingMode.HALF_UP
                        );

        // -----------------------------------------------------
        // 3. Get Paid Amount
        // -----------------------------------------------------

        BigDecimal paidAmount =
                paymentRepository.getTotalPaidAmount(orderId);

        if (paidAmount == null) {
            paidAmount = BigDecimal.ZERO;
        }

        paidAmount = paidAmount.setScale(
                MONEY_SCALE,
                RoundingMode.HALF_UP
        );

        // -----------------------------------------------------
        // 4. Calculate Balance
        // -----------------------------------------------------

        BigDecimal balanceAmount =
                totalAmount
                        .subtract(paidAmount)
                        .setScale(
                                MONEY_SCALE,
                                RoundingMode.HALF_UP
                        );

        // -----------------------------------------------------
        // 5. Automatic Status Synchronization
        // -----------------------------------------------------

        if (balanceAmount.compareTo(BigDecimal.ZERO) == 0) {

            if (order.getOrderStatus()
                    != Order.OrderStatus.COMPLETED) {

                order.setOrderStatus(
                        Order.OrderStatus.COMPLETED
                );

                orderRepository.save(order);
            }

        } else {

            if (order.getOrderStatus()
                    == Order.OrderStatus.COMPLETED) {

                order.setOrderStatus(
                        Order.OrderStatus.DRAFT
                );

                orderRepository.save(order);
            }
        }

        // -----------------------------------------------------
        // 6. Return Balance
        // -----------------------------------------------------

        return ResponseEntity.ok(
                Map.of(
                        "orderId",
                        orderId,

                        "totalAmount",
                        totalAmount,

                        "paidAmount",
                        paidAmount,

                        "balanceAmount",
                        balanceAmount,

                        "orderStatus",
                        order.getOrderStatus()
                )
        );
    }
}