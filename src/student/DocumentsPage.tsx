import { CURRENT_STUDENT, INITIAL_LETTER_FIELDS, OFFICIAL_TEMPLATES, type LetterFields } from '../data/mockData'
import { salutationFor } from '../lib/documentDisplay'
import { useState } from 'react'
import { PrototypeNotice } from '../components/feedback'
import { useDialog } from '../hooks/useDialog'
import type { CertificateStudent } from '../types'
import { Badge, Crest, Icon } from '../components/primitives'
import { PageHeading } from '../components/shared'

const LETTER_FIELD_LABELS: { key: keyof LetterFields; label: string }[] = [
  { key: 'recipient', label: 'Recipient name' },
  { key: 'position', label: 'Position / designation' },
  { key: 'company', label: 'HTE company name' },
  { key: 'address', label: 'Company address' },
  { key: 'date', label: 'Target start date' },
]

/** The certificate artwork itself; used both on the student card and in the modal. */
export function CertificateSheet({ student, dateIssued }: { student: CertificateStudent; dateIssued: string }) {
  return <div className="certificate-sheet">
    <div className="certificate-border">
      <div className="certificate-header">
        <Crest/>
        <div>
          <b>KOLEHIYO NG LUNGSOD NG DASMARIÑAS</b>
          <span>BS PSYCHOLOGY DEPARTMENT</span>
          <small>Student Industry Relations Office · City of Dasmariñas, Cavite</small>
        </div>
        <div className="department-seal"><span>Ψ</span><small>PSYCHOLOGY</small></div>
      </div>
      <div className="certificate-rule"/>
      <span className="certificate-kicker">OFFICIAL ACADEMIC RECORD</span>
      <h2>Certificate of Completion</h2>
      <p className="certificate-intro">This Certificate of Completion is awarded to</p>
      <h3>{student.name}</h3>
      <span className="student-record">{student.id} · Bachelor of Science in Psychology</span>
      <p className="certificate-citation">
        for having satisfactorily completed the <b>400-hour On-the-Job Training (OJT) / Practicum requirement</b> at{' '}
        <b>{student.company}</b>, in fulfillment of the academic and professional requirements prescribed by Kolehiyo ng Lungsod ng Dasmariñas.
      </p>
      <div className="certificate-meta">
        <div><small>FIELD OF WORK</small><b>{student.field}</b></div>
        <div><small>DATE ISSUED</small><b>{dateIssued}</b></div>
      </div>
      <div className="certificate-signatures">
        <div><i/><b>MARK JOVEN S. DUMAS</b><span>Student Industry Relations Coordinator</span></div>
        <div><i/><b>BS PSYCHOLOGY DEPARTMENT CHAIR</b><span>Kolehiyo ng Lungsod ng Dasmariñas</span></div>
      </div>
      <p className="certificate-foot">Issued by the Student Industry Relations Office · KLD BS Psychology Department</p>
    </div>
  </div>
}

/**
 * Certificate preview. "Download" is the browser's own print-to-PDF; the printed
 * output is scoped to .certificate-sheet by the @media print rules in index.css.
 */
export function CertificateModal({ student, issued, onIssue, onClose }: {
  student: CertificateStudent
  issued: boolean
  onIssue?: () => void
  onClose: () => void
}) {
  const dateIssued = 'May 24, 2025'
  const dialogRef = useDialog(onClose)
  const printCertificate = () => window.print()

  return <div className="modal-wrap coc-modal">
    <div className="modal-backdrop" onClick={onClose}/>
    <div className="certificate-modal" role="dialog" aria-modal="true" aria-labelledby="cert-title" ref={dialogRef}>
      <div className="certificate-toolbar">
        <div>
          <span className="eyebrow">CERTIFICATE PREVIEW</span>
          <b id="cert-title">{issued ? 'Official issued certificate' : 'Review before issuance'}</b>
        </div>
        <div>
          {issued && <Badge tone="emerald">Issued by OJT Coordinator</Badge>}
          <button className="icon-button" onClick={onClose} aria-label="Close certificate preview"><Icon name="x"/></button>
        </div>
      </div>
      <div className="certificate-canvas"><CertificateSheet student={student} dateIssued={dateIssued}/></div>
      <div className="certificate-actions">
        <span><Icon name="shield" size={15}/> No QR codes or digital signatures are used on this certificate.</span>
        <div>
          <button className="btn btn-outline" onClick={onClose}>Close</button>
          {issued
            ? <button className="btn btn-primary" onClick={printCertificate}><Icon name="download"/> Download / Save as PDF</button>
            : <button className="btn btn-primary" onClick={onIssue}><Icon name="check"/> Confirm &amp; Issue Certificate</button>}
        </div>
      </div>
    </div>
  </div>
}

