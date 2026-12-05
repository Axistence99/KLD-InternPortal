import { useState } from 'react'
import { useDialog } from '../hooks/useDialog'
import { documentStatusLabel, documentStatusTone } from '../lib/documentDisplay'
import type { DocumentRecord } from '../types'
import { Badge, Icon } from '../components/primitives'
import { PageHeading } from '../components/shared'

type ChecklistTab = 'pre-deployment' | 'post-ojt'

/**
 * Student requirement checklist. Pre-deployment rows are owned by App because
 * the coordinator's verification queue writes into the same list; Post-OJT rows
 * are local to this component.
 *
 * The "uploaded on" dates are derived from the row index because the prototype
 * has no real upload timestamps — replace once files come from a server.
 */
export function RequirementsPage({ preDeploymentDocuments, onChangePreDeploymentDocuments, postOjtDocuments, onChangePostOjtDocuments }: {
  preDeploymentDocuments: DocumentRecord[]
  onChangePreDeploymentDocuments: (documents: DocumentRecord[]) => void
  postOjtDocuments: DocumentRecord[]
  onChangePostOjtDocuments: (documents: DocumentRecord[]) => void
}) {
  const [tab, setTab] = useState<ChecklistTab>('pre-deployment')
  const [documentBeingReplaced, setDocumentBeingReplaced] = useState<DocumentRecord | null>(null)
  const [replacementFileName, setReplacementFileName] = useState('')

  const documents = tab === 'pre-deployment' ? preDeploymentDocuments : postOjtDocuments
  const verifiedCount = documents.filter(document => document.status === 'Verified').length

  const closeReplacementDialog = () => {
    setDocumentBeingReplaced(null)
    setReplacementFileName('')
  }
  const replacementDialogRef = useDialog(closeReplacementDialog)

  const submitReplacement = () => {
    if (!documentBeingReplaced || !replacementFileName) return
    const updated = documents.map(document =>
      document.name === documentBeingReplaced.name
        ? { ...document, file: replacementFileName, status: 'Pending Review' as const, remarks: undefined }
        : document,
    )
    if (tab === 'pre-deployment') onChangePreDeploymentDocuments(updated)
    else onChangePostOjtDocuments(updated)
    closeReplacementDialog()
  }

  return <>
    <PageHeading
      title="Requirement uploads"
      sub="Submit clear, legible PDF or image scans for coordinator verification."
      action={<Badge tone={verifiedCount === documents.length ? 'emerald' : 'amber'}>{verifiedCount} of {documents.length} verified</Badge>}
    />

    <div className="tabs">
      <button className={tab === 'pre-deployment' ? 'active' : ''} onClick={() => setTab('pre-deployment')} aria-pressed={tab === 'pre-deployment'}>
        Pre-Deployment Requirements <i>{preDeploymentDocuments.length}</i>
      </button>
      <button className={tab === 'post-ojt' ? 'active' : ''} onClick={() => setTab('post-ojt')} aria-pressed={tab === 'post-ojt'}>
        Post-OJT Deliverables <i>{postOjtDocuments.length}</i>
      </button>
    </div>

    <section className="panel requirements">
      <div className="requirement-head"><span>REQUIREMENT</span><span>UPLOADED FILE</span><span>STATUS</span><span>ACTION</span></div>
      {documents.map((document, index) =>
        <div className={`requirement-item ${document.status === 'Rejected' ? 'is-rejected' : ''}`} key={document.name}>
          <div className="requirement-row">
            <div className="requirement-name"><b>{index + 1}</b><span>{document.name}</span></div>

            <div>
              {document.file
                ? <button className="file-link" aria-label={`View uploaded file ${document.file}`}>
                    <div>PDF</div>
                    <span><b>{document.file}</b><small>Uploaded May {18 + index}, 2025</small></span>
                  </button>
                : <button className="dropzone" aria-label={`Choose a file for ${document.name}`}>
                    <Icon name="upload"/><span>Choose file or drop here</span>
                  </button>}
            </div>

            <div>
              <Badge tone={documentStatusTone(document.status)}>
                {document.status === 'Verified' && <Icon name="check" size={13}/>} {documentStatusLabel(document.status)}
              </Badge>
            </div>

            <div>
              {document.status === 'Rejected'
                ? <button className="btn btn-small btn-primary" onClick={() => setDocumentBeingReplaced(document)}>Re-upload Clear File</button>
                : document.file
                  ? <button className="icon-button" aria-label={`View ${document.name}`}><Icon name="eye"/></button>
                  : <button className="btn btn-small btn-outline" aria-label={`Upload ${document.name}`}>Upload</button>}
            </div>
          </div>

          {document.status === 'Rejected' && <div className="rejection-callout">
            <div className="rejection-symbol"><Icon name="x" size={15}/></div>
            <div><b>Coordinator Remarks</b><p>{document.remarks}</p></div>
            <button className="btn btn-small btn-primary" onClick={() => setDocumentBeingReplaced(document)}>
              <Icon name="upload" size={14}/> Re-upload Clear File
            </button>
          </div>}
        </div>,
      )}
    </section>

    {documentBeingReplaced && <div className="modal-wrap">
      <div className="modal-backdrop" onClick={closeReplacementDialog}/>
      <div className="modal replacement-modal" role="dialog" aria-modal="true" aria-labelledby="replacement-title" ref={replacementDialogRef}>
        <button className="modal-x" onClick={closeReplacementDialog} aria-label="Close dialog"><Icon name="x"/></button>
        <div className="modal-icon"><Icon name="upload"/></div>
        <span className="eyebrow">REPLACE REJECTED FILE</span>
        <h2 id="replacement-title">Upload a clearer document</h2>
        <p>Replace <b>{documentBeingReplaced.name}</b>. The new file will return to the coordinator queue for review.</p>
        <label className={`replacement-drop ${replacementFileName ? 'has-file' : ''}`}>
          <input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={event => setReplacementFileName(event.target.files?.[0]?.name || '')}/>
          <Icon name={replacementFileName ? 'check' : 'upload'} size={25}/>
          <b>{replacementFileName || 'Choose a PDF or image file'}</b>
          <span>{replacementFileName ? 'Ready to submit as a replacement' : 'PDF, PNG, or JPG · Maximum 10 MB'}</span>
        </label>
        <div className="modal-actions">
          <button className="btn btn-outline" onClick={closeReplacementDialog}>Cancel</button>
          <button className="btn btn-primary" disabled={!replacementFileName} onClick={submitReplacement}>Submit for Review</button>
        </div>
      </div>
    </div>}
  </>
}
