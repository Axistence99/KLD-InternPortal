import { PLACEMENT_BY_FIELD } from '../data/mockData'
import { AdminPage } from './AdminPortal'
import { ActivityTable } from './ActivityTable'
import { Badge, Icon } from '../components/primitives'
import { Kpi, PageHeading } from '../components/shared'

const KPI_CARDS = [
  { icon: 'users', tone: 'green', label: 'TOTAL BS PSYCH INTERNS', value: '600', detail: '+24 from last semester', progress: undefined },
  { icon: 'shield', tone: 'blue', label: 'PLACED & VERIFIED', value: '412 / 600', detail: '68.7% deployment ready', progress: 69 },
  { icon: 'file', tone: 'amber', label: 'PENDING REVIEWS', value: '48', detail: '12 waiting over 48 hours', progress: undefined },
  { icon: 'building', tone: 'slate', label: 'ACTIVE PARTNER HTES', value: '34', detail: '128 total slots available', progress: undefined },
] as const

export function AdminDashboardPage({ onNavigate }: { onNavigate: (page: number) => void }) {
  return <>
    <PageHeading
      eyebrow="BS PSYCHOLOGY DEPARTMENT"
      title="Coordinator overview"
      sub="Monitor placements, requirements, and deployment readiness across the department."
      action={<button className="btn btn-primary" onClick={() => onNavigate(AdminPage.Companies)}><Icon name="plus"/> Add partner HTE</button>}
    />

    <div className="kpi-grid">
      {KPI_CARDS.map(card => <Kpi key={card.label} {...card}/>)}
    </div>

    <div className="two-col admin-overview">
      <section className="panel">
        <div className="panel-head"><div><h2>Action center</h2><p>Items requiring coordinator attention</p></div></div>
        <div className="action-list">
          <button onClick={() => onNavigate(AdminPage.VerificationQueue)}>
            <div className="feed-icon amber"><Icon name="file"/></div>
            <div><b>48 requirements await review</b><span>12 have been pending for more than 48 hours</span></div>
            <Badge tone="amber">Review queue</Badge><Icon name="chevron"/>
          </button>
          <button onClick={() => onNavigate(AdminPage.Companies)}>
            <div className="feed-icon rose"><Icon name="building"/></div>
            <div><b>4 companies near full capacity</b><span>Fewer than 2 slots remain at each location</span></div>
            <Badge tone="rose">Capacity alert</Badge><Icon name="chevron"/>
          </button>
          <button onClick={() => onNavigate(AdminPage.BatchGenerator)}>
            <div className="feed-icon emerald"><Icon name="users"/></div>
            <div><b>18 interns ready for endorsement</b><span>All pre-deployment requirements verified</span></div>
            <Badge tone="emerald">Ready</Badge><Icon name="chevron"/>
          </button>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head"><div><h2>Placement by field</h2><p>412 currently placed interns</p></div></div>
        {PLACEMENT_BY_FIELD.map(entry =>
          <div className="bar-stat" key={entry.field}>
            <div><span>{entry.field}</span><b>{entry.count}</b></div>
            <div><i style={{ width: `${entry.share}%` }}/></div>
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
