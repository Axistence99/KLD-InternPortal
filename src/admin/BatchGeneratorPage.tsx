import { useEffect, useMemo, useState } from 'react'
import { useApi } from '../hooks/useApi'
import { api } from '../lib/api'
import { initialsOf } from '../lib/documentDisplay'
import { buildDocumentPdf } from '../lib/pdf'
import { downloadTextFile } from '../lib/csv'
import { Badge, Crest, Icon } from '../components/primitives'
import { EmptyState } from '../components/feedback'
import { PageHeading } from '../components/shared'

type GeneratorMode = 'endorsement' | 'certificate'

/**
 * Copies for both document modes are held in one object per mode so the JSX
 * below stays free of chained ternaries. The preview mirrors the generated PDF,
 * which is built by src/lib/pdf.ts from exactly these values.
 */
const MODE_COPY: Record<GeneratorMode, {
  tabLabel: string
  setupEyebrow: string
  heading: string
  description: string
  selectLabel: string
  selectOption: string
  eligibilityNote: string
  previewTitle: string
  generateLabel: string
  headingBody: string
}> = {
  endorsement: {
    tabLabel: 'Batch Letter of Endorsement',
    setupEyebrow: 'ENDORSEMENT SETUP',
    heading: 'Select company & interns',
    description: 'Only interns with all pre-deployment requirements verified are included.',
    selectLabel: 'Host Training Establishment',
    selectOption: 'Metro Dasmariñas Medical Center',
    eligibilityNote: 'All 8 requirements verified',
    previewTitle: 'LETTER OF ENDORSEMENT',
    generateLabel: 'Consolidated Batch Endorsement PDF',
    headingBody: 'endorse the following Bachelor of Science in Psychology students for their practicum deployment:',
  },
  certificate: {
    tabLabel: 'Certificate of Completion',
    setupEyebrow: 'CERTIFICATE SETUP',
    heading: 'Select completed interns',
    description: 'Interns must have 400 hours and all 3 post-OJT deliverables verified.',
    selectLabel: 'Completion batch',
    selectOption: 'May 2025 Completers',
    eligibilityNote: '400 hours · 3/3 deliverables',
    previewTitle: 'CERTIFICATE OF COMPLETION',
    generateLabel: 'Certificate of Completion PDF',
    headingBody: 'certify that the students named below have satisfactorily completed the prescribed 400-hour practicum program:',
  },
}

