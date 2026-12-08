export type Role = 'login' | 'student' | 'admin'

/** The two authenticated workspaces; the login screen is not a portal. */
export type PortalRole = 'student' | 'admin'

export type IconName =
  | 'grid' | 'building' | 'file' | 'upload' | 'bell' | 'users' | 'check'
  | 'clock' | 'briefcase' | 'activity' | 'search' | 'chevron' | 'plus'
  | 'download' | 'eye' | 'shield' | 'menu' | 'x' | 'arrow'

export type BadgeTone = 'green' | 'emerald' | 'amber' | 'rose' | 'blue' | 'slate'

export type DocumentStatus = 'Verified' | 'Pending Review' | 'Rejected' | 'Not Submitted'

/** A coordinator's verdict on a submitted requirement. */
export type ReviewDecision = 'Verified' | 'Rejected'

/** An accredited Host Training Establishment with practicum capacity. */
export type Company = {
  name: string
  location: string
  field: string
  remaining: number
  total: number
}

/** One row of a student's requirement checklist. */
export type DocumentRecord = {
  /** Database id, present once the checklist row exists server-side. */
  id?: string
  name: string
  /** Uploaded filename; an empty string means nothing has been submitted yet. */
  file: string
  status: DocumentStatus
  /** Coordinator's explanation, present only while the document is Rejected. */
  remarks?: string
  /** True when the stored bytes exist and can be downloaded again. */
  hasFile?: boolean
  submittedAt?: string | null
}

export type CertificateStudent = {
  name: string
  id: string
  company: string
  field: string
  completed: string
}

/** A submission waiting in the coordinator's verification queue. */
export type ReviewQueueRow = {
  /** Requirement id, so the review dialog can fetch the stored document. */
  id: string
  studentName: string
  studentId: string
  document: string
  submittedAt: string
  status: string
}

export type CompanyTableRow = {
  company: string
  address: string
  contactPerson: string
  field: string
  quota: number
  occupied: number
  available: number
  status: string
}

export type InternRow = {
  name: string
  email: string
  company: string
  field: string
  verifiedRequirements: number
  requiredRequirements: number
  completedHours: number
  requiredHours: number
}

export type ActivityRow = {
  timestamp: string
  actor: string
  action: string
  target: string
  ipAddress: string
}

/** One entry in a portal's sidebar / top rail. */
export type NavItem = {
  label: string
  icon: IconName
  /** Optional count rendered as a pill on the item, e.g. pending reviews. */
  count?: number
}
