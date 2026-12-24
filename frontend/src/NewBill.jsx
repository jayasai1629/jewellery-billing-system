import { useEffect, useMemo, useState } from 'react'
import api from './services/api'

const createEmptyItem = () => ({
  itemName: '',
  purity: '22K',
  grossWeight: '',
  stoneWeight: '0',
  wastagePercent: '0',
  stoneCost: '0',
  additionalCharges: [],
})

const getToday = () => {
  const date = new Date()

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

const generateBillNumber = () => {
  const now = new Date()

  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  const random = Math.floor(1000 + Math.random() * 9000)

  return `SG-${year}${month}${day}-${random}`
}

function NewBill({ onBack }) {
  const [customers, setCustomers] = useState([])
  const [loadingCustomers, setLoadingCustomers] = useState(true)
  const [customerSearch, setCustomerSearch] = useState('')
  const [customerPickerOpen, setCustomerPickerOpen] = useState(false)
  const [selectedCustomer, setSelectedCustomer] = useState(null)

  const [showAddCustomer, setShowAddCustomer] = useState(false)
  const [newCustomer, setNewCustomer] = useState({
    customerName: '',
    phone: '',
    email: '',
    address: '',
  })
  const [savingCustomer, setSavingCustomer] = useState(false)

  const [showPreview, setShowPreview] = useState(false)

  const [billNumber, setBillNumber] = useState(generateBillNumber())
  const [billDate, setBillDate] = useState(getToday())
  const [goldRate, setGoldRate] = useState('')

  const [items, setItems] = useState([
    createEmptyItem(),
  ])

  const [oldGoldWeight, setOldGoldWeight] = useState('0')

  const [savingBill, setSavingBill] = useState(false)
  const [savedOrder, setSavedOrder] = useState(null)

  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('CASH')
  const [referenceNumber, setReferenceNumber] = useState('')
  const [paymentNotes, setPaymentNotes] = useState('')

  const [savingPayment, setSavingPayment] = useState(false)

  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  // =========================================================
  // LOAD CUSTOMERS
  // =========================================================

  useEffect(() => {
    fetchCustomers()
  }, [])

  const fetchCustomers = async () => {
    try {
      setLoadingCustomers(true)
      setError('')

      const response = await api.get('/customers')

      setCustomers(response.data)
    } catch (err) {
      console.error('Failed to fetch customers:', err)
      setError('Unable to load customers')
    } finally {
      setLoadingCustomers(false)
    }
  }

  // =========================================================
  // CUSTOMER SEARCH
  // =========================================================

  const filteredCustomers = useMemo(() => {
    const search = customerSearch.trim().toLowerCase()

    if (!search) {
      return customers.slice(0, 8)
    }

    return customers
      .filter(
        (customer) =>
          customer.customerName
            ?.toLowerCase()
            .includes(search) ||
          customer.phone
            ?.toLowerCase()
            .includes(search) ||
          customer.email
            ?.toLowerCase()
            .includes(search)
      )
      .slice(0, 8)
  }, [customers, customerSearch])

  // =========================================================
  // SELECT CUSTOMER
  // =========================================================

  const handleSelectCustomer = (customer) => {
    setSelectedCustomer(customer)
    setCustomerSearch('')
    setCustomerPickerOpen(false)
    setError('')
  }

  const clearSelectedCustomer = () => {
    setSelectedCustomer(null)
    setCustomerSearch('')
    setCustomerPickerOpen(false)
  }

  // =========================================================
  // ADD CUSTOMER FROM BILL
  // =========================================================

  const handleNewCustomerChange = (field, value) => {
    setNewCustomer((previous) => ({
      ...previous,
      [field]: value,
    }))
  }

  const handleAddCustomer = async () => {
    setError('')
    setMessage('')

    const name = newCustomer.customerName.trim()
    const phone = newCustomer.phone.trim()

    if (!name) {
      setError('Customer name is required')
      return
    }

    if (!phone) {
      setError('Customer phone is required')
      return
    }

    if (!/^[0-9]{10,15}$/.test(phone)) {
      setError('Customer phone must contain 10 to 15 digits')
      return
    }

    try {
      setSavingCustomer(true)

      const response = await api.post('/customers', {
        customerName: name,
        phone,
        email: newCustomer.email.trim() || null,
        address: newCustomer.address.trim() || null,
      })

      const createdCustomer = response.data

      setCustomers((previous) => [
        createdCustomer,
        ...previous.filter(
          (customer) =>
            customer.customerId !== createdCustomer.customerId
        ),
      ])

      setSelectedCustomer(createdCustomer)
      setCustomerSearch('')
      setShowAddCustomer(false)

      setNewCustomer({
        customerName: '',
        phone: '',
        email: '',
        address: '',
      })

      setMessage(
        `${createdCustomer.customerName} added and selected for this bill`
      )
    } catch (err) {
      console.error('Failed to add customer:', err)

      const backendMessage =
        err.response?.data?.message ||
        'Unable to add customer'

      setError(backendMessage)
    } finally {
      setSavingCustomer(false)
    }
  }

  const openAddCustomer = () => {
    setError('')
    setMessage('')
    setCustomerPickerOpen(false)
    setCustomerSearch('')
    setShowAddCustomer(true)
  }

  const closeAddCustomer = () => {
    if (savingCustomer) {
      return
    }

    setShowAddCustomer(false)
    setCustomerPickerOpen(false)
    setCustomerSearch('')
    setNewCustomer({
      customerName: '',
      phone: '',
      email: '',
      address: '',
    })
  }

  const addCharge = (itemIndex) => {
    setItems((previousItems) =>
      previousItems.map((item, index) =>
        index === itemIndex
          ? {
              ...item,
              additionalCharges: [
                ...(item.additionalCharges || []),
                { chargeName: '', amount: '0' },
              ],
            }
          : item
      )
    )
  }

  const updateCharge = (itemIndex, chargeIndex, field, value) => {
    setItems((previousItems) =>
      previousItems.map((item, index) =>
        index === itemIndex
          ? {
              ...item,
              additionalCharges: (item.additionalCharges || []).map(
                (charge, index2) =>
                  index2 === chargeIndex
                    ? { ...charge, [field]: value }
                    : charge
              ),
            }
          : item
      )
    )
  }

  const removeCharge = (itemIndex, chargeIndex) => {
    setItems((previousItems) =>
      previousItems.map((item, index) =>
        index === itemIndex
          ? {
              ...item,
              additionalCharges: (item.additionalCharges || []).filter(
                (_, index2) => index2 !== chargeIndex
              ),
            }
          : item
      )
    )
  }

  const getAdditionalChargeTotal = (item) =>
    (item.additionalCharges || []).reduce(
      (total, charge) => total + Math.max(Number(charge.amount || 0), 0),
      0
    )

  // =========================================================
  // ITEM INPUT
  // =========================================================

  const handleItemChange = (index, field, value) => {
    setItems((previousItems) =>
      previousItems.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              [field]: value,
            }
          : item
      )
    )
  }

  // =========================================================
  // ADD ITEM
  // =========================================================

  const addItem = () => {
    setItems((previousItems) => [
      ...previousItems,
      createEmptyItem(),
    ])
  }

  // =========================================================
  // REMOVE ITEM
  // =========================================================

  const removeItem = (index) => {
    if (items.length === 1) {
      return
    }

    setItems((previousItems) =>
      previousItems.filter(
        (_, itemIndex) => itemIndex !== index
      )
    )
  }

  // =========================================================
  // ITEM CALCULATIONS
  // =========================================================

  const calculateItem = (item) => {
    const gross = Number(item.grossWeight || 0)
    const stone = Number(item.stoneWeight || 0)
    const wastagePercent = Number(item.wastagePercent || 0)
    const stoneCost = Number(item.stoneCost || 0)
    const rate = Number(goldRate || 0)

    const net = Math.max(gross - stone, 0)

    const wastageWeight =
      (net * wastagePercent) / 100

    const totalWeight =
      net + wastageWeight

    const goldAmount =
      totalWeight * rate

    const additionalCharges =
      getAdditionalChargeTotal(item)

    const itemTotal =
      goldAmount + stoneCost + additionalCharges

    return {
      net,
      wastageWeight,
      totalWeight,
      stoneCost,
      additionalCharges,
      goldAmount,
      itemTotal,
    }
  }

  const calculatedItems = items.map(calculateItem)

  // =========================================================
  // BILL TOTALS
  // =========================================================

  const totals = useMemo(() => {
    const totalNetWeight = calculatedItems.reduce(
      (total, item) => total + item.net,
      0
    )

    const totalWastageWeight = calculatedItems.reduce(
      (total, item) => total + item.wastageWeight,
      0
    )

    const totalWeight = calculatedItems.reduce(
      (total, item) => total + item.totalWeight,
      0
    )

    const stoneTotal = calculatedItems.reduce(
      (total, item) => total + item.stoneCost,
      0
    )
    const additionalChargesTotal = calculatedItems.reduce(
      (total, item) => total + item.additionalCharges,
      0
    )

    const oldGold = Number(oldGoldWeight || 0)

    const payableWeight = Math.max(
      totalWeight - oldGold,
      0
    )

    const finalGoldAmount =
      payableWeight * Number(goldRate || 0)

    const totalAmount =
      finalGoldAmount + stoneTotal + additionalChargesTotal

    return {
      totalNetWeight,
      totalWastageWeight,
      totalWeight,
      oldGold,
      payableWeight,
      stoneTotal,
      additionalChargesTotal,
      finalGoldAmount,
      totalAmount,
    }
  }, [calculatedItems, oldGoldWeight, goldRate])

  // =========================================================
  // FORMATTERS
  // =========================================================

  const formatWeight = (value) => {
    return Number(value || 0).toFixed(3)
  }

  const formatAmount = (value) => {
    return `₹${Number(value || 0).toLocaleString(
      'en-IN',
      {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }
    )}`
  }

  // =========================================================
  // VALIDATION
  // =========================================================

  const validateBill = () => {
    if (!selectedCustomer) {
      return 'Please select a customer'
    }

    if (!billNumber.trim()) {
      return 'Bill number is required'
    }

    if (!billDate) {
      return 'Bill date is required'
    }

    if (
      !goldRate ||
      Number(goldRate) <= 0
    ) {
      return 'Gold rate must be greater than zero'
    }

    if (!items.length) {
      return 'At least one jewellery item is required'
    }

    for (let index = 0; index < items.length; index += 1) {
      const item = items[index]

      if (!item.itemName.trim()) {
        return `Item ${index + 1}: Item name is required`
      }

      if (!item.purity.trim()) {
        return `Item ${index + 1}: Purity is required`
      }

      if (
        !item.grossWeight ||
        Number(item.grossWeight) <= 0
      ) {
        return `Item ${index + 1}: Gross weight must be greater than zero`
      }

      if (
        Number(item.stoneWeight || 0) < 0
      ) {
        return `Item ${index + 1}: Stone weight cannot be negative`
      }

      if (
        Number(item.stoneWeight || 0) >
        Number(item.grossWeight || 0)
      ) {
        return `Item ${index + 1}: Stone weight cannot be greater than gross weight`
      }

      if (
        Number(item.wastagePercent || 0) < 0 ||
        Number(item.wastagePercent || 0) > 100
      ) {
        return `Item ${index + 1}: Wastage must be between 0 and 100`
      }

      if (
        Number(item.stoneCost || 0) < 0
      ) {
        return `Item ${index + 1}: Stone cost cannot be negative`
      }

      for (let chargeIndex = 0; chargeIndex < (item.additionalCharges || []).length; chargeIndex += 1) {
        const charge = item.additionalCharges[chargeIndex]
        if (!charge.chargeName?.trim()) {
          return `Item ${index + 1}: Charge ${chargeIndex + 1} name is required`
        }
        if (Number(charge.amount || 0) <= 0) {
          return `Item ${index + 1}: Charge ${chargeIndex + 1} amount must be greater than zero`
        }
      }
    }

    if (
      Number(oldGoldWeight || 0) < 0
    ) {
      return 'Old Metal weight cannot be negative'
    }

    if (
      Number(oldGoldWeight || 0) >
      totals.totalWeight
    ) {
      return 'Old Metal weight cannot be greater than total weight'
    }

    return ''
  }

  // =========================================================
  // SAVE BILL
  // =========================================================

  const handleSaveBill = async () => {
    setError('')
    setMessage('')

    const validationError = validateBill()

    if (validationError) {
      setError(validationError)
      return
    }

    try {
      setSavingBill(true)

      const orderItems = items.map((item) => ({
        itemName: item.itemName.trim(),
        purity: item.purity.trim(),
        grossWeight: Number(
          item.grossWeight
        ).toFixed(3),
        stoneWeight: Number(
          item.stoneWeight || 0
        ).toFixed(3),
        wastagePercent: Number(
          item.wastagePercent || 0
        ),
        stoneCost: Number(
          item.stoneCost || 0
        ).toFixed(2),
        additionalCharges: (item.additionalCharges || []).map(
          (charge) => ({
            chargeName: charge.chargeName.trim(),
            amount: Number(charge.amount || 0).toFixed(2),
          })
        ),
      }))

      const requestBody = {
        order: {
          billNumber: billNumber.trim(),
          customer: {
            customerId:
              selectedCustomer.customerId,
          },
          orderDate: `${billDate}T00:00:00`,
          goldRate: Number(goldRate),
        },
        items: orderItems,
        oldGoldWeight: Number(
          oldGoldWeight || 0
        ).toFixed(3),
      }

      const response = await api.post(
        '/orders',
        requestBody
      )

      setSavedOrder({
        ...response.data,
        balanceAmount: Number(
          response.data.totalAmount || 0
        ),
      })

      setMessage(
        `Bill ${response.data.billNumber || `#${response.data.orderId}`} saved successfully`
      )
    } catch (err) {
      console.error(
        'Failed to save bill:',
        err
      )

      const backendMessage =
        err.response?.data?.message ||
        'Unable to save bill'

      setError(backendMessage)
    } finally {
      setSavingBill(false)
    }
  }

  // =========================================================
  // PAYMENT
  // =========================================================

  const paymentBalance = savedOrder
    ? Number(
        savedOrder.balanceAmount ??
        savedOrder.totalAmount ??
        0
      )
    : totals.totalAmount

  const handleFullPayment = () => {
    setPaymentAmount(
      paymentBalance.toFixed(2)
    )
  }

  const handlePayment = async () => {
    setError('')
    setMessage('')

    if (!savedOrder?.orderId) {
      setError(
        'Please save the bill before recording payment'
      )
      return
    }

    const amount = Number(paymentAmount)

    if (!amount || amount <= 0) {
      setError(
        'Payment amount must be greater than zero'
      )
      return
    }

    if (amount > paymentBalance) {
      setError(
        'Payment amount cannot be greater than the balance'
      )
      return
    }

    if (!paymentMethod) {
      setError(
        'Payment method is required'
      )
      return
    }

    try {
      setSavingPayment(true)

      const paymentData = {
        amount,
        paymentMethod,
        referenceNumber:
          referenceNumber.trim() || null,
        notes:
          paymentNotes.trim() || null,
      }

      const response = await api.post(
        `/payments?orderId=${savedOrder.orderId}`,
        paymentData
      )

      const result = response.data

      setMessage(
        result.balanceAmount === 0
          ? 'Payment completed. Bill is fully paid.'
          : 'Payment recorded successfully.'
      )

      setPaymentAmount('')

      setSavedOrder((previous) => ({
        ...previous,
        balanceAmount: Number(
          result.balanceAmount ?? 0
        ),
        orderStatus:
          result.orderStatus ||
          previous.orderStatus,
      }))
    } catch (err) {
      console.error(
        'Failed to record payment:',
        err
      )

      const backendMessage =
        err.response?.data?.message ||
        'Unable to record payment'

      setError(backendMessage)
    } finally {
      setSavingPayment(false)
    }
  }

  // =========================================================
  // RESET BILL
  // =========================================================

  const handleNewBill = () => {
    setSelectedCustomer(null)
    setCustomerSearch('')
    setCustomerPickerOpen(false)
    setBillNumber(generateBillNumber())
    setBillDate(getToday())
    setGoldRate('')
    setItems([createEmptyItem()])
    setOldGoldWeight('0')

    setSavedOrder(null)
    setShowPreview(false)
    setShowAddCustomer(false)

    setPaymentAmount('')
    setPaymentMethod('CASH')
    setReferenceNumber('')
    setPaymentNotes('')

    setError('')
    setMessage('')

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    })
  }

  // =========================================================
  // RENDER
  // =========================================================

  return (
    <main className="main-content new-bill-page">

      {/* =====================================================
          HEADER
      ====================================================== */}

      <div className="page-header">

        <div>
          <p className="section-label">
            BILLING
          </p>

          <h1>New Bill</h1>

          <p className="page-description">
            Create a new jewellery bill
          </p>
        </div>

        <div className="page-header-actions">

          <button
            type="button"
            className="secondary-button"
            onClick={onBack}
          >
            ← Dashboard
          </button>

        </div>

      </div>


      {/* =====================================================
          MESSAGES
      ====================================================== */}

      {message && (
        <div className="success-message">
          ✓ {message}
        </div>
      )}

      {error && (
        <div className="error-message">
          {error}
        </div>
      )}


      {/* =====================================================
          CUSTOMER + BILL DETAILS
      ====================================================== */}

      <section className="new-bill-card">

        <div className="bill-card-header">
          <div>
            <p className="section-label">
              BILL DETAILS
            </p>

            <h2>
              Customer & Bill Information
            </h2>
          </div>
        </div>


        <div className="new-bill-grid">

          {/* Customer */}

          <div className="bill-field bill-field-wide">

            <div className="customer-field-label-row">
              <label>
                Customer *
              </label>

              <button
                type="button"
                className="add-customer-inline-button"
                onClick={openAddCustomer}
              >
                + Add Customer
              </button>
            </div>

            {selectedCustomer ? (

              <div className="selected-customer">

                <div className="selected-customer-avatar">
                  {selectedCustomer.customerName
                    ?.charAt(0)
                    ?.toUpperCase()}
                </div>

                <div className="selected-customer-info">
                  <strong>
                    {selectedCustomer.customerName}
                  </strong>

                  <span>
                    {selectedCustomer.phone}
                  </span>
                </div>

                <button
                  type="button"
                  className="remove-customer-button"
                  onClick={clearSelectedCustomer}
                >
                  Change
                </button>

              </div>

            ) : (

              <div className="customer-picker">

                <input
                  type="text"
                  value={customerSearch}
                  onFocus={() => {
                    if (!showAddCustomer) {
                      setCustomerPickerOpen(true)
                    }
                  }}
                  onChange={(event) => {
                    setCustomerSearch(event.target.value)
                    setCustomerPickerOpen(true)
                  }}
                  placeholder="Search by name or phone..."
                />

                {!showAddCustomer &&
                  customerPickerOpen &&
                  !loadingCustomers &&
                  filteredCustomers.length > 0 && (

                    <div className="customer-dropdown">

                      {filteredCustomers.map(
                        (customer) => (

                          <button
                            type="button"
                            key={customer.customerId}
                            className="customer-option"
                            onClick={() =>
                              handleSelectCustomer(
                                customer
                              )
                            }
                          >

                            <div className="customer-option-avatar">
                              {customer.customerName
                                ?.charAt(0)
                                ?.toUpperCase()}
                            </div>

                            <div>
                              <strong>
                                {customer.customerName}
                              </strong>

                              <span>
                                {customer.phone}
                              </span>
                            </div>

                          </button>

                        )
                      )}

                    </div>

                  )}

                {!showAddCustomer &&
                  customerPickerOpen &&
                  !loadingCustomers &&
                  customerSearch &&
                  filteredCustomers.length === 0 && (

                    <div className="customer-dropdown-empty">
                      No customers found
                    </div>

                  )}

              </div>

            )}

          </div>


          {/* Add Customer */}

          {showAddCustomer && (
            <div className="add-customer-panel">

              <div className="add-customer-panel-header">
                <div>
                  <p className="section-label">
                    NEW CUSTOMER
                  </p>
                  <h3>
                    Add Customer
                  </h3>
                </div>

                <button
                  type="button"
                  className="close-inline-button"
                  onClick={closeAddCustomer}
                  disabled={savingCustomer}
                >
                  ×
                </button>
              </div>

              <div className="add-customer-grid">

                <div className="bill-field">
                  <label>
                    Customer Name *
                  </label>
                  <input
                    type="text"
                    value={newCustomer.customerName}
                    onChange={(event) =>
                      handleNewCustomerChange(
                        'customerName',
                        event.target.value
                      )
                    }
                    placeholder="Enter customer name"
                    maxLength={100}
                  />
                </div>

                <div className="bill-field">
                  <label>
                    Phone *
                  </label>
                  <input
                    type="tel"
                    value={newCustomer.phone}
                    onChange={(event) =>
                      handleNewCustomerChange(
                        'phone',
                        event.target.value.replace(/\D/g, '')
                      )
                    }
                    placeholder="10 digit mobile number"
                    maxLength={15}
                    inputMode="numeric"
                  />
                </div>

                <div className="bill-field">
                  <label>
                    Email
                  </label>
                  <input
                    type="email"
                    value={newCustomer.email}
                    onChange={(event) =>
                      handleNewCustomerChange(
                        'email',
                        event.target.value
                      )
                    }
                    placeholder="Optional email"
                    maxLength={100}
                  />
                </div>

                <div className="bill-field">
                  <label>
                    Address
                  </label>
                  <input
                    type="text"
                    value={newCustomer.address}
                    onChange={(event) =>
                      handleNewCustomerChange(
                        'address',
                        event.target.value
                      )
                    }
                    placeholder="Optional address"
                    maxLength={255}
                  />
                </div>

              </div>

              <div className="add-customer-panel-actions">

                <button
                  type="button"
                  className="secondary-button"
                  onClick={closeAddCustomer}
                  disabled={savingCustomer}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className="save-inline-customer-button"
                  onClick={handleAddCustomer}
                  disabled={savingCustomer}
                >
                  {savingCustomer
                    ? 'Adding...'
                    : 'Add Customer'}
                </button>

              </div>

            </div>
          )}

          {/* Bill Number */}

          <div className="bill-field">

            <label>
              Bill Number
            </label>

            <input
              type="text"
              value={billNumber}
              onChange={(event) =>
                setBillNumber(
                  event.target.value
                )
              }
              maxLength={30}
            />

          </div>


          {/* Bill Date */}

          <div className="bill-field">

            <label>
              Bill Date
            </label>

            <input
              type="date"
              value={billDate}
              onChange={(event) =>
                setBillDate(
                  event.target.value
                )
              }
            />

          </div>


          {/* Gold Rate */}

          <div className="bill-field">

            <label>
              Rate / gram *
            </label>

            <div className="input-with-prefix">

              <span>
                ₹
              </span>

              <input
                type="number"
                value={goldRate}
                onChange={(event) =>
                  setGoldRate(
                    event.target.value
                  )
                }
                placeholder="7000"
                min="0"
                step="0.01"
              />

            </div>

          </div>

        </div>

      </section>


      {/* =====================================================
          JEWELLERY ITEMS
      ====================================================== */}

      <section className="new-bill-card">

        <div className="bill-card-header">

          <div>
            <p className="section-label">
              JEWELLERY ITEMS
            </p>

            <h2>
              Items
            </h2>
          </div>

          <button
            type="button"
            className="add-item-button"
            onClick={addItem}
          >
            + Add Item
          </button>

        </div>


        <div className="items-table-wrapper">

          <table className="bill-items-table">

            <thead>
              <tr>
                <th>#</th>
                <th>Item Name</th>
                <th>Purity</th>
                <th>Gross Wt.</th>
                <th>Stone Wt.</th>
                <th>Net Wt.</th>
                <th>Wastage %</th>
                <th>Wastage Wt.</th>
                <th>Total Wt.</th>
                <th>Stone Cost</th>
                <th>Extra Charges</th>
                <th>Item Total</th>
                <th></th>
              </tr>
            </thead>

            <tbody>

              {items.map((item, index) => {

                const calculated =
                  calculatedItems[index]

                return (

                  <tr key={index}>

                    <td>
                      <span className="item-number">
                        {index + 1}
                      </span>
                    </td>

                    <td>
                      <input
                        className="item-input item-name-input"
                        type="text"
                        value={item.itemName}
                        onChange={(event) =>
                          handleItemChange(
                            index,
                            'itemName',
                            event.target.value
                          )
                        }
                        placeholder="Ring"
                        maxLength={150}
                      />
                    </td>

                    <td>
                      <select
                        className="item-input"
                        value={item.purity}
                        onChange={(event) =>
                          handleItemChange(
                            index,
                            'purity',
                            event.target.value
                          )
                        }
                      >
                        <option value="24K">
                          24K
                        </option>

                        <option value="22K">
                          22K
                        </option>

                        <option value="20K">
                          20K
                        </option>

                        <option value="18K">
                          18K
                        </option>

                        <option value="14K">
                          14K
                        </option>
                      </select>
                    </td>

                    <td>
                      <input
                        className="item-input weight-input"
                        type="number"
                        value={item.grossWeight}
                        onChange={(event) =>
                          handleItemChange(
                            index,
                            'grossWeight',
                            event.target.value
                          )
                        }
                        placeholder="0.000"
                        min="0"
                        step="0.001"
                      />
                    </td>

                    <td>
                      <input
                        className="item-input weight-input"
                        type="number"
                        value={item.stoneWeight}
                        onChange={(event) =>
                          handleItemChange(
                            index,
                            'stoneWeight',
                            event.target.value
                          )
                        }
                        min="0"
                        step="0.001"
                      />
                    </td>

                    <td>
                      <span className="calculated-value">
                        {formatWeight(
                          calculated.net
                        )}
                      </span>
                    </td>

                    <td>
                      <div className="percentage-input">
                        <input
                          className="item-input"
                          type="number"
                          value={item.wastagePercent}
                          onChange={(event) =>
                            handleItemChange(
                              index,
                              'wastagePercent',
                              event.target.value
                            )
                          }
                          min="0"
                          max="100"
                          step="0.01"
                        />

                        <span>%</span>
                      </div>
                    </td>

                    <td>
                      <span className="calculated-value">
                        {formatWeight(
                          calculated.wastageWeight
                        )}
                      </span>
                    </td>

                    <td>
                      <span className="calculated-value calculated-strong">
                        {formatWeight(
                          calculated.totalWeight
                        )}
                      </span>
                    </td>

                    <td>
                      <input
                        className="item-input money-input"
                        type="number"
                        value={item.stoneCost}
                        onChange={(event) =>
                          handleItemChange(
                            index,
                            'stoneCost',
                            event.target.value
                          )
                        }
                        min="0"
                        step="0.01"
                      />
                    </td>

                    <td>
                      <div className="item-charges-cell">
                        {(item.additionalCharges || []).map((charge, chargeIndex) => (
                          <div className="item-charge-row" key={chargeIndex}>
                            <input
                              className="item-input charge-name-input"
                              type="text"
                              value={charge.chargeName}
                              onChange={(event) =>
                                updateCharge(index, chargeIndex, 'chargeName', event.target.value)
                              }
                              placeholder="Making Charges"
                              maxLength={100}
                            />
                            <input
                              className="item-input money-input charge-amount-input"
                              type="number"
                              value={charge.amount}
                              onChange={(event) =>
                                updateCharge(index, chargeIndex, 'amount', event.target.value)
                              }
                              min="0"
                              step="0.01"
                            />
                            <button
                              type="button"
                              className="remove-charge-button"
                              onClick={() => removeCharge(index, chargeIndex)}
                              title="Remove charge"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                        <button
                          type="button"
                          className="add-charge-button"
                          onClick={() => addCharge(index)}
                        >
                          + Add Charge
                        </button>
                        {calculated.additionalCharges > 0 && (
                          <span className="charge-total-value">
                            {formatAmount(calculated.additionalCharges)}
                          </span>
                        )}
                      </div>
                    </td>

                    <td>
                      <span className="item-total-value">
                        {formatAmount(
                          calculated.itemTotal
                        )}
                      </span>
                    </td>

                    <td>

                      <button
                        type="button"
                        className="remove-item-button"
                        onClick={() =>
                          removeItem(index)
                        }
                        disabled={
                          items.length === 1
                        }
                        title="Remove item"
                      >
                        ×
                      </button>

                    </td>

                  </tr>

                )
              })}

            </tbody>

          </table>

        </div>

      </section>


      {/* =====================================================
          OLD METAL + SUMMARY
      ====================================================== */}

      <div className="bill-bottom-grid">

        {/* Old Metal */}

        <section className="new-bill-card old-gold-card">

          <div className="bill-card-header">

            <div>
              <p className="section-label">
                OLD Metal
              </p>

              <h2>
                Exchange Details
              </h2>
            </div>

          </div>


          <div className="old-gold-content">

            <div className="bill-field">

              <label>
                Old Metal Weight
              </label>

              <div className="input-with-suffix">

                <input
                  type="number"
                  value={oldGoldWeight}
                  onChange={(event) =>
                    setOldGoldWeight(
                      event.target.value
                    )
                  }
                  min="0"
                  step="0.001"
                />

                <span>
                  g
                </span>

              </div>

            </div>


            <div className="old-gold-info">

              <span>
                Total Weight
              </span>

              <strong>
                {formatWeight(
                  totals.totalWeight
                )}{' '}
                g
              </strong>

            </div>


            <div className="old-gold-info highlight">

              <span>
                Payable Weight
              </span>

              <strong>
                {formatWeight(
                  totals.payableWeight
                )}{' '}
                g
              </strong>

            </div>

          </div>

        </section>


        {/* Summary */}

        <section className="bill-summary-card">

          <div className="bill-card-header">

            <div>
              <p className="section-label">
                BILL SUMMARY
              </p>

              <h2>
                Amount Summary
              </h2>
            </div>

          </div>


          <div className="summary-rows">

            <div>
              <span>
                Net Weight
              </span>

              <strong>
                {formatWeight(
                  totals.totalNetWeight
                )}{' '}
                g
              </strong>
            </div>

            <div>
              <span>
                Wastage Weight
              </span>

              <strong>
                {formatWeight(
                  totals.totalWastageWeight
                )}{' '}
                g
              </strong>
            </div>

            <div>
              <span>
                Total Weight
              </span>

              <strong>
                {formatWeight(
                  totals.totalWeight
                )}{' '}
                g
              </strong>
            </div>

            <div>
              <span>
                Old Metal
              </span>

              <strong>
                - {formatWeight(
                  totals.oldGold
                )}{' '}
                g
              </strong>
            </div>

            <div>
              <span>
                Payable Weight
              </span>

              <strong>
                {formatWeight(
                  totals.payableWeight
                )}{' '}
                g
              </strong>
            </div>

            <div>
              <span>
                Stone Total
              </span>

              <strong>
                {formatAmount(
                  totals.stoneTotal
                )}
              </strong>
            </div>

            <div className="summary-total">

              <span>
                Final Bill Amount
              </span>

              <strong>
                {formatAmount(
                  totals.totalAmount
                )}
              </strong>

            </div>

          </div>

        </section>

      </div>


      {/* =====================================================
          SAVE BILL
      ====================================================== */}

      {!savedOrder && (

        <section className="bill-submit-section">

          <div>

            <p>
              Bill will be saved as
            </p>

            <strong>
              DRAFT
            </strong>

          </div>

          <div className="bill-submit-actions">

            <button
              type="button"
              className="preview-bill-button"
              onClick={() => {
                setError('')
                const validationError = validateBill()

                if (validationError) {
                  setError(validationError)
                  return
                }

                setShowPreview(true)
              }}
            >
              Preview Bill
            </button>

            <button
              type="button"
              className="save-bill-button"
              onClick={handleSaveBill}
              disabled={savingBill}
            >
              {savingBill
                ? 'Saving Bill...'
                : 'Save Bill'}
            </button>

          </div>

        </section>

      )}


      {/* =====================================================
          PAYMENT
      ====================================================== */}

      {savedOrder && (

        <section className="payment-section">

          <div className="payment-header">

            <div>

              <p className="section-label">
                PAYMENT
              </p>

              <h2>
                Record Payment
              </h2>

            </div>

            <span
              className={`bill-status-large ${
                savedOrder.orderStatus?.toLowerCase()
              }`}
            >
              {savedOrder.orderStatus}
            </span>

          </div>


          <div className="payment-balance">

            <div>
              <span>
                Bill Amount
              </span>

              <strong>
                {formatAmount(
                  savedOrder.totalAmount
                )}
              </strong>
            </div>

            <div>
              <span>
                Balance
              </span>

              <strong className="balance-value">
                {formatAmount(
                  paymentBalance
                )}
              </strong>
            </div>

          </div>


          {savedOrder.orderStatus !==
            'COMPLETED' && (

            <>

              <div className="payment-form">

                <div className="bill-field">

                  <label>
                    Payment Amount *
                  </label>

                  <div className="input-with-prefix">

                    <span>
                      ₹
                    </span>

                    <input
                      type="number"
                      value={paymentAmount}
                      onChange={(event) =>
                        setPaymentAmount(
                          event.target.value
                        )
                      }
                      placeholder="Enter amount"
                      min="0"
                      step="0.01"
                    />

                  </div>

                </div>


                <div className="bill-field">

                  <label>
                    Payment Method *
                  </label>

                  <select
                    value={paymentMethod}
                    onChange={(event) =>
                      setPaymentMethod(
                        event.target.value
                      )
                    }
                  >
                    <option value="CASH">
                      Cash
                    </option>

                    <option value="UPI">
                      UPI
                    </option>

                    <option value="CARD">
                      Card
                    </option>

                    <option value="BANK_TRANSFER">
                      Bank Transfer
                    </option>
                  </select>

                </div>


                <div className="bill-field">

                  <label>
                    Reference Number
                  </label>

                  <input
                    type="text"
                    value={referenceNumber}
                    onChange={(event) =>
                      setReferenceNumber(
                        event.target.value
                      )
                    }
                    placeholder="UPI / transaction reference"
                    maxLength={100}
                  />

                </div>


                <div className="bill-field">

                  <label>
                    Notes
                  </label>

                  <input
                    type="text"
                    value={paymentNotes}
                    onChange={(event) =>
                      setPaymentNotes(
                        event.target.value
                      )
                    }
                    placeholder="Optional notes"
                    maxLength={255}
                  />

                </div>

              </div>


              <div className="payment-actions">

                <button
                  type="button"
                  className="full-payment-button"
                  onClick={handleFullPayment}
                >
                  Pay Full Amount
                </button>

                <button
                  type="button"
                  className="record-payment-button"
                  onClick={handlePayment}
                  disabled={savingPayment}
                >
                  {savingPayment
                    ? 'Recording...'
                    : 'Record Payment'}
                </button>

              </div>

            </>

          )}


          {savedOrder.orderStatus ===
            'COMPLETED' && (

            <div className="payment-completed">

              <div className="payment-completed-icon">
                ✓
              </div>

              <div>

                <h3>
                  Payment Completed
                </h3>

                <p>
                  This bill has been fully paid.
                </p>

              </div>

            </div>

          )}


          <div className="after-save-actions">

            <button
              type="button"
              className="secondary-button"
              onClick={handleNewBill}
            >
              + Create Another Bill
            </button>

          </div>

        </section>

      )}

      {/* =====================================================
          BILL PREVIEW
      ====================================================== */}

      {showPreview && !savedOrder && (

        <div
          className="bill-preview-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowPreview(false)
            }
          }}
        >

          <div className="bill-preview-modal">

            <div className="bill-preview-header">
              <div>
                <p className="section-label">
                  BILL PREVIEW
                </p>
                <h2>{billNumber}</h2>
                <span>{billDate}</span>
              </div>

              <button
                type="button"
                className="close-preview-button"
                onClick={() => setShowPreview(false)}
              >
                ×
              </button>
            </div>

            <div className="bill-preview-customer">
              <div>
                <span>Customer</span>
                <strong>{selectedCustomer.customerName}</strong>
              </div>

              <div>
                <span>Phone</span>
                <strong>{selectedCustomer.phone}</strong>
              </div>

              <div>
                <span>Gold Rate</span>
                <strong>{formatAmount(goldRate)} / g</strong>
              </div>
            </div>

            <div className="bill-preview-table-wrapper">
              <table className="bill-preview-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Purity</th>
                    <th>Gross</th>
                    <th>Net</th>
                    <th>Wastage</th>
                    <th>Total Wt.</th>
                    <th>Amount</th>
                  </tr>
                </thead>

                <tbody>
                  {items.map((item, index) => {
                    const calculated = calculatedItems[index]

                    return (
                      <tr key={index}>
                        <td>{item.itemName}</td>
                        <td>{item.purity}</td>
                        <td>{formatWeight(item.grossWeight)}</td>
                        <td>{formatWeight(calculated.net)}</td>
                        <td>{formatWeight(calculated.wastageWeight)}</td>
                        <td>{formatWeight(calculated.totalWeight)}</td>
                        <td>{formatAmount(calculated.itemTotal)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div className="bill-preview-summary">
              <div>
                <span>Total Net Weight</span>
                <strong>{formatWeight(totals.totalNetWeight)} g</strong>
              </div>

              <div>
                <span>Total Wastage</span>
                <strong>{formatWeight(totals.totalWastageWeight)} g</strong>
              </div>

              <div>
                <span>Extra Charges</span>
                <strong>{formatAmount(totals.additionalChargesTotal)}</strong>
              </div>

              <div>
                <span>Old Metal</span>
                <strong>- {formatWeight(totals.oldGold)} g</strong>
              </div>

              <div>
                <span>Payable Weight</span>
                <strong>{formatWeight(totals.payableWeight)} g</strong>
              </div>

              <div className="bill-preview-final">
                <span>Final Bill Amount</span>
                <strong>{formatAmount(totals.totalAmount)}</strong>
              </div>
            </div>

            <div className="bill-preview-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setShowPreview(false)}
              >
                Back to Edit
              </button>

              <button
                type="button"
                className="save-bill-button"
                onClick={() => {
                  setShowPreview(false)
                  handleSaveBill()
                }}
                disabled={savingBill}
              >
                {savingBill ? 'Saving Bill...' : 'Confirm & Save'}
              </button>
            </div>

          </div>

        </div>

      )}

    </main>
  )
}

export default NewBill