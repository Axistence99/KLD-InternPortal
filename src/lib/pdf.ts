/**
 * A very small PDF writer, enough for the formal letters and certificates this
 * app produces.
 *
 * Runs in the browser, so it cannot use Node's Buffer. Every byte string is
 * written one character per byte (see toBytes below) and offsets are measured
 * on those Latin-1-range strings. An earlier version used Buffer and failed at
 * runtime with "Buffer is not defined" the moment the generate button was
 * pressed; a later one used TextEncoder, which is why the first draft of this
 * note said TextEncoder — the offsets must be byte offsets either way.
 *
 * The project deliberately carries no PDF library: the documents are a heading, a
 * few paragraphs and print rules, and the dependency would outweigh the code it
 * replaces. This writer lays out plain text on A4 and computes a correct xref
 * table, which is the part a reader will reject the file over.
 */

type Line = { text: string; size: number; bold?: boolean; gapAfter?: number }

const PAGE = { width: 595, height: 842, margin: 64 }

/** Escapes the characters that would end a PDF string literal early. */
function escapeText(value: string): string {
  return String(value)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    // The standard fonts are single-byte; anything outside Latin-1 is replaced
    // rather than emitting bytes that would corrupt the string.
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '?')
}

/**
 * Wraps text to `maxChars`, breaking on spaces. A deliberately crude metric: it
 * assumes average character width, which is accurate enough for a body copy block
 * and avoids dragging a font metrics table in.
 */
function wrapParagraph(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    if (!current.length) current = word
    else if ((current + ' ' + word).length <= maxChars) current += ' ' + word
    else {
      lines.push(current)
      current = word
    }
  }
  if (current.length) lines.push(current)
  return lines
}

export type DocumentSpec = {
  heading: string
  body: string[]
  /** Names to print in a centred block, e.g. the endorsed interns. */
  names?: string[]
  /** Printed at the foot above the signature rule. */
  placeAndDate: string
  signatory: string
  signatoryTitle: string
}

/** Encodes a latin1-range string to bytes, one character per byte. */
function toBytes(text: string): Uint8Array {
  const bytes = new Uint8Array(text.length)
  for (let index = 0; index < text.length; index += 1) {
    bytes[index] = text.charCodeAt(index) & 0xff
  }
  return bytes
}

/** Renders a document spec as a single-page PDF. Returns the raw bytes. */
export function buildDocumentPdf(spec: DocumentSpec): Uint8Array {
  const { width, height, margin } = PAGE
  const commands: string[] = []
  let y = height - margin

  const centered = (text: string, size: number, bold: boolean) => {
    // Helvetica averages roughly 0.5em per character; close enough for centring.
    const approxWidth = text.length * size * (bold ? 0.56 : 0.5)
    const x = Math.max(margin, (width - approxWidth) / 2)
    commands.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${x.toFixed(1)} ${y.toFixed(1)} Td (${escapeText(text)}) Tj ET`)
  }
  const left = (text: string, size: number) => {
    commands.push(`BT /F1 ${size} Tf ${margin} ${y.toFixed(1)} Td (${escapeText(text)}) Tj ET`)
  }

  centered('KOLEHIYO NG LUNGSOD NG DASMARIÑAS', 13, true)
  y -= 17
  centered('Office of Student Industry Relations', 10, false)
  y -= 13
  centered('City of Dasmariñas, Province of Cavite', 9, false)
  y -= 14
  commands.push(`${margin} ${y.toFixed(1)} m ${(width - margin).toFixed(1)} ${y.toFixed(1)} l S`)
  y -= 42

  centered(spec.heading, 12, true)
  y -= 34

  for (const paragraph of spec.body) {
    for (const line of wrapParagraph(paragraph, 78)) {
      left(line, 11)
      y -= 16
    }
    y -= 8
  }

  if (spec.names?.length) {
    y -= 4
    for (const name of spec.names) {
      left(`   ${name}`, 11)
      y -= 16
    }
    y -= 8
  }

  y -= 30
  left(spec.placeAndDate, 11)
  y -= 56
  commands.push(`BT /F1 10 Tf ${margin} ${y.toFixed(1)} Td (_____________________________) Tj ET`)
  y -= 16
  commands.push(`BT /F2 10 Tf ${margin} ${y.toFixed(1)} Td (${escapeText(spec.signatory)}) Tj ET`)
  y -= 14
  left(spec.signatoryTitle, 9)

  const content = commands.join('\n')
  const contentBytes = toBytes(content)
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] ` +
      '/Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${contentBytes.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  ]

  let pdf = '%PDF-1.4\n'
  const offsets: number[] = []
  objects.forEach((body, index) => {
    // Every character written above is single-byte, so string length is byte
    // offset. Measuring with Buffer.byteLength was the original mistake.
    offsets.push(pdf.length)
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`
  })
  const xrefStart = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const offset of offsets) pdf += `${String(offset).padStart(10, '0')} 00000 n \n`
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`

  return toBytes(pdf)
}
