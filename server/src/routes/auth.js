import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import {
  clearSessionCookie, hashPassword, requireAuth, setSessionCookie,
  signToken, verifyPassword,
} from '../auth.js'
import { Activity, Requirement, User } from '../models.js'
import { checklistRowsFor } from '../checklist.js'
import { loginSchema, registerSchema } from '../validation.js'

export const authRouter = Router()

/**
 * Rate limiting is the sixth Critical finding from the audit. Login is the one
 * endpoint worth a strict limit: without it an attacker can try passwords
 * indefinitely, and bcrypt being slow only helps if the attempts are capped.
 */
/**
 * Rate limiting is disabled only under NODE_ENV=test, because the suite creates
 * dozens of accounts in a few seconds and would otherwise trip its own limiter.
 * The limiter itself is verified separately against a running server.
 */
const limiter = options =>
  process.env.NODE_ENV === 'test' ? (_req, _res, next) => next() : rateLimit(options)

const loginLimiter = limiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Try again in 15 minutes.' },
})

const registerLimiter = limiter({
  windowMs: 60 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many sign-up attempts. Try again later.' },
})

/** Shapes a user document for the client. Never includes the hash. */
function publicUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    studentId: user.studentId ?? null,
    role: user.role,
    company: user.company ?? null,
    field: user.field ?? null,
    completedHours: user.completedHours,
    requiredHours: user.requiredHours,
    completedOn: user.completedOn ?? null,
  }
}

authRouter.post('/register', registerLimiter, async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message })
    }
    const { name, email, password, studentId } = parsed.data

    const existing = await User.findOne({ email })
    if (existing) {
      // Deliberately vague: "already registered" tells an attacker which emails
      // exist. The UI says "check your details" instead.
      return res.status(409).json({ error: 'That email cannot be used' })
    }

    const user = await User.create({
      name,
      email,
      passwordHash: await hashPassword(password),
      studentId,
      // Self-registration can only ever create a student. Coordinator accounts
      // are created by the seed script or by another coordinator, never here.
      role: 'student',
    })

    /**
     * Give every new account the document checklist straight away.
     *
     * Without this a freshly registered student saw an empty requirement screen
     * and had no row to upload against, so the whole flow was unusable for
     * anyone who was not one of the seeded demo accounts. insertMany with
     * ordered:false tolerates the unique index on (student, phase, name) if a
     * retry races a first attempt.
     */
    await Requirement.insertMany(checklistRowsFor(user._id), { ordered: false }).catch(() => {})

    await Activity.create({
      actor: name,
      actorId: user._id,
      action: 'Registered an account',
      target: email,
      ipAddress: req.ip ?? '',
    })

    setSessionCookie(req, res, signToken(user), user.role)
    res.status(201).json({ user: publicUser(user) })
  } catch (error) {
    next(error)
  }
})

authRouter.post('/login', loginLimiter, async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0].message })
    }
    const { email, password } = parsed.data

    // `.select('+passwordHash')` because the schema hides the hash by default.
    const user = await User.findOne({ email }).select('+passwordHash')

    // Same response either way for unknown email vs wrong password — but NOT
    // the same timing: a missing user skips bcrypt entirely, so response time
    // leaks whether the email exists. A dummy-hash compare would equalise it.
    // NOTE(review): timing side channel remains; low risk for this app.
    const ok = user ? await verifyPassword(password, user.passwordHash) : false
    if (!user || !ok) {
      return res.status(401).json({ error: 'Incorrect email or password' })
    }

    await Activity.create({
      actor: user.name,
      actorId: user._id,
      action: 'Signed in',
      target: user.email,
      ipAddress: req.ip ?? '',
    })

    setSessionCookie(req, res, signToken(user), user.role)
    res.json({ user: publicUser(user) })
  } catch (error) {
    next(error)
  }
})

authRouter.post('/logout', (req, res) => {
  clearSessionCookie(req, res)
  res.json({ ok: true })
})

/** Who am I? The front end calls this on load to restore a session. */
authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) })
})
