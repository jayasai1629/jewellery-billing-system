import { useEffect, useMemo, useState } from 'react'
import api from './services/api'

function Bills({ onBack, onNewBill }) {
  const [orders, setOrders] = useState([])
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [paymentFilter, setPaymentFilter] = useState('ALL')
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [selectedPayments, setSelectedPayments] = useState([])
  const [selectedBalance, setSelectedBalance] = useState(null)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [actionMessage, setActionMessage] = useState('')
  const [actionError, setActionError] = useState('')
  const [cancelling, setCancelling] = useState(false)
  const [completing, setCompleting] = useState(false)

  const loadBills = async () => {
    try {
      setLoading(true)
      setError('')

      const [ordersResponse, customersResponse] = await Promise.all([
        api.get('/orders'),
        api.get('/customers'),
      ])

      setOrders(Array.isArray(ordersResponse.data) ? ordersResponse.data : [])
      setCustomers(
        Array.isArray(customersResponse.data)
          ? customersResponse.data
          : []
      )
    } catch (err) {
      console.error('Failed to load bills:', err)
      setError('Unable to load bills. Please check the backend connection.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadBills()
  }, [])

  const customerMap = useMemo(() => {
    const map = {}
    customers.forEach((customer) => {
      map[customer.customerId] = customer
    })
    return map
  }, [customers])

  const getCustomer = (order) =>
    order.customer ||
    customerMap[order.customer?.customerId] ||
    customerMap[order.customerId] ||
    null

  const getCustomerName = (order) =>
    getCustomer(order)?.customerName || 'Customer'

  const getCustomerPhone = (order) =>
    getCustomer(order)?.phone || '—'

  const formatAmount = (amount) =>
    `₹${Number(amount || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })}`

  const formatWeight = (weight) =>
    `${Number(weight || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 3,
      maximumFractionDigits: 3,
    })} g`

  const formatDate = (value) => {
    if (!value) return '—'
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return '—'
    return date.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
  }

  const filteredOrders = useMemo(() => {
    const query = search.trim().toLowerCase()

    return [...orders]
      .sort(
        (a, b) =>
          new Date(b.orderDate || 0) -
          new Date(a.orderDate || 0)
      )
      .filter((order) => {
        const customer = getCustomer(order)
        const haystack = [
          order.billNumber,
          String(order.orderId || ''),
          customer?.customerName,
          customer?.phone,
          customer?.email,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()

        const matchesSearch = !query || haystack.includes(query)
        const matchesStatus =
          statusFilter === 'ALL' ||
          order.orderStatus === statusFilter

        return matchesSearch && matchesStatus
      })
  }, [orders, search, statusFilter, customers])

  const stats = useMemo(() => {
    const total = orders.length
    const completed = orders.filter(
      (order) => order.orderStatus === 'COMPLETED'
    ).length
    const draft = orders.filter(
      (order) => order.orderStatus === 'DRAFT'
    ).length
    const cancelled = orders.filter(
      (order) => order.orderStatus === 'CANCELLED'
    ).length

    return { total, completed, draft, cancelled }
  }, [orders])

  const openDetails = async (order) => {
    try {
      setDetailsLoading(true)
      setActionMessage('')
      setActionError('')

      const [orderResponse, paymentsResponse, balanceResponse, chargesResponse] =
        await Promise.all([
          api.get(`/orders/${order.orderId}`),
          api.get(`/payments/order/${order.orderId}`),
          api.get(`/payments/order/${order.orderId}/balance`),
          api.get(`/orders/${order.orderId}/charges`),
        ])

      const charges = Array.isArray(chargesResponse.data)
        ? chargesResponse.data
        : []

      const chargesByItem = charges.reduce((map, charge) => {
        const key =
          charge.orderItemId ??
          charge.orderItem?.orderItemId ??
          null

        if (key != null) {
          if (!map[key]) map[key] = []
          map[key].push(charge)
        }

        return map
      }, {})

      const orderItems = Array.isArray(orderResponse.data?.items)
        ? orderResponse.data.items
        : []

      const detailedOrder = {
        ...orderResponse.data,
        items: orderItems.map((item) => {
          const itemCharges = chargesByItem[item.orderItemId] || []

          return {
            ...item,
            additionalCharges:
              itemCharges.length > 0
                ? itemCharges
                : orderItems.length === 1
                  ? charges.filter(
                      (charge) =>
                        charge.orderItemId == null &&
                        charge.orderItem?.orderItemId == null
                    )
                  : [],
          }
        }),
      }

      setSelectedOrder(detailedOrder)
      setSelectedPayments(
        Array.isArray(paymentsResponse.data)
          ? paymentsResponse.data
          : []
      )
      setSelectedBalance(balanceResponse.data)
    } catch (err) {
      console.error('Failed to load bill details:', err)
      setActionError('Unable to load complete bill details.')
      setSelectedOrder(order)
      setSelectedPayments([])
      setSelectedBalance(null)
    } finally {
      setDetailsLoading(false)
    }
  }

  const closeDetails = () => {
    if (cancelling || completing) return
    setSelectedOrder(null)
    setSelectedPayments([])
    setSelectedBalance(null)
    setActionMessage('')
    setActionError('')
  }

  const handleComplete = async () => {
    if (!selectedOrder || completing) return

    const confirmed = window.confirm(
      `Complete bill ${selectedOrder.billNumber || `#${selectedOrder.orderId}`}?`
    )

    if (!confirmed) return

    try {
      setCompleting(true)
      setActionMessage('')
      setActionError('')

      const response = await api.put(
        `/orders/${selectedOrder.orderId}/complete`
      )

      const completedOrder = {
        ...selectedOrder,
        ...(response.data || {}),
        orderStatus: 'COMPLETED',
      }

      setSelectedOrder(completedOrder)
      setOrders((current) =>
        current.map((item) =>
          item.orderId === selectedOrder.orderId
            ? { ...item, orderStatus: 'COMPLETED' }
            : item
        )
      )
      setActionMessage('Bill completed successfully.')
    } catch (err) {
      console.error('Failed to complete bill:', err)
      setActionError(
        err.response?.data?.message ||
          'Unable to complete this bill. Please check the payment balance.'
      )
    } finally {
      setCompleting(false)
    }
  }

  const handleCancel = async () => {
    if (!selectedOrder || cancelling) return

    const confirmed = window.confirm(
      `Cancel bill ${selectedOrder.billNumber || `#${selectedOrder.orderId}`}?`
    )

    if (!confirmed) return

    try {
      setCancelling(true)
      setActionMessage('')
      setActionError('')

      const response = await api.put(
        `/orders/${selectedOrder.orderId}/cancel`
      )

      setSelectedOrder(response.data)
      setOrders((current) =>
        current.map((order) =>
          order.orderId === selectedOrder.orderId
            ? { ...order, orderStatus: 'CANCELLED' }
            : order
        )
      )

      setActionMessage('Bill cancelled successfully.')
    } catch (err) {
      console.error('Failed to cancel bill:', err)
      setActionError(
        err.response?.data?.message ||
          'Unable to cancel this bill.'
      )
    } finally {
      setCancelling(false)
    }
  }

  const printBill = () => {
    window.print()
  }

  const getPaidAmount = (order) => {
    if (
      selectedOrder &&
      order.orderId === selectedOrder.orderId &&
      selectedBalance
    ) {
      const total = Number(order.totalAmount || 0)
      const balance = Number(
        selectedBalance.balanceAmount ??
          selectedBalance.balance ??
          0
      )
      return Math.max(0, total - balance)
    }

    return 0
  }

  const paymentState = (order) => {
    if (order.orderStatus === 'CANCELLED') return 'CANCELLED'
    if (order.orderStatus === 'COMPLETED') return 'PAID'
    return 'PARTIAL / UNPAID'
  }

  return (
    <main className="main-content bills-page">
      <header className="page-header bills-page-header">
        <div>
          <button className="back-button" onClick={onBack}>
            ← Back to Dashboard
          </button>

          <p className="section-label">BILLS / ORDERS</p>
          <h1>All Bills</h1>
          <p className="page-description">
            Search, review and manage all jewellery bills.
          </p>
        </div>

        <div className="page-header-actions">
          <button
            className="secondary-button bills-refresh-button"
            onClick={loadBills}
            disabled={loading}
          >
            ↻ Refresh
          </button>

          <button
            className="add-customer-header-button"
            onClick={onNewBill}
          >
            ＋ New Bill
          </button>
        </div>
      </header>

      {actionError && !selectedOrder && (
        <div className="bills-alert bills-alert-error">
          {actionError}
        </div>
      )}

      {actionMessage && !selectedOrder && (
        <div className="bills-alert bills-alert-success">
          {actionMessage}
        </div>
      )}

      <section className="bills-stat-grid">
        <div className="bills-mini-stat">
          <span>Total Bills</span>
          <strong>{loading ? '...' : stats.total}</strong>
        </div>

        <div className="bills-mini-stat">
          <span>Completed</span>
          <strong>{loading ? '...' : stats.completed}</strong>
        </div>

        <div className="bills-mini-stat">
          <span>Draft</span>
          <strong>{loading ? '...' : stats.draft}</strong>
        </div>

        <div className="bills-mini-stat">
          <span>Cancelled</span>
          <strong>{loading ? '...' : stats.cancelled}</strong>
        </div>
      </section>

      <section className="bills-toolbar-card">
        <div className="bills-search">
          <span>⌕</span>
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search bill number, customer or phone..."
          />
          {search && (
            <button
              className="bills-clear-search"
              onClick={() => setSearch('')}
            >
              ×
            </button>
          )}
        </div>

        <div className="bills-filter-group">
          <label>Status</label>
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="ALL">All Status</option>
            <option value="DRAFT">Draft</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>

        <div className="bills-filter-group">
          <label>Payment</label>
          <select
            value={paymentFilter}
            onChange={(event) => setPaymentFilter(event.target.value)}
          >
            <option value="ALL">All Payments</option>
            <option value="PAID">Paid</option>
            <option value="UNPAID">Unpaid / Partial</option>
          </select>
        </div>
      </section>

      <section className="bills-table-card">
        <div className="bills-table-header">
          <div>
            <p className="section-label">BILL REGISTER</p>
            <h2>
              Bills
              <span className="customer-count">
                {filteredOrders.length}
              </span>
            </h2>
          </div>
        </div>

        {loading && (
          <div className="bills-empty-state">
            <div className="bills-empty-icon">▤</div>
            <h3>Loading bills...</h3>
            <p>Please wait while your bills are loaded.</p>
          </div>
        )}

        {!loading && error && (
          <div className="bills-empty-state">
            <div className="bills-empty-icon">!</div>
            <h3>Unable to load bills</h3>
            <p>{error}</p>
            <button
              className="empty-action"
              onClick={loadBills}
            >
              Try Again
            </button>
          </div>
        )}

        {!loading && !error && filteredOrders.length === 0 && (
          <div className="bills-empty-state">
            <div className="bills-empty-icon">▤</div>
            <h3>No bills found</h3>
            <p>
              {search || statusFilter !== 'ALL'
                ? 'Try changing your search or filters.'
                : 'Your created bills will appear here.'}
            </p>
            {!search && statusFilter === 'ALL' && (
              <button
                className="empty-action"
                onClick={onNewBill}
              >
                Create New Bill
              </button>
            )}
          </div>
        )}

        {!loading && !error && filteredOrders.length > 0 && (
          <div className="bills-table-wrapper">
            <table className="bills-table">
              <thead>
                <tr>
                  <th>Bill</th>
                  <th>Date</th>
                  <th>Customer</th>
                  <th>Gold Rate</th>
                  <th>Total Weight</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Payment</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {filteredOrders
                  .filter((order) => {
                    if (paymentFilter === 'ALL') return true
                    if (paymentFilter === 'PAID') {
                      return order.orderStatus === 'COMPLETED'
                    }
                    return order.orderStatus === 'DRAFT'
                  })
                  .map((order) => (
                    <tr key={order.orderId}>
                      <td>
                        <div className="bill-table-main">
                          <strong>
                            {order.billNumber ||
                              `Order #${order.orderId}`}
                          </strong>
                          <span>
                            ID #{order.orderId}
                          </span>
                        </div>
                      </td>

                      <td>{formatDate(order.orderDate)}</td>

                      <td>
                        <div className="bill-customer-cell">
                          <strong>
                            {getCustomerName(order)}
                          </strong>
                          <span>
                            {getCustomerPhone(order)}
                          </span>
                        </div>
                      </td>

                      <td>
                        {formatAmount(order.goldRate)}
                      </td>

                      <td>
                        {formatWeight(
                          order.totalWeight ??
                            order.totalNetWeight
                        )}
                      </td>

                      <td>
                        <strong className="bill-table-amount">
                          {formatAmount(order.totalAmount)}
                        </strong>
                      </td>

                      <td>
                        <span
                          className={`status-badge ${
                            order.orderStatus?.toLowerCase() || ''
                          }`}
                        >
                          {order.orderStatus || '—'}
                        </span>
                      </td>

                      <td>
                        <span
                          className={`bill-payment-state ${
                            order.orderStatus?.toLowerCase() || ''
                          }`}
                        >
                          {paymentState(order)}
                        </span>
                      </td>

                      <td>
                        <button
                          className="bill-view-button"
                          onClick={() => openDetails(order)}
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedOrder && (
        <div
          className="bill-details-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeDetails()
            }
          }}
        >
          <div className="bill-details-modal">
            <div className="bill-details-header">
              <div>
                <p className="section-label">BILL DETAILS</p>
                <h2>
                  {selectedOrder.billNumber ||
                    `Order #${selectedOrder.orderId}`}
                </h2>
              </div>

              <button
                className="close-form-button"
                onClick={closeDetails}
                disabled={cancelling || completing}
              >
                ×
              </button>
            </div>

            {detailsLoading ? (
              <div className="bill-details-loading">
                Loading bill details...
              </div>
            ) : (
              <>
                <div className="bill-details-actions">
                  <button
                    className="secondary-button"
                    onClick={printBill}
                  >
                    🖨 Print / Save PDF
                  </button>

                  {selectedOrder.orderStatus === 'DRAFT' && (
                    <button
                      className="delete-confirm-button"
                      onClick={handleCancel}
                      disabled={cancelling}
                    >
                      {cancelling
                        ? 'Cancelling...'
                        : 'Cancel Bill'}
                    </button>
                  )}
                </div>

                {actionError && (
                  <div className="bills-alert bills-alert-error">
                    {actionError}
                  </div>
                )}

                {actionMessage && (
                  <div className="bills-alert bills-alert-success">
                    {actionMessage}
                  </div>
                )}

                <div className="invoice-print-area">
                  <div className="invoice-shop-heading">
                    <h1><span className="invoice-brand-script">Siva</span><span className="invoice-brand-normal"> GOLD WORKS</span></h1>
                    <p>Jewellery Billing</p>
                    <p>Siri Gold Complex,Shop no-10,Governorpet,Vijayawada,Andhra Pradesh,520002</p>
                  </div>

                  <div className="invoice-meta-grid">
                    <div>
                      <span>Bill Number</span>
                      <strong>
                        {selectedOrder.billNumber ||
                          `Order #${selectedOrder.orderId}`}
                      </strong>
                    </div>

                    <div>
                      <span>Date</span>
                      <strong>
                        {formatDate(selectedOrder.orderDate)}
                      </strong>
                    </div>

                    <div>
                      <span>Status</span>
                      <strong>
                        {selectedOrder.orderStatus || '—'}
                      </strong>
                    </div>
                  </div>

                  <div className="invoice-customer-box">
                    <p className="invoice-section-title">
                      CUSTOMER DETAILS
                    </p>

                    <div className="invoice-customer-grid">
                      <div>
                        <span>Name</span>
                        <strong>
                          {getCustomerName(selectedOrder)}
                        </strong>
                      </div>

                      <div>
                        <span>Phone</span>
                        <strong>
                          {getCustomerPhone(selectedOrder)}
                        </strong>
                      </div>

                      <div>
                        <span>Address</span>
                        <strong>
                          {getCustomer(selectedOrder)?.address ||
                            '—'}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <div className="invoice-items-section">
                    <p className="invoice-section-title">
                      JEWELLERY DETAILS
                    </p>

                    {Array.isArray(selectedOrder.items) &&
                    selectedOrder.items.length > 0 ? (
                      <div className="invoice-items-table-wrapper">
                        <table className="invoice-items-table">
                          <thead>
                            <tr>
                              <th>Item</th>
                              <th>Purity</th>
                              <th>Gross</th>
                              <th>Stone</th>
                              <th>Net</th>
                              <th>Wastage</th>
                              <th>Total</th>
                              <th>Amount</th>
                              <th>Additional Charges</th>
                            </tr>
                          </thead>

                          <tbody>
                            {selectedOrder.items.map((item) => (
                              <tr key={item.orderItemId}>
                                <td>{item.itemName || '—'}</td>
                                <td>{item.purity || '—'}</td>
                                <td>{formatWeight(item.grossWeight)}</td>
                                <td>{formatWeight(item.stoneWeight)}</td>
                                <td>{formatWeight(item.netWeight)}</td>
                                <td>
                                  {formatWeight(item.wastageWeight)}
                                </td>
                                <td>
                                  {formatWeight(item.totalWeight)}
                                </td>
                                <td>
                                  {formatAmount(item.itemTotal)}
                                </td>
                                <td>
                                  {Array.isArray(item.additionalCharges) && item.additionalCharges.length > 0 ? (
                                    <div className="invoice-item-charges">
                                      {item.additionalCharges.map((charge, chargeIndex) => (
                                        <div key={charge.chargeId || chargeIndex}>
                                          <span>{charge.chargeName}</span>
                                          <strong>{formatAmount(charge.amount)}</strong>
                                        </div>
                                      ))}
                                    </div>
                                  ) : (
                                    <span className="invoice-no-charge">—</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="invoice-no-items">
                        Jewellery item details are not available.
                      </p>
                    )}
                  </div>

                  <div className="invoice-summary-grid">
                    <div className="invoice-summary-box">
                      <p className="invoice-section-title">
                        WEIGHT DETAILS
                      </p>

                      <div className="invoice-summary-row">
                        <span>Net Weight</span>
                        <strong>
                          {formatWeight(
                            selectedOrder.totalNetWeight
                          )}
                        </strong>
                      </div>

                      <div className="invoice-summary-row">
                        <span>Wastage Weight</span>
                        <strong>
                          {formatWeight(
                            selectedOrder.totalWastageWeight
                          )}
                        </strong>
                      </div>

                      <div className="invoice-summary-row">
                        <span>Total Weight</span>
                        <strong>
                          {formatWeight(
                            selectedOrder.totalWeight
                          )}
                        </strong>
                      </div>

                      <div className="invoice-summary-row">
                        <span>Old Metal</span>
                        <strong>
                          {formatWeight(
                            selectedOrder.oldGoldWeight
                          )}
                        </strong>
                      </div>

                      <div className="invoice-summary-row">
                        <span>Payable Weight</span>
                        <strong>
                          {formatWeight(
                            selectedOrder.payableWeight
                          )}
                        </strong>
                      </div>
                    </div>

                    <div className="invoice-summary-box">
                      <p className="invoice-section-title">
                        AMOUNT DETAILS
                      </p>

                      <div className="invoice-summary-row">
                        <span>Gold Rate</span>
                        <strong>
                          {formatAmount(selectedOrder.goldRate)}
                        </strong>
                      </div>

                      <div className="invoice-summary-row">
                        <span>Stone Total</span>
                        <strong>
                          {formatAmount(selectedOrder.stoneTotal)}
                        </strong>
                      </div>

                      <div className="invoice-summary-row">
                        <span>Additional Charges</span>
                        <strong>
                          {formatAmount(
                            Array.isArray(selectedOrder.items)
                              ? selectedOrder.items.reduce(
                                  (total, item) =>
                                    total +
                                    (Array.isArray(item.additionalCharges)
                                      ? item.additionalCharges.reduce(
                                          (sum, charge) => sum + Number(charge.amount || 0),
                                          0
                                        )
                                      : 0),
                                  0
                                )
                              : 0
                          )}
                        </strong>
                      </div>

                      <div className="invoice-summary-row invoice-total-row">
                        <span>Total Amount</span>
                        <strong>
                          {formatAmount(selectedOrder.totalAmount)}
                        </strong>
                      </div>

                      <div className="invoice-summary-row">
                        <span>Paid</span>
                        <strong>
                          {selectedBalance
                            ? formatAmount(
                                selectedBalance.paidAmount ??
                                  getPaidAmount(selectedOrder)
                              )
                            : formatAmount(
                                getPaidAmount(selectedOrder)
                              )}
                        </strong>
                      </div>

                      <div className="invoice-summary-row">
                        <span>Balance</span>
                        <strong>
                          {selectedBalance
                            ? formatAmount(
                                selectedBalance.balanceAmount ??
                                  selectedBalance.balance ??
                                  0
                              )
                            : '—'}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <div className="invoice-payment-section">
                    <p className="invoice-section-title">
                      PAYMENT HISTORY
                    </p>

                    {selectedPayments.length > 0 ? (
                      <div className="invoice-payment-table-wrapper">
                        <table className="invoice-payment-table">
                          <thead>
                            <tr>
                              <th>Date</th>~
                              <th>Method</th>
                              <th>Reference</th>
                              <th>Amount</th>
                            </tr>
                          </thead>

                          <tbody>
                            {selectedPayments.map((payment) => (
                              <tr key={payment.paymentId}>
                                <td>
                                  {formatDate(payment.paymentDate)}
                                </td>
                                <td>
                                  {payment.paymentMethod || '—'}
                                </td>
                                <td>
                                  {payment.referenceNumber || '—'}
                                </td>
                                <td>
                                  <strong>
                                    {formatAmount(payment.amount)}
                                  </strong>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="invoice-no-items">
                        No payments recorded for this bill.
                      </p>
                    )}
                  </div>

                  <div className="invoice-footer">
                    <strong>SIVA GOLD WORKS</strong>
                    <span>Thank you for your business.</span>
                    {/* <strong style={{ marginLeft: '35rem' }}>
                      Signature: _________________
                    </strong> */}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </main>
  )
}

export default Bills
