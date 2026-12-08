import { api, type ApiActivityRow } from '../lib/api'
import { useApi } from '../hooks/useApi'

const FULL_TABLE_COLUMNS = ['Timestamp', 'User Role & Email', 'Action Type', 'Target Record', 'IP Address', 'State Details']
const COMPACT_TABLE_COLUMNS = ['Timestamp', 'User Role & Email', 'Action Type', 'Target Record']

/**
 * Read-only activity trail, read from the `activities` collection.
 *
 * Every write in the API appends a row, so this is a real audit log now: it
 * records who did what, when, and from which address. The previous version
 * rendered a constant and prepended one canned row when a certificate was
 * issued, which meant the log could not testify to anything.
 */
export function ActivityTable({ compact = false, searchQuery = '', limit }: {
  compact?: boolean
  searchQuery?: string
  /** Compact mode shows 3 rows, the full page shows up to 50. */
  limit?: number
}) {
  const { data, loading, error } = useApi(() => api.activity(1, compact ? 10 : 50), [compact], { refreshIntervalMs: 15000 })
  const allRows: ApiActivityRow[] = data?.activity ?? []

  const needle = searchQuery.trim().toLowerCase()
  const rows = needle
    ? allRows.filter(row =>
        [row.actor, row.action, row.target, row.ipAddress].some(value =>
          value?.toLowerCase().includes(needle),
        ),
      )
    : allRows
  const columns = compact ? COMPACT_TABLE_COLUMNS : FULL_TABLE_COLUMNS
  const visibleRows = rows.slice(0, limit ?? (compact ? 3 : 50))

  if (error) {
    return <div className="empty-state" role="alert">
      Could not load the activity log. {error}
    </div>
  }

  if (loading) {
    return <div className="empty-state" role="status">Loading activity…</div>
  }

  if (allRows.length === 0) {
    return <div className="empty-state" role="status">
      No activity recorded yet. Actions taken in the workspace appear here.
    </div>
  }

  // Keyboard users need to reach the horizontally scrolling table at narrow widths.
  return <div className="table-wrap" tabIndex={0} role="region" aria-label="Activity log table">
    <table>
      <thead><tr>{columns.map(column => <th key={column}>{column}</th>)}</tr></thead>
      <tbody>
        {visibleRows.map(row =>
          <tr key={row.id}>
            <td>{new Date(row.timestamp).toLocaleString()}</td>
            <td><b>{row.actor}</b></td>
            <td>{row.action}</td>
            <td>{row.target}</td>
            {!compact && <>
              <td><code>{row.ipAddress || '—'}</code></td>
              {/* NOTE(review): decorative constant — every row renders "Recorded" regardless of content */}
              <td><span className="green-text">Recorded</span></td>
            </>}
          </tr>,
        )}
      </tbody>
    </table>
    {visibleRows.length === 0 && <div className="empty-state">No activity matches that search.</div>}
  </div>
}
