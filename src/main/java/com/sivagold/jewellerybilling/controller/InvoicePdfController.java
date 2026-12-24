package com.sivagold.jewellerybilling.controller;

import com.sivagold.jewellerybilling.service.InvoicePdfService;

import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/invoices")
public class InvoicePdfController {

    private final InvoicePdfService invoicePdfService;

    public InvoicePdfController(
            InvoicePdfService invoicePdfService) {

        this.invoicePdfService = invoicePdfService;
    }

    // =========================================================
    // GENERATE INVOICE PDF
    // =========================================================

    @GetMapping(
            value = "/{orderId}/pdf",
            produces = MediaType.APPLICATION_PDF_VALUE
    )
    public ResponseEntity<byte[]> generateInvoicePdf(
            @PathVariable Integer orderId) {

        byte[] pdf =
                invoicePdfService.generateInvoicePdf(orderId);

        String fileName =
                "SivaGold-Invoice-" +
                        orderId +
                        ".pdf";

        HttpHeaders headers =
                new HttpHeaders();

        headers.setContentType(
                MediaType.APPLICATION_PDF
        );

        headers.setContentDisposition(
                ContentDisposition
                        .inline()
                        .filename(fileName)
                        .build()
        );

        headers.setContentLength(
                pdf.length
        );

        return ResponseEntity
                .ok()
                .headers(headers)
                .body(pdf);
    }
}