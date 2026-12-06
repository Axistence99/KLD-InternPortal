// NOTE(review): useDialog is imported but unused in this module.
import { useDialog } from '../hooks/useDialog'
import { Icon } from './primitives'
import type { IconName } from '../types'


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
