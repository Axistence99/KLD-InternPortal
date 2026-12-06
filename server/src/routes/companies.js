import { Router } from 'express'
import {
  attachUser, requireAuth, requireCoordinator,
} from '../auth.js'
import { Activity, Company, User } from '../models.js'
import { companyCreateSchema, companyUpdateSchema } from '../validation.js'

export const companiesRouter = Router()

/** A company as the client expects it. `id` is added alongside Mongo's `_id`. */
function toClient(company) {
  return {
    id: String(company._id),
    name: company.name,
    address: company.address,
    contactPerson: company.contactPerson,
    field: company.field,
    quota: company.quota,
    occupied: company.occupied,
    available: company.available,
    status: company.status,
  }
}

/**
 * Public to signed-in users: students browse the list to choose a slot, so this
 * is not coordinator-only. Optional `q` filters by name or field so the existing
 * search box can be backed by the database instead of filtering in memory.
 */
companiesRouter.get('/', attachUser, requireAuth, async (req, res, next) => {
  try {
    const { q, field, status } = req.query
    const filter = {}
    if (typeof q === 'string' && q.trim()) {
      // Escaped so a user typing "(" cannot make Mongo throw a regex error.
      const safe = q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      filter.$or = [
        { name: { $regex: safe, $options: 'i' } },
        { address: { $regex: safe, $options: 'i' } },
      ]
    }
    if (typeof field === 'string' && field.trim() && field !== 'all') {
      filter.field = field
    }
    if (typeof status === 'string' && status.trim() && status !== 'all') {
      filter.status = status
    }

    const companies = await Company.find(filter).sort({ name: 1 }).lean()
    res.json({ companies: companies.map(toClient) })
  } catch (error) {
    next(error)
  }
})

companiesRouter.post('/', attachUser, requireCoordinator, async (req, res, next) => {
  try {
    const parsed = companyCreateSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message })
    }
    const company = await Company.create(parsed.data)
    await Activity.create({
      actor: req.user.name,
      actorId: req.user._id,
      action: 'Added a partner company',
      target: company.name,
      ipAddress: req.ip ?? '',
    })
    res.status(201).json({ company: toClient(company) })
  } catch (error) {
    next(error)
  }
})

companiesRouter.patch('/:id', attachUser, requireCoordinator, async (req, res, next) => {
  try {
    const parsed = companyUpdateSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message })
    }
    const company = await Company.findById(req.params.id)
    if (!company) return res.status(404).json({ error: 'Company not found' })

    Object.assign(company, parsed.data)
    // `validate` recomputes available/status and rejects occupied > quota.
    await company.validate()
    await company.save()

    await Activity.create({
      actor: req.user.name,
      actorId: req.user._id,
      action: 'Updated a partner company',
      target: company.name,
      ipAddress: req.ip ?? '',
    })
    res.json({ company: toClient(company) })
  } catch (error) {
    next(error)
  }
})

/**
 * Reserving a slot. This is the flow that most needed a backend: two students
 * clicking at the same moment must not both get the last slot.
 *
 * The guard is a conditional update — Mongo applies it atomically, so if two
 * requests race, exactly one matches `occupied: { $lt: quota }` and the other
 * gets `modifiedCount: 0`.
 */
companiesRouter.post('/:id/reserve', attachUser, requireAuth, async (req, res, next) => {
  try {
    if (req.user.role !== 'student') {
      return res.status(403).json({ error: 'Only students reserve slots' })
    }
    if (req.user.company) {
      return res.status(409).json({
        error: 'You have already reserved a slot. Contact the coordinator to change it.',
      })
    }

    const company = await Company.findById(req.params.id)
    if (!company) return res.status(404).json({ error: 'Company not found' })
    if (company.status === 'INACTIVE') {
      return res.status(409).json({ error: 'This company is not accepting students' })
    }

    const result = await Company.updateOne(
      { _id: company._id, $expr: { $lt: ['$occupied', '$quota'] } },
      { $inc: { occupied: 1 } },
    )
    if (result.modifiedCount !== 1) {
      return res.status(409).json({ error: 'No slots left at this company' })
    }

    // Re-derive availability/status now that occupied changed.
    const updated = await Company.findById(company._id)
    await updated.validate()
    await updated.save()

    req.user.company = updated._id
    req.user.field = updated.field
    await req.user.save()

    await Activity.create({
      actor: req.user.name,
      actorId: req.user._id,
      action: 'Reserved a practicum slot',
      target: updated.name,
      ipAddress: req.ip ?? '',
    })

    res.json({ company: toClient(updated) })
  } catch (error) {
    next(error)
  }
})

/** Coordinator-side roster for the deployment tracker. */
companiesRouter.get('/:id/students', attachUser, requireCoordinator, async (req, res, next) => {
  try {
    const students = await User.find({ company: req.params.id })
      .select('name email field completedHours requiredHours')
      .lean()
    res.json({
      students: students.map(s => ({
        id: String(s._id),
        name: s.name,
        email: s.email,
        field: s.field ?? '',
        completedHours: s.completedHours,
        requiredHours: s.requiredHours,
      })),
    })
  } catch (error) {
    next(error)
  }
})
