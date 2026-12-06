/**
 * Minimal CSV writer.
 *
 * Values are quoted and embedded quotes doubled, which is the only escaping RFC
 * 4180 requires. It matters here: an audit row's target field contains text typed
 * by a user, so a comma or newline in it would otherwise shift every later column
 * and quietly corrupt the report.
 */
export function toCsv(columns: string[], rows: (string | null | undefined)[][]): string {
  const escape = (value: string | null | undefined) => {
    const text = value ?? ''
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
  }
  return [columns, ...rows].map(row => row.map(escape).join(',')).join('\r\n')
}

/**
 * Hands a string to the browser as a file download.
 *
 * A Blob URL keeps this dependency-free. Excel on Windows opens a UTF-8 CSV
 * correctly only when it starts with a byte-order mark, so one is prepended.
 */
export function downloadTextFile(filename: string, contents: string, mimeType = 'text/csv') {
  const blob = new Blob(['\uFEFF', contents], { type: `${mimeType};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
