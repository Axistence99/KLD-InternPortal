import { useState } from 'react'
import { Badge, Icon } from '../components/primitives'
import { PageHeading } from '../components/shared'
import { ActivityTable } from './ActivityTable'

/**
 * Activity trail, read from the database.
 *
 * This used to say records were "immutable and retained according to
 * institutional policy" while rendering a hard-coded sample. The table now shows
 * real rows written by the API on every action, so the claim is at least true of
 * this build. Retention and immutability are still not enforced — see the note
 * in DOCUMENTATION.md — so the badge describes the schema, not a certified
 * records-management system.
 */
export function AuditLogsPage() {
  const [query, setQuery] = useState('')

  return <>
    <PageHeading
      title="Audit logs & reports"
      sub="Activity trail written by the API on every recorded action."
      action={<button className="btn btn-outline" disabled title="Export is not implemented yet"><Icon name="download"/> Export audit report</button>}
    />

    <div className="compliance-note">
      <Icon name="shield"/>
      <div>
        <b>Activity records come from the database</b>
        <span>Each row is written by the API when an action happens. Retention periods and immutability are not yet enforced.</span>
      </div>
      <Badge tone="emerald">Live records</Badge>
    </div>

    <div className="filterbar">
      <div className="searchbox">
        <Icon name="search"/>
        <input
          placeholder="Search user, action, or record..."
          aria-label="Search audit log"
          value={query}
          onChange={event => setQuery(event.target.value)}
        />
      </div>
    </div>

    <section className="panel">
      <ActivityTable searchQuery={query}/>
    </section>
  </>
}
