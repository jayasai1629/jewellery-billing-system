package com.sivagold.jewellerybilling.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(
        name = "bill_sequences",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uk_bill_sequence_year",
                        columnNames = "bill_year"
                )
        }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class BillSequence {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "sequence_id")
    private Integer sequenceId;

    @Column(name = "bill_year", nullable = false)
    private Integer billYear;

    @Column(name = "last_number", nullable = false)
    private Long lastNumber = 0L;
}