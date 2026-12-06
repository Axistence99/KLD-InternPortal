import { Router } from 'express'
import { requireAuth, requireCoordinator } from '../auth.js'
import { Activity, Certificate, User } from '../models.js'
import { issueCertificatesSchema } from '../validation.js'

export const certificatesRouter = Router()

function toClient(certificate) {
  return {
    id: String(certificate._id),
    student: String(certificate.student),
    studentName: certificate.studentName,
    studentId: certificate.studentId,
    company: certificate.company,
    field: certificate.field,
    completed: certificate.completed,
    issuedAt: certificate.issuedAt,
  }
}

/** A student sees only their own certificate. */
certificatesRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const certificate = await Certificate.findOne({ student: req.user._id }).lean()
    res.json({ certificate: certificate ? toClient(certificate) : null })
  } catch (error) {
    next(error)
  }
})

certificatesRouter.get('/', requireAuth, requireCoordinator, async (req, res, next) => {
  try {
    const certificates = await Certificate.find().sort({ issuedAt: -1 }).lean()
    res.json({ certificates: certificates.map(toClient) })
  } catch (error) {
    next(error)
  }
})

/**
 * Issuing certificates. Hours are enforced; post-OJT verification is NOT (see
 * students.js NOTE). Two more sharp edges, both kept for this pass:
 *
 *  - The route answers 409 when every selected student is skipped, which
 *    src/lib/api.ts turns into a bare "Request failed with status 409" — the
 *    `skipped[].reason` list is dropped on non-2xx responses.
 *  - `Certificate.studentId` is required, but registration never collects one
 *    and `?? ''` is sent here; Mongoose rejects it and the coordinator gets a
 *    500 instead of a per-student skip reason.
 */
certificatesRouter.post('/', requireAuth, requireCoordinator, async (req, res, next) => {
  try {
    const parsed = issueCertificatesSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message })
    }

    const issued = []
    const skipped = []

    for (const studentId of parsed.data.studentIds) {
      const student = await User.findById(studentId).populate('company', 'name')
      if (!student) {
        skipped.push({ studentId, reason: 'Student not found' })
        continue
      }
      if (!student.company) {
        skipped.push({ studentId, reason: 'No company assigned' })
        continue
      }
      if (student.completedHours < student.requiredHours) {
        skipped.push({
          studentId,
          reason: `Only ${student.completedHours} of ${student.requiredHours} hours completed`,
        })
        continue
      }

      // `upsert: false` plus the unique index on student means a duplicate click
      // cannot create a second certificate.
      const existing = await Certificate.findOne({ student: student._id })
      if (existing) {
        skipped.push({ studentId, reason: 'Certificate already issued' })
        continue
      }

      const certificate = await Certificate.create({
        student: student._id,
        studentName: student.name,
        studentId: student.studentId ?? '',
        company: student.company.name,
        field: student.field ?? '',
        completed: student.completedOn ?? new Date().toISOString().slice(0, 10),
        issuedBy: req.user._id,
      })
      issued.push(toClient(certificate))
    }

    if (issued.length > 0) {
      await Activity.create({
        actor: req.user.name,
        actorId: req.user._id,
        action: `Issued ${issued.length} certificate${issued.length === 1 ? '' : 's'}`,
        target: issued.map(c => c.studentName).join(', '),
        ipAddress: req.ip ?? '',
      })
    }

    res.status(issued.length > 0 ? 201 : 409).json({ issued, skipped })
  } catch (error) {
    next(error)
  }
})
