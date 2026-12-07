import 'dotenv/config'
import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { attachUser } from './auth.js'
import { connect, isConnected } from './db.js'
import { activityRouter, statsRouter } from './routes/activity.js'
import { authRouter } from './routes/auth.js'
import { certificatesRouter } from './routes/certificates.js'
import { companiesRouter } from './routes/companies.js'
import { requirementsRouter } from './routes/requirements.js'
import { documentsRouter } from './routes/documents.js'
import { studentsRouter } from './routes/students.js'

/**
 * Whether to serve the built client from this same process.
 *
 * A flag rather than only an environment variable because the documented way to
 * run this is on Windows PowerShell, where `SERVE_CLIENT=1 node ...` is not valid
 * syntax. `node src/index.js --serve-client` reads the same on every shell.
 */
const servingClient = process.env.SERVE_CLIENT === '1' || process.argv.includes('--serve-client')

export function createApp() {
  const app = express()

  // `trust proxy` is needed behind Render/Railway so req.ip is the real client
  // address and express-rate-limit counts the right thing.
  app.set('trust proxy', 1)

  /**
   * Helmet's defaults include a Content-Security-Policy of `default-src 'self'`.
   * That header is meant for documents, but it was being sent on every JSON
   * response too, and a browser that faithfully applied it refused the API's own
   * cross-origin calls. An API serves JSON, never HTML, so the document-oriented
   * policies are turned off here and the useful ones (nosniff, frame options,
   * HSTS, referrer policy, no x-powered-by) are kept.
   */
  app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    crossOriginEmbedderPolicy: false,
  }))

  /**
   * CORS with credentials. The browser sends the session cookie cross-origin
   * (Vite on :5173 calling the API on :4000 during development), which it will
   * only do if the origin is named exactly and credentials are allowed. A
   * wildcard origin cannot be combined with cookies.
   */
  /**
   * Dev defaults cover both the Vite dev server (5173) and `vite preview`
   * (4173), because testing the production build locally is normal and the old
   * single default made the API look broken with a CORS error in the console.
   * In production CORS_ORIGIN must name the real site, so a preview port is not
   * added there.
   */
  const defaultOrigins = process.env.NODE_ENV === 'production'
    ? []
    : ['http://localhost:5173', 'http://localhost:4173']
  const allowedOrigins = (process.env.CORS_ORIGIN ?? defaultOrigins.join(','))
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean)

  /**
   * When this server also serves the client, the app's own origin is legitimate
   * even though nobody listed it. A browser always sends `Origin` on a POST, so
   * without this a same-origin sign-in was rejected as cross-origin — the requests
   * that failed were the ones the CORS middleware was never meant to see.
   */
  const ownPort = String(process.env.PORT ?? 4000)
  const ownOrigin = servingClient ? { port: ownPort } : null

  app.use(cors({
    origin(origin, callback) {
      // No Origin header means a same-origin or server-to-server request.
      if (!origin) return callback(null, true)
      if (allowedOrigins.includes(origin)) return callback(null, true)
      if (ownOrigin) {
        // Any hostname on our own port, because a proxy in front of this process
        // (or the sandbox's public address) is a different name for the same app.
        const matches = origin.match(/^https?:\/\/[^/]+:(\d+)$/)
        if (matches && matches[1] === ownOrigin.port) return callback(null, true)
      }
      // localhost and 127.0.0.1 are the same host but different origins, and a
      // browser may use either, so in development accept the pair.
      if (process.env.NODE_ENV !== 'production') {
        const match = origin.match(/^http:\/\/(localhost|127\.0\.0\.1):(\d+)$/)
        if (match && allowedOrigins.some(allowed => allowed.includes(`:${match[2]}`))) {
          return callback(null, true)
        }
      }
      callback(Object.assign(new Error(`Origin ${origin} is not allowed`), { status: 403 }))
    },
    credentials: true,
  }))

  /**
   * 100 kB was enough while an upload stored only a filename. Now the bytes travel
   * in the JSON body base64-encoded, so the limit has to clear 10 MB of binary
   * (about 13.4 MB encoded) plus envelope. Anything above this is refused here
   * with a 413 before the route runs; the route still re-checks the decoded size,
   * because express's own limit also applies to every other JSON request.
   */
  app.use(express.json({ limit: '15mb' }))
  app.use(cookieParser())

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, database: isConnected() ? 'connected' : 'disconnected' })
  })

  // attachUser runs once for every route below, so handlers can just read
  // req.user instead of each one parsing the cookie again.
  app.use('/api/auth', attachUser, authRouter)
  app.use('/api/companies', attachUser, companiesRouter)
  app.use('/api/requirements', attachUser, requirementsRouter)
  app.use('/api/certificates', attachUser, certificatesRouter)
  app.use('/api/documents', attachUser, documentsRouter)
  app.use('/api/activity', attachUser, activityRouter)
  app.use('/api/stats', attachUser, statsRouter)
  app.use('/api/students', attachUser, studentsRouter)

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Unknown endpoint' }))

  /**
   * Optionally serves the built front end from this same origin.
   *
   * Two-origin running (Vite on 5173, API on 4000) is the developer's setup, but it
   * cannot be opened from anywhere else: `localhost` inside someone's browser is
   * their own machine, and a cross-origin cookie needs `SameSite=None; Secure`,
   * which plain http will not accept. Serving `dist` here removes the second
   * origin entirely — the session cookie is first-party, CORS does not apply, and
   * one URL is enough to demonstrate the system. Off by default so the existing
   * two-process workflow and the tests are unchanged.
   */
  const staticDir = servingClient
    ? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../dist')
    : null
  if (staticDir && fs.existsSync(path.join(staticDir, 'index.html'))) {
    app.use(express.static(staticDir, { index: false, maxAge: '1h' }))
    // Client-side routing: anything that is not an API call or a real file is the
    // app shell, so a reload on an inner route still works.
    app.get('*', (_req, res) => res.sendFile(path.join(staticDir, 'index.html')))
    console.log(`Serving the built client from ${staticDir}`)
  }

  // Central error handler: never leak a stack trace to the client.
  app.use((error, _req, res, _next) => {
    const status = error.status && error.status >= 400 ? error.status : 500
    const message = status === 500 ? 'Something went wrong' : error.message
    if (status === 500) console.error('[api]', error)
    res.status(status).json({ error: message })
  })

  return app
}

/** Only start listening when run directly, so tests can import createApp. */
if (process.env.NODE_ENV !== 'test') {
  const port = Number(process.env.PORT ?? 4000)
  connect()
    .then(async () => {
      /**
       * Seed on first boot if there are no users. Without this, an in-memory
       * database would start empty and the demo accounts would not exist, which
       * makes "cannot sign in" look like a bug. On a real Atlas database this is
       * a no-op after the first run, and it never overwrites existing data.
       */
      const { User } = await import('./models.js')
      if ((await User.estimatedDocumentCount()) === 0) {
        console.log('Empty database — seeding demo data…')
        const { seedDatabase } = await import('./seed.js')
        const credentials = await seedDatabase({ quiet: true })
        console.log(`\n  Sign in with:\n    student:     ${credentials.studentEmail} / ${credentials.studentPassword}\n    coordinator: ${credentials.coordinatorEmail} / ${credentials.coordinatorPassword}\n`)
      }
      createApp().listen(port, '0.0.0.0', () => {
        console.log(`API listening on http://localhost:${port}`)
      })
    })
    .catch(error => {
      console.error('Failed to start:', error.message)
      process.exit(1)
    })
}
