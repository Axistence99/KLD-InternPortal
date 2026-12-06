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
export function downloadTextFile(filename: string, contents: string | Uint8Array, mimeType = 'text/csv') {
  /**
   * A Uint8Array is written as-is; text gets a byte-order mark so Excel opens a
   * UTF-8 CSV correctly. A PDF must never receive the mark, or its header stops
   * starting with %PDF and readers refuse the file.
   */
  const parts: BlobPart[] = typeof contents === 'string'
    ? ['\uFEFF', contents]
    // Copied into a fresh ArrayBuffer so the type is a plain ArrayBuffer view,
    // which is what BlobPart accepts; a Uint8Array may be backed by a
    // SharedArrayBuffer, which it does not.
    : [new Uint8Array(contents).buffer]
  const blob = new Blob(parts, { type: mimeType === 'application/pdf' ? mimeType : `${mimeType};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
