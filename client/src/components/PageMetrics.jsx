export default function PageMetrics({ figures }) {
  return (
    <div className="page-metrics">
      <small>On this page</small>
      <dl>
        {figures.map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
    </div>
  )
}
