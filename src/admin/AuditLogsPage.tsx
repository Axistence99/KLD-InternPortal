import { useState } from 'react'
import { EmptyState, PrototypeNotice } from '../components/feedback'
import { Badge, Icon } from '../components/primitives'
import { PageHeading } from '../components/shared'
import { ActivityTable } from './ActivityTable'

/** Read-only activity trail. In this prototype the log is a fixed constant. */
export function AuditLogsPage({ certificateIssued }: { certificateIssued: boolean }) {
  const [notice, setNotice] = useState<{ title: string; body: string } | null>(null)
  const [query, setQuery] = useState('')

  return <>
    <PageHeading
      title="Audit logs & reports"
      sub="Read-only activity trail maintained for RA 10173 and ISO 15489-1 compliance."
      action={<button className="btn btn-outline" onClick={() => setNotice({
        title: 'Export is not connected yet',
        body: 'The audit trail is a fixed sample in this build. In the deployed system this would download a signed CSV of the activity log.',
      })}><Icon name="download"/> Export audit report</button>}
    />

    <div className="compliance-note">
      <Icon name="shield"/>
      <div><b>Compliance record integrity enabled</b><span>Activity records are immutable and retained according to institutional policy.</span></div>
      <Badge tone="emerald">RA 10173 · ISO 15489-1</Badge>
    </div>

    <div className="filterbar">
      <div className="searchbox"><Icon name="search"/><input placeholder="Search user, action, or record..." aria-label="Search audit log" value={query} onChange={event => setQuery(event.target.value)}/></div>
      <select aria-label="Filter by action type"><option>All action types</option></select>
      <input type="date" aria-label="Filter from date"/>
    </div>

    <section className="panel">
      <ActivityTable
        certificateIssued={certificateIssued}
        searchQuery={query}
        onInspect={row => setNotice({
          title: `${row.action} — ${row.target}`,
          body: `Recorded against ${row.actor}. The stored before/after snapshot is not part of this build, so there is no diff to show.`,
        })}
      />
      {query && <EmptyState
        icon="activity"
        title="No activity matches that search"
        body="Try a shorter search term, or clear it to see the whole trail."
        action={{ label: 'Clear search', onClick: () => setQuery('') }}
      />}
    </section>

    {notice && <PrototypeNotice title={notice.title} body={notice.body} onClose={() => setNotice(null)}/>}
  </>
}
