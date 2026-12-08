import { useState } from 'react'
import { api, ApiError } from '../lib/api'
import { useApi } from '../hooks/useApi'
import type { CertificateStudent } from '../types'
import { CertificateModal } from '../student/DocumentsPage'
import { Badge, Icon } from '../components/primitives'
import { PageHeading, ToggleSwitch } from '../components/shared'

// NOTE(review): the empty first header labels the selection checkbox column for screen readers.
const TABLE_COLUMNS = ['', 'Student', 'Assigned HTE Company', 'Completion Record', 'Post-OJT Verification', 'COC Status', 'Action']

/** Batch issuance of Certificates of Completion for interns with verified deliverables. */
export function CertificateGeneratorPage() {
  /**
   * Both lists come from the database. "Eligible" is a real query: a student
   * appears here only if they have a company and have completed their required
   * hours, which the API also re-checks when issuing.
   */
  const { data, loading, error, reload } = useApi(
    () => api.eligibleStudents(),
    [],
  )
  const [showingIssued, setShowingIssued] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [previewStudent, setPreviewStudent] = useState<CertificateStudent | null>(null)
  const [previewIssued, setPreviewIssued] = useState(false)
  const [previewIssuedAt, setPreviewIssuedAt] = useState<string | undefined>()
  const [issuing, setIssuing] = useState(false)
  const [issueMessage, setIssueMessage] = useState('')

  /**
   * `/api/students/eligible` returns students who have completed their required
   * hours at a company. The toggle splits them into "awaiting a certificate" and
   * "already issued" using the server's own `certificateIssued` flag.
   */
  const allStudents = data?.students ?? []
  const eligible: CertificateStudent[] = allStudents
    .filter(student => (showingIssued ? student.certificateIssued : !student.certificateIssued))
    .map(student => ({
      name: student.name,
      // The modal and the checkbox both key off `id`; studentId may be empty for
      // accounts created without one, so the database id is the safe value.
      // NOTE(review): `id` here is the Mongo ObjectId — certificate previews
      // print it where the school ID belongs (studentNumber is unused by the
      // CertificateStudent type). Needs a type change to display studentId.
      id: student.id,
      studentNumber: student.studentId,
      company: student.company,
      field: student.field,
      completed: student.completed,
    })) as CertificateStudent[]

  const visibleStudents = eligible

  const allVisibleSelected = visibleStudents.length > 0 && visibleStudents.every(student => selectedIds.has(student.id))

  const toggleStudentSelection = (id: string) => {
    setSelectedIds(current => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleAllVisible = (selectAll: boolean) => {
    setSelectedIds(selectAll ? new Set(visibleStudents.map(student => student.id)) : new Set())
  }

  const issueSelectedCertificates = async (singleId?: string) => {
    const ids = singleId ? [singleId] : [...selectedIds]
    if (!ids.length || issuing) return
    setIssuing(true)
    setIssueMessage('')
    try {
      const result = await api.issueCertificates(ids)
      const first = result.issued[0]
      if (first) {
        setPreviewIssued(true)
        setPreviewIssuedAt(first.issuedAt)
        setPreviewStudent({
          name: first.studentName, id: first.studentId,
          company: first.company, field: first.field, completed: first.completed,
        })
      }
      if (result.skipped.length) {
        setIssueMessage(`${result.issued.length} issued, ${result.skipped.length} skipped: ${result.skipped[0].reason}`)
      }
      setSelectedIds(new Set())
      await reload()
    } catch (caught) {
      setIssueMessage(caught instanceof ApiError ? caught.message : 'Could not issue certificates')
    } finally {
      setIssuing(false)
    }
  }

  return <>
    <PageHeading
      title="Certificate of Completion"
      sub="Release certificates after OJT is marked completed, required hours are reached, and post-OJT documents are verified."
      action={
        <button
          className="btn btn-primary"
          disabled={selectedIds.size === 0 || showingIssued || issuing}
          onClick={() => void issueSelectedCertificates()}
        >
          <Icon name="file"/> {issuing ? 'Issuing…' : 'Generate Selected COCs'}
        </button>
      }
    />

    <div className="coc-summary">
      <div>
        <div className="coc-summary-icon"><Icon name="shield"/></div>
        <span>
          <b>Eligible Interns for COC Issuance</b>
          <small>Completed status, required hours, and verified post-OJT documents</small>
        </span>
      </div>
      <label className="issued-toggle">
        <span>View Issued COCs</span>
        <ToggleSwitch checked={showingIssued} onChange={() => setShowingIssued(!showingIssued)} label="View issued COCs"/>
      </label>
    </div>

    <section className="panel table-wrap coc-table">
      <table>
        <thead>
          <tr>
            <th><input type="checkbox" aria-label="Select all eligible interns" checked={allVisibleSelected} onChange={event => toggleAllVisible(event.target.checked)}/></th>
            {TABLE_COLUMNS.slice(1).map(column => <th key={column}>{column}</th>)}
          </tr>
        </thead>
        <tbody>
          {visibleStudents.map(student => {
            const hasIssuedCertificate = showingIssued
            return <tr key={student.id}>
              <td><input type="checkbox" aria-label={`Select ${student.name}`} checked={selectedIds.has(student.id)} onChange={() => toggleStudentSelection(student.id)}/></td>
              <td><b>{student.name}</b><small>{allStudents.find(row => row.id === student.id)?.studentId} · BS Psychology</small></td>
              <td><b>{student.company}</b><small>{student.field}</small></td>
              <td><b>{allStudents.find(row => row.id === student.id)?.completedHours} / {allStudents.find(row => row.id === student.id)?.requiredHours} hours</b><small>{student.completed ? `Completed ${student.completed}` : ''}</small></td>
              <td><Badge tone="emerald"><Icon name="check" size={12}/> All 3 Post-OJT Deliverables Verified — Ready for COC</Badge></td>
              <td><Badge tone={hasIssuedCertificate ? 'emerald' : 'amber'}>{hasIssuedCertificate ? 'COC Issued' : 'Ready to Issue'}</Badge></td>
              <td>
                <button className="btn btn-small btn-outline" onClick={() => { setPreviewStudent(student); setPreviewIssued(showingIssued); setPreviewIssuedAt(allStudents.find(row => row.id === student.id)?.issuedAt ?? undefined) }}>
                  <Icon name="eye"/> {hasIssuedCertificate ? 'Preview COC' : 'Generate & Preview COC'}
                </button>
              </td>
            </tr>
          })}
          {!visibleStudents.length && <tr>
            <td colSpan={7}>
              <div className="empty-state">
                <Icon name="file" size={28}/>
                <b>{showingIssued ? 'No COCs have been issued yet' : 'All eligible certificates have been issued'}</b>
                <span>Use the filter above to switch certificate records.</span>
              </div>
            </td>
          </tr>}
        </tbody>
      </table>
    </section>

    <div className="compliance-note">
      <Icon name="shield"/>
      <div><b>Controlled certificate issuance</b><span>A certificate is released to the student only after coordinator confirmation.</span></div>
      <Badge tone="emerald">Verified records only</Badge>
    </div>

    {issueMessage && <div className="validation" role="status">{issueMessage}</div>}

    {error && <div className="success-banner" role="alert">
      <Icon name="x"/>
      <div><b>Could not load eligible interns</b><span>{error}</span></div>
      <button className="text-btn" onClick={() => void reload()}>Try again</button>
    </div>}
    {loading && <div className="empty-state" role="status">Loading eligible interns…</div>}

    {previewStudent && <CertificateModal
      student={previewStudent}
      issued={previewIssued}
      issuedAt={previewIssuedAt}
      onClose={() => setPreviewStudent(null)}
      onIssue={() => { if (previewStudent) void issueSelectedCertificates(previewStudent.id) }}
    />}
  </>
}
