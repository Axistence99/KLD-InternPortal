import { useState } from 'react'
import { QUICK_REJECTION_REMARKS, REVIEW_QUEUE } from '../data/mockData'
import { useDialog } from '../hooks/useDialog'
import { reviewQueueTone } from '../lib/documentDisplay'
import type { ReviewDecision, ReviewQueueRow } from '../types'
import { Badge, Crest, Icon } from '../components/primitives'
import { PageHeading } from '../components/shared'

/**
 * Coordinator verification queue.
 *
 * A verdict is written back to the student's requirement list through
 * onReviewDocument, which maps the queue's document labels onto student record
 * names. The rows in this table come from a constant, so their status column
 * does not change after a decision is recorded.
 */
export function VerificationQueuePage({ onReviewDocument }: {
  onReviewDocument: (document: string, decision: ReviewDecision, remarks?: string) => void
}) {
  const [rowUnderReview, setRowUnderReview] = useState<ReviewQueueRow | null>(null)
  const [remarks, setRemarks] = useState('')

  const closeReviewDialog = () => {
    setRowUnderReview(null)
    setRemarks('')
  }
  const reviewDialogRef = useDialog(closeReviewDialog)

  const approveDocument = () => {
    if (!rowUnderReview) return
    onReviewDocument(rowUnderReview.document, 'Verified')
    closeReviewDialog()
  }

  const rejectDocument = () => {
    const trimmedRemarks = remarks.trim()
    if (!rowUnderReview || !trimmedRemarks) return
    onReviewDocument(rowUnderReview.document, 'Rejected', trimmedRemarks)
    closeReviewDialog()
  }

  return <>
    <PageHeading
      title="Requirement verification queue"
      sub="Review submitted scans and update each student's compliance record."
      action={<Badge tone="amber">48 pending reviews</Badge>}
    />

    <div className="filterbar">
      <div className="searchbox"><Icon name="search"/><input placeholder="Search student or ID..." aria-label="Search student or ID"/></div>
      <select aria-label="Filter by status"><option>Status: All</option><option>Pending</option><option>Verified</option><option>Rejected</option></select>
      <select aria-label="Filter by document type"><option>All document types</option></select>
    </div>

    <section className="panel table-wrap">
      <table>
        <thead><tr>{['Student', 'Document Type', 'Submitted', 'Status', 'Action'].map(column => <th key={column}>{column}</th>)}</tr></thead>
        <tbody>
          {REVIEW_QUEUE.map(row =>
            <tr key={row.studentId}>
              <td><b>{row.studentName}</b><small>{row.studentId} · BS Psychology 4A</small></td>
              <td>{row.document}</td>
              <td>{row.submittedAt}</td>
              <td><Badge tone={reviewQueueTone(row.status)}>{row.status}</Badge></td>
              <td>
                <button
                  className="btn btn-small btn-outline"
                  onClick={() => { setRowUnderReview(row); setRemarks('') }}
                  aria-label={`Review ${row.document} for ${row.studentName}`}
                >
                  <Icon name="eye"/> Review document
                </button>
              </td>
            </tr>,
          )}
        </tbody>
      </table>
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
            <div className="fake-scan">
              <Crest/>
              <h3>KOLEHIYO NG LUNGSOD NG DASMARIÑAS</h3>
              <span>OFFICIAL STUDENT DOCUMENT</span>
              <div/><div/><div className="short"/>
              <p>Scanned document preview</p>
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

            <button className="btn btn-success btn-full" onClick={approveDocument}><Icon name="check"/> Approve &amp; verify</button>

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
              <button className="btn btn-danger btn-full" disabled={!remarks.trim()} onClick={rejectDocument}>
                Reject Document &amp; Notify Student
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>}
  </>
}
