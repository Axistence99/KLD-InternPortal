import { api } from '../lib/api'
import { useApi } from '../hooks/useApi'
import { AdminPage } from './AdminPortal'
import { ActivityTable } from './ActivityTable'
import { Badge, Icon } from '../components/primitives'
import { Kpi, PageHeading } from '../components/shared'
import { dashboardPlacementMetrics } from './dashboardMetrics'

/**
 * Presentation for the four stat cards. The numbers come from `/api/stats`, which
 * counts the collections, so a card can never disagree with the tables below it.
 */
const KPI_PRESENTATION = [
  { key: 'students', icon: 'users', tone: 'green' },
  { key: 'companies', icon: 'building', tone: 'slate' },
  { key: 'pending', icon: 'file', tone: 'amber' },
  { key: 'certificates', icon: 'shield', tone: 'blue' },
] as const

export function AdminDashboardPage({ onNavigate }: { onNavigate: (page: number) => void }) {
  const { data, loading, error, reload } = useApi(
    () => Promise.all([api.stats(), api.companies(), api.queue(), api.students()]).then(
      ([stats, companies, queue, students]) => ({
        stats: stats.stats, companies: companies.companies, queue: queue.queue,
        students: students.students,
      }),
    ),
    [],
    { refreshIntervalMs: 15000 },
  )

  const stats = data?.stats ?? []
  const companies = data?.companies ?? []
  const pendingCount = data?.queue.length ?? 0

  // Count actual portal students only. Company occupancy also includes external
  // students and must not be presented as a count of portal student records.
  const { placedStudents, placementByField } = dashboardPlacementMetrics(data?.students ?? [])
  const maxField = Math.max(1, ...placementByField.map(entry => entry.count))

  const nearFull = companies.filter(company => company.available <= 2 && company.status !== 'INACTIVE').length

  /** Placed at a company AND every pre-deployment requirement verified. */
  const readyForEndorsement = (data?.students ?? []).filter(student =>
    student.company
    && student.requiredRequirements > 0
    && student.verifiedRequirements === student.requiredRequirements,
  ).length

  const placed = placedStudents.length
  const stampCards = KPI_PRESENTATION.map(presentation => {
    const stat = stats.find(entry => entry.key === presentation.key)
    const total = data?.students.length ?? 0
    const value = presentation.key === 'students' ? total
      : presentation.key === 'companies' ? companies.length
      : presentation.key === 'pending' ? pendingCount : stat?.value ?? 0
    const detail = presentation.key === 'students' ? `${placed} placed`
      : presentation.key === 'companies' ? `${companies.filter(company => company.status === 'ACTIVE' && company.available > 0).length} with open slots`
      : stat?.sub ?? ''
    return {
      key: presentation.key,
      icon: presentation.icon,
      tone: presentation.tone,
      label: stat?.label ?? '',
      value: String(value),
      detail,
      progress: presentation.key === 'students' && total > 0
        ? Math.round((placed / total) * 100)
        : undefined,
    }
  })

  if (error) {
    return <>
      <PageHeading title="Coordinator overview" sub="Monitor placements, requirements, and deployment readiness across the department."/>
      <div className="success-banner" role="alert">
        <Icon name="x"/>
        <div><b>Could not load the dashboard</b><span>{error}</span></div>
        <button className="text-btn" onClick={() => void reload()}>Try again</button>
      </div>
    </>
  }

  return <>
    <PageHeading
      title="Coordinator overview"
      sub="Monitor placements, requirements, and deployment readiness across the department."
    />

    <div className="kpi-grid">
      {/* The placeholder cards used to render while the stats were loading, with
          every label set to "…". Because the label *was* the React key, the real
          cards then arrived with different keys and React appended them next to
          the placeholders instead of replacing them, leaving three orphan cards
          showing "—" for good. Nothing is rendered until there is data, and the
          key is the stable stat key rather than the label. */}
      {!loading && stampCards.map(({ key, ...card }) => <Kpi key={key} {...card}/>)}
    </div>

    <div className="two-col admin-overview">
      <section className="panel">
        <div className="panel-head"><div><h2>Action center</h2><p>Items requiring coordinator attention</p></div></div>
        <div className="action-list">
          <button onClick={() => onNavigate(AdminPage.VerificationQueue)}>
            <div className="feed-icon amber"><Icon name="file"/></div>
            <div><b>{pendingCount} requirement{pendingCount === 1 ? '' : 's'} await review</b><span>Submitted documents waiting on a coordinator decision</span></div>
            <Badge tone="amber">Review queue</Badge><Icon name="chevron"/>
          </button>
          <button onClick={() => onNavigate(AdminPage.Companies)}>
            <div className="feed-icon rose"><Icon name="building"/></div>
            <div><b>{nearFull} compan{nearFull === 1 ? 'y' : 'ies'} near full capacity</b><span>Two or fewer slots remain at each location</span></div>
            <Badge tone="rose">Capacity alert</Badge><Icon name="chevron"/>
          </button>
          <button onClick={() => onNavigate(AdminPage.BatchGenerator)}>
            <div className="feed-icon emerald"><Icon name="users"/></div>
            <div><b>{readyForEndorsement} intern{readyForEndorsement === 1 ? '' : 's'} ready for endorsement</b><span>Company selected and every requirement verified</span></div>
            <Badge tone="emerald">Ready</Badge><Icon name="chevron"/>
          </button>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head"><div><h2>Placement by field</h2><p>{placementByField.reduce((sum, entry) => sum + entry.count, 0)} currently placed interns</p></div></div>
        {!loading && placementByField.length === 0 && <p className="dashboard-empty">No students have been placed yet.</p>}
        {placementByField.map(entry =>
          <div className="bar-stat" key={entry.field}>
            <div><span>{entry.field}</span><b>{entry.count}</b></div>
            <div><i style={{ width: `${Math.round((entry.count / maxField) * 100)}%` }}/></div>
          </div>,
        )}
      </section>
    </div>

    <section className="panel">
      <div className="panel-head">
        <div><h2>Recent department activity</h2><p>Latest changes across intern records</p></div>
        <button className="text-btn" onClick={() => onNavigate(AdminPage.AuditLogs)} aria-label="View audit logs">View audit logs</button>
      </div>
      <ActivityTable compact/>
    </section>
  </>
}
