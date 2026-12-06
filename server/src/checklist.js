/**
 * The document checklist every student is expected to complete.
 *
 * Kept in one place because two very different code paths create it: the seed
 * script, for the demo accounts, and account registration, for anybody who signs
 * up. When these lists lived inside the seed script, a newly registered student
 * ended up with an empty checklist and the requirement screen showed nothing at
 * all — the app looked broken rather than showing empty rows to fill in.
 */
export const PRE_DEPLOYMENT = [
  'Signed Letter of Intent (LOI)',
  'Curriculum Vitae',
  'Medical Clearance / Health Certificate',
  'Student Insurance Policy / Official Receipt',
  'Signed KLD Memorandum of Agreement (MOA)',
  "Parent's / Guardian's Consent Form (Signed)",
  'Certificate of Good Moral Character',
]

// NOTE(review): four POST rows, including "Certificate of Completion" — but the
// whole UI describes THREE post-OJT deliverables (DTR, Narrative/Accomplishment
// Report, Supervisor Evaluation) and the coordinator issues the COC. A student is
// therefore being asked to upload the very document the office issues. The list
// and the UI copy disagree; trimming this to the three deliverables is the fix.
export const POST_OJT = [
  'Daily Time Record (DTR)',
  'Accomplishment Report',
  'Certificate of Completion',
  'Evaluation Form from Supervisor',
]

/**
 * Builds the checklist documents for one student. `order` is a single running
 * counter across both phases so the two screens each read top to bottom without
 * re-sorting.
 */
export function checklistRowsFor(studentId) {
  return [
    ...PRE_DEPLOYMENT.map((name, index) => ({ student: studentId, name, phase: 'pre', order: index })),
    ...POST_OJT.map((name, index) => ({
      student: studentId,
      name,
      phase: 'post',
      order: PRE_DEPLOYMENT.length + index,
    })),
  ]
}
