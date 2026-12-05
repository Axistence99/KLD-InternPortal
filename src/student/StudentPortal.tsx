import { useState } from 'react'
import { Shell } from '../components/Shell'
import type { DocumentRecord, Role } from '../types'
import { CompanySelectionPage } from './CompanySelectionPage'
import { DocumentsPage } from './DocumentsPage'
import { RequirementsPage } from './RequirementsPage'

/** Page indices must match the order of STUDENT_NAV. */
const StudentPage = {
  CompanySelection: 0,
  Documents: 1,
  Requirements: 2,
} as const

export function StudentPortal({ onChangeRole, preDeploymentDocuments, onChangePreDeploymentDocuments, postOjtDocuments, onChangePostOjtDocuments, certificateIssued }: {
  onChangeRole: (role: Role) => void
  preDeploymentDocuments: DocumentRecord[]
  onChangePreDeploymentDocuments: (documents: DocumentRecord[]) => void
  postOjtDocuments: DocumentRecord[]
  onChangePostOjtDocuments: (documents: DocumentRecord[]) => void
  certificateIssued: boolean
}) {
  // Opens on the requirement checklist, matching the previous behaviour.
  const [activePage, setActivePage] = useState<number>(StudentPage.Requirements)

  return <Shell role="student" onChangeRole={onChangeRole} activePage={activePage} onChangePage={setActivePage}>
    {activePage === StudentPage.CompanySelection && <CompanySelectionPage/>}
    {activePage === StudentPage.Documents && <DocumentsPage certificateIssued={certificateIssued}/>}
    {activePage === StudentPage.Requirements && (
      <RequirementsPage
        preDeploymentDocuments={preDeploymentDocuments}
        onChangePreDeploymentDocuments={onChangePreDeploymentDocuments}
        postOjtDocuments={postOjtDocuments}
        onChangePostOjtDocuments={onChangePostOjtDocuments}
      />
    )}
  </Shell>
}
