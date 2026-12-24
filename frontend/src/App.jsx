import { useEffect, useState } from 'react'
import api from './services/api'
import Customers from './Customers'
import NewBill from './NewBill'
import Bills from './Bills'
import Payments from './Payments'
import './App.css'

function App() {
  const [customerCount, setCustomerCount] = useState(0)
  const [loadingCustomers, setLoadingCustomers] = useState(true)
  const [customerError, setCustomerError] = useState('')

  const [orderCount, setOrderCount] = useState(0)
  const [loadingOrders, setLoadingOrders] = useState(true)
  const [orderError, setOrderError] = useState('')

  const [completedOrderCount, setCompletedOrderCount] = useState(0)
  const [totalSales, setTotalSales] = useState(0)

  const [activePage, setActivePage] = useState('dashboard')
  const [recentOrders, setRecentOrders] = useState([])

  useEffect(() => {
    fetchCustomerCount()
    fetchOrderData()
  }, [])

  const fetchCustomerCount = async () => {
    try {
      setLoadingCustomers(true)
      setCustomerError('')

      const response = await api.get('/customers')

      setCustomerCount(response.data.length)
    } catch (error) {
      console.error('Failed to fetch customers:', error)
      setCustomerError('Unable to load')
    } finally {
      setLoadingCustomers(false)
    }
  }

  const fetchOrderData = async () => {
    try {
      setLoadingOrders(true)
      setOrderError('')

      const response = await api.get('/orders')
      const orders = response.data

      // Total Bills
      setOrderCount(orders.length)

      // Completed Bills
      const completedOrders = orders.filter(
        (order) => order.orderStatus === 'COMPLETED'
      )

      setCompletedOrderCount(completedOrders.length)

      // Total Sales
      const sales = completedOrders.reduce(
        (total, order) => total + Number(order.totalAmount || 0),
        0
      )

      setTotalSales(sales)

      // Recent Bills - latest 5 orders
      const sortedOrders = [...orders].sort(
        (a, b) =>
          new Date(b.orderDate || 0) -
          new Date(a.orderDate || 0)
      )

      setRecentOrders(sortedOrders.slice(0, 5))
    } catch (error) {
      console.error('Failed to fetch orders:', error)
      setOrderError('Unable to load')
    } finally {
      setLoadingOrders(false)
    }
  }

  const formatAmount = (amount) => {
    return `₹${Number(amount || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })}`
  }

  const formatDate = (dateValue) => {
    if (!dateValue) {
      return '—'
    }

    const date = new Date(dateValue)

    if (Number.isNaN(date.getTime())) {
      return '—'
    }

    return date.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
  }

  const goToCustomers = () => {
    setActivePage('customers')
  }

  const goToNewBill = () => {
    setActivePage('newbill')
  }

  const goToDashboard = () => {
    setActivePage('dashboard')
  }

  const goToBills = () => {
    setActivePage('bills')
  }

  return (
    <div className="app">

      {/* =========================
          Sidebar
      ========================= */}
      <aside className="sidebar">

        {/* Brand */}
        <div className="brand">
          <div className="brand-icon">
            S
          </div>

          <div>
            <h2>Siva Gold</h2>
            <span>Jewellery Billing</span>
          </div>
        </div>

        {/* Navigation */}
        <nav className="sidebar-nav">

          {/* Dashboard */}
          <button
            className={`nav-item ${
              activePage === 'dashboard' ? 'active' : ''
            }`}
            onClick={goToDashboard}
          >
            <span>▦</span>
            Dashboard
          </button>

          {/* Customers */}
          <button
            className={`nav-item ${
              activePage === 'customers' ? 'active' : ''
            }`}
            onClick={goToCustomers}
          >
            <span>♙</span>
            Customers
          </button>

          {/* New Bill */}
          <button
            className={`nav-item ${
              activePage === 'newbill' ? 'active' : ''
            }`}
            onClick={goToNewBill}
          >
            <span>＋</span>
            New Bill
          </button>

          {/* Bills / Orders */}
          <button
            className={`nav-item ${
              activePage === 'bills' ? 'active' : ''
            }`}
            onClick={goToBills}
          >
            <span>▤</span>
            Bills / Orders
          </button>

          {/* Payments */}
          <button
            className={`nav-item ${
              activePage === 'payments' ? 'active' : ''
            }`}
            onClick={() => setActivePage('payments')}
          >
            <span>₹</span>
            Payments
          </button>

        </nav>

        {/* Sidebar Footer */}
        <div className="sidebar-footer">

          <div className="shop-status">
            <span className="status-dot"></span>
            System Online
          </div>

          <p>v1.0.0</p>

        </div>

      </aside>

      {/* =========================
          Customers Page
      ========================= */}
      {activePage === 'customers' && (
        <Customers
          onBack={goToDashboard}
        />
      )}

      {/* =========================
          New Bill Page
      ========================= */}
      {activePage === 'newbill' && (
        <NewBill
          onBack={goToDashboard}
        />
      )}

      {/* =========================
          Bills / Orders Page
      ========================= */}
      {activePage === 'bills' && (
        <Bills
          onBack={goToDashboard}
          onNewBill={goToNewBill}
        />
      )}

      {/* =========================
          Payments Page
      ========================= */}
      {activePage === 'payments' && (
        <Payments
          onBack={goToDashboard}
          onViewBills={goToBills}
        />
      )}

      {/* =========================
          Dashboard
      ========================= */}
      {activePage === 'dashboard' && (
        <main className="main-content">

          {/* =========================
              Dashboard Topbar
          ========================= */}
          <header className="topbar">

            <div>
              <p className="welcome-label">
                WELCOME BACK
              </p>

              <h1>
                Dashboard
              </h1>
            </div>

            <div className="topbar-actions">

              <div className="date-display">
                <span>
                  Today
                </span>

                <strong>
                  03 Sep 2026
                </strong>
              </div>

              <div className="profile">

                <div className="profile-avatar">
                  SG
                </div>

                <div>
                  <strong>
                    Admin
                  </strong>

                  <span>
                    Shop Manager
                  </span>
                </div>

              </div>

            </div>

          </header>

          {/* =========================
              Stats
          ========================= */}
          <section className="stats-grid">

            {/* Total Customers */}
            <div className="stat-card">

              <div className="stat-top">

                <span>
                  Total Customers
                </span>

                <div className="stat-icon">
                  ♙
                </div>

              </div>

              <h2>
                {loadingCustomers
                  ? '...'
                  : customerError
                    ? '—'
                    : customerCount}
              </h2>

              <p>
                {customerError || 'Registered customers'}
              </p>

            </div>

            {/* Total Bills */}
            <div className="stat-card">

              <div className="stat-top">

                <span>
                  Total Bills
                </span>

                <div className="stat-icon">
                  ▤
                </div>

              </div>

              <h2>
                {loadingOrders
                  ? '...'
                  : orderError
                    ? '—'
                    : orderCount}
              </h2>

              <p>
                {orderError || 'All generated bills'}
              </p>

            </div>

            {/* Completed Bills */}
            <div className="stat-card">

              <div className="stat-top">

                <span>
                  Completed Bills
                </span>

                <div className="stat-icon">
                  ✓
                </div>

              </div>

              <h2>
                {loadingOrders
                  ? '...'
                  : orderError
                    ? '—'
                    : completedOrderCount}
              </h2>

              <p>
                {orderError || 'Successfully completed'}
              </p>

            </div>

            {/* Total Sales */}
            <div className="stat-card">

              <div className="stat-top">

                <span>
                  Total Sales
                </span>

                <div className="stat-icon">
                  ₹
                </div>

              </div>

              <h2>
                {loadingOrders
                  ? '...'
                  : orderError
                    ? '—'
                    : formatAmount(totalSales)}
              </h2>

              <p>
                {orderError || 'Total completed sales'}
              </p>

            </div>

          </section>

          {/* =========================
              Quick Access
          ========================= */}
          <section className="section">

            <div className="section-header">

              <div>

                <p className="section-label">
                  QUICK ACCESS
                </p>

                <h2>
                  What would you like to do?
                </h2>

              </div>

            </div>

            <div className="quick-actions">

              {/* Create New Bill */}
              <button
                className="action-card primary-action"
                onClick={goToNewBill}
              >

                <div className="action-icon">
                  ＋
                </div>

                <div>
                  <h3>
                    Create New Bill
                  </h3>

                  <p>
                    Start a new jewellery bill
                  </p>
                </div>

                <span className="arrow">
                  →
                </span>

              </button>

              {/* Add Customer */}
              <button
                className="action-card"
                onClick={goToCustomers}
              >

                <div className="action-icon">
                  ♙
                </div>

                <div>
                  <h3>
                    Add Customer
                  </h3>

                  <p>
                    Register a new customer
                  </p>
                </div>

                <span className="arrow">
                  →
                </span>

              </button>

              {/* View Bills */}
              <button
                className="action-card"
                onClick={goToBills}
              >

                <div className="action-icon">
                  ▤
                </div>

                <div>
                  <h3>
                    View Bills
                  </h3>

                  <p>
                    Search previous bills
                  </p>
                </div>

                <span className="arrow">
                  →
                </span>

              </button>

            </div>

          </section>

          {/* =========================
              Recent Bills
          ========================= */}
          <section className="section recent-section">

            <div className="section-header">

              <div>

                <p className="section-label">
                  RECENT ACTIVITY
                </p>

                <h2>
                  Recent Bills
                </h2>

              </div>

              <button
                className="view-all"
                onClick={goToBills}
              >
                View all →
              </button>

            </div>

            {/* Loading */}
            {loadingOrders && (
              <div className="empty-state">

                <div className="empty-icon">
                  ▤
                </div>

                <h3>
                  Loading bills...
                </h3>

                <p>
                  Please wait while recent bills are loaded.
                </p>

              </div>
            )}

            {/* Error */}
            {!loadingOrders && orderError && (
              <div className="empty-state">

                <div className="empty-icon">
                  !
                </div>

                <h3>
                  Unable to load bills
                </h3>

                <p>
                  Please check the backend connection.
                </p>

              </div>
            )}

            {/* No Orders */}
            {!loadingOrders &&
              !orderError &&
              recentOrders.length === 0 && (
                <div className="empty-state">

                  <div className="empty-icon">
                    ▤
                  </div>

                  <h3>
                    No bills yet
                  </h3>

                  <p>
                    Your recently created bills will appear here.
                  </p>

                  <button
                    className="empty-action"
                    onClick={goToNewBill}
                  >
                    Create your first bill
                  </button>

                </div>
              )}

            {/* Recent Orders */}
            {!loadingOrders &&
              !orderError &&
              recentOrders.length > 0 && (

                <div className="recent-bills-list">

                  {recentOrders.map((order) => (

                    <div
                      className="recent-bill-row"
                      key={order.orderId}
                    >

                      {/* Bill */}
                      <div className="bill-main">

                        <div className="bill-icon">
                          ▤
                        </div>

                        <div>

                          <strong>
                            {order.billNumber ||
                              `Order #${order.orderId}`}
                          </strong>

                          <span>
                            {order.customer?.customerName ||
                              'Customer'}
                          </span>

                        </div>

                      </div>

                      {/* Date */}
                      <div className="bill-date">
                        {formatDate(order.orderDate)}
                      </div>

                      {/* Status */}
                      <div className="bill-status">

                        <span
                          className={`status-badge ${
                            order.orderStatus?.toLowerCase() || ''
                          }`}
                        >
                          {order.orderStatus || '—'}
                        </span>

                      </div>

                      {/* Amount */}
                      <div className="bill-amount">
                        {formatAmount(order.totalAmount)}
                      </div>

                    </div>

                  ))}

                </div>
              )}

          </section>

        </main>
      )}

    </div>
  )
}

export default App