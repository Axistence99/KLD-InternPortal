import { useState } from 'react'
import { Badge, Icon } from '../components/primitives'
import { PageHeading } from '../components/shared'
import { api } from '../lib/api'
import { toCsv, downloadTextFile } from '../lib/csv'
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
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState('')

  /**
   * Exports what the table is showing, honouring the search box.
   *
   * The rows are re-read from the API rather than scraped from the DOM so the
   * file cannot disagree with the database. The button used to be permanently
   * disabled with "Export is not implemented yet", which is the one kind of dead
   * control this pass set out to remove.
   */
  const exportReport = async () => {
    setExporting(true)
    setExportError('')
    try {
      // The API caps a page at 100 rows, and asking for more is a 400 rather
      // than a silently clamped result, so pages are walked one at a time until
      // the log is exhausted.
      const collected: Awaited<ReturnType<typeof api.activity>>['activity'] = []
      for (let page = 1; page <= 20; page += 1) {
        const { activity } = await api.activity(page, 100)
        collected.push(...activity)
        if (activity.length < 100) break
      }
      const activity = collected
      const needle = query.trim().toLowerCase()
      const rows = (needle
        ? activity.filter(row =>
            [row.actor, row.action, row.target, row.ipAddress].some(value =>
              value?.toLowerCase().includes(needle),
            ),
          )
        : activity
      ).map(row => [row.timestamp, row.actor, row.action, row.target, row.ipAddress])

      if (!rows.length) {
        setExportError('There is nothing matching that search to export.')
        return
      }
      const stamp = new Date().toISOString().slice(0, 10)
      downloadTextFile(
        `kld-audit-log-${stamp}.csv`,
        toCsv(['Timestamp', 'User', 'Action', 'Target', 'IP Address'], rows),
      )
    } catch {
      setExportError('Could not export the audit log. Is the API running?')
    } finally {
      setExporting(false)
    }
  }

  return <>
    <PageHeading
      title="Audit logs & reports"
      sub="Activity trail written by the API on every recorded action."
      action={<button
        className="btn btn-outline"
        onClick={() => void exportReport()}
        disabled={exporting}
        title="Download the rows currently shown as a CSV file"
      ><Icon name="download"/> {exporting ? 'Exporting…' : 'Export audit report'}</button>}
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

    {exportError && <div className="validation error" role="alert">{exportError}</div>}

    <section className="panel">
      <ActivityTable searchQuery={query}/>
    </section>
  </>
}
