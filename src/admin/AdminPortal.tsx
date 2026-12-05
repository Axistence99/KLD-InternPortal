import { useState } from 'react'
import { Shell } from '../components/Shell'
import type { ReviewDecision, Role } from '../types'
import { AdminDashboardPage } from './AdminDashboardPage'
import { AuditLogsPage } from './AuditLogsPage'
import { BatchGeneratorPage } from './BatchGeneratorPage'
import { CertificateGeneratorPage } from './CertificateGeneratorPage'
import { CompaniesAdminPage } from './CompaniesAdminPage'
import { DeploymentPage } from './DeploymentPage'
import { VerificationQueuePage } from './VerificationQueuePage'

/** Page indices must match the order of ADMIN_NAV. */
export const AdminPage = {
  Dashboard: 0,
  Companies: 1,
  VerificationQueue: 2,
  Deployment: 3,
  BatchGenerator: 4,
  CertificateGenerator: 5,
  AuditLogs: 6,
} as const

export function AdminPortal({ onChangeRole, onReviewDocument, issuedCertificates, onIssueCertificates, currentStudentCertificateIssued }: {
  onChangeRole: (role: Role) => void
  onReviewDocument: (document: string, decision: ReviewDecision, remarks?: string) => void
  issuedCertificates: Set<string>
  onIssueCertificates: (studentNames: string[]) => void
  currentStudentCertificateIssued: boolean
}) {
  const [activePage, setActivePage] = useState<number>(AdminPage.Dashboard)

  return <Shell role="admin" onChangeRole={onChangeRole} activePage={activePage} onChangePage={setActivePage}>
    {activePage === AdminPage.Dashboard && <AdminDashboardPage onNavigate={setActivePage}/>}
    {activePage === AdminPage.Companies && <CompaniesAdminPage/>}
    {activePage === AdminPage.VerificationQueue && <VerificationQueuePage onReviewDocument={onReviewDocument}/>}
    {activePage === AdminPage.Deployment && <DeploymentPage/>}
    {activePage === AdminPage.BatchGenerator && <BatchGeneratorPage/>}
    {activePage === AdminPage.CertificateGenerator && (
      <CertificateGeneratorPage issuedCertificates={issuedCertificates} onIssueCertificates={onIssueCertificates}/>
    )}
    {activePage === AdminPage.AuditLogs && <AuditLogsPage certificateIssued={currentStudentCertificateIssued}/>}
  </Shell>
}
