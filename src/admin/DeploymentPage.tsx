import { useState } from 'react'
import { api, ApiError, type DeploymentStatus } from '../lib/api'
import { useApi } from '../hooks/useApi'
import { useDialog } from '../hooks/useDialog'
import { areAllRequirementsVerified, completionPercent, deploymentStatus } from '../lib/documentDisplay'
import { Badge, Icon } from '../components/primitives'
import { PageHeading } from '../components/shared'

const TABLE_COLUMNS = ['Student', 'Assigned Company', 'Field of Work', 'Pre-Deployment', 'Practicum Hours', 'Status']

/** Tracker of placement, requirement and hour progress. */
export function DeploymentPage() {
  const { data, loading, error, reload } = useApi(() => api.students(), [])
  const interns = data?.students ?? []
  const [savingId, setSavingId] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [editingHours, setEditingHours] = useState<{ id: string; name: string; required: number } | null>(null)
  const [hoursValue, setHoursValue] = useState('')
  const [hoursError, setHoursError] = useState('')
  const closeHoursDialog = () => { if (!savingId) { setEditingHours(null); setHoursError('') } }
  const dialogRef = useDialog(closeHoursDialog)

  const updateStatus = async (studentId: string, status: DeploymentStatus) => {
    setSavingId(studentId)
    setSaveError(null)
    try {
      await api.updateDeploymentStatus(studentId, status)
      await reload()
    } catch (caught) {
      setSaveError(caught instanceof ApiError ? caught.message : 'Could not update deployment status. Please try again.')
    } finally {
      setSavingId(null)
    }
  }

  const updateHours = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!editingHours || savingId) return
    const hours = Number(hoursValue.trim())
    if (!hoursValue.trim() || !Number.isFinite(hours) || hours < 0 || hours > 100000) {
      setHoursError('Enter a valid number of completed hours between 0 and 100,000.')
      return
    }
    setSavingId(editingHours.id)
    setHoursError('')
    try {
      await api.updateStudentHours(editingHours.id, hours)
      setEditingHours(null)
      await reload()
    } catch (caught) {
      setHoursError(caught instanceof ApiError ? caught.message : 'Could not update hours. Please try again.')
    } finally { setSavingId(null) }
  }

  if (error) {
    return <>
      <PageHeading title="Intern deployment tracker" sub="Monitor assigned placements, compliance, and practicum hour progress for all interns."/>
      <div className="success-banner" role="alert">
        <Icon name="x"/>
        <div><b>Could not load the tracker</b><span>{error}</span></div>
        <button className="text-btn" onClick={() => void reload()}>Try again</button>
      </div>
    </>
  }

  return <>
    <PageHeading title="Intern deployment tracker" sub="Monitor assigned placements, compliance, and practicum hour progress for all interns."/>

    {/* NOTE(review): all three controls are inert — the search box has no value/onChange and both selects contain only their placeholder option. Either wire them to state or delete them. */}
    <div className="filterbar">
      <div className="searchbox"><Icon name="search"/><input placeholder="Search intern name or email..." aria-label="Search intern name or email"/></div>
      <select aria-label="Filter by HTE company"><option>All HTE companies</option></select>
      <select aria-label="Filter by deployment status"><option>All deployment statuses</option></select>
    </div>

    {saveError && <div className="validation error" role="alert">{saveError}</div>}
    <section className="panel table-wrap">
      <table>
        <thead><tr>{TABLE_COLUMNS.map(column => <th key={column}>{column}</th>)}</tr></thead>
        <tbody>
          {interns.map(intern => {
            const requirementsVerified = areAllRequirementsVerified(intern.verifiedRequirements, intern.requiredRequirements)
            const status = intern.deploymentStatus ?? deploymentStatus(intern.completedHours, intern.requiredHours).label
            return <tr key={intern.id}>
              <td><b>{intern.name}</b><small>{intern.email}</small></td>
              <td>{intern.company}</td>
              <td><Badge tone="slate">{intern.field}</Badge></td>
              <td>
                <Badge tone={requirementsVerified ? 'emerald' : 'amber'}>
                  {intern.verifiedRequirements} / {intern.requiredRequirements} Verified
                </Badge>
              </td>
              <td>
                <div className="hours-cell">
                  <b>{intern.completedHours} / {intern.requiredHours} hrs</b> <button className="text-btn" disabled={savingId !== null} onClick={() => { setHoursValue(String(intern.completedHours)); setHoursError(''); setEditingHours({ id: intern.id, name: intern.name, required: intern.requiredHours }) }} aria-label={`Update completed hours for ${intern.name}`}>Edit</button>
                  <div><i style={{ width: `${completionPercent(intern.completedHours, intern.requiredHours)}%` }}/></div>
                </div>
              </td>
              <td><select className="deployment-status-select" aria-label={`Deployment status for ${intern.name}`} value={intern.deploymentStatus ?? ''} disabled={savingId !== null} onChange={event => void updateStatus(intern.id, event.target.value as DeploymentStatus)}>
                {!intern.deploymentStatus && <option value="" disabled>Set status (currently {status})</option>}
                <option>Pre-deployment</option><option>Deployed</option><option>Completed</option>
              </select></td>
            </tr>
          })}
        </tbody>
      </table>
    </section>

    {editingHours && <div className="modal-wrap">
      <div className="modal-backdrop" onClick={closeHoursDialog}/>
      <div className="modal hours-modal" role="dialog" aria-modal="true" aria-labelledby="hours-dialog-title" aria-describedby="hours-dialog-description" ref={dialogRef}>
        <button type="button" className="modal-x" onClick={closeHoursDialog} disabled={savingId !== null} aria-label="Close"><Icon name="x"/></button>
        <h2 id="hours-dialog-title">Update practicum hours</h2>
        <p id="hours-dialog-description">Record completed hours for <b>{editingHours.name}</b>. Required: {editingHours.required} hours.</p>
        <form onSubmit={event => void updateHours(event)}>
          <div className="modal-form hours-modal-form">
            <label htmlFor="completed-hours">Completed hours
              <input id="completed-hours" type="number" min="0" max="100000" step="any" value={hoursValue} onChange={event => { setHoursValue(event.target.value); setHoursError('') }} required disabled={savingId !== null} aria-invalid={Boolean(hoursError)} aria-describedby={hoursError ? 'hours-error' : undefined}/>
            </label>
          </div>
          {hoursError && <div id="hours-error" className="validation error" role="alert">{hoursError}</div>}
          <div className="modal-actions">
            <button type="button" className="btn btn-outline" onClick={closeHoursDialog} disabled={savingId !== null}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={savingId !== null}>{savingId ? 'Saving…' : 'Save hours'}</button>
          </div>
        </form>
      </div>
    </div>}
  </>
}
