import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { Waves, Sun, Moon, Users, CreditCard, MessageCircle } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'

const LEDGER_ROWS = [
  { no: 'INV-2026-0412', amt: '₹18,400', status: 'paid' },
  { no: 'INV-2026-0413', amt: '₹6,250', status: 'pending' },
  { no: 'INV-2026-0414', amt: '₹42,000', status: 'paid' },
  { no: 'INV-2026-0415', amt: '₹3,180', status: 'paid' },
  { no: 'INV-2026-0416', amt: '₹11,750', status: 'pending' },
  { no: 'INV-2026-0417', amt: '₹27,900', status: 'paid' },
]

const FEATURES = [
  { icon: Users, text: 'Multi-tenant workspace with role-based access for your whole team' },
  { icon: CreditCard, text: 'Accept payments instantly with built-in Razorpay checkout' },
  { icon: MessageCircle, text: 'Automatic WhatsApp & SMS reminders for overdue invoices' },
]

function LedgerRow({ no, amt, status }) {
  return (
    <div className="auth-ledger-row">
      <span className="inv-no">{no}</span>
      <span className="inv-amt">{amt}</span>
      <span className={`auth-ledger-status ${status}`}>{status}</span>
    </div>
  )
}

function BrandPanel() {
  return (
    <aside className="auth-brand-panel">
      <div className="access-bar"><span><Waves />BillingPro</span></div>
      <div>
        <h2 className="auth-brand-headline">Billing that keeps pace with your business.</h2>
        <p className="auth-brand-sub">
          Invoices, inventory, and payments in one place — built for teams who'd
          rather spend time closing deals than chasing spreadsheets.
        </p>

        <div className="auth-feature-list">
          {FEATURES.map(({ icon: Icon, text }) => (
            <div className="auth-feature-item" key={text}>
              <span className="auth-feature-icon"><Icon className="h-4 w-4" /></span>
              <span className="auth-feature-text">{text}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="auth-ledger" aria-hidden="true">
        <div className="auth-ledger-track">
          {[0, 1].map(copy => (
            <div key={copy}>
              {LEDGER_ROWS.map(row => <LedgerRow key={row.no} {...row} />)}
            </div>
          ))}
        </div>
      </div>
    </aside>
  )
}

export default function AuthLayout() {
  const { isAuthenticated } = useAuth()
  const { isDark, toggleTheme } = useTheme()
  const { pathname } = useLocation()
  const split = ['/login', '/register'].includes(pathname.replace(/\/$/, ''))
  if (isAuthenticated) return <Navigate to="/dashboard" replace />

  return (
    <main className="access" data-split={split}>
      {split && <BrandPanel />}
      <section className="auth-card">
        <header className="access-bar">
          <span><Waves />BillingPro</span>
          <button type="button" aria-label="Toggle theme" onClick={toggleTheme}>
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </header>
        <div className="access-form"><Outlet /></div>
      </section>
    </main>
  )
}
