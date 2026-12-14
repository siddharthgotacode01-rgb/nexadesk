import { useCallback, useEffect, useRef, useState } from 'react'
import { apiRequest } from './api'
import { API_BASE_URL } from './config'
import Customers from './pages/customers'
import Products from './pages/products'
import Inventory from './pages/inventory'
import Orders from './pages/orders'
import Analytics from './pages/analytics'
import './App.css'

const API_ROOT = API_BASE_URL
const CUSTOMERS_API = '/customers/customers/'
const PRODUCTS_API = '/products/products/'
const ORDERS_API = '/orders/orders/'
const CACHE_KEY = 'nexadesk_workspace_cache_v1'

const NAV_ITEMS = [
    { id: 'Dashboard', label: 'Overview', shortcut: '1' },
    { id: 'Orders', label: 'Orders', shortcut: '2' },
    { id: 'Products', label: 'Catalog', shortcut: '3' },
    { id: 'Inventory', label: 'Stock', shortcut: '4' },
    { id: 'Customers', label: 'Clients', shortcut: '5' },
    { id: 'Analytics', label: 'Insights', shortcut: '6' },
]

function readCache() {
    try {
        const raw = sessionStorage.getItem(CACHE_KEY)
        if (!raw) return null
        return JSON.parse(raw)
    } catch {
        return null
    }
}

function writeCache(data) {
    try {
        sessionStorage.setItem(CACHE_KEY, JSON.stringify(data))
    } catch {
        // Ignore storage quota issues.
    }
}

function getOrderDateKey(dateString) {
    if (!dateString) return ''
    const date = new Date(dateString)
    if (Number.isNaN(date.getTime())) return ''

    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
}

async function getResponseError(response, fallback) {
    try {
        const data = await response.json()
        if (data && typeof data === 'object') {
            return Object.values(data).flat().join(' ') || fallback
        }
    } catch {
        // Fallback if non-JSON
    }
    return fallback
}

