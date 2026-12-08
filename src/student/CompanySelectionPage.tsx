import { useState } from 'react'
import { api, ApiError, type ApiCompany } from '../lib/api'
import { useApi } from '../hooks/useApi'
import { initialsOf } from '../lib/documentDisplay'
import { useDialog } from '../hooks/useDialog'
import { Badge, Icon } from '../components/primitives'
import { EmptyState } from '../components/feedback'
import { PageHeading, ToggleSwitch } from '../components/shared'

const FIELD_OF_WORK_OPTIONS = ['All fields of work', 'Clinical Support', 'Human Resources', 'Guidance & Counseling', 'Industrial Psychology']

/** Browse accredited HTEs and reserve one available slot. */
export function CompanySelectionPage({ onReload }: { onReload?: () => void | Promise<void> }) {
  const [companyToReserve, setCompanyToReserve] = useState<ApiCompany | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [availableOnly, setAvailableOnly] = useState(false)
  const [fieldFilter, setFieldFilter] = useState(FIELD_OF_WORK_OPTIONS[0])
  const [reservedCompany, setReservedCompany] = useState<string | null>(null)
  const [reserving, setReserving] = useState(false)
  const [reserveError, setReserveError] = useState('')

  /**
   * The list comes from the database. Search and the availability toggle are
   * filtered here rather than with a round trip per keystroke, because the full
   * list is small and a request per character would be wasteful.
   */
  const { data, loading, error, reload } = useApi(() => api.companies(), [], { refreshIntervalMs: 15000 })
  const companies = data?.companies ?? []
  const currentSelection = companyToReserve ? companies.find(company => company.id === companyToReserve.id) : undefined

  const closeReservationDialog = () => { setCompanyToReserve(null); setReserveError('') }
  const reservationDialogRef = useDialog(closeReservationDialog)

  const visibleCompanies = companies.filter(company => {
    const matchesSearch = company.name.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesAvailability = !availableOnly || (company.available > 0 && company.status === 'ACTIVE')
    const matchesField = fieldFilter === FIELD_OF_WORK_OPTIONS[0] || company.field === fieldFilter
    return matchesSearch && matchesAvailability && matchesField
  })

  /**
   * The server is the only thing that decides whether a slot was taken. The
   * previous version decremented a number in React state, so two students
   * reserving the last slot both saw success. Here the list is re-read after
   * the server confirms, and a 409 is shown as an error instead of a success.
   */
  const reserveSelectedSlot = async () => {
    if (!companyToReserve || reserving) return
    setReserving(true)
    setReserveError('')
    try {
      await api.reserveSlot(companyToReserve.id)
      // Reserving used to close the dialog with no acknowledgement at all.
      setReservedCompany(companyToReserve.name)
      setCompanyToReserve(null)
      await reload()
      await onReload?.()
    } catch (caught) {
      const message = caught instanceof ApiError ? caught.message : 'Could not reserve this slot'
      setReserveError(message === 'Student already has a placement. Remove it before assigning another site.' ? 'You already chose a company' : message)
      if (caught instanceof ApiError && caught.status === 409) void reload()
    } finally {
      setReserving(false)
    }
  }

  return <>
    <PageHeading title="Company & slot selection" sub="Browse accredited Host Training Establishments and reserve an available slot."/>

    <div className="filterbar">
      <div className="searchbox">
        <Icon name="search"/>
        <input value={searchQuery} onChange={event => setSearchQuery(event.target.value)} placeholder="Search company name..." aria-label="Search company name"/>
      </div>
      <select
        aria-label="Filter by field of work"
        value={fieldFilter}
        onChange={event => setFieldFilter(event.target.value)}
      >
        {FIELD_OF_WORK_OPTIONS.map(option => <option key={option}>{option}</option>)}
      </select>
      <label className="toggle-label">
        <ToggleSwitch checked={availableOnly} onChange={() => setAvailableOnly(!availableOnly)} label="Available slots only"/>
        {' '}Available slots only
      </label>
      <button className="company-refresh" onClick={() => void reload()} aria-label="Refresh availability" title="Refresh availability">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 7v5h-5"/><path d="M4 17v-5h5"/><path d="M5.6 9a7 7 0 0 1 11.6-2L20 12M4 12l2.8 5a7 7 0 0 0 11.6-2"/></svg>
      </button>
    </div>

    {reservedCompany && <div className="success-banner" role="status">
      <Icon name="check"/>
      <div><b>Placement reserved at {reservedCompany}</b><span>Your reservation uses one site slot. Your coordinator can manage your placement.</span></div>
      <button className="text-btn" onClick={() => setReservedCompany(null)}>Dismiss</button>
    </div>}

    {/* Three honest states instead of an empty grid that looks like "no companies". */}
    {loading && <div className="empty-state" role="status">Loading accredited companies…</div>}
    {error && <div className="success-banner" role="alert">
      <Icon name="x"/>
      <div><b>Could not refresh companies</b><span>{error} Displayed information may be out of date.</span></div>
      <button className="text-btn" onClick={() => void reload()}>Try again</button>
    </div>}

    {(searchQuery || availableOnly || fieldFilter !== FIELD_OF_WORK_OPTIONS[0]) && <div className="result-line">
      <button className="text-btn" onClick={() => { setSearchQuery(''); setAvailableOnly(false); setFieldFilter(FIELD_OF_WORK_OPTIONS[0]) }}>Clear filters</button>
    </div>}

    <h2 className="sr-only">Accredited Host Training Establishments</h2>
    <div className="company-grid">
      {visibleCompanies.map(company => {
        const isInactive = company.status === 'INACTIVE'
        const isFull = company.available <= 0 || isInactive
        const occupiedSlots = company.quota - company.available
        return <article className={`company-card ${isFull ? 'full' : ''}`} key={company.id}>
          <div className="company-top">
            <div className="company-logo">{initialsOf(company.name)}</div>
            <Badge tone={isFull ? 'rose' : 'green'}>{isInactive ? 'Unavailable' : isFull ? 'Full' : 'Available'}</Badge>
          </div>
          <h3>{company.name}</h3><p>{company.address}</p><Badge tone="slate">{company.field}</Badge>
          <div className="slot-info">
            <div>
              <b>{isInactive ? 'Not accepting students' : isFull ? `0 / ${company.quota} slots — Full` : `${company.available} / ${company.quota} slots remaining`}</b>
              <span>{occupiedSlots} occupied</span>
            </div>
            <div className="slot-track"><i className={isFull ? 'danger' : ''} style={{ width: `${company.quota ? Math.min(100, (occupiedSlots / company.quota) * 100) : 0}%` }}/></div>
          </div>
          <button
            className={isFull ? 'btn btn-disabled' : 'btn btn-outline btn-full'}
            disabled={isFull}
            onClick={() => setCompanyToReserve(company)}
          >
            {isInactive ? 'Not accepting students' : isFull ? 'No slots available' : 'Select placement'}{!isFull && <Icon name="arrow"/>}
          </button>
        </article>
      })}
    </div>

    {visibleCompanies.length === 0 && <EmptyState
      icon="building"
      title="No partner companies match that"
      body="Try a different name, or clear the filters to see all accredited establishments."
      action={{ label: 'Clear filters', onClick: () => { setSearchQuery(''); setAvailableOnly(false); setFieldFilter(FIELD_OF_WORK_OPTIONS[0]) } }}
    />}

    {companyToReserve && <div className="modal-wrap">
      <div className="modal-backdrop" onClick={closeReservationDialog}/>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="reserve-title" ref={reservationDialogRef}>
        <button className="modal-x" onClick={closeReservationDialog} aria-label="Close dialog"><Icon name="x"/></button>
        <h2 id="reserve-title">Reserve your slot?</h2>
        <p>You are selecting <b>{companyToReserve.name}</b> for your 400-hour practicum.</p>
        <div className="modal-summary">
          <span>Field of work <b>{companyToReserve.field}</b></span>
          <span>Available after booking <b>{Math.max(0, (currentSelection?.available ?? companyToReserve.available) - 1)} slots</b></span>
        </div>
        {currentSelection && (currentSelection.status !== 'ACTIVE' || currentSelection.available === 0) && <div className="validation error" role="alert">This site is no longer accepting reservations.</div>}
        {/* A 409 from the server (someone took the last slot) lands here. */}
        {reserveError && <div className="validation error" role="alert">{reserveError}</div>}
        <div className="modal-actions">
          <button className="btn btn-outline" onClick={closeReservationDialog}>Cancel</button>
          <button className="btn btn-primary" disabled={reserving || !currentSelection || currentSelection.status !== 'ACTIVE' || currentSelection.available === 0} onClick={() => void reserveSelectedSlot()}>
            {reserving ? 'Reserving…' : 'Confirm & reserve slot'}
          </button>
        </div>
      </div>
    </div>}
  </>
}
