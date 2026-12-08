import { Router } from 'express'
import mongoose from 'mongoose'
import {
  attachUser, requireAuth, requireCoordinator,
} from '../auth.js'
import { Activity, Company, User } from '../models.js'
import { companyCreateSchema, companyUpdateSchema } from '../validation.js'

export const companiesRouter = Router()

/** A company as the client expects it. `id` is added alongside Mongo's `_id`. */
function toClient(company, assignedCount = 0) {
  return {
    id: String(company._id),
    name: company.name,
    address: company.address,
    contactPerson: company.contactPerson,
    field: company.field,
    quota: company.quota,
    occupied: Math.max(company.occupied, assignedCount),
    assignedCount,
    updatedAt: company.updatedAt,
    externalOccupied: Math.max(0, company.occupied - assignedCount),
    countsInconsistent: company.occupied < assignedCount,
    available: Math.max(0, company.quota - Math.max(company.occupied, assignedCount)),
    status: company.status === 'INACTIVE' ? 'INACTIVE' : (company.quota <= Math.max(company.occupied, assignedCount) ? 'FULL' : 'ACTIVE'),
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

    res.set('Cache-Control', 'no-store')
    const companies = await Company.find(filter).sort({ name: 1 }).lean()
    const counts = await User.aggregate([
      { $match: { role: 'student', company: { $in: companies.map(company => company._id) } } },
      { $group: { _id: '$company', count: { $sum: 1 } } },
    ])
    const assigned = new Map(counts.map(row => [String(row._id), row.count]))
    res.json({ companies: companies.map(company => toClient(company, assigned.get(String(company._id)) ?? 0)) })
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
    const session = await mongoose.startSession()
    let company, assignedCount
    try {
      await session.withTransaction(async () => {
        company = await Company.findById(req.params.id).session(session)
        if (!company) throw Object.assign(new Error('Company not found'), { status: 404 })
        assignedCount = await User.countDocuments({ role: 'student', company: company._id }).session(session)
        const { externalOccupied, occupied, expectedUpdatedAt, ...fields } = parsed.data
        if (expectedUpdatedAt && new Date(expectedUpdatedAt).getTime() !== company.updatedAt?.getTime()) {
          throw Object.assign(new Error('This site was changed by someone else. Close and reopen Edit to review the latest values.'), { status: 409 })
        }
        Object.assign(company, fields)
        if (externalOccupied !== undefined) company.occupied = assignedCount + externalOccupied
        else if (occupied !== undefined) company.occupied = occupied
        if (company.occupied < assignedCount) throw Object.assign(new Error('Occupied slots cannot be fewer than assigned students.'), { status: 400 })
        if (company.occupied > company.quota) throw Object.assign(new Error('Total occupied slots cannot exceed the site limit.'), { status: 400 })
        await company.save({ session })
      })
    } finally { await session.endSession() }
    await Activity.create({ actor: req.user.name, actorId: req.user._id, action: 'Updated a partner company', target: company.name, ipAddress: req.ip ?? '' }).catch(error => console.error('[api] Activity logging failed:', error.message))
    res.json({ company: toClient(company, assignedCount) })
  } catch (error) {
    next(error)
  }
})

/** All capacity and roster writes run in a transaction so the count and the
 * student assignment cannot diverge on a failed or concurrent request. MongoDB
 * must be a replica set (including Atlas) or sharded cluster. */
async function changeAssignment({ companyId, studentId, remove, selfReservation = false }) {
  if (!mongoose.isValidObjectId(companyId) || !mongoose.isValidObjectId(studentId)) {
    throw Object.assign(new Error('Invalid company or student id'), { status: 400 })
  }
  const session = await mongoose.startSession()
  let company, count
  try {
    await session.withTransaction(async () => {
      company = await Company.findById(companyId).session(session)
      if (!company) throw Object.assign(new Error('Company not found'), { status: 404 })
      const student = await User.findOne({ _id: studentId, role: 'student' }).session(session)
      if (!student) throw Object.assign(new Error('Student not found'), { status: 404 })
      count = await User.countDocuments({ company: company._id, role: 'student' }).session(session)
      if (company.occupied < count) throw Object.assign(new Error('Site counts are inconsistent. Ask the coordinator to review the site capacity.'), { status: 409 })
      if (remove) {
        if (String(student.company) !== String(company._id)) throw Object.assign(new Error('Student is not assigned to this site.'), { status: 409 })
        student.company = null
        student.field = null
        company.occupied -= 1
        count -= 1
      } else {
        if (student.company) throw Object.assign(new Error(selfReservation ? 'You already chose a company' : 'Student already has a placement. Remove it before assigning another site.'), { status: 409 })
        if (company.status === 'INACTIVE') throw Object.assign(new Error('This site is inactive.'), { status: 409 })
        if (company.occupied >= company.quota) throw Object.assign(new Error('No slots left at this company'), { status: 409 })
        student.company = company._id
        student.field = company.field
        company.occupied += 1
        count += 1
      }
      await company.save({ session })
      await student.save({ session })
    })
  } finally { await session.endSession() }
  return { company, count }
}

companiesRouter.post('/:id/reserve', attachUser, requireAuth, async (req, res, next) => {
  try {
    if (req.user.role !== 'student') return res.status(403).json({ error: 'Only students reserve slots' })
    const { company, count } = await changeAssignment({ companyId: req.params.id, studentId: req.user._id, remove: false, selfReservation: true })
    await Activity.create({ actor: req.user.name, actorId: req.user._id, action: 'Reserved a practicum slot', target: company.name, ipAddress: req.ip ?? '' }).catch(error => console.error('[api] Activity logging failed:', error.message))
    res.json({ company: toClient(company, count) })
  } catch (error) { next(error) }
})

companiesRouter.post('/:id/assignments', attachUser, requireCoordinator, async (req, res, next) => {
  try {
    const { company, count } = await changeAssignment({ companyId: req.params.id, studentId: req.body.studentId, remove: false })
    await Activity.create({ actor: req.user.name, actorId: req.user._id, action: 'Assigned a student to a site', target: `${company.name} (${req.body.studentId})`, ipAddress: req.ip ?? '' }).catch(error => console.error('[api] Activity logging failed:', error.message))
    res.json({ company: toClient(company, count) })
  } catch (error) { next(error) }
})

companiesRouter.delete('/:id/assignments/:studentId', attachUser, requireCoordinator, async (req, res, next) => {
  try {
    const { company, count } = await changeAssignment({ companyId: req.params.id, studentId: req.params.studentId, remove: true })
    await Activity.create({ actor: req.user.name, actorId: req.user._id, action: 'Removed a student from a site', target: `${company.name} (${req.params.studentId})`, ipAddress: req.ip ?? '' }).catch(error => console.error('[api] Activity logging failed:', error.message))
    res.json({ company: toClient(company, count) })
  } catch (error) { next(error) }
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
