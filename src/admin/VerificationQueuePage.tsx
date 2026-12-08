import { useEffect, useRef, useState } from 'react'
import { QUICK_REJECTION_REMARKS } from '../data/mockData'
import { api, ApiError, type ApiQueueRow } from '../lib/api'
import { useApi } from '../hooks/useApi'
import { useDialog } from '../hooks/useDialog'
import { reviewQueueTone } from '../lib/documentDisplay'
import type { ReviewDecision, ReviewQueueRow } from '../types'
import { EmptyState } from '../components/feedback'
import { Badge, Icon } from '../components/primitives'
import { PageHeading } from '../components/shared'

/**
 * Coordinator verification queue.
 *
 * A verdict is written back to the student's requirement list through
 * onReviewDocument, which maps the queue's document labels onto student record
 * names. The seeded rows are copied into state on mount so the status column
 * reflects a decision immediately — reading straight from the constant left the
 * queue showing "Pending" for a document the coordinator had just approved,
 * while the student's own list showed it as Verified.
 */
export function VerificationQueuePage() {
  /**
   * The queue is everything in the database with status 'Pending Review'. It used
   * to be a constant copied into state, so an approval changed the badge and the
   * student's list but left the row in the queue after a refresh.
   */
  const { data, loading, error, reload } = useApi(() => api.queue(), [])
  const rows: ReviewQueueRow[] = (data?.queue ?? []).map(row => ({
    studentName: row.studentName,
    studentId: row.studentId,
    document: row.document,
    submittedAt: row.submittedAt ? new Date(row.submittedAt).toLocaleDateString() : '—',
    // NOTE(review): the API only ever returns Pending Review rows, so the
    // status filter's Verified/Rejected options can never match anything here.
    status: 'Pending',
    id: row.id,
  })) as ReviewQueueRow[]
  const [rowUnderReview, setRowUnderReview] = useState<ReviewQueueRow | null>(null)
  /**
   * Object URL of the document being reviewed, or null while none is loaded.
   * PDFs and images both open in an <iframe>, which is why a blob URL is enough
   * and no viewer library is needed.
   */
  const [documentUrl, setDocumentUrl] = useState<string | null>(null)
  /** Mirrors `documentUrl` for the close handler, which is declared above it. */
  const documentUrlRef = useRef<string | null>(null)
  const [documentMime, setDocumentMime] = useState('')
  const [documentLoading, setDocumentLoading] = useState(false)
  const previewRequest = useRef(0)

  useEffect(() => () => {
    previewRequest.current += 1
    if (documentUrlRef.current) URL.revokeObjectURL(documentUrlRef.current)
  }, [])
  const [documentError, setDocumentError] = useState('')
  const [remarks, setRemarks] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')

  const pendingCount = rows.filter(row => row.status === 'Pending').length

  const visibleRows = rows.filter(row => {
    const needle = searchQuery.trim().toLowerCase()
    const matchesSearch = !needle
      || row.studentName.toLowerCase().includes(needle)
      || row.studentId.toLowerCase().includes(needle)
      || row.document.toLowerCase().includes(needle)
    const matchesStatus = statusFilter === 'All' || row.status === statusFilter
    return matchesSearch && matchesStatus
  })

  /**
   * Single close path, used by the backdrop, the X, Escape and the useDialog trap,
   * so the viewer's blob URL cannot be left dangling by whichever one the user
   * happens to trigger.
   */
  const closeReviewDialog = () => {
    previewRequest.current += 1
    setDocumentLoading(false)
    setVerdictError('')
    if (documentUrlRef.current) URL.revokeObjectURL(documentUrlRef.current)
    documentUrlRef.current = null
    setDocumentUrl(null)
    setDocumentError('')
    setDocumentMime('')
    setRowUnderReview(null)
    setRemarks('')
  }
  const reviewDialogRef = useDialog(closeReviewDialog)

  const [verdictError, setVerdictError] = useState('')
  const [submittingVerdict, setSubmittingVerdict] = useState(false)

  /**
   * The verdict is written to the database, then the queue is re-read. Nothing is
   * patched optimistically: if the server refuses the request, the dialog stays
   * open and says why, instead of closing as though it had worked.
   */
  const applyVerdict = async (decision: ReviewDecision, decisionRemarks?: string) => {
    if (!rowUnderReview || submittingVerdict) return
    const id = (rowUnderReview as ReviewQueueRow & { id?: string }).id
    if (!id) { setVerdictError('This row has no database record.'); return }
    setSubmittingVerdict(true)
    setVerdictError('')
    try {
      await api.review(id, decision, decisionRemarks)
      closeReviewDialog()
      await reload()
    } catch (caught) {
      setVerdictError(caught instanceof ApiError ? caught.message : 'Could not save the verdict')
    } finally {
      setSubmittingVerdict(false)
    }
  }

  const approveDocument = () => void applyVerdict('Verified')

  const rejectDocument = () => {
    const trimmedRemarks = remarks.trim()
    if (!trimmedRemarks) return
    void applyVerdict('Rejected', trimmedRemarks)
  }

  /**
   * The review dialog used to show a mock paper sheet: a coordinator was asked to
   * approve a document without being able to read it. It now fetches the stored
   * bytes so the real scan is on screen next to the verdict buttons.
   *
   * The blob URL is revoked whenever the dialog closes or another row is opened,
   * otherwise every review would leak one until the page is unloaded.
   */
  const loadDocumentForReview = async (row: ReviewQueueRow) => {
    const requestId = ++previewRequest.current
    setDocumentLoading(true)
    setVerdictError('')
    if (documentUrlRef.current) URL.revokeObjectURL(documentUrlRef.current)
    documentUrlRef.current = null
    setDocumentUrl(null)
    setDocumentError('')
    setDocumentMime('')
    try {
      const blob = await api.requirementFile(row.id)
      if (requestId !== previewRequest.current) return
      setDocumentMime(blob.type)
      const url = URL.createObjectURL(blob)
      documentUrlRef.current = url
      setDocumentUrl(url)
    } catch (error) {
      if (requestId !== previewRequest.current) return
      setDocumentError(
        error instanceof ApiError
          ? error.message
          : 'Could not load the submitted document.',
      )
    } finally {
      if (requestId === previewRequest.current) setDocumentLoading(false)
    }
  }

  return <>
    <PageHeading
      title="Requirement verification queue"
      sub="Review submitted scans and update each student's compliance record."
      action={<Badge tone={pendingCount ? 'amber' : 'emerald'}>{pendingCount} pending {pendingCount === 1 ? 'review' : 'reviews'}</Badge>}
    />

    <div className="filterbar">
      <div className="searchbox"><Icon name="search"/><input value={searchQuery} onChange={event => setSearchQuery(event.target.value)} placeholder="Search student, ID or document..." aria-label="Search student, ID or document"/></div>
      <select aria-label="Filter by status" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
        <option value="All">Status: All</option>
        <option value="Pending">Pending</option>
        <option value="Verified">Verified</option>
        <option value="Rejected">Rejected</option>
      </select>
    </div>

    {loading && <div className="empty-state" role="status">Loading the verification queue…</div>}
    {error && <div className="success-banner" role="alert">
      <Icon name="x"/>
      <div><b>Could not load the queue</b><span>{error}</span></div>
      <button className="text-btn" onClick={() => void reload()}>Try again</button>
    </div>}

    <section className="panel table-wrap">
      <table>
        <thead><tr>{['Student', 'Document Type', 'Submitted', 'Status', 'Action'].map(column => <th key={column}>{column}</th>)}</tr></thead>
        <tbody>
          {/* NOTE(review): React key must be row.id — one student can have several pending rows, and studentId collides */}
          {visibleRows.map(row =>
            <tr key={row.id}>
              <td><b>{row.studentName}</b><small>{row.studentId} · BS Psychology 4A</small></td>
              <td>{row.document}</td>
              <td>{row.submittedAt}</td>
              <td><Badge tone={reviewQueueTone(row.status)}>{row.status}</Badge></td>
              <td>
                <button
                  className="btn btn-small btn-outline"
                  onClick={() => { setRowUnderReview(row); setRemarks(''); void loadDocumentForReview(row) }}
                  aria-label={`Review ${row.document} for ${row.studentName}`}
                >
                  <Icon name="eye"/> Review document
                </button>
              </td>
            </tr>,
          )}
        </tbody>
      </table>
      {!visibleRows.length && <EmptyState
        icon="check"
        title="No submissions match that"
        body="Try a different name or document, or clear the status filter."
        action={{ label: 'Clear filters', onClick: () => { setSearchQuery(''); setStatusFilter('All') } }}
      />}
    </section>

    {rowUnderReview && <div className="drawer-wrap">
      <div className="modal-backdrop" onClick={closeReviewDialog}/>
      <div className="review-drawer" role="dialog" aria-modal="true" aria-labelledby="review-title" ref={reviewDialogRef}>
        <div className="drawer-head">
          <div><span className="eyebrow">DOCUMENT REVIEW</span><h2 id="review-title">{rowUnderReview.document}</h2></div>
          <button onClick={closeReviewDialog} aria-label="Close document review"><Icon name="x"/></button>
        </div>
        <div className="review-body">
          <div className="scan-preview">
            <div className="review-document">
              <h3>Submitted file</h3>
              {documentUrl
                ? <div className="document-viewer">
                    {documentMime.startsWith('image/')
                      ? <img src={documentUrl} alt={`${rowUnderReview.document} submitted by ${rowUnderReview.studentName}`}/>
                      : <iframe src={documentUrl} title={`${rowUnderReview.document} for ${rowUnderReview.studentName}`}/>}
                  </div>
                : documentError
                  ? <div className="document-note" role="alert"><p>{documentError}</p><button className="btn btn-small btn-outline" onClick={() => void loadDocumentForReview(rowUnderReview)}>Try again</button></div>
                  : <p className="document-note" role="status">Loading the submitted document…</p>}
              {documentUrl && <div className="review-file-actions">
                <a className="btn btn-small btn-outline" href={documentUrl} target="_blank" rel="noopener noreferrer">
                  <Icon name="eye"/> Open in new tab
                </a>
                <a className="btn btn-small btn-outline" href={documentUrl} download={`student-document.${documentMime === 'application/pdf' ? 'pdf' : documentMime === 'image/png' ? 'png' : 'jpg'}`}>
                  <Icon name="download"/> Download
                </a>
              </div>}
              {documentMime === 'application/pdf' && <p className="review-file-hint">If your browser cannot display this PDF here, open it in a new tab or download it.</p>}
            </div>
          </div>

          <div className="review-meta">
            <h3>Student details</h3>
            <dl>
              <div><dt>Student name</dt><dd>{rowUnderReview.studentName}</dd></div>
              <div><dt>Student number</dt><dd>{rowUnderReview.studentId}</dd></div>
              <div><dt>Program &amp; section</dt><dd>BS Psychology 4A</dd></div>
              <div><dt>Submitted</dt><dd>{rowUnderReview.submittedAt}</dd></div>
            </dl>

            <div className="review-check">
              <Icon name="shield"/>
              <p><b>Verification reminder</b><span>Confirm the document is complete, readable, and includes all required signatures.</span></p>
            </div>

            {verdictError && <div className="validation error" role="alert">{verdictError}</div>}

            <button className="btn btn-success btn-full" disabled={submittingVerdict || documentLoading || !documentUrl} onClick={approveDocument}>
              <Icon name="check"/> {submittingVerdict ? 'Saving…' : 'Approve & verify'}
            </button>

            <div className="reject-section">
              <label htmlFor="rejection-remarks">Rejection remarks</label>
              <p>Select a common issue or enter a specific instruction for the student.</p>
              <div className="remark-chips">
                {QUICK_REJECTION_REMARKS.map(quickRemark =>
                  <button key={quickRemark} className={remarks === quickRemark ? 'selected' : ''} onClick={() => setRemarks(quickRemark)}>{quickRemark}</button>,
                )}
              </div>
              <textarea
                id="rejection-remarks" rows={3} value={remarks}
                onChange={event => setRemarks(event.target.value)}
                placeholder="Add or customize coordinator remarks..."
              />
              <button className="btn btn-danger btn-full" disabled={!remarks.trim() || submittingVerdict} onClick={rejectDocument}>
                Reject Document &amp; Notify Student
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>}
  </>
}