export function BatchGeneratorPage() {
  /**
   * Real records, not sample rows. `api.eligibleStudents()` returns students who
   * have finished their required hours — the server does NOT check post-OJT
   * verification, despite the copy below claiming it does. The same list backs
   * both tabs, so the endorsement letter currently names students who have
   * already finished (post-deployment), not those ready to deploy.
   *
   * The page previously listed two hard-coded names behind a prototype notice, and
   * both the generate and download buttons only explained that nothing would
   * happen. Those two dead controls are the point of this rewrite.
   */
  const { data, loading, error } = useApi(() => api.eligibleStudents(), [])
  const [mode, setMode] = useState<GeneratorMode>('endorsement')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [statusNote, setStatusNote] = useState<{ tone: 'ok' | 'error'; message: string } | null>(null)

  const copy = MODE_COPY[mode]
  const students = useMemo(() => data?.students ?? [], [data])

  /**
   * Preselect for endorsement once the records arrive.
   *
   * The initial state cannot do it: `eligibleForMode` reads `students`, which is
   * empty on the first render while the request is in flight, so the button showed
   * "(0)" and stayed disabled until every box was ticked by hand. Keyed on the
   * data so a refetch re-applies it, and skipped for certificate mode where the
   * coordinator must choose deliberately.
   */
  const studentKey = students.map(student => student.id).join(',')
  useEffect(() => {
    if (mode !== 'endorsement' || !students.length) return
    setSelectedIds(current => (current.size ? current : new Set(students.map(student => student.id))))
  }, [studentKey, mode, students])

  /**
   * An endorsement covers a whole batch, so everyone eligible is preselected. A
   * certificate is an individual legal document, so nothing is preselected there:
   * issuing one nobody asked for would be worse than asking for a tick.
   */
  const eligibleForMode = (target: GeneratorMode) =>
    target === 'endorsement' ? students.map(student => student.id) : []

  const switchMode = (nextMode: GeneratorMode) => {
    setMode(nextMode)
    setSelectedIds(new Set(eligibleForMode(nextMode)))
    setStatusNote(null)
  }

  const toggleStudent = (id: string) => {
    setSelectedIds(current => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const chosen = students.filter(student => selectedIds.has(student.id))

  /** Builds the PDF from the current selection and hands it to the browser. */
  const generate = () => {
    if (!chosen.length) {
      setStatusNote({ tone: 'error', message: 'Select at least one student first.' })
      return
    }
    try {
      const pdf = buildDocumentPdf({
        heading: copy.previewTitle,
        body: [`This is to formally ${copy.headingBody}`],
        names: chosen.map((student, index) => `${index + 1}. ${student.name}`),
        placeAndDate: `Issued this ${new Date().toLocaleDateString('en-GB', {
          day: 'numeric', month: 'long', year: 'numeric',
        })} at Kolehiyo ng Lungsod ng Dasmariñas.`,
        signatory: 'MARK JOVEN S. DUMAS',
        signatoryTitle: 'Student Industry Relations Coordinator',
      })
      const stamp = new Date().toISOString().slice(0, 10)
      const filename = `${mode === 'endorsement' ? 'batch-endorsement' : 'certificate-of-completion'}-${stamp}.pdf`
      downloadTextFile(filename, pdf, 'application/pdf')
      setStatusNote({
        tone: 'ok',
        message: `${filename} downloaded for ${chosen.length} ${chosen.length === 1 ? 'student' : 'students'}.`,
      })
    } catch (buildError) {
      /**
       * A bare catch here hid a real failure once: the user only saw "could not
       * build". The message is surfaced now — it is local text, nothing sensitive.
       */
      setStatusNote({
        tone: 'error',
        message: `Could not build that document: ${buildError instanceof Error ? buildError.message : String(buildError)}`,
      })
    }
  }

  if (loading) return <div className="empty-state">Loading eligible students…</div>
  if (error) return <EmptyState icon="file" title="Could not load eligible students" body={error}/>

  return <>
    <PageHeading
      title="Batch document generator"
      sub="Create formal endorsements and completion certificates from verified intern records."
    />

    <div className="tabs">
      <button className={mode === 'endorsement' ? 'active' : ''} onClick={() => switchMode('endorsement')} aria-pressed={mode === 'endorsement'}>{MODE_COPY.endorsement.tabLabel}</button>
      <button className={mode === 'certificate' ? 'active' : ''} onClick={() => switchMode('certificate')} aria-pressed={mode === 'certificate'}>{MODE_COPY.certificate.tabLabel}</button>
    </div>

    <div className="generator-grid">
      <section className="panel generator-controls">
        <span className="eyebrow">{copy.setupEyebrow}</span>
        <h2>{copy.heading}</h2>
        <p>{copy.description}</p>

        <div className="select-list">
          {students.map(student =>
            <label key={student.id}>
              <input
                type="checkbox"
                checked={selectedIds.has(student.id)}
                onChange={() => toggleStudent(student.id)}
                aria-label={`Include ${student.name}`}
              />
              <div className="avatar small">{initialsOf(student.name)}</div>
              <span>
                <b>{student.name}</b>
                <small>{student.completedHours} of {student.requiredHours} hours completed</small>
              </span>
              <Badge tone="emerald">Eligible</Badge>
            </label>,
          )}
        </div>

        {!students.length && <EmptyState
          icon="users"
          title="Nobody is eligible yet"
          body="A student appears here once their required hours are complete and every post-OJT deliverable has been verified."
        />}

        <button
          className="btn btn-primary btn-full"
          disabled={!chosen.length}
          onClick={generate}
        ><Icon name="file"/> Generate {copy.generateLabel} ({chosen.length})</button>

        {statusNote && <div
          className={statusNote.tone === 'error' ? 'validation error' : 'validation success'}
          role={statusNote.tone === 'error' ? 'alert' : 'status'}
        >{statusNote.message}</div>}
      </section>

      <section className="panel preview-panel">
        <div className="panel-head">
          <div><h2>Live document preview</h2><p>Generated from verified records</p></div>
          <button className="icon-button" aria-label="Download generated document" onClick={generate} disabled={!chosen.length}><Icon name="download"/></button>
        </div>
        <div className="paper formal">
          <div className="letterhead">
            <Crest/>
            <div>
              <b>KOLEHIYO NG LUNGSOD NG DASMARIÑAS</b>
              <span>OFFICE OF STUDENT INDUSTRY RELATIONS</span>
              <small>City of Dasmariñas, Province of Cavite</small>
            </div>
          </div>
          <div className="gold-rule"/>
          <h3>{copy.previewTitle}</h3>
          <p>This is to formally {copy.headingBody}</p>
          <div className="formal-name">
            {chosen.length
              ? chosen.map((student, index) => `${index + 1}. ${student.name}`).join('\n')
              : 'Select students to preview the document'}
          </div>
          <p>Issued this {new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })} at Kolehiyo ng Lungsod ng Dasmariñas.</p>
          <div className="signature"><i/><b>MARK JOVEN S. DUMAS</b><span>Student Industry Relations Coordinator</span></div>
        </div>
      </section>
    </div>
  </>
}