/** Document templates and the interactive Letter of Intent builder. */
export function DocumentsPage({ certificateIssued }: { certificateIssued: boolean }) {
  const [letterFields, setLetterFields] = useState(INITIAL_LETTER_FIELDS)
  const [certificateOpen, setCertificateOpen] = useState(false)
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null)

  const updateLetterField = (key: keyof LetterFields, value: string) => {
    setLetterFields(current => ({ ...current, [key]: value }))
  }

  return <>
    <PageHeading title="Document templates & LOI" sub="Download institutional forms or create your personalized Letter of Intent."/>

    <section className={`coc-student-card ${certificateIssued ? 'unlocked' : 'locked'}`}>
      <div className="coc-card-icon"><Icon name={certificateIssued ? 'shield' : 'clock'} size={23}/></div>
      <div className="coc-card-copy">
        <span className="eyebrow">OFFICIAL CERTIFICATE</span>
        <h2>Certificate of Completion</h2>
        {certificateIssued
          ? <p>Your official certificate has been issued and is ready to preview or download.</p>
          : <p>Locked — Complete and verify all 3 Post-OJT deliverables (DTR, Narrative Report, Supervisor Evaluation) to unlock your Certificate of Completion.</p>}
      </div>
      <div className="coc-card-actions">
        {certificateIssued
          ? <>
              <Badge tone="emerald">Issued by OJT Coordinator</Badge>
              <div>
                <button className="btn btn-outline" onClick={() => setCertificateOpen(true)}><Icon name="eye"/> Preview Certificate</button>
                <button className="btn btn-primary" onClick={() => setCertificateOpen(true)}><Icon name="download"/> Download Certificate of Completion (PDF)</button>
              </div>
            </>
          : <Badge tone="slate"><Icon name="clock" size={12}/> Awaiting coordinator issuance</Badge>}
      </div>
    </section>

    <div className="doc-layout">
      <section className="panel template-panel">
        <div className="panel-head">
          <div>
            <span className="eyebrow">OFFICIAL TEMPLATES</span>
            <h2>Pre-formatted documents</h2>
            <p>Download, print, and collect required signatures.</p>
          </div>
        </div>
        {OFFICIAL_TEMPLATES.map(template =>
          <div className="template-row" key={template.name}>
            <div className="pdf-icon">PDF</div>
            <div><b>{template.name}</b><span>{template.description} · {template.length}</span></div>
            <button
              className="btn btn-small btn-outline"
              aria-label={`Download ${template.name} PDF`}
              onClick={() => setDownloadNotice(`Downloading ${template.name} needs the document server, which this build does not include. In the deployed system the signed PDF would be saved to your device.`)}
            ><Icon name="download"/> Download PDF</button>
          </div>,
        )}
        <div className="template-note"><Icon name="shield"/><p><b>Use only current templates.</b><span>These files are approved for AY 2025–2026.</span></p></div>
      </section>

      <section className="panel loi-panel">
        <div className="panel-head">
          <div>
            <span className="eyebrow">INTERACTIVE BUILDER</span>
            <h2>Letter of Intent</h2>
            <p>Edit the fields and review your live letter preview.</p>
          </div>
          <Badge tone="emerald">Live preview</Badge>
        </div>
        <div className="loi-split">
          <div className="loi-form">
            {LETTER_FIELD_LABELS.map(field =>
              <label key={field.key}>
                {field.label}
                <input name={field.key} autoComplete="off" value={letterFields[field.key]} onChange={event => updateLetterField(field.key, event.target.value)}/>
              </label>,
            )}
            <label>Body paragraph<textarea name="body" rows={6} value={letterFields.body} onChange={event => updateLetterField('body', event.target.value)}/></label>
          </div>
          <div>
            <div className="paper">
              <div className="letterhead">
                <Crest/>
                <div><b>KOLEHIYO NG LUNGSOD NG DASMARIÑAS</b><span>Student Industry Relations Office</span><small>Brgy. Burol Main, Dasmariñas City, Cavite</small></div>
              </div>
              <div className="gold-rule"/>
              <div className="letter-body">
                <p>{letterFields.date}</p>
                <p><b>{letterFields.recipient}</b><br/>{letterFields.position}<br/>{letterFields.company}<br/>{letterFields.address}</p>
                <p>Dear {salutationFor(letterFields.recipient)}:</p>
                <p>{letterFields.body}</p>
                <p>Respectfully yours,</p>
                <p><b>MARIA CLARA SANTOS</b><br/>BS Psychology 4A</p>
              </div>
            </div>
            <button
              className="btn btn-primary btn-full"
              onClick={() => setDownloadNotice('The letter above is live and accurate. Generating the PDF needs the document server, so this build can preview it but not export it.')}
            ><Icon name="download"/> Compile &amp; Download LOI PDF</button>
          </div>
        </div>
      </section>
    </div>

    {certificateOpen && <CertificateModal student={CURRENT_STUDENT} issued onClose={() => setCertificateOpen(false)}/>}

    {downloadNotice && <PrototypeNotice
      title="Downloads are not available yet"
      body={downloadNotice}
      onClose={() => setDownloadNotice(null)}
    />}
  </>
}
