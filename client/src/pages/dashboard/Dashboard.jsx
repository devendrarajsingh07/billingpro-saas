import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, ChartNoAxesCombined } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../components/vision-ui/tabs'
import { Stack, Split, Figures, Ranking, FlowChart, StatusPie } from '../../components/vision-ui/Analytics'
import api from '../../services/api'
import { formatCurrency, formatDate } from '../../utils/formatters'
import Skeleton from '../../components/ui/Skeleton'
import Badge from '../../components/ui/Badge'
import { useAuth } from '../../context/AuthContext'

/* ─── tiny helpers ─────────────────────────────────────────── */
function getGreeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good Morning'
  if (h < 17) return 'Good Afternoon'
  return 'Good Evening'
}


export default function Dashboard() {
  const [data, setData]     = useState(null)
  const [loading, setLoading] = useState(true)
  const { company, user }   = useAuth()

  useEffect(() => {
    let current = true
    async function fetchDashboard() {
      try {
        const res = await api.get('/api/v1/reports/dashboard')
        if (current) setData(res.data.data)
      } catch (err) {
        console.error('[Dashboard] Failed to fetch analytics:', err)
      } finally {
        if (current) setLoading(false)
      }
    }
    fetchDashboard()
    return () => { current = false }
  }, [])


  const { kpis: k, charts, recentInvoices, recentActivity } = data || {}
  const money = value => formatCurrency(value, company?.currency_code || 'INR')
  return (
    <main className="vision-home">
      {loading ? <Skeleton className="h-64" /> : !data ?
        <p role="alert">Dashboard unavailable. <button onClick={()=>window.location.reload()}>Retry</button></p> :
        <>
          <header className="v-intro">
            <p>{getGreeting()}, {user?.name?.split(' ')[0] || 'there'}</p>
            <h1>Total revenue <strong>{money(k.totalRevenue)}</strong></h1>
            <div>
              <Link to="/invoices?create=true"><Plus />New Invoice</Link>
              <Link to="/reports"><ChartNoAxesCombined />View Reports</Link>
            </div>
          </header>
          <Tabs defaultValue="overview" className="v-lens">
            <TabsList aria-label="Dashboard views">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="rankings">Rankings</TabsTrigger>
              <TabsTrigger value="ledger">Ledger</TabsTrigger>
            </TabsList>
            <TabsContent value="overview">
              <Split>
                <Stack title="Cash flow">
                  <FlowChart rows={charts.revenueTrend} money={money} />
                </Stack>
                <Stack title="Invoice status">
                  <StatusPie rows={charts.invoiceStatus} money={money} />
                </Stack>
              </Split>
              <Figures items={[
                ['Monthly revenue',money(k.monthlyRevenue)],
                ['Outstanding',money(k.totalOutstanding)],
                ['Pending invoices',k.pendingInvoices],
                ['Customers',k.customers],
              ]} />
            </TabsContent>
            <TabsContent value="rankings">
              <Split>
                <Stack title="Top customers"><Ranking rows={charts.topCustomers} money={money} /></Stack>
                <Stack title="Best selling products"><Ranking rows={charts.bestSellers} money={money} /></Stack>
              </Split>
              <Figures items={[
                ['Products',k.products],['Low stock',k.lowStock],
                ['Stock health', k.products ? Math.round(100*(k.products-k.lowStock)/k.products)+'%' : '—'],
                ['In stock above threshold',(k.products-k.lowStock)+' / '+k.products],
              ]} />
            </TabsContent>
            <TabsContent value="ledger">
              <Split>
                <Stack title="Recent invoices" action={<Link to="/invoices">View all</Link>}>
                  <div className="v-table"><table>
                    <thead><tr>{['Invoice','Customer','Date','Amount','Status'].map(h=><th key={h}>{h}</th>)}</tr></thead>
                    <tbody>{recentInvoices.map(inv=><tr key={inv.id}>
                      <td>{inv.invoice_no}</td><td>{inv.customer_name}</td><td>{formatDate(inv.date)}</td>
                      <td>{money(inv.grand_total)}</td><td><Badge status={inv.status} /></td>
                    </tr>)}</tbody>
                  </table></div>
                  {!recentInvoices.length && <p className="v-empty">No recent invoices</p>}
                </Stack>
                <Stack title="Activity" action={<Link to="/activity">View all</Link>}>
                  {recentActivity.map(a=><p key={a.id} className="v-event">
                    <span><b>{a.user_name || 'System'}</b> {a.action} {a.entity_type}</span>
                    <time>{a.created_at && new Date(a.created_at).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'})}</time>
                  </p>)}
                  {!recentActivity.length && <p className="v-empty">No recent activity</p>}
                </Stack>
              </Split>
              <Figures items={[
                ['Collected',money(k.totalCollected)],
                ['Collection rate',k.totalRevenue ? Math.round(100*k.totalCollected/k.totalRevenue)+'%' : '—'],
                ['Today',money(k.todayRevenue)],['Monthly revenue',money(k.monthlyRevenue)],
              ]} />
            </TabsContent>
          </Tabs>
        </>
      }
    </main>
  )
}
