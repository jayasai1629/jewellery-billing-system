package com.sivagold.jewellerybilling.controller;

import com.sivagold.jewellerybilling.entity.Customer;
import com.sivagold.jewellerybilling.exception.CustomerNotFoundException;
import com.sivagold.jewellerybilling.repository.CustomerRepository;
import com.sivagold.jewellerybilling.repository.OrderRepository;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/customers")
public class CustomerController {

    private final CustomerRepository customerRepository;
    private final OrderRepository orderRepository;

    public CustomerController(
            CustomerRepository customerRepository,
            OrderRepository orderRepository) {

        this.customerRepository = customerRepository;
        this.orderRepository = orderRepository;
    }

    // =========================================================
    // CREATE CUSTOMER
    // =========================================================

    @PostMapping
    public ResponseEntity<Customer> createCustomer(
            @RequestBody Customer customer) {

        validateCustomer(customer);

        if (customerRepository.existsByPhone(customer.getPhone())) {
            throw new IllegalArgumentException(
                    "Customer with phone number "
                            + customer.getPhone()
                            + " already exists"
            );
        }

        Customer savedCustomer =
                customerRepository.save(customer);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(savedCustomer);
    }

    // =========================================================
    // GET ALL CUSTOMERS
    // =========================================================

    @GetMapping
    public ResponseEntity<List<Customer>> getAllCustomers() {

        return ResponseEntity.ok(
                customerRepository.findAll()
        );
    }

    // =========================================================
    // GET CUSTOMER BY ID
    // =========================================================

    @GetMapping("/{id}")
    public ResponseEntity<Customer> getCustomerById(
            @PathVariable Integer id) {

        Customer customer =
                customerRepository.findById(id)
                        .orElseThrow(() ->
                                new CustomerNotFoundException(id)
                        );

        return ResponseEntity.ok(customer);
    }

    // =========================================================
    // UPDATE CUSTOMER
    // =========================================================

    @PutMapping("/{id}")
    public ResponseEntity<Customer> updateCustomer(
            @PathVariable Integer id,
            @RequestBody Customer customerDetails) {

        Customer customer =
                customerRepository.findById(id)
                        .orElseThrow(() ->
                                new CustomerNotFoundException(id)
                        );

        validateCustomer(customerDetails);

        /*
         * Check whether the new phone number belongs
         * to another customer.
         */
        if (!customer.getPhone()
                .equals(customerDetails.getPhone())
                && customerRepository.existsByPhone(
                        customerDetails.getPhone())) {

            throw new IllegalArgumentException(
                    "Customer with phone number "
                            + customerDetails.getPhone()
                            + " already exists"
            );
        }

        customer.setCustomerName(
                customerDetails.getCustomerName()
        );

        customer.setPhone(
                customerDetails.getPhone()
        );

        customer.setEmail(
                customerDetails.getEmail()
        );

        customer.setAddress(
                customerDetails.getAddress()
        );

        Customer updatedCustomer =
                customerRepository.save(customer);

        return ResponseEntity.ok(updatedCustomer);
    }

    // =========================================================
    // DELETE CUSTOMER
    // =========================================================

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteCustomer(
            @PathVariable Integer id) {

        // Step 1: Check whether customer exists
        if (!customerRepository.existsById(id)) {

            throw new CustomerNotFoundException(id);
        }

        // Step 2: Prevent deletion if orders exist
        if (orderRepository.existsByCustomer_CustomerId(id)) {

            throw new IllegalArgumentException(
                    "Customer cannot be deleted because orders exist for this customer"
            );
        }

        // Step 3: Delete customer
        customerRepository.deleteById(id);

        return ResponseEntity.noContent().build();
    }

    // =========================================================
    // CUSTOMER VALIDATION
    // =========================================================

    private void validateCustomer(Customer customer) {

        if (customer == null) {

            throw new IllegalArgumentException(
                    "Customer details are required"
            );
        }

        if (customer.getCustomerName() == null ||
                customer.getCustomerName().isBlank()) {

            throw new IllegalArgumentException(
                    "Customer name is required"
            );
        }

        if (customer.getPhone() == null ||
                customer.getPhone().isBlank()) {

            throw new IllegalArgumentException(
                    "Phone number is required"
            );
        }

        if (!customer.getPhone().matches("\\d{10}")) {

            throw new IllegalArgumentException(
                    "Phone number must contain exactly 10 digits"
            );
        }
    }
}