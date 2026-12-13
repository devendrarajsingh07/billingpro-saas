import { useState } from 'react'
import { Separator } from './separator'

export function Stack({ title, action, children }) {
  return <section className="v-stack">
    <header><h2>{title}</h2>{action}</header>
    {children}
  </section>
}

export function Split({ children }) {
  return <div className="v-split">
    {children[0]}<Separator orientation="vertical" />{children[1]}
  </div>
}

export function Figures({ items }) {
  return <dl className="v-figures">{items.map(([name,value]) =>
    <div key={name}><dt>{name}</dt><dd>{value}</dd></div>
  )}</dl>
}

const compact = new Intl.NumberFormat('en', { notation:'compact', maximumFractionDigits:1 })
const series = [['revenue','Revenue'],['collected','Collected']]
function curve(points) {
  return points.map(([x,y],i) => {
    if (!i) return 'M' + x + ',' + y
    const [prevX,prevY] = points[i-1]
    const mid = (x+prevX)/2
    return 'C' + [mid,prevY,mid,y,x,y].join(' ')
  }).join(' ')
}

export function FlowChart({ rows, money }) {
  const [index, setIndex] = useState(null)
  if (!rows.length) return <p className="v-empty">No invoiced revenue yet</p>
  const max = Math.max(1,...rows.flatMap(row => series.map(([key]) => row[key])))
  const x = i => rows.length === 1 ? 300 : 8 + i*584/(rows.length-1)
  const y = value => 154 - value/max*142
  const selected = rows[index]
  return <div className="v-flow">
    <div className="v-key">{series.map(([key,label],i) =>
      <span key={key}><i style={{background: 'var(--line'+i+')'}} />{label} {selected && money(selected[key])}</span>
    )}</div>
    <div className="v-plot" onMouseLeave={() => setIndex(null)}>
      {[0,1,2,3].map(i => <small key={i} style={{top:(12+i*47.33)/1.6+'%'}}>{compact.format(max*(3-i)/3)}</small>)}
      <svg viewBox="0 0 600 160" preserveAspectRatio="none" aria-hidden="true">
        {[12,59,106,154].map(v => <path key={v} d={'M0 '+v+'H600'} stroke="var(--edge)" />)}
        {series.map(([key],i) => <path key={key} d={curve(rows.map((r,j)=>[x(j),y(r[key])]))}
          stroke={'var(--line'+i+')'} strokeWidth={3} fill="none" vectorEffect="non-scaling-stroke" />)}
      </svg>
      {rows.map((row,i) => <button key={row.month}
        style={{left:x(i)/6+'%',width:Math.min(100/rows.length, i===0 || i===rows.length-1 ? 6 : 14)+'%'}}
        onMouseEnter={()=>setIndex(i)} onFocus={()=>setIndex(i)} onBlur={()=>setIndex(null)} onClick={()=>setIndex(i)}
        aria-label={row.month+', revenue '+money(row.revenue)+', collected '+money(row.collected)}>
        {series.map(([key],j) => <i key={key} style={{top:y(row[key])/1.6+'%',borderColor:'var(--line'+j+')'}} />)}
        <span>{new Date(row.month+'-01T12:00:00').toLocaleString('en',{month:'short'})}</span>
      </button>)}
    </div>
  </div>
}

const colors = ['var(--line0)','var(--line1)','#30b6ba','#f59068','#eb5994','#596276','#ddad27','#539ef1']
export function StatusPie({ rows, money }) {
  const total = rows.reduce((sum,r)=>sum+r.count,0)
  const [active,setActive] = useState(null)
  const focus = rows[active]
  return <div className="v-pie">
    <div>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="42" stroke="var(--edge)" strokeWidth="13" fill="none" />
        {rows.map(({count,status},i)=>{
          const offset = rows.slice(0,i).reduce((sum,r)=>sum+r.count,0)
          return <circle key={status} cx="50" cy="50" r="42" fill="none" transform="rotate(-90 50 50)"
            pathLength={total} strokeDasharray={count+' '+total} strokeDashoffset={-offset}
            stroke={colors[i%colors.length]} strokeWidth={active===i?15:12} />
        })}
      </svg>
      <strong>{focus?.count ?? total}<small>{focus?.status ?? 'Invoices'}</small></strong>
    </div>
    <div>{rows.map((r,i)=><button key={r.status} onFocus={()=>setActive(i)} onBlur={()=>setActive(null)}
      onMouseEnter={()=>setActive(i)} onMouseLeave={()=>setActive(null)} onClick={()=>setActive(i)}>
      <i style={{background:colors[i%colors.length]}} />{r.status}<b>{Math.round(r.count*100/total)}%</b>
    </button>)}
    {focus && <small>{money(focus.amount)}</small>}
    {!total && 'No invoices yet'}</div>
  </div>
}

export function Ranking({ rows, money }) {
  const max = Math.max(1,...rows.map(r=>r.value))
  if (!rows.length) return <p className="v-empty">No sales yet</p>
  return <ol className="v-ranking">{rows.map((r,i)=>
    <li key={i}><span>{r.name}</span><b>{money(r.value)}</b>
      <meter min="0" max={max} value={r.value} aria-label={r.name} />
    </li>)}</ol>
}
