import { Requirement } from './models.js'

// The coordinator-issued certificate is not itself a prerequisite.
export const REQUIRED_POST_OJT = ['Daily Time Record (DTR)', 'Accomplishment Report', 'Evaluation Form from Supervisor']

export async function certificateEligibility(student) {
  if (!student || student.role !== 'student') return 'Student not found'
  if (!student.company) return 'No company assigned'
  if (student.deploymentStatus !== 'Completed') return 'Deployment status must be Completed'
  if (!student.requiredHours || student.completedHours < student.requiredHours) return `Only ${student.completedHours} of ${student.requiredHours} hours completed`
  const verified = await Requirement.find({ student: student._id, phase: 'post', name: { $in: REQUIRED_POST_OJT }, status: 'Verified' }).select('name').lean()
  const names = new Set(verified.map(row => row.name))
  if (!REQUIRED_POST_OJT.every(name => names.has(name))) return 'All required post-OJT documents must be verified'
  return null
}
