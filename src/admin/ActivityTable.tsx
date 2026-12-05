import { ACTIVITY_LOG, CERTIFICATE_ISSUED_ACTIVITY } from '../data/mockData'

const FULL_TABLE_COLUMNS = ['Timestamp', 'User Role & Email', 'Action Type', 'Target Record', 'IP Address', 'State Details']
const COMPACT_TABLE_COLUMNS = ['Timestamp', 'User Role & Email', 'Action Type', 'Target Record']

/**
 * Read-only activity trail. Rows come straight from a constant, so issuing a
 * certificate only prepends a canned row — nothing is appended at runtime.
 */
export function ActivityTable({ compact = false, certificateIssued = false, searchQuery = '', onInspect }: {
  compact?: boolean
  certificateIssued?: boolean
  searchQuery?: string
  onInspect?: (row: (typeof ACTIVITY_LOG)[number]) => void
}) {
  const allRows = certificateIssued ? [CERTIFICATE_ISSUED_ACTIVITY, ...ACTIVITY_LOG] : ACTIVITY_LOG
  const needle = searchQuery.trim().toLowerCase()
  // The log is a constant, so search filters the sample rather than a live trail.
  const rows = needle
    ? allRows.filter(row => [row.actor, row.action, row.target, row.timestamp].some(value => value.toLowerCase().includes(needle)))
    : allRows
  const columns = compact ? COMPACT_TABLE_COLUMNS : FULL_TABLE_COLUMNS
  const visibleRows = rows.slice(0, compact ? 3 : 6)

  // Keyboard users need to reach the horizontally scrolling table at narrow widths.
  return <div className="table-wrap" tabIndex={0} role="region" aria-label="Activity log table">
    <table>
      <thead><tr>{columns.map(column => <th key={column}>{column}</th>)}</tr></thead>
      <tbody>
        {visibleRows.map(row =>
          <tr key={row.timestamp}>
            <td>{row.timestamp}</td>
            <td>{row.actor}</td>
            <td><code>{row.action}</code></td>
            <td>{row.target}</td>
            {!compact && <>
              <td>{row.ipAddress}</td>
              <td><button className="text-btn" onClick={() => onInspect?.(row)}>View before / after</button></td>
            </>}
          </tr>,
        )}
      </tbody>
    </table>
  </div>
}
