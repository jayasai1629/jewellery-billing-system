import { useEffect, useState } from 'react'
import api from './services/api'

function Customers({ onBack }) {
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [searchTerm, setSearchTerm] = useState('')

  const [formOpen, setFormOpen] = useState(false)

  const [formData, setFormData] = useState({
    customerName: '',
    phone: '',
    email: '',
    address: '',
  })

  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  // Edit state
  const [editingCustomerId, setEditingCustomerId] = useState(null)

  // Delete confirmation
  const [customerToDelete, setCustomerToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    fetchCustomers()
  }, [])

  // =========================================================
  // FETCH CUSTOMERS
  // =========================================================

  const fetchCustomers = async () => {
    try {
      setLoading(true)
      setError('')

      const response = await api.get('/customers')

      setCustomers(response.data)
    } catch (err) {
      console.error('Failed to fetch customers:', err)
      setError('Unable to load customers')
    } finally {
      setLoading(false)
    }
  }

  // =========================================================
  // FORM INPUT
  // =========================================================

  const handleChange = (event) => {
    const { name, value } = event.target

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  // =========================================================
  // RESET FORM
  // =========================================================

  const resetForm = () => {
    setFormData({
      customerName: '',
      phone: '',
      email: '',
      address: '',
    })

    setFormError('')
    setEditingCustomerId(null)
  }

  // =========================================================
  // OPEN ADD CUSTOMER FORM
  // =========================================================

  const handleAddCustomer = () => {
    resetForm()

    setFormOpen(true)
    setSuccess('')
    setError('')

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    })
  }

  // =========================================================
  // CLOSE FORM
  // =========================================================

  const handleCloseForm = () => {
    if (saving) {
      return
    }

    resetForm()
    setFormOpen(false)
  }

  // =========================================================
  // START EDIT
  // =========================================================

  const handleEdit = (customer) => {
    setEditingCustomerId(customer.customerId)

    setFormData({
      customerName: customer.customerName || '',
      phone: customer.phone || '',
      email: customer.email || '',
      address: customer.address || '',
    })

    setFormError('')
    setSuccess('')
    setError('')
    setFormOpen(true)

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    })
  }

  // =========================================================
  // SAVE / UPDATE CUSTOMER
  // =========================================================

  const handleSubmit = async (event) => {
    event.preventDefault()

    setFormError('')
    setSuccess('')

    const customerName = formData.customerName.trim()
    const phone = formData.phone.trim()
    const email = formData.email.trim()
    const address = formData.address.trim()

    // -----------------------------
    // FRONTEND VALIDATION
    // -----------------------------

    if (!customerName) {
      setFormError('Customer name is required')
      return
    }

    if (!phone) {
      setFormError('Phone number is required')
      return
    }

    if (!/^\d{10}$/.test(phone)) {
      setFormError('Phone number must contain exactly 10 digits')
      return
    }

    try {
      setSaving(true)

      const customerData = {
        customerName,
        phone,
        email: email || null,
        address: address || null,
      }

      // -----------------------------
      // UPDATE EXISTING CUSTOMER
      // -----------------------------

      if (editingCustomerId !== null) {
        const response = await api.put(
          `/customers/${editingCustomerId}`,
          customerData
        )

        setCustomers((previousCustomers) =>
          previousCustomers.map((customer) =>
            customer.customerId === editingCustomerId
              ? response.data
              : customer
          )
        )

        setSuccess('Customer updated successfully')

        resetForm()
        setFormOpen(false)

        return
      }

      // -----------------------------
      // ADD NEW CUSTOMER
      // -----------------------------

      const response = await api.post('/customers', customerData)

      setCustomers((previousCustomers) => [
        response.data,
        ...previousCustomers,
      ])

      setSuccess('Customer added successfully')

      resetForm()
      setFormOpen(false)
    } catch (err) {
      console.error('Failed to save customer:', err)

      const backendMessage =
        err.response?.data?.message ||
        'Unable to save customer'

      setFormError(backendMessage)
    } finally {
      setSaving(false)
    }
  }

  // =========================================================
  // DELETE CUSTOMER
  // =========================================================

  const handleDeleteClick = (customer) => {
    setCustomerToDelete(customer)
    setSuccess('')
    setError('')
  }

  const cancelDelete = () => {
    if (deleting) {
      return
    }

    setCustomerToDelete(null)
  }

  const confirmDelete = async () => {
    if (!customerToDelete) {
      return
    }

    try {
      setDeleting(true)
      setError('')
      setSuccess('')

      await api.delete(
        `/customers/${customerToDelete.customerId}`
      )

      setCustomers((previousCustomers) =>
        previousCustomers.filter(
          (customer) =>
            customer.customerId !== customerToDelete.customerId
        )
      )

      setSuccess('Customer deleted successfully')
      setCustomerToDelete(null)
    } catch (err) {
      console.error('Failed to delete customer:', err)

      const backendMessage =
        err.response?.data?.message ||
        'Unable to delete customer'

      setError(backendMessage)
      setCustomerToDelete(null)
    } finally {
      setDeleting(false)
    }
  }

  // =========================================================
  // SEARCH
  // =========================================================

  const filteredCustomers = customers.filter((customer) => {
    const search = searchTerm.toLowerCase().trim()

    if (!search) {
      return true
    }

    return (
      customer.customerName?.toLowerCase().includes(search) ||
      customer.phone?.toLowerCase().includes(search) ||
      customer.email?.toLowerCase().includes(search) ||
      customer.address?.toLowerCase().includes(search)
    )
  })

  // =========================================================
  // RENDER
  // =========================================================

  return (
    <main className="main-content">

      {/* =====================================================
          PAGE HEADER
      ====================================================== */}

      <div className="page-header">
        <div>
          <p className="section-label">CUSTOMER MANAGEMENT</p>

          <h1>Customers</h1>

          <p className="page-description">
            Manage your jewellery shop customers
          </p>
        </div>

        <div className="page-header-actions">

          <button
            type="button"
            className="add-customer-header-button"
            onClick={handleAddCustomer}
          >
            + Add Customer
          </button>

          <button
            type="button"
            className="back-button"
            onClick={onBack}
          >
            ← Dashboard
          </button>

        </div>
      </div>

      {/* =====================================================
          SUCCESS MESSAGE
      ====================================================== */}

      {success && (
        <div className="success-message">
          {success}
        </div>
      )}

      {/* =====================================================
          ERROR MESSAGE
      ====================================================== */}

      {error && (
        <div className="error-message">
          {error}
        </div>
      )}

      {/* =====================================================
          ADD / EDIT CUSTOMER FORM
      ====================================================== */}

      {formOpen && (
        <section className="customer-form-card">

          <div className="section-header">
            <div>
              <p className="section-label">
                {editingCustomerId !== null
                  ? 'EDIT CUSTOMER'
                  : 'NEW CUSTOMER'}
              </p>

              <h2>
                {editingCustomerId !== null
                  ? 'Edit Customer'
                  : 'Add Customer'}
              </h2>
            </div>

            <button
              type="button"
              className="close-form-button"
              onClick={handleCloseForm}
              disabled={saving}
            >
              ✕
            </button>
          </div>

          {formError && (
            <div className="form-error">
              {formError}
            </div>
          )}

          <form
            className="customer-form"
            onSubmit={handleSubmit}
          >

            {/* Customer Name */}

            <div className="form-group">
              <label htmlFor="customerName">
                Customer Name *
              </label>

              <input
                id="customerName"
                name="customerName"
                type="text"
                value={formData.customerName}
                onChange={handleChange}
                placeholder="Enter customer name"
                maxLength={100}
              />
            </div>

            {/* Phone */}

            <div className="form-group">
              <label htmlFor="phone">
                Phone Number *
              </label>

              <input
                id="phone"
                name="phone"
                type="tel"
                value={formData.phone}
                onChange={handleChange}
                placeholder="Enter 10 digit phone number"
                maxLength={10}
              />
            </div>

            {/* Email */}

            <div className="form-group">
              <label htmlFor="email">
                Email
              </label>

              <input
                id="email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="Enter email address"
                maxLength={100}
              />
            </div>

            {/* Address */}

            <div className="form-group form-group-full">
              <label htmlFor="address">
                Address
              </label>

              <textarea
                id="address"
                name="address"
                value={formData.address}
                onChange={handleChange}
                placeholder="Enter customer address"
                maxLength={255}
                rows={3}
              />
            </div>

            {/* Buttons */}

            <div className="form-actions">

              <button
                type="submit"
                className="primary-button"
                disabled={saving}
              >
                {saving
                  ? 'Saving...'
                  : editingCustomerId !== null
                    ? 'Update Customer'
                    : 'Add Customer'}
              </button>

              <button
                type="button"
                className="secondary-button"
                onClick={handleCloseForm}
                disabled={saving}
              >
                Cancel
              </button>

            </div>

          </form>
        </section>
      )}

      {/* =====================================================
          CUSTOMER LIST
      ====================================================== */}

      <section className="customers-section">

        <div className="section-header">

          <div>
            <p className="section-label">
              CUSTOMER LIST
            </p>

            <h2>
              All Customers
              <span className="customer-count">
                {customers.length}
              </span>
            </h2>
          </div>

          {/* Search */}

          <div className="customer-search">
            <span>⌕</span>

            <input
              type="text"
              value={searchTerm}
              onChange={(event) =>
                setSearchTerm(event.target.value)
              }
              placeholder="Search customers..."
            />
          </div>

        </div>

        {/* ===================================================
            LOADING
        ==================================================== */}

        {loading ? (
          <div className="customers-state">
            Loading customers...
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div className="customers-state">
            {searchTerm
              ? 'No customers found for your search'
              : 'No customers available'}
          </div>
        ) : (

          <div className="customers-table-wrapper">

            <table className="customers-table">

              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th>Email</th>
                  <th>Address</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>

                {filteredCustomers.map((customer) => (

                  <tr key={customer.customerId}>

                    {/* Customer */}

                    <td>
                      <div className="customer-name-cell">

                        <div className="customer-avatar">
                          {customer.customerName
                            ?.charAt(0)
                            ?.toUpperCase() || '?'}
                        </div>

                        <div>
                          <strong>
                            {customer.customerName}
                          </strong>

                          <span>
                            ID #{customer.customerId}
                          </span>
                        </div>

                      </div>
                    </td>

                    {/* Phone */}

                    <td>
                      {customer.phone || '—'}
                    </td>

                    {/* Email */}

                    <td>
                      {customer.email || '—'}
                    </td>

                    {/* Address */}

                    <td>
                      {customer.address || '—'}
                    </td>

                    {/* Actions */}

                    <td>

                      <div className="customer-actions">

                        <button
                          type="button"
                          className="edit-customer-button"
                          onClick={() =>
                            handleEdit(customer)
                          }
                          disabled={saving || deleting}
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          className="delete-customer-button"
                          onClick={() =>
                            handleDeleteClick(customer)
                          }
                          disabled={saving || deleting}
                        >
                          Delete
                        </button>

                      </div>

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

        )}

      </section>

      {/* =====================================================
          DELETE CONFIRMATION MODAL
      ====================================================== */}

      {customerToDelete && (

        <div className="delete-modal-overlay">

          <div className="delete-modal">

            <div className="delete-modal-icon">
              !
            </div>

            <h2>
              Delete Customer?
            </h2>

            <p>
              Are you sure you want to delete{' '}
              <strong>
                {customerToDelete.customerName}
              </strong>
              ?
            </p>

            <p className="delete-warning">
              If this customer has existing orders,
              the customer cannot be deleted.
            </p>

            <div className="delete-modal-actions">

              <button
                type="button"
                className="secondary-button"
                onClick={cancelDelete}
                disabled={deleting}
              >
                Cancel
              </button>

              <button
                type="button"
                className="delete-confirm-button"
                onClick={confirmDelete}
                disabled={deleting}
              >
                {deleting
                  ? 'Deleting...'
                  : 'Yes, Delete'}
              </button>

            </div>

          </div>

        </div>

      )}

    </main>
  )
}

export default Customers