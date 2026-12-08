import { useCallback, useEffect, useState } from 'react'
import { AdminPortal } from './admin/AdminPortal'
import { api, ApiError, type ApiRequirement, type SessionUser } from './lib/api'
import { Login } from './portals/LoginPage'
import { StudentPortal } from './student/StudentPortal'
import type { DocumentRecord, ReviewDecision, Role } from './types'

/**
 * Demo credentials created by `npm run seed` in `server/`. Using these instead of
 * faking a role in memory means the demo path exercises the same login endpoint,
 * the same bcrypt check and the same cookie as a real sign-in.
 */
const DEMO_CREDENTIALS: Record<'student' | 'admin', { email: string; password: string }> = {
  student: {
    email: import.meta.env.VITE_DEMO_STUDENT_EMAIL ?? 'maria.santos@kld.edu.ph',
    password: import.meta.env.VITE_DEMO_STUDENT_PASSWORD ?? 'Student#2025',
  },
  admin: {
    email: import.meta.env.VITE_DEMO_COORDINATOR_EMAIL ?? 'coordinator@kld.edu.ph',
    password: import.meta.env.VITE_DEMO_COORDINATOR_PASSWORD ?? 'Coordinator#2025',
  },
}

/** Server requirement rows -> the shape the existing screens already render. */
function toDocumentRecords(rows: ApiRequirement[]): DocumentRecord[] {
  return rows.map(row => ({
    // Carried so an upload or download can address the right database row.
    id: row.id,
    name: row.name,
    file: row.file,
    hasFile: row.hasFile,
    submittedAt: row.submittedAt,
    status: row.status,
    remarks: row.remarks ?? undefined,
  }))
}

type Session = { status: 'checking' } | { status: 'anonymous' } | { status: 'signed-in'; user: SessionUser }

export default function App() {
  const [session, setSession] = useState<Session>({ status: 'checking' })
  /**
   * `role` used to be the only source of truth for which portal to show. It is now
   * derived from the signed-in user's role in the database, and only `login`
   * exists as a local value.
   */
  const [role, setRole] = useState<Role>('login')
  const [preDeploymentDocuments, setPreDeploymentDocuments] = useState<DocumentRecord[]>([])
  const [postOjtDocuments, setPostOjtDocuments] = useState<DocumentRecord[]>([])
  const [certificateIssued, setCertificateIssued] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)

  /** Restore an existing session on load. The cookie does the work. */
  useEffect(() => {
    let cancelled = false
    api.me()
      .then(({ user }) => {
        if (cancelled) return
        setSession({ status: 'signed-in', user })
        setRole(user.role === 'coordinator' ? 'admin' : 'student')
      })
      .catch(() => {
        // 401 simply means "nobody is signed in", which is the normal first visit.
        if (!cancelled) setSession({ status: 'anonymous' })
      })
    return () => {
      cancelled = true
    }
  }, [])

  /** Pull the student's own checklist and certificate state from the API. */
  const loadStudentData = useCallback(async () => {
    setLoadError(null)
    try {
      const [pre, post, certificate] = await Promise.all([
        api.requirements('pre'),
        api.requirements('post'),
        api.myCertificate(),
      ])
      setPreDeploymentDocuments(toDocumentRecords(pre.requirements))
      setPostOjtDocuments(toDocumentRecords(post.requirements))
      setCertificateIssued(certificate.certificate !== null)
    } catch (error) {
      setLoadError(error instanceof ApiError ? error.message : 'Could not load your records')
    }
  }, [])

  useEffect(() => {
    if (session.status === 'signed-in' && session.user.role === 'student') {
      void loadStudentData()
    }
  }, [session, loadStudentData])

  const signIn = (user: SessionUser) => {
    setSession({ status: 'signed-in', user })
    setRole(user.role === 'coordinator' ? 'admin' : 'student')
  }

  /**
   * The demo buttons sign in with the seeded accounts. If the coordinator account
   * is missing (someone seeded a different email) the user gets the server's
   * message rather than a silent failure.
   */
  const demoAccess = async (requested: Role) => {
    const key = requested === 'admin' ? 'admin' : 'student'
    const { email, password } = DEMO_CREDENTIALS[key]
    setLoadError(null)
    try {
      const { user } = await api.login(email, password)
      signIn(user)
    } catch (error) {
      setLoadError(
        error instanceof ApiError
          ? `${error.message} — run "npm run seed" in the server folder to create the demo accounts.`
          : 'Could not start the demo session',
      )
    }
  }

  const signOut = async () => {
    await api.logout().catch(() => {})
    setSession({ status: 'anonymous' })
    setRole('login')
    setPreDeploymentDocuments([])
    setPostOjtDocuments([])
    setCertificateIssued(false)
  }

  /**
   * While the session is being restored the *only* thing rendered is a spinner.
   * Previously this branch reused `.login-card`, and because the coordinator
   * dashboard had already been mounted once its `.kpi-card` markup was still in
   * the tree, so the page briefly showed seven KPI cards (three of them
   * placeholders) before settling. A dedicated container keeps that impossible.
   */
  if (session.status === 'checking') {
    return <div className="session-check" role="status" aria-live="polite">
      <span className="session-check-spinner" aria-hidden="true"/>
      <p>Restoring your session…</p>
    </div>
  }

  if (session.status === 'anonymous' || role === 'login') {
    return <Login onChangeRole={setRole} onDemoAccess={demoAccess} onSignedIn={signIn}/>
  }

  if (role === 'student') {
    if (loadError) {
      return <div className="login-shell bg-[#f3f0e8]">
        <main className="login-form-side">
          <div className="login-card" role="alert">
            <h1 className="login-title">Could not load your records</h1>
            <p className="login-subtitle">{loadError}</p>
            <button className="btn btn-primary btn-full" onClick={() => void loadStudentData()}>
              Try again
            </button>
            <button className="btn btn-outline btn-full" onClick={() => void signOut()}>
              Sign out
            </button>
          </div>
        </main>
      </div>
    }
    if (preDeploymentDocuments.length === 0 && !loadError) {
      return <div className="session-check" role="status" aria-live="polite">
        <span className="session-check-spinner" aria-hidden="true"/>
        <p>Loading your practicum records…</p>
      </div>
    }

    return <StudentPortal
      onChangeRole={setRole}
      onSignOut={signOut}
      preDeploymentDocuments={preDeploymentDocuments}
      postOjtDocuments={postOjtDocuments}
      certificateIssued={certificateIssued}
      onReload={loadStudentData}
      student={session.user}
    />
  }

  return <AdminPortal
    onChangeRole={setRole}
    onSignOut={signOut}
    user={session.user}
  />
}

// Re-exported for legacy consumers of this module. The type itself lives in
// ./types; nothing inside this file uses it.
// NOTE(review): ReviewDecision import above is only here to re-export it.
export type { ReviewDecision }
