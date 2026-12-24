import { useEffect, useMemo, useState } from 'react'
import api from './services/api'

function Payments({ onBack, onViewBills }) {
  const [payments, setPayments] = useState([])
  const [orders, setOrders] = useState([])
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [search, setSearch] = useState('')
  const [dateFilter, setDateFilter] = useState('ALL')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const [methodFilter, setMethodFilter] = useState('ALL')

  const [selectedPayment, setSelectedPayment] = useState(null)
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [selectedBalance, setSelectedBalance] = useState(null)
  const [selectedHistory, setSelectedHistory] = useState([])
  const [loadingDetails, setLoadingDetails] = useState(false)

  useEffect(() => {
    fetchPayments()
  }, [])

  const fetchPayments = async () => {
    try {
      setLoading(true)
      setError('')

      const [ordersResponse, customersResponse] = await Promise.all([
        api.get('/orders'),
        api.get('/customers'),
      ])

      const orderList = Array.isArray(ordersResponse.data)
        ? ordersResponse.data
        : []
      const customerList = Array.isArray(customersResponse.data)
        ? customersResponse.data
        : []

      setOrders(orderList)
      setCustomers(customerList)

      const paymentResults = await Promise.all(
        orderList.map(async (order) => {
          try {
            const response = await api.get(`/payments/order/${order.orderId}`)
            const orderPayments = Array.isArray(response.data)
              ? response.data
              : []

            return orderPayments.map((payment) => ({
              ...payment,
              orderId: order.orderId,
              billNumber: order.billNumber || `Order #${order.orderId}`,
              customer: order.customer,
              orderTotal: Number(order.totalAmount || 0),
              orderStatus: order.orderStatus,
            }))
          } catch (paymentError) {
            console.error(
              `Failed to fetch payments for order ${order.orderId}:`,
              paymentError
            )
            return []
          }
        })
      )

      setPayments(paymentResults.flat())
    } catch (requestError) {
      console.error('Failed to fetch payments:', requestError)
      setError(
        requestError?.response?.data?.message ||
          'Unable to load payments. Please check the backend connection.'
      )
    } finally {
      setLoading(false)
    }
  }

  const getCustomer = (payment) =>
    payment.customer ||
    customers.find(
      (customer) => customer.customerId === payment.customerId
    )

  const formatAmount = (amount) =>
    `₹${Number(amount || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })}`

  const formatDate = (dateValue, withTime = false) => {
    if (!dateValue) return '—'
    const date = new Date(dateValue)
    if (Number.isNaN(date.getTime())) return '—'

    return withTime
      ? date.toLocaleString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : date.toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
  }

  const methodLabel = (method) =>
    method
      ? method
          .toLowerCase()
          .split('_')
          .map(
            (part) => part.charAt(0).toUpperCase() + part.slice(1)
          )
          .join(' ')
      : '—'

  const getDateOnly = (dateValue) => {
    if (!dateValue) return ''
    const date = new Date(dateValue)
    if (Number.isNaN(date.getTime())) return ''

    return `${date.getFullYear()}-${String(
      date.getMonth() + 1
    ).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  }

  const isDateInFilter = (payment) => {
    if (dateFilter === 'ALL') return true

    const paymentDate = getDateOnly(payment.paymentDate)
    if (!paymentDate) return false

    const today = new Date()
    const todayString = getDateOnly(today)

    if (dateFilter === 'TODAY') {
      return paymentDate === todayString
    }

    if (dateFilter === 'THIS_WEEK') {
      const start = new Date(today)
      const day = start.getDay()
      const difference = day === 0 ? 6 : day - 1
      start.setDate(start.getDate() - difference)
      start.setHours(0, 0, 0, 0)

      const end = new Date(start)
      end.setDate(start.getDate() + 6)
      end.setHours(23, 59, 59, 999)

      const paymentDateObject = new Date(`${paymentDate}T00:00:00`)
      return paymentDateObject >= start && paymentDateObject <= end
    }

    if (dateFilter === 'THIS_MONTH') {
      const start = new Date(
        today.getFullYear(),
        today.getMonth(),
        1
      )
      const end = new Date(
        today.getFullYear(),
        today.getMonth() + 1,
        0,
        23,
        59,
        59,
        999
      )
      const paymentDateObject = new Date(`${paymentDate}T00:00:00`)
      return paymentDateObject >= start && paymentDateObject <= end
    }

    if (dateFilter === 'CUSTOM') {
      if (customFrom && paymentDate < customFrom) return false
      if (customTo && paymentDate > customTo) return false
      return true
    }

    return true
  }

  const filteredPayments = useMemo(() => {
    const query = search.trim().toLowerCase()

    return [...payments]
      .filter((payment) => {
        if (!query) return true
        const customer = getCustomer(payment)

        return [
          payment.paymentId,
          payment.billNumber,
          payment.orderId,
          payment.referenceNumber,
          payment.paymentMethod,
          customer?.customerName,
          customer?.phone,
          customer?.email,
        ].some((value) =>
          String(value ?? '').toLowerCase().includes(query)
        )
      })
      .filter(
        (payment) =>
          methodFilter === 'ALL' ||
          payment.paymentMethod === methodFilter
      )
      .filter(isDateInFilter)
      .sort(
        (a, b) =>
          new Date(b.paymentDate || 0) -
          new Date(a.paymentDate || 0)
      )
  }, [
    payments,
    search,
    dateFilter,
    customFrom,
    customTo,
    methodFilter,
    customers,
  ])

  const totalCollected = filteredPayments.reduce(
    (total, payment) => total + Number(payment.amount || 0),
    0
  )

  const methodTotal = (method) =>
    filteredPayments
      .filter((payment) => payment.paymentMethod === method)
      .reduce((total, payment) => total + Number(payment.amount || 0), 0)

  const cashTotal = methodTotal('CASH')
  const upiTotal = methodTotal('UPI')
  const cardBankTotal =
    methodTotal('CARD') + methodTotal('BANK_TRANSFER')

  const openPaymentDetails = async (payment) => {
    setSelectedPayment(payment)
    setSelectedOrder(null)
    setSelectedBalance(null)
    setSelectedHistory([])
    setLoadingDetails(true)

    try {
      const [orderResponse, historyResponse, balanceResponse] =
        await Promise.all([
          api.get(`/orders/${payment.orderId}`),
          api.get(`/payments/order/${payment.orderId}`),
          api.get(`/payments/order/${payment.orderId}/balance`),
        ])

      setSelectedOrder(orderResponse.data)
      setSelectedHistory(
        Array.isArray(historyResponse.data)
          ? historyResponse.data
          : []
      )
      setSelectedBalance(balanceResponse.data)
    } catch (detailsError) {
      console.error('Failed to load payment details:', detailsError)
      setSelectedOrder({
        orderId: payment.orderId,
        billNumber: payment.billNumber,
        totalAmount: payment.orderTotal,
        orderStatus: payment.orderStatus,
        customer: payment.customer,
      })
    } finally {
      setLoadingDetails(false)
    }
  }

  const closeDetails = () => {
    setSelectedPayment(null)
    setSelectedOrder(null)
    setSelectedBalance(null)
    setSelectedHistory([])
  }

  const clearFilters = () => {
    setSearch('')
    setDateFilter('ALL')
    setCustomFrom('')
    setCustomTo('')
    setMethodFilter('ALL')
  }

  const orderTotal = Number(
    selectedOrder?.totalAmount ??
      selectedPayment?.orderTotal ??
      0
  )

  const totalPaid = Number(
    selectedBalance?.totalPaid ??
      selectedBalance?.paidAmount ??
      selectedHistory.reduce(
        (total, payment) => total + Number(payment.amount || 0),
        0
      )
  )

  const balance = Number(
    selectedBalance?.balance ??
      selectedBalance?.remainingAmount ??
      Math.max(0, orderTotal - totalPaid)
  )

  return (
    <main className="main-content payments-page">
      <header className="page-header payments-page-header">
        <div>
          <button className="back-button" onClick={onBack}>
            ← Back to Dashboard
          </button>
          <p className="section-label">PAYMENT MANAGEMENT</p>
          <h1>Payments</h1>
          <p className="page-description">
            Track all payments received against your jewellery bills.
          </p>
        </div>

        <button
          className="payments-refresh-button"
          onClick={fetchPayments}
          disabled={loading}
        >
          {loading ? 'Refreshing...' : '↻ Refresh'}
        </button>
      </header>

      {error && (
        <div className="payments-error">
          <span>!</span>
          <div>
            <strong>Unable to load payments</strong>
            <p>{error}</p>
          </div>
        </div>
      )}

      <section className="payments-stat-grid">
        <div className="payments-stat-card">
          <div className="payments-stat-icon">#</div>
          <div>
            <span>Total Payments</span>
            <strong>{loading ? '...' : filteredPayments.length}</strong>
            <small>Matching records</small>
          </div>
        </div>

        <div className="payments-stat-card">
          <div className="payments-stat-icon">₹</div>
          <div>
            <span>Total Collected</span>
            <strong>{loading ? '...' : formatAmount(totalCollected)}</strong>
            <small>Based on current filters</small>
          </div>
        </div>

        <div className="payments-stat-card">
          <div className="payments-stat-icon">C</div>
          <div>
            <span>Cash</span>
            <strong>{loading ? '...' : formatAmount(cashTotal)}</strong>
            <small>Cash payments</small>
          </div>
        </div>

        <div className="payments-stat-card">
          <div className="payments-stat-icon">U</div>
          <div>
            <span>UPI</span>
            <strong>{loading ? '...' : formatAmount(upiTotal)}</strong>
            <small>UPI payments</small>
          </div>
        </div>

        <div className="payments-stat-card">
          <div className="payments-stat-icon">B</div>
          <div>
            <span>Card / Bank</span>
            <strong>{loading ? '...' : formatAmount(cardBankTotal)}</strong>
            <small>Card + bank transfer</small>
          </div>
        </div>
      </section>

      <section className="payments-toolbar-card">
        <div className="payments-search">
          <span>⌕</span>
          <input
            type="text"
            placeholder="Search bill, customer, phone, reference..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <div className="payments-filter-group">
          <label>Date</label>
          <select
            value={dateFilter}
            onChange={(event) => setDateFilter(event.target.value)}
          >
            <option value="ALL">All Dates</option>
            <option value="TODAY">Today</option>
            <option value="THIS_WEEK">This Week</option>
            <option value="THIS_MONTH">This Month</option>
            <option value="CUSTOM">Custom Range</option>
          </select>
        </div>

        <div className="payments-filter-group">
          <label>Method</label>
          <select
            value={methodFilter}
            onChange={(event) => setMethodFilter(event.target.value)}
          >
            <option value="ALL">All Methods</option>
            <option value="CASH">Cash</option>
            <option value="UPI">UPI</option>
            <option value="CARD">Card</option>
            <option value="BANK_TRANSFER">Bank Transfer</option>
          </select>
        </div>

        {(search ||
          dateFilter !== 'ALL' ||
          methodFilter !== 'ALL' ||
          customFrom ||
          customTo) && (
          <button className="payments-clear-button" onClick={clearFilters}>
            Clear
          </button>
        )}
      </section>

      {dateFilter === 'CUSTOM' && (
        <div className="payments-custom-date-range">
          <div className="payments-date-input">
            <label>From</label>
            <input
              type="date"
              value={customFrom}
              onChange={(event) => setCustomFrom(event.target.value)}
            />
          </div>
          <div className="payments-date-input">
            <label>To</label>
            <input
              type="date"
              value={customTo}
              onChange={(event) => setCustomTo(event.target.value)}
            />
          </div>
        </div>
      )}

      <section className="payments-table-card">
        <div className="payments-table-header">
          <div>
            <p className="section-label">TRANSACTIONS</p>
            <h2>
              Payment History
              <span>{filteredPayments.length}</span>
            </h2>
          </div>
        </div>

        {loading ? (
          <div className="payments-empty-state">
            <div className="payments-empty-icon">₹</div>
            <h3>Loading payments...</h3>
            <p>Fetching payment history from your billing records.</p>
          </div>
        ) : filteredPayments.length === 0 ? (
          <div className="payments-empty-state">
            <div className="payments-empty-icon">₹</div>
            <h3>
              {payments.length === 0
                ? 'No payments yet'
                : 'No matching payments'}
            </h3>
            <p>
              {payments.length === 0
                ? 'Payments recorded against bills will appear here.'
                : 'Try changing the search or filters.'}
            </p>
            {payments.length > 0 && (
              <button className="payments-empty-action" onClick={clearFilters}>
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="payments-table-wrapper">
            <table className="payments-table">
              <thead>
                <tr>
                  <th>Payment</th>
                  <th>Date</th>
                  <th>Bill</th>
                  <th>Customer</th>
                  <th>Method</th>
                  <th>Reference</th>
                  <th>Amount</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredPayments.map((payment) => {
                  const customer = getCustomer(payment)

                  return (
                    <tr key={payment.paymentId}>
                      <td>
                        <div className="payment-id-cell">
                          <div className="payment-row-icon">₹</div>
                          <div>
                            <strong>#{payment.paymentId}</strong>
                            <span>Payment</span>
                          </div>
                        </div>
                      </td>
                      <td>{formatDate(payment.paymentDate)}</td>
                      <td>
                        <strong className="payment-bill-number">
                          {payment.billNumber}
                        </strong>
                      </td>
                      <td>
                        <div className="payment-customer-cell">
                          <strong>
                            {customer?.customerName || 'Customer'}
                          </strong>
                          <span>{customer?.phone || '—'}</span>
                        </div>
                      </td>
                      <td>
                        <span
                          className={`payment-method-badge ${
                            payment.paymentMethod?.toLowerCase() || ''
                          }`}
                        >
                          {methodLabel(payment.paymentMethod)}
                        </span>
                      </td>
                      <td>
                        <span className="payment-reference">
                          {payment.referenceNumber || '—'}
                        </span>
                      </td>
                      <td>
                        <strong className="payment-amount">
                          {formatAmount(payment.amount)}
                        </strong>
                      </td>
                      <td>
                        <button
                          className="payment-view-button"
                          onClick={() => openPaymentDetails(payment)}
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedPayment && (
        <div
          className="payment-details-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeDetails()
          }}
        >
          <div className="payment-details-modal">
            <div className="payment-details-header">
              <div>
                <p className="section-label">PAYMENT DETAILS</p>
                <h2>Payment #{selectedPayment.paymentId}</h2>
                <span>
                  {formatDate(selectedPayment.paymentDate, true)}
                </span>
              </div>
              <button className="payment-modal-close" onClick={closeDetails}>
                ×
              </button>
            </div>

            {loadingDetails ? (
              <div className="payment-details-loading">
                <div className="payments-empty-icon">₹</div>
                <h3>Loading details...</h3>
                <p>Fetching bill and payment information.</p>
              </div>
            ) : (
              <>
                <div className="payment-detail-highlight">
                  <div>
                    <span>Payment Amount</span>
                    <strong>{formatAmount(selectedPayment.amount)}</strong>
                  </div>
                  <span
                    className={`payment-method-badge ${
                      selectedPayment.paymentMethod?.toLowerCase() || ''
                    }`}
                  >
                    {methodLabel(selectedPayment.paymentMethod)}
                  </span>
                </div>

                <div className="payment-details-grid">
                  <div className="payment-info-card">
                    <p className="payment-info-label">PAYMENT</p>

                    <div className="payment-info-row">
                      <span>Payment ID</span>
                      <strong>#{selectedPayment.paymentId}</strong>
                    </div>
                    <div className="payment-info-row">
                      <span>Method</span>
                      <strong>
                        {methodLabel(selectedPayment.paymentMethod)}
                      </strong>
                    </div>
                    <div className="payment-info-row">
                      <span>Reference</span>
                      <strong>
                        {selectedPayment.referenceNumber || '—'}
                      </strong>
                    </div>
                    <div className="payment-info-row">
                      <span>Date</span>
                      <strong>
                        {formatDate(selectedPayment.paymentDate, true)}
                      </strong>
                    </div>

                    {selectedPayment.notes && (
                      <div className="payment-notes">
                        <span>Notes</span>
                        <p>{selectedPayment.notes}</p>
                      </div>
                    )}
                  </div>

                  <div className="payment-info-card">
                    <p className="payment-info-label">BILL</p>

                    <div className="payment-info-row">
                      <span>Bill Number</span>
                      <strong>
                        {selectedOrder?.billNumber ||
                          selectedPayment.billNumber}
                      </strong>
                    </div>
                    <div className="payment-info-row">
                      <span>Customer</span>
                      <strong>
                        {selectedOrder?.customer?.customerName ||
                          selectedPayment.customer?.customerName ||
                          'Customer'}
                      </strong>
                    </div>
                    <div className="payment-info-row">
                      <span>Phone</span>
                      <strong>
                        {selectedOrder?.customer?.phone ||
                          selectedPayment.customer?.phone ||
                          '—'}
                      </strong>
                    </div>
                    <div className="payment-info-row">
                      <span>Bill Total</span>
                      <strong>{formatAmount(orderTotal)}</strong>
                    </div>
                  </div>
                </div>

                <div className="payment-balance-detail">
                  <div>
                    <span>Order Total</span>
                    <strong>{formatAmount(orderTotal)}</strong>
                  </div>
                  <div>
                    <span>Total Paid</span>
                    <strong>{formatAmount(totalPaid)}</strong>
                  </div>
                  <div>
                    <span>Balance</span>
                    <strong className="payment-balance-highlight">
                      {formatAmount(balance)}
                    </strong>
                  </div>
                  <div>
                    <span>Status</span>
                    <strong
                      className={`payment-order-status ${
                        (
                          selectedOrder?.orderStatus ||
                          selectedPayment.orderStatus ||
                          ''
                        ).toLowerCase()
                      }`}
                    >
                      {selectedOrder?.orderStatus ||
                        selectedPayment.orderStatus ||
                        '—'}
                    </strong>
                  </div>
                </div>

                <div className="payment-history-section">
                  <div className="payment-history-heading">
                    <div>
                      <p className="section-label">THIS BILL</p>
                      <h3>Payment History</h3>
                    </div>
                    <span>
                      {selectedHistory.length} payment
                      {selectedHistory.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  {selectedHistory.length === 0 ? (
                    <p className="payment-history-empty">
                      No payment history available.
                    </p>
                  ) : (
                    <div className="payment-history-list">
                      {selectedHistory
                        .slice()
                        .sort(
                          (a, b) =>
                            new Date(b.paymentDate || 0) -
                            new Date(a.paymentDate || 0)
                        )
                        .map((historyPayment) => (
                          <div
                            className={`payment-history-row ${
                              historyPayment.paymentId ===
                              selectedPayment.paymentId
                                ? 'current'
                                : ''
                            }`}
                            key={historyPayment.paymentId}
                          >
                            <div>
                              <strong>#{historyPayment.paymentId}</strong>
                              <span>
                                {formatDate(
                                  historyPayment.paymentDate,
                                  true
                                )}
                              </span>
                            </div>
                            <span
                              className={`payment-method-badge ${
                                historyPayment.paymentMethod?.toLowerCase() ||
                                ''
                              }`}
                            >
                              {methodLabel(historyPayment.paymentMethod)}
                            </span>
                            <strong>
                              {formatAmount(historyPayment.amount)}
                            </strong>
                          </div>
                        ))}
                    </div>
                  )}
                </div>

                <div className="payment-details-actions">
                  <button className="secondary-button" onClick={closeDetails}>
                    Close
                  </button>
                  <button
                    className="payment-view-bill-button"
                    onClick={() => {
                      closeDetails()
                      onViewBills()
                    }}
                  >
                    View Bills →
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </main>
  )
}

export default Payments
