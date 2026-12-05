import { useState } from 'react'
import { PrototypeNotice } from '../components/feedback'
import { Icon } from '../components/primitives'
import { RoleSwitcher } from '../components/RoleSwitcher'
import type { Role } from '../types'

/**
 * Sign-in screen.
 *
 * This performs no authentication: it validates the email domain for
 * presentation only, and the demo buttons bypass it entirely.
 *
 * Deliberately minimal — one centred card over the campus photograph. The
 * marketing column (headline, onboarding steps, practicum-hours callout) and
 * the institution footer were removed so the only things on screen are the two
 * ways in: sign in, or pick a demo desk.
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
      body: 'This build has no authentication server, so real KLD credentials cannot be checked. Use the demo access buttons below to explore the student or coordinator desk.',
    })
  }

  return <div className="login-shell bg-[#f3f0e8] selection:bg-amber-200">
    <RoleSwitcher role="login" onChangeRole={onChangeRole}/>

    <main className="login-form-side">
      <div className="login-card">
        <div className="login-mark">
          {/* Files in public/ are not rewritten by Vite, so a bare "/kld-seal.png" would
              break under the GitHub Pages base (/KLD-OJT/). BASE_URL carries it. */}
          <img className="brand-seal" src={`${import.meta.env.BASE_URL}kld-seal.png`} alt="Kolehiyo ng Lungsod ng Dasmariñas seal" width={72} height={72} decoding="async"/>
        </div>

        <h1 className="login-title">Practicum Desk</h1>
        <p className="login-subtitle">Kolehiyo ng Lungsod ng Dasmariñas</p>

        <label htmlFor="login-email">Institutional email</label>
        <div className={`input-wrap ${isInvalidEmail ? 'input-error' : ''}`}>
          <Icon name="users" size={17}/>
          <input
            id="login-email" name="email" type="email" autoComplete="email"
            value={email} onChange={event => setEmail(event.target.value)}
            placeholder="name@kld.edu.ph"
            aria-invalid={isInvalidEmail} aria-describedby={isInvalidEmail ? 'login-email-error' : undefined}
          />
        </div>
        {isInvalidEmail && <div className="validation error" id="login-email-error">
          Please use your @kld.edu.ph email address.
        </div>}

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

        <button className="btn btn-primary btn-full" onClick={explainSignIn}>Sign in</button>
        {signInAttempted && <div className="validation" role="status">
          No account system in this build — use demo access below.
        </div>}

        <div className="divider"><span>DEMO ACCESS</span></div>
        <div className="quick-buttons">
          <button onClick={() => onChangeRole('student')}><Icon name="users"/><span><b>Student</b></span></button>
          <button onClick={() => onChangeRole('admin')}><Icon name="briefcase"/><span><b>Coordinator</b></span></button>
        </div>
      </div>
    </main>

    {notice && <PrototypeNotice title={notice.title} body={notice.body} onClose={() => setNotice(null)}/>}
  </div>
}
