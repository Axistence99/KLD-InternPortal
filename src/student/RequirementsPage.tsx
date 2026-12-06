import { useRef, useState, type ChangeEvent } from 'react'
import { EmptyState, PrototypeNotice } from '../components/feedback'
import { useDialog } from '../hooks/useDialog'
import { api, ApiError } from '../lib/api'
import { documentStatusLabel, documentStatusTone } from '../lib/documentDisplay'
import type { DocumentRecord } from '../types'
import { Badge, Icon } from '../components/primitives'
import { PageHeading } from '../components/shared'

type ChecklistTab = 'pre-deployment' | 'post-ojt'

const ACCEPTED_UPLOAD_EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg']
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

function formatMegabytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/**
 * Student requirement checklist. Pre-deployment rows are owned by App because
 * the coordinator's verification queue writes into the same list; Post-OJT rows
 * are local to this component.
 *
 * The "uploaded on" dates are derived from the row index because the prototype
 * has no real upload timestamps — replace once files come from a server.
 */
export function RequirementsPage({ preDeploymentDocuments, postOjtDocuments, onReload }: {
  preDeploymentDocuments: DocumentRecord[]
  postOjtDocuments: DocumentRecord[]
  /** Re-reads the checklist from the API after a successful upload. */
  onReload: () => void | Promise<void>
}) {
  const [tab, setTab] = useState<ChecklistTab>('pre-deployment')
  const [documentBeingReplaced, setDocumentBeingReplaced] = useState<DocumentRecord | null>(null)
  const [replacementFileName, setReplacementFileName] = useState('')
  const [replacementFileError, setReplacementFileError] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [previewNotice, setPreviewNotice] = useState<{ title: string; body: string } | null>(null)

  const documents = tab === 'pre-deployment' ? preDeploymentDocuments : postOjtDocuments
  const verifiedCount = documents.filter(document => document.status === 'Verified').length

  const closeReplacementDialog = () => {
    setDocumentBeingReplaced(null)
    setReplacementFileName('')
    setReplacementFileError('')
  }
  const replacementDialogRef = useDialog(closeReplacementDialog)

  /**
   * Client-side gate only. The `accept` attribute is a hint the browser applies
   * to the file picker, and nothing here is uploaded, so these checks protect
   * the UI rather than a server. A real backend must repeat type/size validation
   * and must never trust the filename: it can carry path separators and
   * characters that break Content-Disposition headers.
   *
   * There is deliberately no drag-and-drop handler. The dropzone used to read
   * "Choose file or drop here", which promised a gesture that did nothing; it
   * now reads "Choose a file". Add the handlers before restoring that wording.
   */
  const handleReplacementFileChosen = (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0]
    if (!selectedFile) {
      setReplacementFileName('')
      setReplacementFileError('')
      return
    }
    if (!ACCEPTED_UPLOAD_EXTENSIONS.some(extension => selectedFile.name.toLowerCase().endsWith(extension))) {
      setReplacementFileName('')
      setReplacementFileError('Upload a PDF, PNG, or JPG file.')
      // Clear the input so choosing the same file again still triggers onChange.
      if (fileInputRef.current) fileInputRef.current.value = ''
      return
    }
    if (selectedFile.size > MAX_UPLOAD_BYTES) {
      setReplacementFileName('')
      setReplacementFileError(`That file is ${formatMegabytes(selectedFile.size)}. The limit is 10 MB.`)
      if (fileInputRef.current) fileInputRef.current.value = ''
      return
    }
    setReplacementFileName(selectedFile.name)
    setReplacementFileError('')
  }

  /**
   * The upload is written to the database first and the list is re-read after.
   * Optimistically patching local state would show "Pending Review" even if the
   * server rejected the request, which is the fake-success defect the audit
   * flagged. `documentId` is carried in the record so the right row is targeted.
   */
  const [uploadError, setUploadError] = useState('')
  const [uploading, setUploading] = useState(false)

  const submitReplacement = async () => {
    if (!documentBeingReplaced || !replacementFileName || uploading) return
    const id = (documentBeingReplaced as DocumentRecord & { id?: string }).id
    if (!id) {
      setUploadError('This requirement has no database record yet.')
      return
    }
    setUploading(true)
    setUploadError('')
    try {
      await api.uploadRequirement(id, replacementFileName)
      closeReplacementDialog()
      await onReload()
    } catch (error) {
      setUploadError(error instanceof ApiError ? error.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  return <>
    <PageHeading
      title="Requirement uploads"
      sub="Submit clear, legible PDF or image scans for coordinator verification."
      action={<Badge tone={verifiedCount === documents.length ? 'emerald' : 'amber'}>{verifiedCount} of {documents.length} verified</Badge>}
    />

    <div className="tabs">
      <button className={tab === 'pre-deployment' ? 'active' : ''} onClick={() => setTab('pre-deployment')} aria-pressed={tab === 'pre-deployment'}>
        <span className="tab-label">Pre-Deployment Requirements</span><span className="tab-label-short">Pre-Deployment</span> <i>{preDeploymentDocuments.length}</i>
      </button>
      <button className={tab === 'post-ojt' ? 'active' : ''} onClick={() => setTab('post-ojt')} aria-pressed={tab === 'post-ojt'}>
        <span className="tab-label">Post-OJT Deliverables</span><span className="tab-label-short">Post-OJT</span> <i>{postOjtDocuments.length}</i>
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
                ? <button
                    className="file-link"
                    aria-label={`Preview uploaded file ${document.file}`}
                    onClick={() => setPreviewNotice({
                      title: 'File preview is not available',
                      body: `In the deployed system, ${document.file} would open here. This build holds no uploaded files, so there is nothing to display yet.`,
                    })}
                  >
                    <div>PDF</div>
                    <span><b>{document.file}</b><small>Uploaded May {18 + index}, 2025</small></span>
                  </button>
                : <button
                    className="dropzone"
                    aria-label={`Choose a file for ${document.name}`}
                    onClick={() => setDocumentBeingReplaced(document)}
                  >
                    <Icon name="upload"/><span>Choose a file</span>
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
                  ? <button
                      className="icon-button"
                      aria-label={`Preview ${document.name}`}
                      onClick={() => setPreviewNotice({
                        title: 'File preview is not available',
                        body: `In the deployed system, ${document.file} would open here. This build holds no uploaded files, so there is nothing to display yet.`,
                      })}
                    ><Icon name="eye"/></button>
                  : <button
                      className="btn btn-small btn-outline"
                      aria-label={`Upload ${document.name}`}
                      onClick={() => setDocumentBeingReplaced(document)}
                    >Upload</button>}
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
      {documents.length === 0 && <EmptyState
        icon="file"
        title="Nothing to submit here yet"
        body="Requirements appear once Student Industry Relations assigns them to your record."
      />}
    </section>

    {documentBeingReplaced && <div className="modal-wrap">
      <div className="modal-backdrop" onClick={closeReplacementDialog}/>
      <div className="modal replacement-modal" role="dialog" aria-modal="true" aria-labelledby="replacement-title" ref={replacementDialogRef}>
        <button className="modal-x" onClick={closeReplacementDialog} aria-label="Close dialog"><Icon name="x"/></button>
        <div className="modal-icon"><Icon name="upload"/></div>
        <span className="eyebrow">{documentBeingReplaced.status === 'Rejected' ? 'REPLACE REJECTED FILE' : 'SUBMIT REQUIREMENT'}</span>
        <h2 id="replacement-title">{documentBeingReplaced.status === 'Rejected' ? 'Upload a clearer document' : 'Upload your document'}</h2>
        <p>
          {documentBeingReplaced.status === 'Rejected' ? 'Replace ' : 'Attach '}
          <b>{documentBeingReplaced.name}</b>. The file will be sent to the coordinator queue for review.
        </p>
        <label className={`replacement-drop ${replacementFileName ? 'has-file' : ''}`}>
          <input ref={fileInputRef} type="file" accept={ACCEPTED_UPLOAD_EXTENSIONS.join(',')} onChange={handleReplacementFileChosen}/>
          <Icon name={replacementFileName ? 'check' : 'upload'} size={25}/>
          <b>{replacementFileName || 'Choose a PDF or image file'}</b>
          <span>{replacementFileName ? 'Ready to submit as a replacement' : 'PDF, PNG, or JPG · Maximum 10 MB'}</span>
        </label>
        {replacementFileError && <p className="validation error" role="alert" style={{ color: '#c43d4d', fontSize: '11px', marginTop: '8px' }}>{replacementFileError}</p>}
        <div className="modal-actions">
          <button className="btn btn-outline" onClick={closeReplacementDialog}>Cancel</button>
          {uploadError && <div className="validation error" role="alert">{uploadError}</div>}
          <button className="btn btn-primary" disabled={!replacementFileName || uploading} onClick={() => void submitReplacement()}>
            {uploading ? 'Submitting…' : 'Submit for Review'}
          </button>
        </div>
      </div>
    </div>}

    {previewNotice && <PrototypeNotice title={previewNotice.title} body={previewNotice.body} onClose={() => setPreviewNotice(null)}/>}
  </>
}
