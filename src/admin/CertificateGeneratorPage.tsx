import { useState } from 'react'
import { CERTIFICATE_ELIGIBLE_STUDENTS, CURRENT_STUDENT } from '../data/mockData'
import type { CertificateStudent } from '../types'
import { CertificateModal } from '../student/DocumentsPage'
import { Badge, Icon } from '../components/primitives'
import { PageHeading, ToggleSwitch } from '../components/shared'

const TABLE_COLUMNS = ['', 'Student', 'Assigned HTE Company', 'Completion Record', 'Post-OJT Verification', 'COC Status', 'Action']

/** Batch issuance of Certificates of Completion for interns with verified deliverables. */
export function CertificateGeneratorPage({ issuedCertificates, onIssueCertificates }: {
  issuedCertificates: Set<string>
  onIssueCertificates: (studentNames: string[]) => void
}) {
  const [showingIssued, setShowingIssued] = useState(false)
  const [selectedNames, setSelectedNames] = useState<Set<string>>(new Set([CURRENT_STUDENT.name]))
  const [previewStudent, setPreviewStudent] = useState<CertificateStudent | null>(null)

  const visibleStudents = CERTIFICATE_ELIGIBLE_STUDENTS.filter(student =>
    showingIssued ? issuedCertificates.has(student.name) : !issuedCertificates.has(student.name),
  )
  const allVisibleSelected = visibleStudents.length > 0 && visibleStudents.every(student => selectedNames.has(student.name))

  const toggleStudentSelection = (name: string) => {
    setSelectedNames(current => {
      const next = new Set(current)
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })
  }

  const toggleAllVisible = (selectAll: boolean) => {
    setSelectedNames(selectAll ? new Set(visibleStudents.map(student => student.name)) : new Set())
  }

  const issueSelectedCertificates = () => {
    const namesToIssue = visibleStudents
      .filter(student => selectedNames.has(student.name))
      .map(student => student.name)
    if (!namesToIssue.length) return
    onIssueCertificates(namesToIssue)
    setPreviewStudent(visibleStudents.find(student => student.name === namesToIssue[0]) ?? null)
  }

  return <>
    <PageHeading
      title="Certificate of Completion"
      sub="Issue official COCs only to interns with all required Post-OJT deliverables verified."
      action={
        <button
          className="btn btn-primary"
          disabled={!visibleStudents.some(student => selectedNames.has(student.name)) || showingIssued}
          onClick={issueSelectedCertificates}
        >
          <Icon name="file"/> Generate Selected COCs (PDF)
        </button>
      }
    />

    <div className="coc-summary">
      <div>
        <div className="coc-summary-icon"><Icon name="shield"/></div>
        <span>
          <b>Eligible Interns for COC Issuance</b>
          <small>DTR, Narrative Report, and Supervisor Evaluation have all been verified</small>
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
            const hasIssuedCertificate = issuedCertificates.has(student.name)
            return <tr key={student.id}>
              <td><input type="checkbox" aria-label={`Select ${student.name}`} checked={selectedNames.has(student.name)} onChange={() => toggleStudentSelection(student.name)}/></td>
              <td><b>{student.name}</b><small>{student.id} · BS Psychology</small></td>
              <td><b>{student.company}</b><small>{student.field}</small></td>
              <td><b>400 / 400 hours</b><small>Completed {student.completed}</small></td>
              <td><Badge tone="emerald"><Icon name="check" size={12}/> All 3 Post-OJT Deliverables Verified — Ready for COC</Badge></td>
              <td><Badge tone={hasIssuedCertificate ? 'emerald' : 'amber'}>{hasIssuedCertificate ? 'COC Issued' : 'Ready to Issue'}</Badge></td>
              <td>
                <button className="btn btn-small btn-outline" onClick={() => setPreviewStudent(student)}>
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
      <div><b>Controlled certificate issuance</b><span>Each confirmed certificate creates a COC_ISSUED entry in the immutable audit trail and unlocks the student copy.</span></div>
      <Badge tone="emerald">Verified records only</Badge>
    </div>

    {previewStudent && <CertificateModal
      student={previewStudent}
      issued={issuedCertificates.has(previewStudent.name)}
      onClose={() => setPreviewStudent(null)}
      onIssue={() => { onIssueCertificates([previewStudent.name]); setPreviewStudent(null) }}
    />}
  </>
}
