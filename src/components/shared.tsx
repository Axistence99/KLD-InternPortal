import type { ReactNode } from 'react'
import type { IconName } from '../types'
import { Icon } from './primitives'

export function PageHeading({ eyebrow, title, sub, action }: { eyebrow?: string; title: string; sub: string; action?: ReactNode }) {
  return <div className="page-heading">
    <div>
      <span className="page-number" aria-hidden="true">KLD / OJT</span>
      {eyebrow && <span className="eyebrow">{eyebrow}</span>}
      <h1 className="tracking-[-0.04em]">{title}</h1>
      <p>{sub}</p>
    </div>
    {action}
  </div>
}

export function Kpi({ icon, tone, label, value, detail, progress }: {
  icon: IconName
  tone: string
  label: string
  value: string
  detail: string
  /** Percentage width of the progress bar; omit to hide the bar entirely. */
  progress?: number
}) {
  return <div className="kpi-card">
    <div className={`kpi-icon ${tone}`}><Icon name={icon}/></div>
    <span>{label}</span><strong>{value}</strong>
    {progress !== undefined && <div className="mini-progress"><i style={{ width: `${progress}%` }}/></div>}
    <small>{detail}</small>
  </div>
}

/** Small on/off switch used for filters and the issued-COC view. */
export function ToggleSwitch({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return <button className={`toggle ${checked ? 'on' : ''}`} onClick={onChange} aria-pressed={checked} aria-label={label}><i/></button>
}
