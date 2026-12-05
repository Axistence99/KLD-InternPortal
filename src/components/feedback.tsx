import { useDialog } from '../hooks/useDialog'
import { Icon } from './primitives'
import type { IconName } from '../types'

/**
 * The prototype has no persistence or file system, so actions that a real
 * deployment would send to a server cannot complete here. Rather than leaving
 * those controls inert, they open this notice: a first-time user gets an
 * explanation instead of a dead button, and the prototype's scope stays honest.
 *
 * Every notice is one line of what the action is for and one line on why it is
 * not wired, so the screen never promises something it cannot do.
 */
export function PrototypeNotice({ title, body, onClose }: { title: string; body: string; onClose: () => void }) {
  const dialogRef = useDialog(onClose)
  return <div className="modal-wrap">
    <div className="modal-backdrop" onClick={onClose}/>
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="notice-title" ref={dialogRef}>
      <button className="modal-x" onClick={onClose} aria-label="Close dialog"><Icon name="x"/></button>
      <div className="modal-icon"><Icon name="shield"/></div>
      <span className="eyebrow">PROTOTYPE PREVIEW</span>
      <h2 id="notice-title">{title}</h2>
      <p>{body}</p>
      <div className="modal-actions">
        <button className="btn btn-primary" onClick={onClose}>Got it</button>
      </div>
    </div>
  </div>
}

/**
 * Shared empty result state. Shown when a search or filter matches nothing, or
 * when a list has no rows yet, so the screen never renders a bare blank panel.
 */
export function EmptyState({ icon = 'search', title, body, action }: {
  icon?: IconName
  title: string
  body: string
  action?: { label: string; onClick: () => void }
}) {
  return <div className="empty-state">
    <div className="empty-icon"><Icon name={icon}/></div>
    <b>{title}</b>
    <p>{body}</p>
    {action && <button className="btn btn-outline btn-small" onClick={action.onClick}>{action.label}</button>}
  </div>
}

