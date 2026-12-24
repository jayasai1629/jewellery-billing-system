# Jewellery Billing System

**Full-stack billing and payment management for jewellery retail.**

A Java/Spring Boot and React application that calculates jewellery bills from gold rates, weights, wastage, stone costs and additional charges, deducts old-gold exchange, records instalment payments, and generates completed-order invoices.

Built to demonstrate a complete business workflow, with server-side monetary calculations, relational persistence and REST API integration.

`Java 21` · `Spring Boot 4.1.1` · `React 19` · `MySQL` · `iText PDF`

[Features](#what-the-application-does) · [Architecture](#architecture) · [Run locally](#getting-started) · [API reference](#rest-api-reference) · [Verification](#validation-and-build-commands)

## At a glance

| 5 application screens | 18 REST operations | 7 database entities |
| :--- | :--- | :--- |
| Dashboard, Customers, New Bill, Bills, Payments | Customer, order, payment, invoice and connectivity APIs | Customers, orders, items, charges, exchanges, payments and sequence storage |

### End-to-end workflow

```mermaid
flowchart LR
    C["Select / create customer"] --> B["Enter items & gold rate"]
    B --> E["Apply old gold exchange"]
    E --> D["Save DRAFT bill"]
    D --> P["Record payment"]
    P --> Q{"Balance cleared?"}
    Q -->|No| P
    Q -->|Yes| F["COMPLETED"]
    F --> I["JSON / PDF invoice"]
```

### Worked example — fictional transaction

| Billing calculation | Result |
| --- | ---: |
| Gross weight 10 g − stone weight 1 g | 9.000 g |
| Add 10% wastage | 9.900 g |
| Deduct 1 g old gold | 8.900 g |
| Gold value at ₹8,000/g | ₹71,200.00 |
| Add ₹500 stone cost + ₹300 additional charge | **₹72,000.00** |
| Record ₹20,000 payment | **₹52,000.00 remaining** |

The order stays `DRAFT` until the outstanding balance is cleared. This example is reproducible with the API walkthrough below.

## What the application does

| Module | Implemented functionality |
| --- | --- |
| Dashboard | Total customers, total bills, completed bills, sales from completed orders and the five most recent orders |
| Customer management | Create, view, search, update and delete customers; duplicate phone checks; prevent deletion of customers with existing orders |
| Bill creation | Multiple jewellery items, purity, manually entered gold rate, gross and stone weights, wastage percentage, stone cost and named additional charges |
| Old gold exchange | Deduct exchange weight from total billable gold weight and persist positive exchanges |
| Bills | Search and filter orders, inspect line items, charges and payments, complete or cancel eligible orders, and view printable bill details |
| Payment management | Record multiple payments using cash, UPI, card or bank transfer; track payment history, outstanding balance and filtered payment totals |
| Invoices | JSON invoice details and server-generated PDF invoices for completed orders |
| Validation | Positive rates and weights, valid wastage ranges, exchange-weight limits, duplicate customer checks and overpayment checks |

Payment methods are **recorded**, not processed by an external payment gateway. The current backend uses three order statuses: `DRAFT`, `COMPLETED` and `CANCELLED`. A partially paid order remains a draft; a payment that clears the balance marks it completed.

## Architecture

```mermaid
flowchart LR
    U["User / Browser"] --> UI["React application"]
    UI -->|"Axios / HTTP JSON"| API["Spring MVC REST controllers"]
    API --> S["OrderService"]
    API --> P["InvoicePdfService"]
    API --> R["Spring Data JPA repositories"]
    S --> R
    P --> R
    R --> DB[("MySQL")]
    API -->|"JSON / PDF responses"| U
```

**Design:** Controllers handle HTTP requests; `OrderService` owns billing calculations, `InvoicePdfService` generates PDFs, Spring Data JPA manages persistence, and centralized exception handling provides structured errors.

The frontend communicates with the API at `http://localhost:8080/api`. Local development CORS allows `http://localhost:3000` and `http://localhost:5173`.

### Code worth exploring

| Source | What it demonstrates |
| --- | --- |
| [OrderService.java](src/main/java/com/sivagold/jewellerybilling/service/OrderService.java) | Domain calculations, decimal precision, validation and transactional order completion |
| [PaymentController.java](src/main/java/com/sivagold/jewellerybilling/controller/PaymentController.java) | Balance calculation, payment validation and order-status updates |
| [OrderController.java](src/main/java/com/sivagold/jewellerybilling/controller/OrderController.java) | Order creation, customer relationships, item charges and cancellation |
| [InvoicePdfService.java](src/main/java/com/sivagold/jewellerybilling/service/InvoicePdfService.java) | Server-side PDF generation |
| [NewBill.jsx](frontend/src/NewBill.jsx) | Multi-item billing form, customer selection, frontend preview and payment entry |
| [GlobalExceptionHandler.java](src/main/java/com/exception/GlobalExceptionHandler.java) | Centralized API exception responses |

## Billing rules and engineering decisions

The backend applies the following calculations for each order item:

| Calculation | Formula |
| --- | --- |
| Net weight | Gross weight − stone weight |
| Wastage weight | Net weight × wastage percentage ÷ 100 |
| Total item weight | Net weight + wastage weight |
| Item gold amount | Total item weight × gold rate |
| Item total | Item gold amount + stone cost + sum of additional charges |
| Payable order weight | Sum of total item weights − old gold exchange weight |
| Final order amount | Payable order weight × gold rate + total stone costs + total additional charges |
| Outstanding balance | Final order amount − recorded payments |

Weights are rounded to three decimal places and monetary values to two decimal places using `RoundingMode.HALF_UP`. The backend rejects invalid weights, negative stone costs, wastage outside 0–100%, and exchange weight greater than the total billable weight. Purity is stored as an item attribute; the current pricing algorithm uses a manually supplied order-level gold rate.

## Getting started

### Prerequisites

- Git
- JDK 21
- Node.js 22.13 or later within the 22.x line (or Node.js 24), with npm
- MySQL Server 8.0.18+ or 8.4 for the database setup below
- Internet access for the initial Maven and npm dependency downloads

Maven does not need to be installed separately when using the included wrapper.

### 1. Clone the repository

```bash
git clone https://github.com/jayasai1629/jewellery-billing-system.git
cd jewellery-billing-system
```

### 2. Create an isolated local database

Open MySQL Workbench or sign in to the MySQL command-line client with a local administrative account. Run these statements once for a new demo environment:

```sql
CREATE DATABASE jewellery_billing_demo
  CHARACTER SET utf8mb4;

CREATE USER 'jewellery_demo'@'localhost'
  IDENTIFIED BY RANDOM PASSWORD;

GRANT ALL PRIVILEGES ON jewellery_billing_demo.*
  TO 'jewellery_demo'@'localhost';
```

MySQL returns the newly generated password. Save it privately. The database-specific grants allow Hibernate to create and update the development schema without granting global administrative access.

The application uses the `local` Spring profile and `spring.jpa.hibernate.ddl-auto=update`. It creates or updates mapped tables once connected to an existing database. Do not point a fresh clone at a live customer database.

### 3. Configure and start the backend

The committed configuration supports `DB_URL`, `DB_USERNAME` and `DB_PASSWORD`. Use environment variables in the terminal that starts the backend. The password is entered interactively rather than committed to Git.

**Windows PowerShell** (from repository root):

```powershell
$env:DB_URL = "jdbc:mysql://localhost:3306/jewellery_billing_demo"
$env:DB_USERNAME = "jewellery_demo"
$secure = Read-Host "MySQL demo user password" -AsSecureString
$env:DB_PASSWORD = ([System.Management.Automation.PSCredential]::new("jewellery_demo", $secure)).GetNetworkCredential().Password
.\mvnw.cmd spring-boot:run
```

**macOS / Linux** (Bash, from repository root):

```bash
export DB_URL='jdbc:mysql://localhost:3306/jewellery_billing_demo'
export DB_USERNAME='jewellery_demo'
read -rsp 'MySQL demo user password: ' DB_PASSWORD
echo
export DB_PASSWORD
bash ./mvnw spring-boot:run
```

Backend URL: <http://localhost:8080>

Check connectivity: <http://localhost:8080/api/test>

Alternatively, store local overrides in the ignored `src/main/resources/application-local.properties` file. Never commit that file or real credentials.

### 4. Start the frontend

Open a separate terminal from the repository root:

```bash
cd frontend
npm ci
npm run dev -- --port 5173 --strictPort
```

Open <http://localhost:5173>.

The Axios client currently targets port 8080; keep the backend running while using the frontend.

## REST API reference

Base URL: `http://localhost:8080`

### Customers

| Method | Endpoint | Operation |
| --- | --- | --- |
| POST | `/api/customers` | Create customer |
| GET | `/api/customers` | List customers |
| GET | `/api/customers/{id}` | Get customer by ID |
| PUT | `/api/customers/{id}` | Update customer |
| DELETE | `/api/customers/{id}` | Delete customer without existing orders |

### Orders and charges

| Method | Endpoint | Operation |
| --- | --- | --- |
| POST | `/api/orders` | Create and calculate a bill with items and optional old gold |
| GET | `/api/orders` | List orders |
| GET | `/api/orders/customer/{customerId}` | List a customer's orders, newest first |
| GET | `/api/orders/{id}` | Get order details |
| GET | `/api/orders/{id}/charges` | Get item-level additional charges |
| PUT | `/api/orders/{id}/complete` | Complete an order when no balance remains |
| PUT | `/api/orders/{id}/cancel` | Cancel an eligible order |

### Payments and invoices

| Method | Endpoint | Operation |
| --- | --- | --- |
| POST | `/api/payments?orderId={id}` | Record payment against an order |
| GET | `/api/payments/order/{orderId}` | Get payment history |
| GET | `/api/payments/order/{orderId}/balance` | Get totals, balance and synchronized order status |
| GET | `/api/invoices/{orderId}` | Get completed order invoice as JSON |
| GET | `/api/invoices/{orderId}/pdf` | Generate completed order invoice as PDF |
| GET | `/api/test` | Simple backend connectivity check |

<details>
<summary><strong>Reproduce the billing workflow using PowerShell</strong></summary>

Run this only against the isolated demo database created above, with the backend running. It creates a fictional customer, saves a bill, records a partial payment, checks the balance, settles the bill, and downloads its PDF. The expected values come from the worked example; the walkthrough is a manual verification aid, not a claimed passing automated test.

```powershell
$api = "http://localhost:8080/api"
$tag = [guid]::NewGuid().ToString("N").Substring(0, 12)
$phone = "000" + (Get-Random -Minimum 1000000 -Maximum 10000000).ToString()

$customer = Invoke-RestMethod -Method Post -Uri "$api/customers" -ContentType "application/json" -Body (@{
    customerName = "Demo Customer"
    phone = $phone
} | ConvertTo-Json)

$order = Invoke-RestMethod -Method Post -Uri "$api/orders" -ContentType "application/json" -Body (@{
    order = @{
        billNumber = "DEMO-$tag"
        customer = @{ customerId = $customer.customerId }
        goldRate = 8000
    }
    items = @(@{
        itemName = "Demo Ring"
        purity = "22K"
        grossWeight = 10
        stoneWeight = 1
        wastagePercent = 10
        stoneCost = 500
        additionalCharges = @(@{ chargeName = "Making charge"; amount = 300 })
    })
    oldGoldWeight = 1
} | ConvertTo-Json -Depth 8)

$id = $order.orderId
if ([decimal]$order.totalAmount -ne 72000) { throw "Unexpected bill total" }

$first = Invoke-RestMethod -Method Post -Uri "$api/payments?orderId=$id" -ContentType "application/json" -Body (@{
    amount = 20000
    paymentMethod = "CASH"
} | ConvertTo-Json)

if ([decimal]$first.balanceAmount -ne 52000 -or $first.orderStatus -ne "DRAFT") {
    throw "Unexpected partial-payment result"
}

$last = Invoke-RestMethod -Method Post -Uri "$api/payments?orderId=$id" -ContentType "application/json" -Body (@{
    amount = 52000
    paymentMethod = "UPI"
} | ConvertTo-Json)

if ([decimal]$last.balanceAmount -ne 0 -or $last.orderStatus -ne "COMPLETED") {
    throw "Unexpected final-payment result"
}

$pdf = Join-Path (Get-Location) "demo-invoice-$tag.pdf"
Invoke-WebRequest -Uri "$api/invoices/$id/pdf" -OutFile $pdf
$header = [System.Text.Encoding]::ASCII.GetString([System.IO.File]::ReadAllBytes($pdf), 0, 5)
if ($header -ne "%PDF-") { throw "Response is not a PDF" }

Write-Host "Demo bill $id completed. PDF saved to $pdf"
```

The demo database contains the generated records afterwards. The payment methods are labels for recorded payments; this script does not transfer money.

</details>

## Database design

```mermaid
erDiagram
    CUSTOMERS ||--o{ ORDERS : places
    ORDERS ||--o{ ORDER_ITEMS : contains
    ORDER_ITEMS ||--o{ ORDER_ITEM_CHARGES : includes
    ORDERS ||--o| OLD_GOLD_EXCHANGE : has
    ORDERS ||--o{ PAYMENTS : receives
```

| Table | Purpose |
| --- | --- |
| `customers` | Contact details and unique phone number |
| `orders` | Customer association, bill number, rate, date, calculated totals and status |
| `order_items` | Jewellery details, purity, weights, wastage and calculated amounts |
| `order_item_charges` | Named additional charges for individual items |
| `old_gold_exchange` | Optional exchange-weight record, unique per order |
| `payments` | Payment amount, method, reference, date and notes |
| `bill_sequences` | Year-based sequence storage model; not currently wired into the creation workflow |

Bill numbers are currently generated in the frontend using a date and a random four-digit suffix, with uniqueness enforced by the database. The sequence entity and repository exist separately but are not used by the bill creation flow.

<details>
<summary><strong>Dependency versions and build toolchain</strong></summary>

| Layer | Technology |
| --- | --- |
| Frontend | React 19.2.8, JavaScript (JSX), CSS |
| Frontend toolchain | Vite 8.2.2, npm, ESLint |
| HTTP client | Axios 1.20.0 |
| Backend | Java 21, Spring Boot 4.1.1, Spring MVC |
| Persistence | Spring Data JPA, Hibernate, MySQL Connector/J |
| Validation and boilerplate | Spring Boot Validation, explicit business-rule validation, Lombok |
| PDF generation | iText Core 9.3.0 |
| Backend build | Maven Wrapper 3.3.4, Maven 3.9.16 |
| Testing | Spring Boot test starters, JUnit context-load test |

Versions above come from the project's Maven manifest, npm lockfile and Maven Wrapper configuration.

</details>

<details>
<summary><strong>Repository layout</strong></summary>

```text
jewellery-billing-system/
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── App.jsx              # Dashboard and navigation
│   │   ├── Customers.jsx        # Customer management
│   │   ├── NewBill.jsx          # Billing and payment entry
│   │   ├── Bills.jsx            # Bill list and details
│   │   ├── Payments.jsx         # Payment history
│   │   └── services/api.js      # Axios client
│   ├── package.json
│   └── package-lock.json
├── src/
│   ├── main/
│   │   ├── java/com/
│   │   │   ├── exception/      # Global and domain exceptions
│   │   │   └── sivagold/jewellerybilling/
│   │   │       ├── config/
│   │   │       ├── controller/
│   │   │       ├── dto/
│   │   │       ├── entity/
│   │   │       ├── repository/
│   │   │       └── service/
│   │   └── resources/
│   │       └── application.properties
│   └── test/
├── .mvn/wrapper/
├── mvnw
├── mvnw.cmd
├── pom.xml
└── .gitignore
```

</details>

## Validation and build commands

Run the Java commands from the repository root with the demo database running and the database environment variables configured.

| Task | Windows PowerShell | macOS / Linux |
| --- | --- | --- |
| Backend context-load test | `.\mvnw.cmd test` | `bash ./mvnw test` |
| Build backend | `.\mvnw.cmd clean package` | `bash ./mvnw clean package` |

In the `frontend` directory:

```bash
npm run lint
npm run build
```

Current automated test scope: a Spring Boot context-load test. No comprehensive passing test suite or production deployment is claimed.

Suggested manual edge cases:

| Scenario | Expected behavior |
| --- | --- |
| Duplicate customer phone | Rejected |
| Stone weight exceeds gross weight | Rejected |
| Old-gold weight exceeds total billable weight | Rejected |
| Payment exceeds remaining balance | Rejected |
| Payment against a cancelled order | Rejected |
| Invoice requested before full payment | Rejected |
| Final payment clears the balance | Status becomes `COMPLETED` |

## Scope and future improvements

The repository demonstrates the implemented billing workflow and local development setup. It does not currently include authentication or role-based access control, payment gateway integration, or an inventory module.

Before exposing the running service to real customers or the public internet, priorities include:

- Authentication, authorization, production configuration and encrypted transport.
- Server-side sequential bill numbering with transactional uniqueness.
- Concurrency-safe balance updates, explicit refund handling and tighter order-status transition rules (including avoiding status mutations during balance reads).
- Automated calculation, payment and API integration tests; versioned database migrations instead of development-time schema updates.
- Review of third-party dependency licensing, including the PDF library, before commercial distribution.

Use fictional records in demonstrations. Keep real customer data, database backups, payment references and secrets outside version control.

## Author

**Jaya Sai Tumma** · [GitHub profile](https://github.com/jayasai1629)