function AuthScreen({ onAuthenticated }) {
    const [mode, setMode] = useState('login')
    const [username, setUsername] = useState('')
    const [password, setPassword] = useState('')
    const [confirmPassword, setConfirmPassword] = useState('')
    const [rememberSession, setRememberSession] = useState(true)
    const [loading, setLoading] = useState(false)
    const [serverReady, setServerReady] = useState(false)
    const [error, setError] = useState('')
    const [message, setMessage] = useState('')

    // Pre-warm the Railway container immediately while user is on the login screen
    useEffect(() => {
        const controller = new AbortController()
        fetch(`${API_ROOT}/token/`, {
            method: 'OPTIONS',
            signal: controller.signal,
        })
            .then(() => setServerReady(true))
            .catch(() => {})
        return () => controller.abort()
    }, [])

    function switchMode(nextMode) {
        setMode(nextMode)
        setPassword('')
        setConfirmPassword('')
        setError('')
        setMessage('')
    }

    async function handleSubmit(event) {
        event.preventDefault()
        setError('')
        setMessage('')

        if (!username.trim() || !password) {
            setError('Please enter your username and password.')
            return
        }

        if (mode === 'register') {
            if (password.length < 8) {
                setError('Password must contain at least 8 characters.')
                return
            }
            if (password !== confirmPassword) {
                setError('The passwords do not match.')
                return
            }
        }

        try {
            setLoading(true)

            if (mode === 'register') {
                const response = await fetch(`${API_ROOT}/accounts/register/`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        username: username.trim(),
                        password,
                    }),
                })

                if (!response.ok) {
                    throw new Error(await getResponseError(response, 'Could not create your account.'))
                }

                // Immediately auto-login after account creation to save a round-trip
                const loginResponse = await fetch(`${API_ROOT}/token/`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        username: username.trim(),
                        password,
                    }),
                })

                if (loginResponse.ok) {
                    const tokenData = await loginResponse.json()
                    sessionStorage.setItem('access', tokenData.access)
                    sessionStorage.setItem('refresh', tokenData.refresh)
                    if (rememberSession) {
                        localStorage.setItem('nexadesk_access', tokenData.access)
                        localStorage.setItem('nexadesk_refresh', tokenData.refresh)
                    }
                    onAuthenticated()
                    return
                }

                setMode('login')
                setPassword('')
                setConfirmPassword('')
                setMessage('Account created. Please log in.')
                return
            }

            const response = await fetch(`${API_ROOT}/token/`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    username: username.trim(),
                    password,
                }),
            })

            if (!response.ok) {
                throw new Error(await getResponseError(response, 'Invalid username or password.'))
            }

            const tokenData = await response.json()
            if (!tokenData.access || !tokenData.refresh) {
                throw new Error('The server did not return authentication tokens.')
            }

            sessionStorage.setItem('access', tokenData.access)
            sessionStorage.setItem('refresh', tokenData.refresh)
            if (rememberSession) {
                localStorage.setItem('nexadesk_access', tokenData.access)
                localStorage.setItem('nexadesk_refresh', tokenData.refresh)
            }
            onAuthenticated()
        } catch (err) {
            setError(err.message || 'Authentication failed. Please try again.')
        } finally {
            setLoading(false)
        }
    }

    return (
        <main className="auth-page">
            <section className="auth-card">
                <div className="auth-brand">
                    <div className="brand-mark">N</div>
                    <h1 className="logo">Nexa<span>Desk</span></h1>
                    <p>Fast, unified operations workspace.</p>
                </div>

                <div className="auth-tabs">
                    <button
                        type="button"
                        className={mode === 'login' ? 'auth-tab active' : 'auth-tab'}
                        onClick={() => switchMode('login')}
                    >
                        Sign in
                    </button>
                    <button
                        type="button"
                        className={mode === 'register' ? 'auth-tab active' : 'auth-tab'}
                        onClick={() => switchMode('register')}
                    >
                        Create workspace
                    </button>
                </div>

                {error && <p className="auth-error" role="alert">{error}</p>}
                {message && <p className="auth-success" role="status">{message}</p>}

                <form className="auth-form" onSubmit={handleSubmit}>
                    <label htmlFor="auth-username">
                        Username
                        <input
                            id="auth-username"
                            type="text"
                            autoComplete="username"
                            placeholder="Enter your username"
                            value={username}
                            onChange={(event) => setUsername(event.target.value)}
                            required
                        />
                    </label>

                    <label htmlFor="auth-password">
                        Password
                        <input
                            id="auth-password"
                            type="password"
                            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                            placeholder="Enter your password"
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                            required
                        />
                    </label>

                    {mode === 'register' && (
                        <label htmlFor="auth-confirm-password">
                            Confirm password
                            <input
                                id="auth-confirm-password"
                                type="password"
                                autoComplete="new-password"
                                placeholder="Repeat your password"
                                value={confirmPassword}
                                onChange={(event) => setConfirmPassword(event.target.value)}
                                required
                            />
                        </label>
                    )}

                    <label className="remember-row">
                        <input
                            type="checkbox"
                            checked={rememberSession}
                            onChange={(e) => setRememberSession(e.target.checked)}
                        />
                        <span>Keep me signed in on this device</span>
                    </label>

                    <button className="auth-submit" type="submit" disabled={loading}>
                        {loading
                            ? 'Connecting to workspace...'
                            : mode === 'login'
                                ? 'Open Workspace →'
                                : 'Create & Launch Workspace →'}
                    </button>
                </form>

                <div className="auth-footer-status">
                    <span className={`status-dot ${serverReady ? 'online' : 'warming'}`} />
                    <small>{serverReady ? 'API server ready' : 'Warming up server...'}</small>
                </div>
            </section>
        </main>
    )
}

