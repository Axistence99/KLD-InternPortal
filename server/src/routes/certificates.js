import { Router } from 'express'
import { requireAuth, requireCoordinator } from '../auth.js'
import { Activity, Certificate, User } from '../models.js'
import { issueCertificatesSchema } from '../validation.js'
import { certificateEligibility } from '../certificateEligibility.js'
import mongoose from 'mongoose'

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

/** Only coordinators can release certificates after all completion checks. */
certificatesRouter.post('/', requireAuth, requireCoordinator, async (req, res, next) => {
  try {
    const parsed = issueCertificatesSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message })
    }

    const issued = []
    const skipped = []

    for (const studentId of parsed.data.studentIds) {
      if (!mongoose.isValidObjectId(studentId)) {
        skipped.push({ studentId, reason: 'Student not found' })
        continue
      }
      const student = await User.findById(studentId).populate('company', 'name')
      const reason = await certificateEligibility(student)
      if (reason) {
        skipped.push({ studentId, reason })
        continue
      }
      if (!student.field) {
        skipped.push({ studentId, reason: 'Field of work is required' })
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

    res.status(issued.length > 0 ? 201 : 409).json({ issued, skipped, ...(issued.length ? {} : { error: skipped[0]?.reason ?? 'No certificates issued' }) })
  } catch (error) {
    next(error)
  }
})
