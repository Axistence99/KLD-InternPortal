import { Router } from 'express'
import { requireAuth, requireCoordinator } from '../auth.js'
import { Activity, Company, Certificate, Requirement, User } from '../models.js'
import { paginationSchema } from '../validation.js'

export const activityRouter = Router()

/**
 * The dashboard's before/after numbers are computed from the collections rather
 * than hard-coded, so a KPI card can never disagree with the table below it.
 */
export const statsRouter = Router()

statsRouter.get('/', requireAuth, requireCoordinator, async (_req, res, next) => {
  try {
    const [
      totalStudents, placedStudents, companyCount, activeCompanies,
      certificateCount, pendingReviews, verifiedRequirements,
    ] = await Promise.all([
      User.countDocuments({ role: 'student' }),
      User.countDocuments({ role: 'student', company: { $ne: null } }),
      Company.countDocuments(),
      Company.countDocuments({ status: 'ACTIVE' }),
      Certificate.countDocuments(),
      Requirement.countDocuments({ status: 'Pending Review' }),
      Requirement.countDocuments({ status: 'Verified' }),
    ])

    // The four cards the dashboard shows, in display order.
    res.json({
      stats: [
        { key: 'students', label: 'Student records', value: totalStudents, sub: `${placedStudents} placed` },
        { key: 'companies', label: 'Partner companies', value: companyCount, sub: `${activeCompanies} with open slots` },
        { key: 'pending', label: 'Awaiting verification', value: pendingReviews, sub: 'documents in queue' },
        { key: 'certificates', label: 'Certificates issued', value: certificateCount, sub: `${verifiedRequirements} requirements verified` },
      ],
    })
  } catch (error) {
    next(error)
  }
})

activityRouter.get('/', requireAuth, requireCoordinator, async (req, res, next) => {
  try {
    const parsed = paginationSchema.safeParse(req.query)
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message })
    }
    const { page, limit } = parsed.data

    const [rows, total] = await Promise.all([
      Activity.find()
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Activity.countDocuments(),
    ])

    res.json({
      total,
      page,
      limit,
      activity: rows.map(row => ({
        id: String(row._id),
        timestamp: row.createdAt,
        actor: row.actor,
        action: row.action,
        target: row.target,
        ipAddress: row.ipAddress,
      })),
    })
  } catch (error) {
    next(error)
  }
})
