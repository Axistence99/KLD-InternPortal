import type { BadgeTone, DocumentStatus, Role } from '../types'

export const ROLE_LABELS: Record<Role, string> = {
  login: 'Login Screen',
  student: 'Student Portal',
  admin: 'Coordinator Portal',
}

const BADGE_TONES_BY_DOCUMENT_STATUS: Record<DocumentStatus, BadgeTone> = {
  Verified: 'emerald',
  Rejected: 'rose',
  'Pending Review': 'amber',
  'Not Submitted': 'slate',
}

export function documentStatusTone(status: DocumentStatus): BadgeTone {
  return BADGE_TONES_BY_DOCUMENT_STATUS[status]
}

/** Verdicts read differently to students than the queue's raw status does. */
export function documentStatusLabel(status: DocumentStatus): string {
  return status === 'Rejected' ? 'Rejected — Action Required' : status
}

export const REVIEW_QUEUE_TONES: Record<string, BadgeTone> = {
  Verified: 'emerald',
  Rejected: 'rose',
  Pending: 'amber',
}

export function reviewQueueTone(status: string): BadgeTone {
  return REVIEW_QUEUE_TONES[status] ?? 'amber'
}

/**
 * Deployment status is derived from completed hours rather than stored, which
 * keeps the tracker consistent with the hour column beside it.
 */
export function deploymentStatus(completedHours: number, requiredHours: number): { label: string; tone: BadgeTone } {
  if (completedHours >= requiredHours) return { label: 'Completed', tone: 'emerald' }
  if (completedHours === 0) return { label: 'Pre-deployment', tone: 'slate' }
  return { label: 'Deployed', tone: 'blue' }
}

export function completionPercent(completedHours: number, requiredHours: number): number {
  return (completedHours / requiredHours) * 100
}

/** Initials for avatars and company logos, e.g. "Metro Dasmariñas" -> "MD". */
export function initialsOf(name: string, wordLimit = 2): string {
  return name.split(' ').slice(0, wordLimit).map(word => word[0]).join('')
}

/** Addresses the recipient by first name, falling back to a neutral salutation. */
export function salutationFor(recipient: string): string {
  return recipient.split(' ')[0] || 'Sir/Madam'
}

/** Pre-deployment is complete once every listed requirement is verified. */
export function areAllRequirementsVerified(verified: number, required: number): boolean {
  return verified >= required
}
