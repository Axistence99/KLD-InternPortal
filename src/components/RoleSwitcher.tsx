import { useState } from 'react'
import { ROLE_LABELS } from '../lib/documentDisplay'
import type { Role } from '../types'
import { Icon } from './primitives'

const ROLES: Role[] = ['login', 'student', 'admin']

/**
 * Demo-only control that jumps between the three top-level views. This is not
 * an authorisation boundary: anyone can switch to the coordinator portal.
 */
export function RoleSwitcher({ role, onChangeRole }: { role: Role; onChangeRole: (role: Role) => void }) {
  const [open, setOpen] = useState(false)

  return <div className="role-switch">
    <button className="role-pill" onClick={() => setOpen(!open)} aria-expanded={open}>
      <span className="role-dot"/><span className="role-caption">Demo:</span> {ROLE_LABELS[role]} <Icon name="chevron" size={14}/>
    </button>
    {open && <div className="role-menu">
      {ROLES.map(candidate =>
        <button key={candidate} className={role === candidate ? 'selected' : ''} onClick={() => { onChangeRole(candidate); setOpen(false) }}>
          <span>{ROLE_LABELS[candidate]}</span>{role === candidate && <Icon name="check" size={16}/>}
        </button>,
      )}
    </div>}
  </div>
}
