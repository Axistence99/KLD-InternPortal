import { useState } from 'react'
import { ROLE_LABELS } from '../lib/documentDisplay'
import type { Role } from '../types'
import { Icon } from './primitives'

const ROLES: Role[] = ['login', 'student', 'admin']

/**
 * Demo-only control that jumps between the three top-level views. It flips the
 * local `role` state in App.tsx without re-checking the session, so a signed-in
 * student who lands on the coordinator portal gets 403s from every API call
 * rather than data — the server is the real authorisation boundary. Switching
 * to "Login Screen" here does NOT sign anyone out; the session cookie persists.
 * NOTE(review): with real authentication this switcher is a demo shortcut, not
 * a navigation model — production UI should drop it or hide it behind a flag.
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
