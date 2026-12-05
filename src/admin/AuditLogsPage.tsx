import { Badge, Icon } from '../components/primitives'
import { PageHeading } from '../components/shared'
import { ActivityTable } from './ActivityTable'

/** Read-only activity trail. In this prototype the log is a fixed constant. */
export function AuditLogsPage({ certificateIssued }: { certificateIssued: boolean }) {
  return <>
    <PageHeading
      title="Audit logs & reports"
      sub="Read-only activity trail maintained for RA 10173 and ISO 15489-1 compliance."
      action={<button className="btn btn-outline"><Icon name="download"/> Export audit report</button>}
    />

    <div className="compliance-note">
      <Icon name="shield"/>
      <div><b>Compliance record integrity enabled</b><span>Activity records are immutable and retained according to institutional policy.</span></div>
      <Badge tone="emerald">RA 10173 · ISO 15489-1</Badge>
    </div>

    <div className="filterbar">
      <div className="searchbox"><Icon name="search"/><input placeholder="Search user, action, or record..." aria-label="Search audit log"/></div>
      <select aria-label="Filter by action type"><option>All action types</option></select>
      <input type="date" aria-label="Filter from date"/>
    </div>

    <section className="panel"><ActivityTable certificateIssued={certificateIssued}/></section>
  </>
}