function App() {
    // Restore persisted login automatically so returning users skip login completely
    const [isAuthenticated, setIsAuthenticated] = useState(() => {
        const sessionAccess = sessionStorage.getItem('access')
        if (sessionAccess) return true
        const savedAccess = localStorage.getItem('nexadesk_access')
        const savedRefresh = localStorage.getItem('nexadesk_refresh')
        if (savedAccess) {
            sessionStorage.setItem('access', savedAccess)
            if (savedRefresh) sessionStorage.setItem('refresh', savedRefresh)
            return true
        }
        return false
    })

    const cached = readCache()
    const [activePage, setActivePage] = useState('Dashboard')
    const [customers, setCustomers] = useState(() => cached?.customers || [])
    const [products, setProducts] = useState(() => cached?.products || [])
    const [orders, setOrders] = useState(() => cached?.orders || [])
    const [initialLoading, setInitialLoading] = useState(() => !cached)
    const [syncing, setSyncing] = useState(false)
    const [dashboardError, setDashboardError] = useState('')
    const hasLoadedRef = useRef(Boolean(cached))

    function handleLogout() {
        sessionStorage.removeItem('access')
        sessionStorage.removeItem('refresh')
        sessionStorage.removeItem(CACHE_KEY)
        localStorage.removeItem('nexadesk_access')
        localStorage.removeItem('nexadesk_refresh')
        setCustomers([])
        setProducts([])
        setOrders([])
        hasLoadedRef.current = false
        setDashboardError('')
        setInitialLoading(true)
        setActivePage('Dashboard')
        setIsAuthenticated(false)
    }

    const syncWorkspace = useCallback(async ({ silent = false } = {}) => {
        try {
            if (!silent && !hasLoadedRef.current) setInitialLoading(true)
            setSyncing(true)
            setDashboardError('')

            const [customerData, productData, orderData] = await Promise.all([
                apiRequest(CUSTOMERS_API),
                apiRequest(PRODUCTS_API),
                apiRequest(ORDERS_API),
            ])

            if (
                Array.isArray(customerData) &&
                Array.isArray(productData) &&
                Array.isArray(orderData)
            ) {
                setCustomers(customerData)
                setProducts(productData)
                setOrders(orderData)
                hasLoadedRef.current = true
                writeCache({
                    customers: customerData,
                    products: productData,
                    orders: orderData,
                })
            }
        } catch (err) {
            if (!hasLoadedRef.current) {
                setDashboardError(err.message || 'Could not load workspace data.')
            }
            if (!sessionStorage.getItem('access')) {
                setIsAuthenticated(false)
            }
        } finally {
            setInitialLoading(false)
            setSyncing(false)
        }
    }, [])

    useEffect(() => {
        if (!isAuthenticated) return
        syncWorkspace({ silent: hasLoadedRef.current })
    }, [isAuthenticated, syncWorkspace])

    // Keyboard shortcuts: Alt+1 through Alt+6 for instant page switching
    useEffect(() => {
        if (!isAuthenticated) return
        function onKeyDown(event) {
            if (event.altKey && !event.ctrlKey && !event.metaKey) {
                const match = NAV_ITEMS.find((item) => item.shortcut === event.key)
                if (match) {
                    event.preventDefault()
                    setActivePage(match.id)
                }
            }
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
    }, [isAuthenticated])

    if (!isAuthenticated) {
        return <AuthScreen onAuthenticated={() => setIsAuthenticated(true)} />
    }

    const totalRevenue = orders
        .filter((order) => order.status === 'Completed')
        .reduce((sum, order) => sum + Number(order.total || 0), 0)

    const totalOrders = orders.length
    const totalCustomers = customers.length
    const totalProducts = products.length
    const completedOrders = orders.filter((order) => order.status === 'Completed').length
    const pendingOrders = orders.filter((order) => order.status === 'Pending').length
    const lowStockItems = products.filter((product) => Number(product.stock) <= 5).length

    const lastSevenDays = Array.from({ length: 7 }, (_, index) => {
        const date = new Date()
        date.setHours(0, 0, 0, 0)
        date.setDate(date.getDate() - (6 - index))

        const dateKey = [
            date.getFullYear(),
            String(date.getMonth() + 1).padStart(2, '0'),
            String(date.getDate()).padStart(2, '0'),
        ].join('-')

        const revenue = orders
            .filter((order) =>
                order.status === 'Completed' &&
                getOrderDateKey(order.created_at) === dateKey
            )
            .reduce((sum, order) => sum + Number(order.total || 0), 0)

        return {
            label: date.toLocaleDateString('en-IN', { weekday: 'short' }),
            revenue,
        }
    })

    const highestRevenue = Math.max(...lastSevenDays.map((day) => day.revenue), 1)

    const recentOrders = [...orders]
        .sort((a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        )
        .slice(0, 6)

    const activeMeta = NAV_ITEMS.find((item) => item.id === activePage) || NAV_ITEMS[0]

    return (
        <div className="app-shell">
            <header className="command-header">
                <div className="command-header-inner">
                    <button
                        type="button"
                        className="brand-button"
                        onClick={() => setActivePage('Dashboard')}
                    >
                        <span className="brand-mark">N</span>
                        <span className="brand-title">Nexa<span>Desk</span></span>
                    </button>

                    <nav className="pill-nav" aria-label="Primary Workspace Navigation">
                        {NAV_ITEMS.map((item) => {
                            const badge =
                                item.id === 'Orders' && pendingOrders > 0
                                    ? pendingOrders
                                    : item.id === 'Inventory' && lowStockItems > 0
                                        ? lowStockItems
                                        : null
                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    className={`pill-link ${activePage === item.id ? 'active' : ''}`}
                                    onClick={() => setActivePage(item.id)}
                                    title={`${item.label} (Alt+${item.shortcut})`}
                                >
                                    <span>{item.label}</span>
                                    {badge !== null && <em className="nav-badge">{badge}</em>}
                                </button>
                            )
                        })}
                    </nav>

                    <div className="header-actions">
                        <button
                            type="button"
                            className="quick-order-btn"
                            onClick={() => setActivePage('Orders')}
                        >
                            + New Order
                        </button>
                        <button
                            type="button"
                            className="logout-button"
                            onClick={handleLogout}
                            title="Sign out"
                        >
                            Sign out
                        </button>
                    </div>
                </div>
            </header>

            <main className="workspace-container">
                <div className="workspace-subbar">
                    <div>
                        <p className="eyebrow">
                            {new Date().toLocaleDateString('en-IN', {
                                weekday: 'short',
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                            })}
                            {syncing ? ' · Syncing...' : ' · Live'}
                        </p>
                        <h1>{activeMeta.label}</h1>
                    </div>

                    <div className="shortcut-hint" aria-hidden="true">
                        Press <kbd>Alt</kbd> + <kbd>1–6</kbd> to switch views instantly
                    </div>
                </div>

                {activePage === 'Customers' ? (
                    <Customers />
                ) : activePage === 'Products' ? (
                    <Products />
                ) : activePage === 'Inventory' ? (
                    <Inventory />
                ) : activePage === 'Orders' ? (
                    <Orders />
                ) : activePage === 'Analytics' ? (
                    <Analytics />
                ) : (
                    <>
                        {initialLoading ? (
                            <div className="bento-skeleton">Loading workspace...</div>
                        ) : dashboardError ? (
                            <p className="auth-error" role="alert">{dashboardError}</p>
                        ) : (
                            <div className="bento-dashboard">
                                {/* Top Bento KPI Row */}
                                <section className="bento-kpis">
                                    <div
                                        className="bento-card hero-kpi"
                                        onClick={() => setActivePage('Orders')}
                                    >
                                        <div className="kpi-top">
                                            <span>Net Settled Revenue</span>
                                            <em className="kpi-pill positive">Completed</em>
                                        </div>
                                        <h2>₹{totalRevenue.toLocaleString('en-IN')}</h2>
                                        <p>{completedOrders} paid orders settled</p>
                                    </div>

                                    <div
                                        className="bento-card clickable"
                                        onClick={() => setActivePage('Orders')}
                                    >
                                        <div className="kpi-top">
                                            <span>Open Queue</span>
                                            <em className="kpi-pill warn">{pendingOrders} pending</em>
                                        </div>
                                        <h2>{totalOrders}</h2>
                                        <p>Total orders recorded →</p>
                                    </div>

                                    <div
                                        className="bento-card clickable"
                                        onClick={() => setActivePage('Customers')}
                                    >
                                        <div className="kpi-top">
                                            <span>Active Clients</span>
                                        </div>
                                        <h2>{totalCustomers}</h2>
                                        <p>Manage directory →</p>
                                    </div>

                                    <div
                                        className="bento-card clickable"
                                        onClick={() => setActivePage('Inventory')}
                                    >
                                        <div className="kpi-top">
                                            <span>Catalog & Stock</span>
                                            {lowStockItems > 0 && (
                                                <em className="kpi-pill danger">{lowStockItems} low</em>
                                            )}
                                        </div>
                                        <h2>{totalProducts}</h2>
                                        <p>Inspect stock levels →</p>
                                    </div>
                                </section>

                                {/* Middle Bento Split: Revenue Chart + Quick Actions */}
                                <section className="bento-middle">
                                    <div className="bento-card chart-card">
                                        <div className="panel-heading">
                                            <div>
                                                <h3>7-Day Revenue Pulse</h3>
                                                <p>Daily settled transactions</p>
                                            </div>
                                            <button
                                                type="button"
                                                className="view-button"
                                                onClick={() => setActivePage('Analytics')}
                                            >
                                                Full Insights →
                                            </button>
                                        </div>

                                        <div className="chart">
                                            {lastSevenDays.map((day, index) => (
                                                <div className="chart-column" key={`${day.label}-${index}`}>
                                                    <div
                                                        className="chart-bar"
                                                        style={{
                                                            height: `${
                                                                day.revenue === 0
                                                                    ? 4
                                                                    : Math.max((day.revenue / highestRevenue) * 100, 8)
                                                            }%`,
                                                            opacity: day.revenue === 0 ? 0.2 : 1,
                                                        }}
                                                        title={`₹${day.revenue.toLocaleString('en-IN')}`}
                                                    />
                                                    <small>{day.label}</small>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="bento-card actions-card">
                                        <div className="panel-heading">
                                            <div>
                                                <h3>Quick Jump</h3>
                                                <p>One-click operations</p>
                                            </div>
                                        </div>

                                        <div className="quick-jump-grid">
                                            <button type="button" onClick={() => setActivePage('Orders')}>
                                                <strong>+ Create Order</strong>
                                                <span>Bill a client & collect payment</span>
                                            </button>
                                            <button type="button" onClick={() => setActivePage('Products')}>
                                                <strong>+ Add Product</strong>
                                                <span>Update catalog & pricing</span>
                                            </button>
                                            <button type="button" onClick={() => setActivePage('Customers')}>
                                                <strong>+ Add Client</strong>
                                                <span>Register a new customer</span>
                                            </button>
                                            <button type="button" onClick={() => setActivePage('Inventory')}>
                                                <strong>Adjust Stock</strong>
                                                <span>{lowStockItems} items need restock</span>
                                            </button>
                                        </div>
                                    </div>
                                </section>

                                {/* Bottom Bento: Recent Transactions */}
                                <section className="bento-card">
                                    <div className="panel-heading">
                                        <div>
                                            <h3>Recent Transactions</h3>
                                            <p>Click any order to collect payment or update status</p>
                                        </div>
                                        <button
                                            type="button"
                                            className="view-button"
                                            onClick={() => setActivePage('Orders')}
                                        >
                                            Open Order Desk →
                                        </button>
                                    </div>

                                    <div className="table-wrapper">
                                        <table>
                                            <thead>
                                                <tr>
                                                    <th>Order</th>
                                                    <th>Client</th>
                                                    <th>Item</th>
                                                    <th>Amount</th>
                                                    <th>Payment</th>
                                                    <th>Status</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {recentOrders.map((order) => (
                                                    <tr
                                                        key={order.id}
                                                        className="clickable-row"
                                                        onClick={() => setActivePage('Orders')}
                                                    >
                                                        <td className="mono">#{String(order.id).slice(-6)}</td>
                                                        <td><strong>{order.customer_name}</strong></td>
                                                        <td>{order.product_name} × {order.quantity}</td>
                                                        <td className="mono">₹{Number(order.total).toLocaleString('en-IN')}</td>
                                                        <td>
                                                            <span
                                                                className={`status ${
                                                                    order.payment_status === 'Paid' ? 'paid' : 'pending'
                                                                }`}
                                                            >
                                                                {order.payment_status || 'Unpaid'}
                                                            </span>
                                                        </td>
                                                        <td>
                                                            <span className={`status ${(order.status || '').toLowerCase()}`}>
                                                                {order.status}
                                                            </span>
                                                        </td>
                                                    </tr>
                                                ))}
                                                {recentOrders.length === 0 && (
                                                    <tr>
                                                        <td colSpan="6">
                                                            No orders yet. Click <strong>+ New Order</strong> above to get started.
                                                        </td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </section>
                            </div>
                        )}
                    </>
                )}
            </main>
        </div>
    )
}

export default App