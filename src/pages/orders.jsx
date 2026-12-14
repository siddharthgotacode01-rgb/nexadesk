import { useState, useEffect } from 'react'
import { apiRequest } from '../api'

const CUSTOMERS_API = '/customers/customers/'
const PRODUCTS_API = '/products/products/'
const ORDERS_API = '/orders/orders/'

function Orders() {
    const [customers, setCustomers] = useState([])
    const [products, setProducts] = useState([])
    const [orders, setOrders] = useState([])

    const [showForm, setShowForm] = useState(false)
    const [customerId, setCustomerId] = useState('')
    const [productId, setProductId] = useState('')
    const [quantity, setQuantity] = useState(1)

    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [updatingOrderId, setUpdatingOrderId] = useState(null)
    const [deletingOrderId, setDeletingOrderId] = useState(null)

    // Sandbox Checkout Modal state
    const [checkoutOrder, setCheckoutOrder] = useState(null)
    const [paymentMethod, setPaymentMethod] = useState('UPI')
    const [upiId, setUpiId] = useState('customer@okaxis')
    const [cardNumber, setCardNumber] = useState('4242 •••• •••• 4242')
    const [cardExpiry, setCardExpiry] = useState('08/29')
    const [cardCvv, setCardCvv] = useState('842')
    const [bankName, setBankName] = useState('HDFC Bank')
    const [processingPayment, setProcessingPayment] = useState(false)
    const [paymentSuccess, setPaymentSuccess] = useState('')
    const [error, setError] = useState('')

    async function fetchData() {
        try {
            setLoading(true)
            setError('')

            const [customerData, productData, orderData] = await Promise.all([
                apiRequest(CUSTOMERS_API),
                apiRequest(PRODUCTS_API),
                apiRequest(ORDERS_API),
            ])

            if (
                !Array.isArray(customerData) ||
                !Array.isArray(productData) ||
                !Array.isArray(orderData)
            ) {
                throw new Error('One of the order APIs returned an unexpected response.')
            }

            setCustomers(customerData)
            setProducts(productData)
            setOrders(orderData)
        } catch (err) {
            setError(err.message || 'Could not load order data.')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchData()
    }, [])

    const selectedProduct = products.find(
        (product) => String(product.id) === productId
    )

    const total = selectedProduct
        ? Number(selectedProduct.price) * Number(quantity)
        : 0

    async function createOrder(event) {
        event.preventDefault()

        if (!customerId || !productId) {
            setError('Please select a customer and product.')
            return
        }

        if (!Number.isInteger(Number(quantity)) || Number(quantity) < 1) {
            setError('Please enter a valid quantity.')
            return
        }

        if (selectedProduct && Number(quantity) > Number(selectedProduct.stock)) {
            setError('The requested quantity exceeds available stock.')
            return
        }

        try {
            setSaving(true)
            setError('')

            await apiRequest(ORDERS_API, {
                method: 'POST',
                body: JSON.stringify({
                    customer: Number(customerId),
                    product: Number(productId),
                    quantity: Number(quantity),
                }),
            })

            setCustomerId('')
            setProductId('')
            setQuantity(1)
            setShowForm(false)

            await fetchData()
        } catch (err) {
            setError(err.message || 'Could not create order.')
        } finally {
            setSaving(false)
        }
    }

    function openCheckout(order) {
        setError('')
        setPaymentSuccess('')
        setPaymentMethod('UPI')
        setCheckoutOrder(order)
    }

    async function submitSandboxPayment(event) {
        event.preventDefault()
        if (!checkoutOrder || processingPayment) return

        const reference =
            paymentMethod === 'UPI'
                ? upiId
                : paymentMethod === 'Card'
                    ? cardNumber
                    : bankName

        try {
            setProcessingPayment(true)
            setError('')

            const updated = await apiRequest(
                `${ORDERS_API}${checkoutOrder.id}/process-payment/`,
                {
                    method: 'POST',
                    body: JSON.stringify({
                        payment_method: paymentMethod,
                        reference,
                    }),
                }
            )

            setPaymentSuccess(
                `Payment confirmed via ${paymentMethod} (${updated.transaction_id}) for Order #${String(checkoutOrder.id).slice(-6)}.`
            )
            setCheckoutOrder(null)
            await fetchData()
        } catch (err) {
            setError(err.message || 'Payment could not be processed.')
        } finally {
            setProcessingPayment(false)
        }
    }

    async function updateStatus(orderId, newStatus) {
        if (updatingOrderId !== null) return

        try {
            setUpdatingOrderId(orderId)
            setError('')

            await apiRequest(`${ORDERS_API}${orderId}/`, {
                method: 'PATCH',
                body: JSON.stringify({
                    status: newStatus,
                }),
            })

            await fetchData()
        } catch (err) {
            setError(err.message || 'Could not update order status.')
        } finally {
            setUpdatingOrderId(null)
        }
    }

    async function deleteOrder(orderId) {
        const confirmed = window.confirm(
            'Delete this order? The stock will be restored.'
        )

        if (!confirmed || deletingOrderId !== null) return

        try {
            setDeletingOrderId(orderId)
            setError('')

            await apiRequest(`${ORDERS_API}${orderId}/`, {
                method: 'DELETE',
            })

            await fetchData()
        } catch (err) {
            setError(err.message || 'Could not delete order.')
        } finally {
            setDeletingOrderId(null)
        }
    }

    const totalRevenue = orders
        .filter((order) => order.status === 'Completed')
        .reduce((sum, order) => sum + Number(order.total), 0)

    const pendingOrders = orders.filter(
        (order) => order.status === 'Pending'
    ).length

    return (
        <section className="orders-page">
            <div className="orders-stats">
                <div className="panel">
                    <p>Total Orders</p>
                    <h2>{orders.length}</h2>
                </div>

                <div className="panel">
                    <p>Pending Orders</p>
                    <h2>{pendingOrders}</h2>
                </div>

                <div className="panel">
                    <p>Completed Revenue</p>
                    <h2>₹{totalRevenue.toLocaleString('en-IN')}</h2>
                </div>
            </div>

            <div className="panel orders-panel">
                <div className="orders-heading">
                    <div>
                        <h2>Order Management</h2>
                        <p>Create customer orders and collect instant sandbox payments.</p>
                    </div>

                    <button
                        type="button"
                        className="add-customer-btn"
                        onClick={() => {
                            setShowForm((previous) => !previous)
                            setError('')
                            setPaymentSuccess('')
                        }}
                    >
                        {showForm ? 'Cancel' : '+ Create Order'}
                    </button>
                </div>

                {error && (
                    <p className="auth-error" role="alert">{error}</p>
                )}

                {paymentSuccess && (
                    <p className="auth-success" role="status">{paymentSuccess}</p>
                )}

                {showForm && (
                    <form className="order-form" onSubmit={createOrder}>
                        <label>
                            Select Customer
                            <select
                                value={customerId}
                                onChange={(event) => setCustomerId(event.target.value)}
                                required
                            >
                                <option value="">Choose a customer</option>
                                {customers.map((customer) => (
                                    <option key={customer.id} value={customer.id}>
                                        {customer.name}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label>
                            Select Product
                            <select
                                value={productId}
                                onChange={(event) => setProductId(event.target.value)}
                                required
                            >
                                <option value="">Choose a product</option>
                                {products.map((product) => (
                                    <option
                                        key={product.id}
                                        value={product.id}
                                        disabled={Number(product.stock) <= 0}
                                    >
                                        {product.name} — {product.stock} in stock
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label>
                            Quantity
                            <input
                                type="number"
                                min="1"
                                step="1"
                                max={selectedProduct?.stock || undefined}
                                value={quantity}
                                onChange={(event) => setQuantity(event.target.value)}
                                required
                            />
                        </label>

                        <div className="order-total">
                            <span>Order Total</span>
                            <h2>₹{total.toLocaleString('en-IN')}</h2>
                        </div>

                        <button
                            type="submit"
                            className="add-customer-btn"
                            disabled={saving || customers.length === 0 || products.length === 0}
                        >
                            {saving ? 'Creating Order...' : 'Place Order'}
                        </button>
                    </form>
                )}

                {loading ? (
                    <p>Loading orders...</p>
                ) : (
                    <>
                        {customers.length === 0 && (
                            <p>Add customers before creating an order.</p>
                        )}

                        {products.length === 0 && (
                            <p>Add products before creating an order.</p>
                        )}

                        {orders.length === 0 ? (
                            <p className="empty-orders">
                                No orders yet. Create your first order.
                            </p>
                        ) : (
                            <div className="orders-list">
                                {orders.map((order) => (
                                    <div className="order-item" key={order.id}>
                                        <div>
                                            <h3>
                                                Order #{String(order.id).slice(-6)}{' '}
                                                <span
                                                    className={`status ${
                                                        order.payment_status === 'Paid'
                                                            ? 'paid'
                                                            : 'pending'
                                                    }`}
                                                >
                                                    {order.payment_status || 'Unpaid'}
                                                </span>
                                            </h3>
                                            <p>{order.customer_name}</p>
                                            <p>{order.product_name} × {order.quantity}</p>
                                            <span>
                                                {order.created_at
                                                    ? new Date(order.created_at).toLocaleDateString('en-IN')
                                                    : 'Date unavailable'}
                                                {order.transaction_id
                                                    ? ` · ${order.payment_method} (${order.transaction_id})`
                                                    : ''}
                                            </span>
                                        </div>

                                        <div className="order-price">
                                            <strong>
                                                ₹{Number(order.total).toLocaleString('en-IN')}
                                            </strong>

                                            {order.payment_status !== 'Paid' && (
                                                <button
                                                    type="button"
                                                    className="add-customer-btn"
                                                    onClick={() => openCheckout(order)}
                                                >
                                                    Collect Payment
                                                </button>
                                            )}

                                            <select
                                                value={order.status}
                                                onChange={(event) =>
                                                    updateStatus(order.id, event.target.value)
                                                }
                                                disabled={updatingOrderId !== null}
                                                aria-label={`Update status for order ${order.id}`}
                                            >
                                                <option value="Pending">Pending</option>
                                                <option value="Processing">Processing</option>
                                                <option value="Completed">Completed</option>
                                            </select>

                                            <button
                                                type="button"
                                                className="delete-btn"
                                                onClick={() => deleteOrder(order.id)}
                                                disabled={deletingOrderId !== null}
                                            >
                                                {deletingOrderId === order.id ? 'Deleting...' : 'Delete'}
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </>
                )}
            </div>

            {checkoutOrder && (
                <div className="checkout-backdrop" role="dialog" aria-modal="true" aria-labelledby="checkout-title">
                    <div className="checkout-modal">
                        <div className="checkout-header">
                            <div>
                                <span className="product-category">NEXAPAY SANDBOX</span>
                                <h3 id="checkout-title">
                                    Order #{String(checkoutOrder.id).slice(-6)} · {checkoutOrder.customer_name}
                                </h3>
                            </div>
                            <button
                                type="button"
                                className="view-button"
                                onClick={() => setCheckoutOrder(null)}
                                disabled={processingPayment}
                            >
                                ✕
                            </button>
                        </div>

                        <div className="checkout-amount">
                            <span>Amount Payable</span>
                            <h2>₹{Number(checkoutOrder.total).toLocaleString('en-IN')}</h2>
                        </div>

                        <div className="auth-tabs">
                            {['UPI', 'Card', 'Netbanking'].map((method) => (
                                <button
                                    key={method}
                                    type="button"
                                    className={paymentMethod === method ? 'auth-tab active' : 'auth-tab'}
                                    onClick={() => setPaymentMethod(method)}
                                >
                                    {method}
                                </button>
                            ))}
                        </div>

                        <form className="auth-form" onSubmit={submitSandboxPayment}>
                            {paymentMethod === 'UPI' && (
                                <label>
                                    UPI ID (Sandbox)
                                    <input
                                        type="text"
                                        value={upiId}
                                        onChange={(event) => setUpiId(event.target.value)}
                                        placeholder="name@okaxis"
                                        required
                                    />
                                </label>
                            )}

                            {paymentMethod === 'Card' && (
                                <>
                                    <label>
                                        Test Card Number
                                        <input
                                            type="text"
                                            value={cardNumber}
                                            onChange={(event) => setCardNumber(event.target.value)}
                                            required
                                        />
                                    </label>
                                    <div className="checkout-card-row">
                                        <label>
                                            Expiry
                                            <input
                                                type="text"
                                                value={cardExpiry}
                                                onChange={(event) => setCardExpiry(event.target.value)}
                                                required
                                            />
                                        </label>
                                        <label>
                                            CVV
                                            <input
                                                type="password"
                                                maxLength="4"
                                                value={cardCvv}
                                                onChange={(event) => setCardCvv(event.target.value)}
                                                required
                                            />
                                        </label>
                                    </div>
                                </>
                            )}

                            {paymentMethod === 'Netbanking' && (
                                <label>
                                    Select Bank
                                    <select
                                        value={bankName}
                                        onChange={(event) => setBankName(event.target.value)}
                                    >
                                        <option value="HDFC Bank">HDFC Bank</option>
                                        <option value="ICICI Bank">ICICI Bank</option>
                                        <option value="State Bank of India">State Bank of India</option>
                                        <option value="Axis Bank">Axis Bank</option>
                                    </select>
                                </label>
                            )}

                            <button
                                type="submit"
                                className="auth-submit"
                                disabled={processingPayment}
                            >
                                {processingPayment
                                    ? 'Authorizing Payment...'
                                    : `Pay ₹${Number(checkoutOrder.total).toLocaleString('en-IN')}`}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </section>
    )
}

export default Orders