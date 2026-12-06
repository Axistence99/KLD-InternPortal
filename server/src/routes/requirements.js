import { Router } from 'express'
import { requireAuth, requireCoordinator } from '../auth.js'
import { Activity, Requirement, User } from '../models.js'
import { reviewSchema, uploadSchema } from '../validation.js'

export const requirementsRouter = Router()

/**
 * The coordinator's queue labels a few documents differently from the student's
 * checklist. That mapping used to live in App.tsx because a verdict arrived with
 * the queue's label and had to be translated before it could be applied. It
 * belongs here now, next to the database write that depends on it.
 */
const QUEUE_TO_REQUIREMENT_LABEL = {
  'Signed Letter of Intent': 'Signed Letter of Intent (LOI)',
  'Medical Clearance': 'Medical Clearance / Health Certificate',
  'Student Insurance Policy': 'Student Insurance Policy / Official Receipt',
  'Signed KLD MOA': 'Signed KLD Memorandum of Agreement (MOA)',
  'Parent Consent Form': "Parent's / Guardian's Consent Form (Signed)",
}

function toClient(requirement) {
  return {
    id: String(requirement._id),
    name: requirement.name,
    phase: requirement.phase,
    file: requirement.file,
    status: requirement.status,
    remarks: requirement.remarks ?? null,
    submittedAt: requirement.submittedAt,
  }
}

/** A student's own checklist. Filters by phase so the two screens stay separate. */
requirementsRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const { phase } = req.query
    const filter = { student: req.user._id }
    if (phase === 'pre' || phase === 'post') filter.phase = phase

    const requirements = await Requirement.find(filter).sort({ order: 1 }).lean()
    res.json({ requirements: requirements.map(toClient) })
  } catch (error) {
    next(error)
  }
})

/**
 * Uploading a document. There is no file storage wired up — the body carries the
 * filename the client picked, exactly as the prototype did. The important change
 * is that the submission now becomes a 'Pending Review' row a coordinator can
 * actually see, instead of local state that vanished on refresh.
 */
requirementsRouter.post('/:id/upload', requireAuth, async (req, res, next) => {
  try {
    const parsed = uploadSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message })
    }

    const requirement = await Requirement.findOne({
      _id: req.params.id,
      student: req.user._id,
    })
    if (!requirement) return res.status(404).json({ error: 'Requirement not found' })

    requirement.file = parsed.data.file
    requirement.status = 'Pending Review'
    // A resubmission clears the old rejection: leaving the remark attached to a
    // document that is no longer rejected would confuse the student.
    requirement.remarks = undefined
    requirement.submittedAt = new Date()
    requirement.reviewedBy = null
    requirement.reviewedAt = null
    await requirement.save()

    await Activity.create({
      actor: req.user.name,
      actorId: req.user._id,
      action: 'Uploaded a requirement',
      target: `${requirement.name} (${parsed.data.file})`,
      ipAddress: req.ip ?? '',
    })

    res.json({ requirement: toClient(requirement) })
  } catch (error) {
    next(error)
  }
})

/** The coordinator's verification queue: everything waiting on a decision. */
requirementsRouter.get('/queue', requireAuth, requireCoordinator, async (req, res, next) => {
  try {
    const rows = await Requirement.find({ status: 'Pending Review' })
      .populate('student', 'name studentId')
      .sort({ submittedAt: 1 })
      .lean()

    res.json({
      queue: rows
        .filter(r => r.student)
        .map(r => ({
          id: String(r._id),
          studentName: r.student.name,
          studentId: r.student.studentId ?? '',
          document: r.name,
          submittedAt: r.submittedAt,
          status: r.status,
        })),
    })
  } catch (error) {
    next(error)
  }
})

/**
 * The coordinator's verdict. Authorization and business rules both live here:
 * a student can never call this, and a rejection without a remark is refused by
 * the schema before it reaches the database.
 */
requirementsRouter.post('/:id/review', requireAuth, requireCoordinator, async (req, res, next) => {
  try {
    const parsed = reviewSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message })
    }
    const { decision, remarks } = parsed.data

    const requirement = await Requirement.findById(req.params.id).populate('student', 'name')
    if (!requirement) return res.status(404).json({ error: 'Requirement not found' })

    // Translate the queue label back to the student's checklist label when the
    // two differ, so the row updated is the one the student is looking at.
    const canonicalName = QUEUE_TO_REQUIREMENT_LABEL[requirement.name] ?? requirement.name
    if (canonicalName !== requirement.name) {
      const target = await Requirement.findOne({
        student: requirement.student._id,
        name: canonicalName,
      })
      if (target) {
        requirement.name = canonicalName
      }
    }

    requirement.status = decision
    requirement.remarks = decision === 'Rejected' ? remarks : undefined
    requirement.reviewedBy = req.user._id
    requirement.reviewedAt = new Date()
    await requirement.save()

    await Activity.create({
      actor: req.user.name,
      actorId: req.user._id,
      action: decision === 'Verified' ? 'Approved a document' : 'Rejected a document',
      target: `${requirement.student?.name ?? 'Student'} — ${requirement.name}`,
      ipAddress: req.ip ?? '',
    })

    res.json({ requirement: toClient(requirement) })
  } catch (error) {
    next(error)
  }
})

/** Coordinator view of one student's full checklist. */
requirementsRouter.get('/student/:studentId', requireAuth, requireCoordinator, async (req, res, next) => {
  try {
    const student = await User.findById(req.params.studentId).lean()
    if (!student) return res.status(404).json({ error: 'Student not found' })
    const requirements = await Requirement.find({ student: student._id })
      .sort({ phase: 1, order: 1 })
      .lean()
    res.json({
      student: { id: String(student._id), name: student.name },
      requirements: requirements.map(toClient),
    })
  } catch (error) {
    next(error)
  }
})
