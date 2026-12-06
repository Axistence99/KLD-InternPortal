import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { User } from './models.js'

const COOKIE_NAME = 'kld_session'
const TOKEN_TTL_SECONDS = 60 * 60 * 8 // 8 hours: one practicum shift

/** Read the signing secret once, and refuse to start without one in production. */
function secret() {
  const value = process.env.JWT_SECRET
  if (!value) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('JWT_SECRET must be set in production')
    }
    // Development only. A predictable secret in production would let anyone mint
    // their own coordinator token, which is exactly the flaw this backend exists
    // to remove, so it is never allowed when NODE_ENV is production.
    return 'dev-only-insecure-secret-do-not-use-in-production'
  }
  return value
}

/**
 * bcrypt at cost 12 is the current sensible default: about 250ms per hash on
 * modest hardware, slow enough to make offline guessing expensive, fast enough
 * that a login still feels instant.
 */
const BCRYPT_ROUNDS = 12

export async function hashPassword(plain) {
  return bcrypt.hash(plain, BCRYPT_ROUNDS)
}

export async function verifyPassword(plain, hash) {
  return bcrypt.compare(plain, hash)
}

export function signToken(user) {
  return jwt.sign(
    { sub: String(user._id), role: user.role, name: user.name },
    secret(),
    { expiresIn: TOKEN_TTL_SECONDS },
  )
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, secret())
  } catch {
    return null
  }
}

/**
 * The session lives in an httpOnly cookie rather than localStorage. That means
 * JavaScript cannot read it, so an XSS bug cannot steal a session, and the
 * browser attaches it automatically.
 */
export function setSessionCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: TOKEN_TTL_SECONDS * 1000,
    path: '/',
  })
}

export function clearSessionCookie(res) {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  })
}

/** Populates `req.user` from the cookie. Does not reject; see requireAuth. */
export async function attachUser(req, _res, next) {
  // NOTE(review): no try/catch — if User.findById rejects (DB dropped mid-request,
  // malformed ObjectId in a legacy token), Express 4 does not see the error and the
  // request hangs instead of 401/500ing. Wrap in try/catch and call next(error).
  const token = req.cookies?.[COOKIE_NAME]
  if (!token) return next()
  const payload = verifyToken(token)
  if (!payload) return next()
  const user = await User.findById(payload.sub)
  if (user) req.user = user
  next()
}

/** Rejects anonymous requests. */
export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Not signed in' })
  }
  next()
}

/** Rejects anyone who is not a coordinator. This is the authorization gate. */
export function requireCoordinator(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Not signed in' })
  if (req.user.role !== 'coordinator') {
    return res.status(403).json({ error: 'Coordinator access required' })
  }
  next()
}

export { COOKIE_NAME }
