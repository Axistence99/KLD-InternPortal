import { useState } from 'react'
import { PrototypeNotice } from '../components/feedback'
import { Icon } from '../components/primitives'
import { RoleSwitcher } from '../components/RoleSwitcher'
import type { Role } from '../types'

const ONBOARDING_STEPS = ['Choose your placement', 'Complete requirements', 'Deploy with confidence']

/**
 * Sign-in screen. This performs no authentication: it validates the email
 * domain for presentation only, and the demo buttons bypass it entirely.
 */
export function Login({ onChangeRole }: { onChangeRole: (role: Role) => void }) {
  const [email, setEmail] = useState('')
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [signInAttempted, setSignInAttempted] = useState(false)
  const [notice, setNotice] = useState<{ title: string; body: string } | null>(null)
  const isInvalidEmail = email.length > 4 && !email.endsWith('@kld.edu.ph')

  // Sign-in is not implemented, and the button used to do nothing at all.
  // Explain that instead of leaving the user pressing a dead control.
  const explainSignIn = () => {
    setSignInAttempted(true)
    setNotice({
      title: 'Sign-in is not connected yet',
      body: 'This build has no authentication server, so real KLD credentials cannot be checked. Use Quick demo access below to explore the student or coordinator desk.',
    })
  }

  return <div className="login-shell bg-[#f3f0e8] selection:bg-amber-200">
    <aside className="login-brand" aria-label="About the practicum desk">
      <div className="institution-mark" aria-hidden="true">KLD · DASMARIÑAS · 2003</div>
      <div className="brand-top">
        {/* Files in public/ are not rewritten by Vite, so a bare "/kld-seal.png" would
            break under the GitHub Pages base (/KLD-OJT/). BASE_URL carries it. */}
        <img className="brand-seal" src={`${import.meta.env.BASE_URL}kld-seal.png`} alt="" width={112} height={112} decoding="async"/>
        <span>KOLEHIYO NG LUNGSOD NG DASMARIÑAS</span>
      </div>
      <div className="brand-copy">
        <span className="brand-index">STUDENT INDUSTRY RELATIONS / 01</span>
        <h1>Practice with<br/><em>purpose.</em></h1>
        <p>A fieldwork and document desk for the next generation of KLD Psychology professionals.</p>
        <div className="login-steps">
          {ONBOARDING_STEPS.map((step, index) =>
            <div key={step}><b>{index + 1}</b><span>{step}</span>{index < ONBOARDING_STEPS.length - 1 && <i/>}</div>,
          )}
        </div>
        <div className="hours-callout">
          <div><strong>Practicum hours</strong><span>A guided path from placement to completion</span></div>
        </div>
      </div>
      <p className="brand-foot">BS PSYCHOLOGY · PRACTICUM DESK · ACADEMIC YEAR 2025–2026</p>
    </aside>

    <main className="login-form-side">
      <RoleSwitcher role="login" onChangeRole={onChangeRole}/>
      <div className="login-card">
        <div className="mobile-crest"><img className="brand-seal" src={`${import.meta.env.BASE_URL}kld-seal.png`} alt="" width={64} height={64} decoding="async"/></div>
        <span className="eyebrow">SECURE INSTITUTIONAL ACCESS</span>
        <h2>Enter the practicum desk.</h2>
        <p>Use your KLD identity to manage placement, requirements, and official records.</p>

        <label htmlFor="login-email">Institutional email</label>
        <div className={`input-wrap ${isInvalidEmail ? 'input-error' : ''}`}>
          <Icon name="users" size={17}/>
          <input
            id="login-email" name="email" type="email" autoComplete="email"
            value={email} onChange={event => setEmail(event.target.value)}
            placeholder="name@kld.edu.ph"
            aria-invalid={isInvalidEmail} aria-describedby="login-email-hint"
          />
        </div>
        {isInvalidEmail
          ? <div className="validation error" id="login-email-hint">Please use your @kld.edu.ph email address.</div>
          : <div className="validation" id="login-email-hint">Only institutional KLD accounts are accepted.</div>}

        <label htmlFor="login-password">Password</label>
        <div className="input-wrap">
          <Icon name="shield" size={17}/>
          <input
            id="login-password" name="password"
            type={passwordVisible ? 'text' : 'password'}
            autoComplete="current-password" placeholder="Enter your password"
          />
          <button
            type="button"
            aria-label={passwordVisible ? 'Hide password' : 'Show password'}
            aria-pressed={passwordVisible}
            onClick={() => setPasswordVisible(!passwordVisible)}
          ><Icon name="eye" size={16}/></button>
        </div>

        <div className="login-options">
          <label><input type="checkbox" name="remember"/> Remember me</label>
          <button
            type="button"
            onClick={() => setNotice({
              title: 'Password reset is not connected yet',
              body: 'Resetting a password needs the institutional identity provider, which this prototype does not include. Contact Student Industry Relations to reset a real account.',
            })}
          >Forgot password?</button>
        </div>

        <button className="btn btn-primary btn-full" onClick={explainSignIn}>
          Sign in securely <Icon name="arrow" size={17}/>
        </button>
        {signInAttempted && <div className="validation" role="status">
          No account system in this build — use Quick demo access below.
        </div>}

        <div className="divider"><span>START HERE · QUICK DEMO ACCESS</span></div>
        <div className="quick-buttons">
          <button onClick={() => onChangeRole('student')}><Icon name="users"/><span><b>Student</b><small>4th Year BS Psychology</small></span></button>
          <button onClick={() => onChangeRole('admin')}><Icon name="briefcase"/><span><b>OJT Coordinator</b><small>Department administrator</small></span></button>
        </div>

        <p className="privacy"><Icon name="shield" size={14}/> Protected under RA 10173 Data Privacy Act</p>
      </div>
    </main>

    {notice && <PrototypeNotice title={notice.title} body={notice.body} onClose={() => setNotice(null)}/>}
  </div>
}
