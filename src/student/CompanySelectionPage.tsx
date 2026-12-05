import { useState } from 'react'
import { INITIAL_COMPANIES } from '../data/mockData'
import { initialsOf } from '../lib/documentDisplay'
import { useDialog } from '../hooks/useDialog'
import type { Company } from '../types'
import { Badge, Icon } from '../components/primitives'
import { PageHeading, ToggleSwitch } from '../components/shared'

const FIELD_OF_WORK_OPTIONS = ['All fields of work', 'Clinical Support', 'Human Resources', 'Guidance & Counseling', 'Industrial Psychology']

/** Browse accredited HTEs and reserve one available slot. */
export function CompanySelectionPage() {
  const [companies, setCompanies] = useState(INITIAL_COMPANIES)
  const [companyToReserve, setCompanyToReserve] = useState<Company | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [availableOnly, setAvailableOnly] = useState(false)

  const closeReservationDialog = () => setCompanyToReserve(null)
  const reservationDialogRef = useDialog(closeReservationDialog)

  const visibleCompanies = companies.filter(company => {
    const matchesSearch = company.name.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesAvailability = !availableOnly || company.remaining > 0
    return matchesSearch && matchesAvailability
  })

  const reserveSelectedSlot = () => {
    if (!companyToReserve) return
    setCompanies(current => current.map(company =>
      company.name === companyToReserve.name
        ? { ...company, remaining: Math.max(0, company.remaining - 1) }
        : company,
    ))
    setCompanyToReserve(null)
  }

  return <>
    <PageHeading title="Company & slot selection" sub="Browse accredited Host Training Establishments and reserve an available slot."/>

    <div className="filterbar">
      <div className="searchbox">
        <Icon name="search"/>
        <input value={searchQuery} onChange={event => setSearchQuery(event.target.value)} placeholder="Search company name..." aria-label="Search company name"/>
      </div>
      <select aria-label="Filter by field of work">
        {FIELD_OF_WORK_OPTIONS.map(option => <option key={option}>{option}</option>)}
      </select>
      <label className="toggle-label">
        <ToggleSwitch checked={availableOnly} onChange={() => setAvailableOnly(!availableOnly)} label="Available slots only"/>
        {' '}Available slots only
      </label>
    </div>

    <div className="result-line"><b>{visibleCompanies.length} accredited companies</b><span>Slot availability updates instantly</span></div>

    <div className="company-grid">
      {visibleCompanies.map(company => {
        const isFull = company.remaining === 0
        const occupiedSlots = company.total - company.remaining
        return <article className={`company-card ${isFull ? 'full' : ''}`} key={company.name}>
          <div className="company-top">
            <div className="company-logo">{initialsOf(company.name)}</div>
            <Badge tone={isFull ? 'rose' : 'green'}>{isFull ? 'Full' : 'Accepting'}</Badge>
          </div>
          <h3>{company.name}</h3><p>{company.location}</p><Badge tone="slate">{company.field}</Badge>
          <div className="slot-info">
            <div>
              <b>{isFull ? `0 / ${company.total} slots — Full` : `${company.remaining} / ${company.total} slots remaining`}</b>
              <span>{occupiedSlots} occupied</span>
            </div>
            <div className="slot-track"><i className={isFull ? 'danger' : ''} style={{ width: `${(occupiedSlots / company.total) * 100}%` }}/></div>
          </div>
          <button
            className={isFull ? 'btn btn-disabled' : 'btn btn-outline btn-full'}
            disabled={isFull}
            onClick={() => setCompanyToReserve(company)}
          >
            {isFull ? 'No slots available' : 'Select placement'}{!isFull && <Icon name="arrow"/>}
          </button>
        </article>
      })}
    </div>

    {companyToReserve && <div className="modal-wrap">
      <div className="modal-backdrop" onClick={closeReservationDialog}/>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="reserve-title" ref={reservationDialogRef}>
        <button className="modal-x" onClick={closeReservationDialog} aria-label="Close dialog"><Icon name="x"/></button>
        <div className="modal-icon"><Icon name="building"/></div>
        <span className="eyebrow">CONFIRM PLACEMENT</span>
        <h2 id="reserve-title">Reserve your slot?</h2>
        <p>You are selecting <b>{companyToReserve.name}</b> for your 400-hour practicum.</p>
        <div className="modal-summary">
          <span>Field of work <b>{companyToReserve.field}</b></span>
          <span>Available after booking <b>{companyToReserve.remaining - 1} slots</b></span>
        </div>
        <div className="modal-actions">
          <button className="btn btn-outline" onClick={closeReservationDialog}>Cancel</button>
          <button className="btn btn-primary" onClick={reserveSelectedSlot}>Confirm &amp; reserve slot</button>
        </div>
      </div>
    </div>}
  </>
}
