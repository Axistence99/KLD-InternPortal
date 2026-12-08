import { useState } from 'react'
import { api, ApiError, type ApiCompany } from '../lib/api'
import { useApi } from '../hooks/useApi'
import { useDialog } from '../hooks/useDialog'
import { Badge, Icon } from '../components/primitives'
import { PageHeading } from '../components/shared'

/** The final column holds the row action, so it needs a real name for screen readers. */
const TABLE_COLUMNS = ['Company / Address', 'Contact Person', 'Fields of Work', 'Quota', 'Occupied', 'Available', 'Status', 'Action']

const FIELDS_OF_WORK = [
  'Clinical Support', 'Guidance & Counseling', 'Human Resources', 'Industrial Psychology',
]

type FormState = {
  name: string
  address: string
  contactPerson: string
  field: string
  quota: string
  occupied: string
}

const EMPTY_FORM: FormState = { name: '', address: '', contactPerson: '', field: FIELDS_OF_WORK[0], quota: '10', occupied: '0' }

/**
 * Partner HTE management.
 *
 * Add and edit now write to MongoDB. The dialog used to collect input and then
 * explain that it could not save, which was the honest thing to do at the time;
 * now the save is real, so the table and the slot counts update.
 */
export function CompaniesAdminPage() {
  const { data, loading, error, reload } = useApi(() => api.companies(), [], { refreshIntervalMs: 15000 })
  const companies: ApiCompany[] = data?.companies ?? []

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<ApiCompany | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [search, setSearch] = useState('')
  const [rosterCompany, setRosterCompany] = useState<ApiCompany | null>(null)

  const closeDialog = () => { setDialogOpen(false); setEditing(null); setFormError('') }
  const dialogRef = useDialog(closeDialog)

  const openForCompany = (company: ApiCompany | null) => {
    setEditing(company)
    setForm(company
      ? {
          name: company.name, address: company.address, contactPerson: company.contactPerson,
          field: company.field, quota: String(company.quota), occupied: String(company.externalOccupied),
        }
      : EMPTY_FORM)
    setFormError('')
    setDialogOpen(true)
  }

  const setField = (key: keyof FormState) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm(current => ({ ...current, [key]: event.target.value }))

  const save = async () => {
    if (saving) return
    setFormError('')
    if (!form.quota.trim() || !form.occupied.trim()) { setFormError('Enter a site limit and external student count.'); return }
    setSaving(true)
    const payload = {
      name: form.name,
      address: form.address,
      contactPerson: form.contactPerson,
      field: form.field,
      quota: Number(form.quota),
    }
    const external = Number(form.occupied)
    try {
      if (editing) await api.updateCompany(editing.id, { ...payload, externalOccupied: external, expectedUpdatedAt: editing.updatedAt })
      else await api.createCompany({ ...payload, occupied: external })
      closeDialog()
      await reload()
    } catch (caught) {
      setFormError(caught instanceof ApiError ? caught.message : 'Could not save the company')
    } finally {
      setSaving(false)
    }
  }

  const visible = companies.filter(company => {
    const needle = search.trim().toLowerCase()
    return !needle || company.name.toLowerCase().includes(needle) || company.address.toLowerCase().includes(needle)
  })

  return <>
    <PageHeading
      title="Companies & slot management"
      sub="Manage accredited HTEs, field assignments, and practicum capacity."
      action={<button className="btn btn-primary" onClick={() => openForCompany(null)}><Icon name="plus"/> Add company</button>}
    />

    <div className="filterbar">
      <div className="searchbox">
        <Icon name="search"/>
        <input
          placeholder="Search partner HTE..."
          aria-label="Search partner HTE"
          value={search}
          onChange={event => setSearch(event.target.value)}
        />
      </div>
    </div>

    {loading && <div className="empty-state" role="status">Loading partner companies…</div>}
    {error && <div className="success-banner" role="alert">
      <Icon name="x"/>
      <div><b>Could not refresh companies</b><span>{error} Displayed information may be out of date.</span></div>
      <button className="text-btn" onClick={() => void reload()}>Try again</button>
    </div>}

    <section className="panel table-wrap">
      <table>
        <thead><tr>{TABLE_COLUMNS.map((column, index) => <th key={`${column}-${index}`}>{column}</th>)}</tr></thead>
        <tbody>
          {visible.map(company =>
            <tr key={company.id}>
              <td><b>{company.name}</b><small>{company.address}</small></td>
              <td>{company.contactPerson}</td>
              <td><Badge tone="slate">{company.field}</Badge></td>
              <td>{company.quota}</td>
              <td>{company.occupied}<small>{company.assignedCount} portal · {company.externalOccupied} external</small>{company.countsInconsistent && <small>Review site counts</small>}</td>
              <td><b className={company.available === 0 ? 'red' : 'green-text'}>{company.available}</b></td>
              <td><Badge tone={company.status === 'FULL' ? 'rose' : company.status === 'INACTIVE' ? 'slate' : 'emerald'}>{company.status}</Badge></td>
              <td><button className="text-btn" onClick={() => openForCompany(company)} aria-label={`Edit ${company.name}`}>Edit</button> <button className="text-btn" onClick={() => setRosterCompany(company)}>Manage students</button></td>
            </tr>,
          )}
        </tbody>
      </table>
      {!loading && !error && visible.length === 0 && (
        <div className="empty-state">No partner companies match that search.</div>
      )}
    </section>

    {rosterCompany && <SiteRoster company={rosterCompany} onClose={() => { setRosterCompany(null); void reload() }} onChanged={reload}/>}

    {dialogOpen && <div className="modal-wrap">
      <div className="modal-backdrop" onClick={closeDialog}/>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="company-title" ref={dialogRef}>
        <button className="modal-x" onClick={closeDialog} aria-label="Close dialog"><Icon name="x"/></button>
        <span className="eyebrow">PARTNER MANAGEMENT</span>
        <h2 id="company-title">{editing ? `Edit ${editing.name}` : 'Add partner company'}</h2>
        <div className="modal-form">
          <label>Company name
            <input value={form.name} onChange={setField('name')} placeholder="Official registered name"/>
          </label>
          <label>Address
            <input value={form.address} onChange={setField('address')} placeholder="Complete office address"/>
          </label>
          <label>Contact person
            <input value={form.contactPerson} onChange={setField('contactPerson')} placeholder="Full name and position"/>
          </label>
          <label>Field of work
            <select value={form.field} onChange={setField('field')}>
              {FIELDS_OF_WORK.map(field => <option key={field}>{field}</option>)}
            </select>
          </label>
          <label>Total slot quota
            <input type="number" min={0} value={form.quota} onChange={setField('quota')} placeholder="10"/>
            {editing && <small>{editing.assignedCount} portal students currently assigned.</small>}
          </label>
          <label>Students outside the portal
            <input type="number" min={0} value={form.occupied} onChange={setField('occupied')} placeholder="0"/>
            <small>Separate from students assigned in this portal.</small>
          </label>
        </div>
        {formError && <div className="validation error" role="alert">{formError}</div>}
        <div className="modal-actions">
          <button className="btn btn-outline" onClick={closeDialog}>Cancel</button>
          <button className="btn btn-primary" disabled={saving} onClick={() => void save()}>
            {saving ? 'Saving…' : 'Save company'}
          </button>
        </div>
      </div>
    </div>}
  </>
}


