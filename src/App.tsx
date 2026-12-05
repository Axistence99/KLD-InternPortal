import { useState } from 'react'
import { AdminPortal } from './admin/AdminPortal'
import { CURRENT_STUDENT, INITIAL_POST_OJT_DOCUMENTS, INITIAL_PRE_DEPLOYMENT_DOCUMENTS } from './data/mockData'
import { Login } from './portals/LoginPage'
import { StudentPortal } from './student/StudentPortal'
import type { DocumentRecord, ReviewDecision, Role } from './types'

/**
 * The coordinator's queue labels documents differently from the student's
 * requirement checklist ("Medical Clearance" vs "Medical Clearance / Health
 * Certificate"). A verdict arrives with the queue's label, so it has to be
 * translated before it can be applied to a student record. Documents not listed
 * here are assumed to use the same label on both sides.
 */
const QUEUE_TO_REQUIREMENT_LABEL: Record<string, string> = {
  'Signed Letter of Intent': 'Signed Letter of Intent (LOI)',
  'Medical Clearance': 'Medical Clearance / Health Certificate',
  'Student Insurance Policy': 'Student Insurance Policy / Official Receipt',
  'Signed KLD MOA': 'Signed KLD Memorandum of Agreement (MOA)',
  'Parent Consent Form': "Parent's / Guardian's Consent Form (Signed)",
}

export default function App() {
  const [role, setRole] = useState<Role>('login')
  const [preDeploymentDocuments, setPreDeploymentDocuments] = useState<DocumentRecord[]>(INITIAL_PRE_DEPLOYMENT_DOCUMENTS)
  const [postOjtDocuments, setPostOjtDocuments] = useState<DocumentRecord[]>(INITIAL_POST_OJT_DOCUMENTS)
  const [issuedCertificates, setIssuedCertificates] = useState<Set<string>>(new Set())

  /** Single write path for verification verdicts, shared by approve and reject. */
  const recordReviewDecision = (document: string, decision: ReviewDecision, remarks?: string) => {
    const requirementName = QUEUE_TO_REQUIREMENT_LABEL[document] ?? document
    setPreDeploymentDocuments(current => current.map(record =>
      record.name === requirementName
        ? { ...record, status: decision, remarks: decision === 'Rejected' ? remarks : undefined }
        : record,
    ))
  }

  const issueCertificates = (studentNames: string[]) => {
    setIssuedCertificates(current => new Set([...current, ...studentNames]))
  }

  const currentStudentCertificateIssued = issuedCertificates.has(CURRENT_STUDENT.name)

  if (role === 'login') return <Login onChangeRole={setRole}/>

  if (role === 'student') return <StudentPortal
    onChangeRole={setRole}
    preDeploymentDocuments={preDeploymentDocuments}
    onChangePreDeploymentDocuments={setPreDeploymentDocuments}
    postOjtDocuments={postOjtDocuments}
    onChangePostOjtDocuments={setPostOjtDocuments}
    certificateIssued={currentStudentCertificateIssued}
  />

  return <AdminPortal
    onChangeRole={setRole}
    onReviewDocument={recordReviewDecision}
    issuedCertificates={issuedCertificates}
    onIssueCertificates={issueCertificates}
    currentStudentCertificateIssued={currentStudentCertificateIssued}
  />
}
