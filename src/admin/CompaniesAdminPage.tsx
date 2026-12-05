import { useState } from 'react'
import { COMPANIES_TABLE } from '../data/mockData'
import { useDialog } from '../hooks/useDialog'
import { PrototypeNotice } from '../components/feedback'
import { Badge, Icon } from '../components/primitives'
import { PageHeading } from '../components/shared'

/** The final column holds the row action, so it needs a real name for screen readers. */
const TABLE_COLUMNS = ['Company / Address', 'Contact Person', 'Fields of Work', 'Quota', 'Occupied', 'Available', 'Status', 'Action']

/**
 * Read-only partner HTE table. The add/edit dialog collects input but cannot
 * persist it, so "Save company" explains that instead of closing as if it had
 * saved — a dialog that silently discards what you typed is worse than one that
 * says it cannot save yet.
 */
export function CompaniesAdminPage() {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [notice, setNotice] = useState<{ title: string; body: string } | null>(null)
  const [editingCompany, setEditingCompany] = useState<string | null>(null)
  const closeDialog = () => { setDialogOpen(false); setEditingCompany(null) }
  const dialogRef = useDialog(closeDialog)
  const openForCompany = (company: string | null) => { setEditingCompany(company); setDialogOpen(true) }

  return <>
    <PageHeading
      title="Companies & slot management"
      sub="Manage accredited HTEs, field assignments, and practicum capacity."
      action={<button className="btn btn-primary" onClick={() => openForCompany(null)}><Icon name="plus"/> Add company</button>}
    />

    <div className="filterbar">
      <div className="searchbox"><Icon name="search"/><input placeholder="Search partner HTE..." aria-label="Search partner HTE"/></div>
      <select aria-label="Filter by field of work"><option>All fields of work</option></select>
      <select aria-label="Filter by status"><option>All statuses</option></select>
    </div>

    <section className="panel table-wrap">
      <table>
        <thead><tr>{TABLE_COLUMNS.map((column, index) => <th key={`${column}-${index}`}>{column}</th>)}</tr></thead>
        <tbody>
          {COMPANIES_TABLE.map(company =>
            <tr key={company.company}>
              <td><b>{company.company}</b><small>{company.address}</small></td>
              <td>{company.contactPerson}</td>
              <td><Badge tone="slate">{company.field}</Badge></td>
              <td>{company.quota}</td>
              <td>{company.occupied}</td>
              <td><b className={company.available === 0 ? 'red' : 'green-text'}>{company.available}</b></td>
              <td><Badge tone={company.status === 'Full' ? 'rose' : 'emerald'}>{company.status}</Badge></td>
              <td><button className="text-btn" onClick={() => openForCompany(company.company)} aria-label={`Edit quota for ${company.company}`}>Edit quota</button></td>
            </tr>,
          )}
        </tbody>
      </table>
    </section>

    {dialogOpen && <div className="modal-wrap">
      <div className="modal-backdrop" onClick={closeDialog}/>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="add-company-title" ref={dialogRef}>
        <button className="modal-x" onClick={closeDialog} aria-label="Close dialog"><Icon name="x"/></button>
        <span className="eyebrow">PARTNER MANAGEMENT</span>
        <h2 id="add-company-title">{editingCompany ? `Edit ${editingCompany}` : 'Add partner company'}</h2>
        <div className="modal-form">
          <label>Company name<input placeholder="Official registered name"/></label>
          <label>Address<input placeholder="Complete office address"/></label>
          <label>Contact person<input placeholder="Full name and position"/></label>
          <label>Total slot quota<input type="number" placeholder="10"/></label>
        </div>
        <div className="modal-actions">
          <button className="btn btn-outline" onClick={closeDialog}>Cancel</button>
          <button className="btn btn-primary" onClick={() => {
            setNotice({
              title: 'Saving is not connected yet',
              body: 'This form has no store behind it, so the company record cannot be saved yet. In the deployed system the table and slot counts would update here.',
            })
          }}>Save company</button>
        </div>
      </div>
    </div>}

    {notice && <PrototypeNotice title={notice.title} body={notice.body} onClose={() => { setNotice(null); closeDialog() }}/>}
  </>
}