function SiteRoster({ company, onClose, onChanged }: { company: ApiCompany; onClose: () => void; onChanged: () => Promise<void> }) {
  const dialogRef = useDialog(onClose)
  const roster = useApi(() => api.companyStudents(company.id), [company.id])
  const students = useApi(() => api.students(), [])
  const [selected, setSelected] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const unassigned = (students.data?.students ?? []).filter(student => !student.company)
  const change = async (studentId: string, remove: boolean) => {
    if (!studentId || busy) return
    if (remove && !window.confirm('Remove this student from the site? This frees one slot.')) return
    setBusy(true); setMessage('')
    try {
      if (remove) await api.removeCompanyStudent(company.id, studentId)
      else await api.assignCompanyStudent(company.id, studentId)
      setSelected('')
      await Promise.all([roster.reload(), students.reload(), onChanged()])
    } catch (caught) { setMessage(caught instanceof ApiError ? caught.message : 'Could not update the assignment.') }
    finally { setBusy(false) }
  }
  return <div className="modal-wrap">
    <div className="modal-backdrop" onClick={busy ? undefined : onClose}/>
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="roster-title" ref={dialogRef}>
      <button className="modal-x" disabled={busy} onClick={onClose} aria-label="Close"><Icon name="x"/></button>
      <span className="eyebrow">SITE ASSIGNMENTS</span><h2 id="roster-title">{company.name}</h2>
      <p>Portal assignments and student reservations count toward the site limit. External students are set in Edit.</p>
      {(roster.loading || students.loading) && <p role="status">Loading students…</p>}
      {(roster.error || students.error || message) && <p role="alert" className="validation error">{message || roster.error || students.error}</p>}
      {roster.data && <div className="site-roster-list">
        {roster.data.students.length === 0 && <p>No portal students assigned yet.</p>}
        {roster.data.students.map(student => <div className="site-roster-row" key={student.id}>
          <span><b>{student.name}</b><br/><small>{student.email}</small></span>
          <button className="btn btn-small btn-outline" disabled={busy} onClick={() => void change(student.id, true)}>Remove</button>
        </div>)}
      </div>}
      <label className="site-roster-select">Assign an unassigned student
        <select value={selected} onChange={event => setSelected(event.target.value)} disabled={busy || students.loading || Boolean(students.error)}>
          <option value="">Choose a student</option>
          {unassigned.map(student => <option value={student.id} key={student.id}>{student.name} — {student.email}</option>)}
        </select>
      </label>
      <div className="modal-actions"><button className="btn btn-outline" disabled={busy} onClick={onClose}>Close</button><button className="btn btn-primary" disabled={busy || !selected} onClick={() => void change(selected, false)}>{busy ? 'Saving…' : 'Assign student'}</button></div>
    </div>
  </div>
}
