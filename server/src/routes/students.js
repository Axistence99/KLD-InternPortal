import { Router } from 'express'
import mongoose from 'mongoose'
import { requireAuth, requireCoordinator } from '../auth.js'
import { Certificate, Requirement, User } from '../models.js'
import { certificateEligibility } from '../certificateEligibility.js'

export const studentsRouter = Router()

/** Eligible students and already issued certificates for the coordinator. */
studentsRouter.get('/eligible', requireCoordinator, async (_req, res, next) => {
  try {
    const students = await User.find({ role: 'student' }).populate('company', 'name').sort({ name: 1 }).lean()
    const certificates = await Certificate.find({ student: { $in: students.map(s => s._id) } }).lean()
    const issued = new Map(certificates.map(c => [String(c.student), c]))
    const rows = await Promise.all(students.map(async student => {
      const cert = issued.get(String(student._id))
      if (!cert && (await certificateEligibility(student) || !student.field)) return null
      return {
        id: String(student._id), name: student.name, studentId: student.studentId ?? '',
        company: cert?.company ?? student.company?.name ?? '', field: cert?.field ?? student.field ?? '',
        completed: cert?.completed ?? student.completedOn ?? '', completedHours: student.completedHours,
        requiredHours: student.requiredHours, certificateIssued: Boolean(cert), issuedAt: cert?.issuedAt ?? null,
      }
    }))
    res.json({ students: rows.filter(Boolean) })
  } catch (error) { next(error) }
})

/** Everyone on the deployment tracker, with requirement progress counted. */
studentsRouter.get('/', requireCoordinator, async (_req, res, next) => {
  try {
    const students = await User.find({ role: 'student' })
      .populate('company', 'name')
      .sort({ name: 1 })
      .lean()

    const counts = await Requirement.aggregate([
      { $match: { phase: 'pre' } },
      { $group: { _id: { student: '$student', status: '$status' }, count: { $sum: 1 } } },
    ])

    res.json({
      students: students.map(student => {
        const rows = counts.filter(entry => String(entry._id.student) === String(student._id))
        const verified = rows.find(entry => entry._id.status === 'Verified')?.count ?? 0
        const total = rows.reduce((sum, entry) => sum + entry.count, 0)
        return {
          id: String(student._id),
          name: student.name,
          email: student.email,
          studentId: student.studentId ?? '',
          company: student.company?.name ?? '',
          field: student.field ?? '',
          verifiedRequirements: verified,
          requiredRequirements: total,
          deploymentStatus: student.deploymentStatus ?? null,
          completedHours: student.completedHours,
          requiredHours: student.requiredHours,
        }
      }),
    })
  } catch (error) {
    next(error)
  }
})

/** A coordinator can set the tracker status without changing practicum hours. */
studentsRouter.patch('/:id/deployment-status', requireCoordinator, async (req, res, next) => {
  try {
    const { status } = req.body ?? {}
    if (!mongoose.isValidObjectId(req.params.id) || !['Pre-deployment', 'Deployed', 'Completed'].includes(status)) {
      return res.status(400).json({ error: 'Choose a valid student and deployment status.' })
    }
    const student = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'student' },
      { $set: { deploymentStatus: status } },
      { new: true, runValidators: true },
    ).lean()
    if (!student) return res.status(404).json({ error: 'Student not found.' })
    res.json({ status: student.deploymentStatus })
  } catch (error) {
    next(error)
  }
})

/** Coordinators record verified practicum hours independently of status. */
studentsRouter.patch('/:id/hours', requireCoordinator, async (req, res, next) => {
  try {
    const hours = req.body?.completedHours
    if (!mongoose.isValidObjectId(req.params.id) || typeof hours !== 'number' || !Number.isFinite(hours) || hours < 0 || hours > 100000) {
      return res.status(400).json({ error: 'Enter a valid number of completed hours.' })
    }
    const student = await User.findOneAndUpdate({ _id: req.params.id, role: 'student' }, { $set: { completedHours: hours } }, { new: true, runValidators: true }).lean()
    if (!student) return res.status(404).json({ error: 'Student not found.' })
    res.json({ completedHours: student.completedHours })
  } catch (error) { next(error) }
})

/**
 * The details a generated document needs, which the student owns.
 *
 * Kept on the student's own record and writable only by that student, because
 * these strings are printed verbatim on a Letter of Intent that goes to a host
 * partner. A coordinator cannot edit them: the point of the letter is that the
 * student states their own particulars.
 */
const PROFILE_FIELDS = [
  'program', 'yearLevel', 'section', 'contactNumber', 'homeAddress',
  'startDate', 'endDate',
]

studentsRouter.patch('/me/profile', requireAuth, async (req, res, next) => {
  try {
    const updates = {}
    for (const field of PROFILE_FIELDS) {
      if (req.body[field] === undefined) continue
      const value = req.body[field]
      if (value === null || value === '') {
        updates[field] = null
      } else if (field === 'startDate' || field === 'endDate') {
        const date = new Date(value)
        if (Number.isNaN(date.getTime())) {
          return res.status(400).json({ error: `${field} is not a valid date` })
        }
        updates[field] = date
      } else {
        if (typeof value !== 'string') {
          return res.status(400).json({ error: `${field} must be text` })
        }
        if (value.length > 200) {
          return res.status(400).json({ error: `${field} is too long` })
        }
        updates[field] = value.trim()
      }
    }

    const updated = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    }).select('name email studentId program yearLevel section contactNumber homeAddress startDate endDate role').lean()

    res.json({ student: updated })
  } catch (error) {
    next(error)
  }
})
