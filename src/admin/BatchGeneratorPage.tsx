import { useState } from 'react'
import { INTERNS } from '../data/mockData'
import { initialsOf } from '../lib/documentDisplay'
import { PrototypeNotice } from '../components/feedback'
import { Badge, Crest, Icon } from '../components/primitives'
import { PageHeading } from '../components/shared'

type GeneratorMode = 'endorsement' | 'certificate'

/**
 * Copies for both document modes are held in one object per mode so the JSX
 * below stays free of chained ternaries. The preview text mirrors what the
 * generated document would contain; nothing is actually rendered to PDF.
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
  previewBody: string
  previewNames: string
  generateLabel: string
  interns: typeof INTERNS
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
    previewBody: 'endorse the following Bachelor of Science in Psychology students for their 400-hour practicum at Metro Dasmariñas Medical Center:',
    previewNames: '1. Maria Clara Santos\n2. Jerome D. Mendoza',
    generateLabel: 'Consolidated Batch Endorsement PDF',
    interns: INTERNS.slice(0, 2),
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
    previewBody: 'certify that the student named below has satisfactorily completed the prescribed 400-hour practicum program:',
    previewNames: 'CHRISTINE JOY LIM',
    generateLabel: 'Certificate of Completion PDF',
    interns: INTERNS.slice(4),
  },
}

export function BatchGeneratorPage() {
  const [notice, setNotice] = useState<{ title: string; body: string } | null>(null)

  const [mode, setMode] = useState<GeneratorMode>('endorsement')
  const copy = MODE_COPY[mode]

  return <>
    <PageHeading title="Batch document generator" sub="Create formal endorsements and completion certificates from verified intern records."/>

    <div className="tabs">
      <button className={mode === 'endorsement' ? 'active' : ''} onClick={() => setMode('endorsement')} aria-pressed={mode === 'endorsement'}>{MODE_COPY.endorsement.tabLabel}</button>
      <button className={mode === 'certificate' ? 'active' : ''} onClick={() => setMode('certificate')} aria-pressed={mode === 'certificate'}>{MODE_COPY.certificate.tabLabel}</button>
    </div>

    <div className="generator-grid">
      <section className="panel generator-controls">
        <span className="eyebrow">{copy.setupEyebrow}</span>
        <h2>{copy.heading}</h2>
        <p>{copy.description}</p>
        <label>
          {copy.selectLabel}
          <select aria-label={copy.selectLabel}><option>{copy.selectOption}</option></select>
        </label>
        <div className="select-list">
          {copy.interns.map(intern =>
            <label key={intern.name}>
              <input type="checkbox" defaultChecked aria-label={`Include ${intern.name}`}/>
              <div className="avatar small">{initialsOf(intern.name)}</div>
              <span><b>{intern.name}</b><small>{copy.eligibilityNote}</small></span>
              <Badge tone="emerald">Eligible</Badge>
            </label>,
          )}
        </div>
        <button className="btn btn-primary btn-full" onClick={() => setNotice({
          title: 'Batch generation is not connected yet',
          body: `This would produce ${copy.generateLabel} for every selected intern and file it under their record. The build has no document server, so nothing is generated or saved.`,
        })}><Icon name="file"/> Generate {copy.generateLabel}</button>
      </section>

      <section className="panel preview-panel">
        <div className="panel-head">
          <div><h2>Live document preview</h2><p>Generated from verified records</p></div>
          <button className="icon-button" aria-label="Download generated document" onClick={() => setNotice({
          title: 'Download is not available',
          body: 'The preview is rendered from sample data. A real build would download the generated PDF here.',
        })}><Icon name="download"/></button>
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
          <p>This is to formally {copy.previewBody}</p>
          <div className="formal-name">{copy.previewNames}</div>
          <p>Issued this 24th day of May 2025 at Kolehiyo ng Lungsod ng Dasmariñas.</p>
          <div className="signature"><i/><b>MARK JOVEN S. DUMAS</b><span>Student Industry Relations Coordinator</span></div>
        </div>
      </section>
    </div>
    {notice && <PrototypeNotice title={notice.title} body={notice.body} onClose={() => setNotice(null)}/>}
  </>
}
