import { useEffect, useRef, useState, type RefObject, type ReactNode } from 'react'

type Role = 'login' | 'student' | 'admin'
type IconName =
  | 'grid' | 'building' | 'file' | 'upload' | 'bell' | 'users' | 'check'
  | 'clock' | 'briefcase' | 'activity' | 'search' | 'chevron' | 'plus'
  | 'download' | 'eye' | 'shield' | 'menu' | 'x' | 'arrow'

const paths: Record<IconName, ReactNode> = {
  grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
  building: <><path d="M3 21h18M6 21V5l6-2 6 2v16M9 9h1M14 9h1M9 13h1M14 13h1M9 17h1M14 17h1"/></>,
  file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h6"/></>,
  upload: <><path d="M12 16V4M7 9l5-5 5 5"/><path d="M20 15v5H4v-5"/></>,
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
  check: <path d="m5 12 4 4L19 6"/>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  briefcase: <><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V4h8v3M3 12h18M10 12v2h4v-2"/></>,
  activity: <><path d="M3 12h4l2-6 4 12 2-6h6"/></>,
  search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
  chevron: <path d="m9 18 6-6-6-6"/>,
  plus: <path d="M12 5v14M5 12h14"/>,
  download: <><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></>,
  eye: <><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.5"/></>,
  shield: <><path d="M12 22s8-3.5 8-10V5l-8-3-8 3v7c0 6.5 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></>,
  menu: <path d="M4 7h16M4 12h16M4 17h16"/>,
  x: <path d="M6 6l12 12M18 6 6 18"/>,
  arrow: <path d="M5 12h14M14 7l5 5-5 5"/>,
}

function Icon({ name, size = 18, className = '' }: { name: IconName; size?: number; className?: string }) {
  return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

function Crest({ dark = false }: { dark?: boolean }) {
  return <div className={`crest ${dark ? 'crest-dark' : ''}`}><span>KLD</span><small>2003</small></div>
}

function Badge({ children, tone = 'slate' }: { children: ReactNode; tone?: 'green' | 'emerald' | 'amber' | 'rose' | 'blue' | 'slate' }) {
  return <span className={`badge badge-${tone}`}>{children}</span>
}

/**
 * Shared modal behaviour: Escape to close, Tab cycling kept inside the dialog,
 * and focus restored to the trigger on close. Pair with role="dialog" and
 * aria-modal="true" on the dialog element itself.
 */
function useDialog(onClose: () => void): RefObject<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null
    const dialog = ref.current
    const focusable = () => Array.from(dialog?.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ) || []).filter(el => el.offsetWidth || el.offsetHeight || el.getClientRects().length)

    focusable()[0]?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); onCloseRef.current(); return }
      if (event.key !== 'Tab') return
      const items = focusable()
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      previouslyFocused?.focus()
    }
  }, [onClose])
  return ref
}

const roleLabels: Record<Role, string> = {
  login: 'Login Screen',
  student: 'Student Portal',
  admin: 'Coordinator Portal',
}

function RoleSwitcher({ role, setRole }: { role: Role; setRole: (r: Role) => void }) {
  const [open, setOpen] = useState(false)
  return <div className="role-switch">
    <button className="role-pill" onClick={() => setOpen(!open)} aria-expanded={open}>
      <span className="role-dot"/><span className="role-caption">Demo:</span> {roleLabels[role]} <Icon name="chevron" size={14}/>
    </button>
    {open && <div className="role-menu">
      {(Object.keys(roleLabels) as Role[]).map((key) =>
        <button key={key} className={role === key ? 'selected' : ''} onClick={() => { setRole(key); setOpen(false) }}>
          <span>{roleLabels[key]}</span>{role === key && <Icon name="check" size={16}/>}
        </button>
      )}
    </div>}
  </div>
}

function Login({ setRole }: { setRole: (r: Role) => void }) {
  const [email, setEmail] = useState('')
  const invalid = email.length > 4 && !email.endsWith('@kld.edu.ph')
  return <div className="login-shell bg-[#f3f0e8] selection:bg-amber-200">
    <div className="login-brand">
      <div className="institution-mark" aria-hidden="true">KLD · DASMARIÑAS · 2003</div>
      <div className="brand-top"><Crest dark/><span>KOLEHIYO NG LUNGSOD NG DASMARIÑAS</span></div>
      <div className="brand-copy">
        <span className="brand-index">STUDENT INDUSTRY RELATIONS / 01</span>
        <h1>Practice with<br/><em>purpose.</em></h1>
        <p>A fieldwork and document desk for the next generation of KLD Psychology professionals.</p>
        <div className="hours-callout">
          <div><strong>Practicum hours</strong><span>A guided path from placement to completion</span></div>
        </div>
        <div className="login-steps">
          {['Choose your placement', 'Complete requirements', 'Deploy with confidence'].map((s, i) =>
            <div key={s}><b>{i + 1}</b><span>{s}</span>{i < 2 && <i/>}</div>
          )}
        </div>
      </div>
      <p className="brand-foot">BS PSYCHOLOGY · PRACTICUM DESK · ACADEMIC YEAR 2025–2026</p>
    </div>
    <div className="login-form-side">
      <RoleSwitcher role="login" setRole={setRole}/>
      <div className="login-card">
        <div className="mobile-crest"><Crest/></div>
        <span className="eyebrow">SECURE INSTITUTIONAL ACCESS</span>
        <h2>Enter the practicum desk.</h2>
        <p>Use your KLD identity to manage placement, requirements, and official records.</p>
        <label htmlFor="login-email">Institutional email</label>
        <div className={`input-wrap ${invalid ? 'input-error' : ''}`}>
          <Icon name="users" size={17}/>
          <input id="login-email" name="email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="name@kld.edu.ph" aria-invalid={invalid} aria-describedby="login-email-hint"/>
        </div>
        {invalid ? <div className="validation error" id="login-email-hint">Please use your @kld.edu.ph email address.</div> : <div className="validation" id="login-email-hint">Only institutional KLD accounts are accepted.</div>}
        <label htmlFor="login-password">Password</label>
        <div className="input-wrap">
          <Icon name="shield" size={17}/>
          <input id="login-password" name="password" type="password" autoComplete="current-password" placeholder="Enter your password"/>
          <button type="button" aria-label="Show password"><Icon name="eye" size={16}/></button>
        </div>
        <div className="login-options"><label><input type="checkbox" name="remember"/> Remember me</label><button type="button">Forgot password?</button></div>
        <button className="btn btn-primary btn-full" disabled={invalid}>Sign in securely <Icon name="arrow" size={17}/></button>
        <div className="divider"><span>QUICK DEMO ACCESS</span></div>
        <div className="quick-buttons">
          <button onClick={() => setRole('student')}><Icon name="users"/><span><b>Student</b><small>4th Year BS Psychology</small></span></button>
          <button onClick={() => setRole('admin')}><Icon name="briefcase"/><span><b>OJT Coordinator</b><small>Department administrator</small></span></button>
        </div>
        <p className="privacy"><Icon name="shield" size={14}/> Protected under RA 10173 Data Privacy Act</p>
      </div>
    </div>
  </div>
}

const studentNav = [
  ['Company & Slot Selection', 'building'], ['Document Templates & LOI', 'file'],
  ['Requirement Uploads', 'upload'],
] as [string, IconName][]
const adminNav = [
  ['Overview Dashboard', 'grid'], ['Companies & Slots', 'building'], ['Requirement Verification Queue', 'check'],
  ['Intern Deployment Tracker', 'users'], ['Batch Document Generator', 'file'], ['Certificate of Completion', 'shield'],
  ['Audit Logs & Reports', 'activity'],
] as [string, IconName][]

function Shell({ role, setRole, active, setActive, children }: { role: 'student' | 'admin'; setRole: (r: Role) => void; active: number; setActive: (n: number) => void; children: ReactNode }) {
  const [mobile, setMobile] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const nav = role === 'student' ? studentNav : adminNav
  return <div className="app-shell bg-[#f3f0e8] selection:bg-amber-200">
    <aside className={mobile ? 'sidebar open' : 'sidebar'}>
      <div className="sidebar-brand"><Crest/><div><b>KLD</b><span>Practicum Desk</span></div><button className="mobile-close" onClick={() => setMobile(false)} aria-label="Close navigation"><Icon name="x"/></button></div>
      <div className="nav-label">{role === 'student' ? 'STUDENT WORKSPACE' : 'COORDINATOR WORKSPACE'}</div>
      <nav aria-label={role === 'student' ? 'Student workspace' : 'Coordinator workspace'}>{nav.map(([label, icon], i) => <button key={label} className={active === i ? 'active' : ''} onClick={() => { setActive(i); setMobile(false) }} aria-current={active === i ? 'page' : undefined}><Icon name={icon}/><span>{label}</span>{label.includes('Verification') && <i>48</i>}</button>)}</nav>
      <div className="sidebar-help"><Icon name="shield"/><div><b>Need assistance?</b><span>Contact Student Industry Relations</span></div></div>
      <div className="sidebar-profile">
        <div className="avatar">{role === 'student' ? 'MS' : 'MD'}</div>
        <div><b>{role === 'student' ? 'Maria Clara Santos' : 'Mark Joven S. Dumas'}</b><span>{role === 'student' ? '2024-00142' : 'OJT Coordinator'}</span></div>
        <Icon name="chevron" size={15}/>
      </div>
    </aside>
    {mobile && <div className="backdrop" onClick={() => setMobile(false)}/>}
    <main className="main">
      <header className="topbar">
        <button className="mobile-menu" onClick={() => setMobile(true)} aria-label="Open navigation" aria-expanded={mobile}><Icon name="menu"/></button>
        <div className="crumb"><span>{role === 'student' ? 'STUDENT DESK' : 'COORDINATOR DESK'}</span><i/><b>{nav[active][0]}</b></div>
        <div className="header-right">
          {role === 'student' && <div className="placement-pill"><Icon name="building" size={14}/><span>Placed: <b>Metro Dasmariñas Medical Center</b></span><i/>400 Hrs</div>}
          <div className="notification-wrap">
            <button className="bell" onClick={() => setNotificationsOpen(!notificationsOpen)} aria-label="Open notifications"><Icon name="bell"/><i/></button>
            {notificationsOpen && <div className="notification-menu">
              <div className="notification-menu-head"><b>Notifications</b><Badge tone="rose">2 new</Badge></div>
              <button onClick={() => { setActive(role === 'student' ? 2 : 2); setNotificationsOpen(false) }}><span className="notification-dot rose"/><div><b>Document action required</b><p>Your insurance policy scan was rejected. Review the coordinator remarks.</p><small>12 minutes ago</small></div></button>
              <button><span className="notification-dot green"/><div><b>Medical clearance verified</b><p>Your submission was approved by the coordinator.</p><small>Yesterday</small></div></button>
              <button><span className="notification-dot amber"/><div><b>LOI is under review</b><p>Your document was added to the verification queue.</p><small>2 days ago</small></div></button>
            </div>}
          </div>
          <RoleSwitcher role={role} setRole={setRole}/>
        </div>
      </header>
      <div className="content">{children}</div>
    </main>
  </div>
}

function PageHeading({ eyebrow, title, sub, action }: { eyebrow?: string; title: string; sub: string; action?: ReactNode }) {
  return <div className="page-heading"><div><span className="page-number" aria-hidden="true">KLD / OJT</span>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h1 className="tracking-[-0.04em]">{title}</h1><p>{sub}</p></div>{action}</div>
}

function Kpi({ icon, tone, label, value, detail, progress }: { icon: IconName; tone: string; label: string; value: string; detail: string; progress?: number }) {
  return <div className="kpi-card">
    <div className={`kpi-icon ${tone}`}><Icon name={icon}/></div>
    <span>{label}</span><strong>{value}</strong>
    {progress !== undefined && <div className="mini-progress"><i style={{ width: `${progress}%` }}/></div>}
    <small>{detail}</small>
  </div>
}

type Company = { name: string; location: string; field: string; remaining: number; total: number }
const initialCompanies: Company[] = [
  { name: 'Metro Dasmariñas Medical Center', location: 'Salitran II, Dasmariñas City', field: 'Clinical Support', remaining: 4, total: 10 },
  { name: 'De La Salle University – Dasmariñas', location: 'Bagong Bayan, Dasmariñas City', field: 'Guidance & Counseling', remaining: 3, total: 6 },
  { name: 'Cavite Provincial HR Office', location: 'Trece Martires City, Cavite', field: 'Human Resources', remaining: 7, total: 12 },
  { name: 'Unilever Philippines, Inc.', location: 'General Trias, Cavite', field: 'Industrial Psychology', remaining: 0, total: 8 },
  { name: 'Wellness First Psychological Services', location: 'Imus City, Cavite', field: 'Clinical Support', remaining: 2, total: 5 },
  { name: 'St. Dominic College of Asia', location: 'Bacoor City, Cavite', field: 'Guidance & Counseling', remaining: 5, total: 8 },
]

function CompanySelection() {
  const [companies, setCompanies] = useState(initialCompanies)
  const [selected, setSelected] = useState<Company | null>(null)
  const [query, setQuery] = useState('')
  const [availableOnly, setAvailableOnly] = useState(false)
  const closeModal = () => setSelected(null)
  const dialogRef = useDialog(closeModal)
  const filtered = companies.filter(c => c.name.toLowerCase().includes(query.toLowerCase()) && (!availableOnly || c.remaining > 0))
  const confirm = () => {
    if (!selected) return
    setCompanies(companies.map(c => c.name === selected.name ? { ...c, remaining: Math.max(0, c.remaining - 1) } : c))
    setSelected(null)
  }
  return <>
    <PageHeading title="Company & slot selection" sub="Browse accredited Host Training Establishments and reserve an available slot."/>
    <div className="filterbar">
      <div className="searchbox"><Icon name="search"/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search company name..." aria-label="Search company name"/></div>
      <select aria-label="Filter by field of work"><option>All fields of work</option><option>Clinical Support</option><option>Human Resources</option><option>Guidance & Counseling</option><option>Industrial Psychology</option></select>
      <label className="toggle-label"><button className={`toggle ${availableOnly ? 'on' : ''}`} onClick={() => setAvailableOnly(!availableOnly)}><i/></button> Available slots only</label>
    </div>
    <div className="result-line"><b>{filtered.length} accredited companies</b><span>Slot availability updates instantly</span></div>
    <div className="company-grid">{filtered.map(c => {
      const full = c.remaining === 0
      const occupied = c.total - c.remaining
      return <article className={`company-card ${full ? 'full' : ''}`} key={c.name}>
        <div className="company-top"><div className="company-logo">{c.name.split(' ').slice(0, 2).map(w => w[0]).join('')}</div><Badge tone={full ? 'rose' : 'green'}>{full ? 'Full' : 'Accepting'}</Badge></div>
        <h3>{c.name}</h3><p>{c.location}</p><Badge tone="slate">{c.field}</Badge>
        <div className="slot-info"><div><b>{full ? `0 / ${c.total} slots — Full` : `${c.remaining} / ${c.total} slots remaining`}</b><span>{occupied} occupied</span></div><div className="slot-track"><i className={full ? 'danger' : ''} style={{ width: `${(occupied/c.total)*100}%` }}/></div></div>
        <button className={full ? 'btn btn-disabled' : 'btn btn-outline btn-full'} disabled={full} onClick={() => setSelected(c)}>{full ? 'No slots available' : 'Select placement'}{!full && <Icon name="arrow"/>}</button>
      </article>
    })}</div>
    {selected && <div className="modal-wrap"><div className="modal-backdrop" onClick={closeModal}/><div className="modal" role="dialog" aria-modal="true" aria-labelledby="reserve-title" ref={dialogRef}>
      <button className="modal-x" onClick={closeModal} aria-label="Close dialog"><Icon name="x"/></button>
      <div className="modal-icon"><Icon name="building"/></div><span className="eyebrow">CONFIRM PLACEMENT</span><h2 id="reserve-title">Reserve your slot?</h2>
      <p>You are selecting <b>{selected.name}</b> for your 400-hour practicum.</p>
      <div className="modal-summary"><span>Field of work <b>{selected.field}</b></span><span>Available after booking <b>{selected.remaining - 1} slots</b></span></div>
      <div className="modal-actions"><button className="btn btn-outline" onClick={closeModal}>Cancel</button><button className="btn btn-primary" onClick={confirm}>Confirm & reserve slot</button></div>
    </div></div>}
  </>
}

type CertificateStudent = { name: string; id: string; company: string; field: string; completed: string }

function CertificateSheet({ student, dateIssued }: { student: CertificateStudent; dateIssued: string }) {
  return <div className="certificate-sheet">
    <div className="certificate-border">
      <div className="certificate-header"><Crest/><div><b>KOLEHIYO NG LUNGSOD NG DASMARIÑAS</b><span>BS PSYCHOLOGY DEPARTMENT</span><small>Student Industry Relations Office · City of Dasmariñas, Cavite</small></div><div className="department-seal"><span>Ψ</span><small>PSYCHOLOGY</small></div></div>
      <div className="certificate-rule"/>
      <span className="certificate-kicker">OFFICIAL ACADEMIC RECORD</span>
      <h2>Certificate of Completion</h2>
      <p className="certificate-intro">This Certificate of Completion is awarded to</p>
      <h3>{student.name}</h3>
      <span className="student-record">{student.id} · Bachelor of Science in Psychology</span>
      <p className="certificate-citation">for having satisfactorily completed the <b>400-hour On-the-Job Training (OJT) / Practicum requirement</b> at <b>{student.company}</b>, in fulfillment of the academic and professional requirements prescribed by Kolehiyo ng Lungsod ng Dasmariñas.</p>
      <div className="certificate-meta"><div><small>FIELD OF WORK</small><b>{student.field}</b></div><div><small>DATE ISSUED</small><b>{dateIssued}</b></div></div>
      <div className="certificate-signatures"><div><i/><b>MARK JOVEN S. DUMAS</b><span>Student Industry Relations Coordinator</span></div><div><i/><b>BS PSYCHOLOGY DEPARTMENT CHAIR</b><span>Kolehiyo ng Lungsod ng Dasmariñas</span></div></div>
      <p className="certificate-foot">Issued by the Student Industry Relations Office · KLD BS Psychology Department</p>
    </div>
  </div>
}

function CertificateModal({ student, issued, onIssue, onClose }: { student: CertificateStudent; issued: boolean; onIssue?: () => void; onClose: () => void }) {
  const dateIssued = 'May 24, 2025'
  const printCertificate = () => window.print()
  const dialogRef = useDialog(onClose)
  return <div className="modal-wrap coc-modal"><div className="modal-backdrop" onClick={onClose}/><div className="certificate-modal" role="dialog" aria-modal="true" aria-labelledby="cert-title" ref={dialogRef}>
    <div className="certificate-toolbar"><div><span className="eyebrow">CERTIFICATE PREVIEW</span><b id="cert-title">{issued ? 'Official issued certificate' : 'Review before issuance'}</b></div><div>{issued && <Badge tone="emerald">Issued by OJT Coordinator</Badge>}<button className="icon-button" onClick={onClose} aria-label="Close certificate preview"><Icon name="x"/></button></div></div>
    <div className="certificate-canvas"><CertificateSheet student={student} dateIssued={dateIssued}/></div>
    <div className="certificate-actions"><span><Icon name="shield" size={15}/> No QR codes or digital signatures are used on this certificate.</span><div><button className="btn btn-outline" onClick={onClose}>Close</button>{issued ? <button className="btn btn-primary" onClick={printCertificate}><Icon name="download"/> Download / Save as PDF</button> : <button className="btn btn-primary" onClick={onIssue}><Icon name="check"/> Confirm & Issue Certificate</button>}</div></div>
  </div></div>
}

const currentStudent: CertificateStudent = { name: 'Maria Clara Santos', id: '2024-00142', company: 'Metro Dasmariñas Medical Center', field: 'Clinical Support', completed: 'May 20, 2025' }

function Documents({ cocIssued }: { cocIssued: boolean }) {
  const [form, setForm] = useState({ recipient: 'Dr. Elena R. Villanueva', position: 'Chief Human Resources Officer', company: 'Metro Dasmariñas Medical Center', address: 'Salitran II, Dasmariñas City, Cavite', date: 'June 16, 2025', body: 'I am writing to express my intent to complete my 400-hour practicum at your esteemed institution. I am eager to apply my academic training in Psychology and contribute meaningfully to your organization.' })
  const [certificateOpen, setCertificateOpen] = useState(false)
  const update = (key: keyof typeof form, val: string) => setForm({ ...form, [key]: val })
  return <>
    <PageHeading title="Document templates & LOI" sub="Download institutional forms or create your personalized Letter of Intent."/>
    <section className={`coc-student-card ${cocIssued ? 'unlocked' : 'locked'}`}>
      <div className="coc-card-icon"><Icon name={cocIssued ? 'shield' : 'clock'} size={23}/></div>
      <div className="coc-card-copy"><span className="eyebrow">OFFICIAL CERTIFICATE</span><h2>Certificate of Completion</h2>
        {cocIssued ? <p>Your official certificate has been issued and is ready to preview or download.</p> : <p>Locked — Complete and verify all 3 Post-OJT deliverables (DTR, Narrative Report, Supervisor Evaluation) to unlock your Certificate of Completion.</p>}
      </div>
      <div className="coc-card-actions">{cocIssued ? <><Badge tone="emerald">Issued by OJT Coordinator</Badge><div><button className="btn btn-outline" onClick={() => setCertificateOpen(true)}><Icon name="eye"/> Preview Certificate</button><button className="btn btn-primary" onClick={() => setCertificateOpen(true)}><Icon name="download"/> Download Certificate of Completion (PDF)</button></div></> : <Badge tone="slate"><Icon name="clock" size={12}/> Awaiting coordinator issuance</Badge>}</div>
    </section>
    <div className="doc-layout">
      <section className="panel template-panel"><div className="panel-head"><div><span className="eyebrow">OFFICIAL TEMPLATES</span><h2>Pre-formatted documents</h2><p>Download, print, and collect required signatures.</p></div></div>
        {[['KLD Memorandum of Agreement', 'MOA • Official institutional template', '8 pages'], ["Parent's / Guardian's Consent Waiver", 'WAIVER • Student consent form', '2 pages']].map(([name, desc, pages]) =>
          <div className="template-row" key={name}><div className="pdf-icon">PDF</div><div><b>{name}</b><span>{desc} · {pages}</span></div><button className="btn btn-small btn-outline" aria-label={`Download ${name} PDF`}><Icon name="download"/> Download PDF</button></div>
        )}
        <div className="template-note"><Icon name="shield"/><p><b>Use only current templates.</b><span>These files are approved for AY 2025–2026.</span></p></div>
      </section>
      <section className="panel loi-panel"><div className="panel-head"><div><span className="eyebrow">INTERACTIVE BUILDER</span><h2>Letter of Intent</h2><p>Edit the fields and review your live letter preview.</p></div><Badge tone="emerald">Live preview</Badge></div>
        <div className="loi-split"><div className="loi-form">
          {([['recipient','Recipient name'],['position','Position / designation'],['company','HTE company name'],['address','Company address'],['date','Target start date']] as const).map(([key,label]) => <label key={key}>{label}<input name={key} autoComplete="off" value={form[key]} onChange={e => update(key,e.target.value)}/></label>)}
          <label>Body paragraph<textarea name="body" rows={6} value={form.body} onChange={e => update('body',e.target.value)}/></label>
        </div>
        <div><div className="paper">
          <div className="letterhead"><Crest/><div><b>KOLEHIYO NG LUNGSOD NG DASMARIÑAS</b><span>Student Industry Relations Office</span><small>Brgy. Burol Main, Dasmariñas City, Cavite</small></div></div>
          <div className="gold-rule"/><div className="letter-body"><p>{form.date}</p><p><b>{form.recipient}</b><br/>{form.position}<br/>{form.company}<br/>{form.address}</p><p>Dear {form.recipient.split(' ')[0] || 'Sir/Madam'}:</p><p>{form.body}</p><p>Respectfully yours,</p><p><b>MARIA CLARA SANTOS</b><br/>BS Psychology 4A</p></div>
        </div><button className="btn btn-primary btn-full"><Icon name="download"/> Compile & Download LOI PDF</button></div></div>
      </section>
    </div>
    {certificateOpen && <CertificateModal student={currentStudent} issued onClose={() => setCertificateOpen(false)}/>}
  </>
}

type DocRecord = { name: string; file: string; status: string; remarks?: string }
const initialPreDocs: DocRecord[] = [
  { name: 'Medical Clearance / Health Certificate', file: 'medical-clearance.pdf', status: 'Verified' },
  { name: "Parent's / Guardian's Consent Form (Signed)", file: 'parent-consent.pdf', status: 'Verified' },
  { name: 'Application / Registration Form', file: 'registration-form.pdf', status: 'Verified' },
  { name: 'Student Insurance Policy / Official Receipt', file: 'insurance-policy-scan.pdf', status: 'Rejected', remarks: 'Uploaded image is blurred and cut off at the bottom signature line. Please upload a clearer, full-page scan.' },
  { name: 'Curriculum Vitae (CV) / Resume', file: 'maria-santos-cv.pdf', status: 'Verified' },
  { name: 'Signed KLD Memorandum of Agreement (MOA)', file: 'signed-moa.pdf', status: 'Verified' },
  { name: 'Signed Letter of Intent (LOI)', file: 'signed-loi.pdf', status: 'Pending Review' },
  { name: 'Signed Endorsement Copy', file: '', status: 'Not Submitted' },
]
const initialPostDocs: DocRecord[] = [
  { name: 'Daily Time Record (DTR) / Time Logs (400 Hours)', file: 'maria-santos-dtr-400hrs.pdf', status: 'Verified' },
  { name: 'Internship Narrative Report / Portfolio', file: 'ojt-narrative-portfolio.pdf', status: 'Verified' },
  { name: 'Signed Official Evaluation Sheet from Industry Supervisor', file: 'supervisor-evaluation-signed.pdf', status: 'Verified' },
]

function Requirements({ preDocs, setPreDocs, postDocs, setPostDocs }: { preDocs: DocRecord[]; setPreDocs: (docs: DocRecord[]) => void; postDocs: DocRecord[]; setPostDocs: (docs: DocRecord[]) => void }) {
  const [tab, setTab] = useState<'pre'|'post'>('pre')
  const [replacing, setReplacing] = useState<DocRecord | null>(null)
  const [replacementName, setReplacementName] = useState('')
  const docs = tab === 'pre' ? preDocs : postDocs
  const verifiedCount = docs.filter(doc => doc.status === 'Verified').length
  const closeReplacement = () => { setReplacing(null); setReplacementName('') }
  const replacementDialogRef = useDialog(closeReplacement)
  const submitReplacement = () => {
    if (!replacing || !replacementName) return
    const next = docs.map(doc => doc.name === replacing.name ? { ...doc, file: replacementName, status: 'Pending Review', remarks: undefined } : doc)
    if (tab === 'pre') setPreDocs(next); else setPostDocs(next)
    setReplacing(null)
    setReplacementName('')
  }
  return <>
    <PageHeading title="Requirement uploads" sub="Submit clear, legible PDF or image scans for coordinator verification." action={<Badge tone={verifiedCount === docs.length ? 'emerald' : 'amber'}>{verifiedCount} of {docs.length} verified</Badge>}/>
    <div className="tabs"><button className={tab === 'pre' ? 'active' : ''} onClick={() => setTab('pre')} aria-pressed={tab === 'pre'}>Pre-Deployment Requirements <i>{preDocs.length}</i></button><button className={tab === 'post' ? 'active' : ''} onClick={() => setTab('post')} aria-pressed={tab === 'post'}>Post-OJT Deliverables <i>{postDocs.length}</i></button></div>
    <section className="panel requirements">
      <div className="requirement-head"><span>REQUIREMENT</span><span>UPLOADED FILE</span><span>STATUS</span><span>ACTION</span></div>
      {docs.map((doc,i) => <div className={`requirement-item ${doc.status === 'Rejected' ? 'is-rejected' : ''}`} key={doc.name}>
        <div className="requirement-row">
          <div className="requirement-name"><b>{i + 1}</b><span>{doc.name}</span></div>
          <div>{doc.file ? <button className="file-link" aria-label={`View uploaded file ${doc.file}`}><div>PDF</div><span><b>{doc.file}</b><small>Uploaded May {18 + i}, 2025</small></span></button> : <button className="dropzone" aria-label={`Choose a file for ${doc.name}`}><Icon name="upload"/><span>Choose file or drop here</span></button>}</div>
          <div><Badge tone={doc.status === 'Verified' ? 'emerald' : doc.status === 'Rejected' ? 'rose' : doc.status === 'Pending Review' ? 'amber' : 'slate'}>{doc.status === 'Verified' && <Icon name="check" size={13}/>} {doc.status === 'Rejected' ? 'Rejected — Action Required' : doc.status}</Badge></div>
          <div>{doc.status === 'Rejected' ? <button className="btn btn-small btn-primary" onClick={() => setReplacing(doc)}>Re-upload Clear File</button> : doc.file ? <button className="icon-button" aria-label={`View ${doc.name}`}><Icon name="eye"/></button> : <button className="btn btn-small btn-outline" aria-label={`Upload ${doc.name}`}>Upload</button>}</div>
        </div>
        {doc.status === 'Rejected' && <div className="rejection-callout"><div className="rejection-symbol"><Icon name="x" size={15}/></div><div><b>Coordinator Remarks</b><p>{doc.remarks}</p></div><button className="btn btn-small btn-primary" onClick={() => setReplacing(doc)}><Icon name="upload" size={14}/> Re-upload Clear File</button></div>}
      </div>)}
    </section>
    {replacing && <div className="modal-wrap"><div className="modal-backdrop" onClick={closeReplacement}/><div className="modal replacement-modal" role="dialog" aria-modal="true" aria-labelledby="replacement-title" ref={replacementDialogRef}>
      <button className="modal-x" onClick={closeReplacement} aria-label="Close dialog"><Icon name="x"/></button><div className="modal-icon"><Icon name="upload"/></div>
      <span className="eyebrow">REPLACE REJECTED FILE</span><h2 id="replacement-title">Upload a clearer document</h2><p>Replace <b>{replacing.name}</b>. The new file will return to the coordinator queue for review.</p>
      <label className={`replacement-drop ${replacementName ? 'has-file' : ''}`}><input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={e => setReplacementName(e.target.files?.[0]?.name || '')}/><Icon name={replacementName ? 'check' : 'upload'} size={25}/><b>{replacementName || 'Choose a PDF or image file'}</b><span>{replacementName ? 'Ready to submit as a replacement' : 'PDF, PNG, or JPG · Maximum 10 MB'}</span></label>
      <div className="modal-actions"><button className="btn btn-outline" onClick={closeReplacement}>Cancel</button><button className="btn btn-primary" disabled={!replacementName} onClick={submitReplacement}>Submit for Review</button></div>
    </div></div>}
  </>
}

function StudentPortal({ setRole, preDocs, setPreDocs, postDocs, setPostDocs, cocIssued }: { setRole: (r: Role) => void; preDocs: DocRecord[]; setPreDocs: (docs: DocRecord[]) => void; postDocs: DocRecord[]; setPostDocs: (docs: DocRecord[]) => void; cocIssued: boolean }) {
  const [active, setActive] = useState(2)
  return <Shell role="student" setRole={setRole} active={active} setActive={setActive}>
    {active === 0 && <CompanySelection/>}
    {active === 1 && <Documents cocIssued={cocIssued}/>}
    {active === 2 && <Requirements preDocs={preDocs} setPreDocs={setPreDocs} postDocs={postDocs} setPostDocs={setPostDocs}/>}
  </Shell>
}

function AdminDashboard({ go }: { go: (n:number)=>void }) {
  return <>
    <PageHeading eyebrow="BS PSYCHOLOGY DEPARTMENT" title="Coordinator overview" sub="Monitor placements, requirements, and deployment readiness across the department." action={<button className="btn btn-primary" onClick={() => go(1)}><Icon name="plus"/> Add partner HTE</button>}/>
    <div className="kpi-grid">
      <Kpi icon="users" tone="green" label="TOTAL BS PSYCH INTERNS" value="600" detail="+24 from last semester"/>
      <Kpi icon="shield" tone="blue" label="PLACED & VERIFIED" value="412 / 600" detail="68.7% deployment ready" progress={69}/>
      <Kpi icon="file" tone="amber" label="PENDING REVIEWS" value="48" detail="12 waiting over 48 hours"/>
      <Kpi icon="building" tone="slate" label="ACTIVE PARTNER HTES" value="34" detail="128 total slots available"/>
    </div>
    <div className="two-col admin-overview">
      <section className="panel"><div className="panel-head"><div><h2>Action center</h2><p>Items requiring coordinator attention</p></div></div>
        <div className="action-list">
          <button onClick={() => go(2)}><div className="feed-icon amber"><Icon name="file"/></div><div><b>48 requirements await review</b><span>12 have been pending for more than 48 hours</span></div><Badge tone="amber">Review queue</Badge><Icon name="chevron"/></button>
          <button onClick={() => go(1)}><div className="feed-icon rose"><Icon name="building"/></div><div><b>4 companies near full capacity</b><span>Fewer than 2 slots remain at each location</span></div><Badge tone="rose">Capacity alert</Badge><Icon name="chevron"/></button>
          <button onClick={() => go(4)}><div className="feed-icon emerald"><Icon name="users"/></div><div><b>18 interns ready for endorsement</b><span>All pre-deployment requirements verified</span></div><Badge tone="emerald">Ready</Badge><Icon name="chevron"/></button>
        </div>
      </section>
      <section className="panel"><div className="panel-head"><div><h2>Placement by field</h2><p>412 currently placed interns</p></div></div>
        {[['Clinical Support',146,35],['Human Resources',112,27],['Guidance & Counseling',94,23],['Industrial Psychology',60,15]].map(([x,n,p])=><div className="bar-stat" key={x}><div><span>{x}</span><b>{n}</b></div><div><i style={{width:`${p}%`}}/></div></div>)}
      </section>
    </div>
    <section className="panel"><div className="panel-head"><div><h2>Recent department activity</h2><p>Latest changes across intern records</p></div><button className="text-btn" onClick={() => go(6)} aria-label="View audit logs">View audit logs</button></div><ActivityTable compact/></section>
  </>
}

const companyRows = [
  ['Metro Dasmariñas Medical Center','Salitran II, Dasmariñas','Dr. E. Villanueva','Clinical Support','10','6','4','Active'],
  ['De La Salle University – Dasmariñas','Bagong Bayan, Dasmariñas','Ms. Ana P. Lopez','Guidance & Counseling','6','3','3','Active'],
  ['Cavite Provincial HR Office','Trece Martires City','Mr. Ramon S. Diaz','Human Resources','12','5','7','Active'],
  ['Unilever Philippines, Inc.','General Trias, Cavite','Ms. Karen Lim','Industrial Psychology','8','8','0','Full'],
  ['Wellness First Psychological Services','Imus City, Cavite','Dr. M. Garcia','Clinical Support','5','3','2','Active'],
]

function CompaniesAdmin() {
  const [modal,setModal]=useState(false)
  return <><PageHeading title="Companies & slot management" sub="Manage accredited HTEs, field assignments, and practicum capacity." action={<button className="btn btn-primary" onClick={()=>setModal(true)}><Icon name="plus"/> Add company</button>}/>
    <div className="filterbar"><div className="searchbox"><Icon name="search"/><input placeholder="Search partner HTE..." aria-label="Search partner HTE"/></div><select aria-label="Filter by field of work"><option>All fields of work</option></select><select aria-label="Filter by status"><option>All statuses</option></select></div>
    <section className="panel table-wrap"><table><thead><tr>{['Company / Address','Contact Person','Fields of Work','Quota','Occupied','Available','Status',''].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{companyRows.map(r=><tr key={r[0]}><td><b>{r[0]}</b><small>{r[1]}</small></td><td>{r[2]}</td><td><Badge tone="slate">{r[3]}</Badge></td><td>{r[4]}</td><td>{r[5]}</td><td><b className={r[6]==='0'?'red':'green-text'}>{r[6]}</b></td><td><Badge tone={r[7]==='Full'?'rose':'emerald'}>{r[7]}</Badge></td><td><button className="text-btn" onClick={()=>setModal(true)}>Edit quota</button></td></tr>)}</tbody></table></section>
    {modal&&<div className="modal-wrap"><div className="modal-backdrop" onClick={()=>setModal(false)}/><div className="modal"><button className="modal-x" onClick={()=>setModal(false)}><Icon name="x"/></button><span className="eyebrow">PARTNER MANAGEMENT</span><h2>Add partner company</h2><div className="modal-form"><label>Company name<input placeholder="Official registered name"/></label><label>Address<input placeholder="Complete office address"/></label><label>Contact person<input placeholder="Full name and position"/></label><label>Total slot quota<input type="number" placeholder="10"/></label></div><div className="modal-actions"><button className="btn btn-outline" onClick={()=>setModal(false)}>Cancel</button><button className="btn btn-primary" onClick={()=>setModal(false)}>Save company</button></div></div></div>}
  </>
}

const reviewRows = [
  ['Maria Clara Santos','2024-00142','Signed Letter of Intent','May 24, 2025 · 9:42 AM','Pending'],
  ['John Paulo Reyes','2024-00218','Medical Clearance','May 24, 2025 · 9:18 AM','Pending'],
  ['Alyssa Mae Bautista','2024-00089','Student Insurance Policy','May 24, 2025 · 8:51 AM','Pending'],
  ['Jerome D. Mendoza','2024-00310','Signed KLD MOA','May 23, 2025 · 4:36 PM','Verified'],
  ['Christine Joy Lim','2024-00176','Parent Consent Form','May 23, 2025 · 3:20 PM','Rejected'],
]

function VerificationQueue({ onReview, onReject }: { onReview: (document: string, decision: 'Verified' | 'Rejected', remarks?: string) => void; onReject: (document: string, remarks: string) => void }) {
  const [review,setReview]=useState<typeof reviewRows[number]|null>(null)
  const [remark,setRemark]=useState('')
  const closeReview = () => { setReview(null); setRemark('') }
  const reviewDialogRef = useDialog(closeReview)
  const quickRemarks = ['Upload clearer image / blurry scan', 'Incomplete or cut-off document', 'Missing required signature', 'Wrong document uploaded']
  const rejectDocument = () => {
    if (!review || !remark.trim()) return
    onReject(review[2], remark.trim())
    closeReview()
  }
  const approveDocument = () => {
    if (!review) return
    onReview(review[2], 'Verified')
    closeReview()
  }
  return <><PageHeading title="Requirement verification queue" sub="Review submitted scans and update each student's compliance record." action={<Badge tone="amber">48 pending reviews</Badge>}/>
    <div className="filterbar"><div className="searchbox"><Icon name="search"/><input placeholder="Search student or ID..." aria-label="Search student or ID"/></div><select aria-label="Filter by status"><option>Status: All</option><option>Pending</option><option>Verified</option><option>Rejected</option></select><select aria-label="Filter by document type"><option>All document types</option></select></div>
    <section className="panel table-wrap"><table><thead><tr>{['Student','Document Type','Submitted','Status','Action'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{reviewRows.map(r=><tr key={r[1]}><td><b>{r[0]}</b><small>{r[1]} · BS Psychology 4A</small></td><td>{r[2]}</td><td>{r[3]}</td><td><Badge tone={r[4]==='Verified'?'emerald':r[4]==='Rejected'?'rose':'amber'}>{r[4]}</Badge></td><td><button className="btn btn-small btn-outline" onClick={()=>{setReview(r);setRemark('')}} aria-label={`Review ${r[2]} for ${r[0]}`}><Icon name="eye"/> Review document</button></td></tr>)}</tbody></table></section>
    {review&&<div className="drawer-wrap"><div className="modal-backdrop" onClick={closeReview}/><div className="review-drawer" role="dialog" aria-modal="true" aria-labelledby="review-title" ref={reviewDialogRef}><div className="drawer-head"><div><span className="eyebrow">DOCUMENT REVIEW</span><h2 id="review-title">{review[2]}</h2></div><button onClick={closeReview} aria-label="Close document review"><Icon name="x"/></button></div><div className="review-body"><div className="scan-preview"><div className="fake-scan"><Crest/><h3>KOLEHIYO NG LUNGSOD NG DASMARIÑAS</h3><span>OFFICIAL STUDENT DOCUMENT</span><div/><div/><div className="short"/><p>Scanned document preview</p></div></div><div className="review-meta"><h3>Student details</h3><dl><div><dt>Student name</dt><dd>{review[0]}</dd></div><div><dt>Student number</dt><dd>{review[1]}</dd></div><div><dt>Program & section</dt><dd>BS Psychology 4A</dd></div><div><dt>Submitted</dt><dd>{review[3]}</dd></div></dl><div className="review-check"><Icon name="shield"/><p><b>Verification reminder</b><span>Confirm the document is complete, readable, and includes all required signatures.</span></p></div><button className="btn btn-success btn-full" onClick={approveDocument}><Icon name="check"/> Approve &amp; verify</button><div className="reject-section"><label htmlFor="rejection-remarks">Rejection remarks</label><p>Select a common issue or enter a specific instruction for the student.</p><div className="remark-chips">{quickRemarks.map(text=><button key={text} className={remark===text?'selected':''} onClick={()=>setRemark(text)}>{text}</button>)}</div><textarea id="rejection-remarks" rows={3} value={remark} onChange={e=>setRemark(e.target.value)} placeholder="Add or customize coordinator remarks..."/><button className="btn btn-danger btn-full" disabled={!remark.trim()} onClick={rejectDocument}>Reject Document & Notify Student</button></div></div></div></div></div>}
  </>
}

const interns = [
  ['Maria Clara Santos','maria.santos@kld.edu.ph','Metro Dasmariñas Medical Center','Clinical Support','6 / 8 Verified','0 / 400 hrs'],
  ['Jerome D. Mendoza','jerome.mendoza@kld.edu.ph','Metro Dasmariñas Medical Center','Clinical Support','8 / 8 Verified','126 / 400 hrs'],
  ['Alyssa Mae Bautista','alyssa.bautista@kld.edu.ph','Cavite Provincial HR Office','Human Resources','7 / 8 Verified','0 / 400 hrs'],
  ['John Paulo Reyes','john.reyes@kld.edu.ph','DLSU – Dasmariñas','Guidance & Counseling','8 / 8 Verified','310 / 400 hrs'],
  ['Christine Joy Lim','christine.lim@kld.edu.ph','Unilever Philippines, Inc.','Industrial Psychology','8 / 8 Verified','400 / 400 hrs'],
]

function Deployment() {
  return <><PageHeading title="Intern deployment tracker" sub="Monitor assigned placements, compliance, and practicum hour progress for all interns."/>
    <div className="filterbar"><div className="searchbox"><Icon name="search"/><input placeholder="Search intern name or email..." aria-label="Search intern name or email"/></div><select aria-label="Filter by HTE company"><option>All HTE companies</option></select><select aria-label="Filter by deployment status"><option>All deployment statuses</option></select></div>
    <section className="panel table-wrap"><table><thead><tr>{['Student','Assigned Company','Field of Work','Pre-Deployment','Practicum Hours','Status'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{interns.map(r=><tr key={r[1]}><td><b>{r[0]}</b><small>{r[1]}</small></td><td>{r[2]}</td><td><Badge tone="slate">{r[3]}</Badge></td><td><Badge tone={r[4].startsWith('8')?'emerald':'amber'}>{r[4]}</Badge></td><td><div className="hours-cell"><b>{r[5]}</b><div><i style={{width:`${parseInt(r[5])/4}%`}}/></div></div></td><td><Badge tone={r[5].startsWith('400')?'emerald':r[5].startsWith('0')?'slate':'blue'}>{r[5].startsWith('400')?'Completed':r[5].startsWith('0')?'Pre-deployment':'Deployed'}</Badge></td></tr>)}</tbody></table></section>
  </>
}

function BatchGenerator() {
  const [mode,setMode]=useState<'endorsement'|'coc'>('endorsement')
  return <><PageHeading title="Batch document generator" sub="Create formal endorsements and completion certificates from verified intern records."/>
    <div className="tabs"><button className={mode==='endorsement'?'active':''} onClick={()=>setMode('endorsement')}>Batch Letter of Endorsement</button><button className={mode==='coc'?'active':''} onClick={()=>setMode('coc')}>Certificate of Completion</button></div>
    <div className="generator-grid"><section className="panel generator-controls"><span className="eyebrow">{mode==='endorsement'?'ENDORSEMENT SETUP':'CERTIFICATE SETUP'}</span><h2>{mode==='endorsement'?'Select company & interns':'Select completed interns'}</h2><p>{mode==='endorsement'?'Only interns with all pre-deployment requirements verified are included.':'Interns must have 400 hours and all 3 post-OJT deliverables verified.'}</p>
      <label>{mode==='endorsement'?'Host Training Establishment':'Completion batch'}<select aria-label={mode==='endorsement'?'Host Training Establishment':'Completion batch'}><option>{mode==='endorsement'?'Metro Dasmariñas Medical Center':'May 2025 Completers'}</option></select></label>
      <div className="select-list">{(mode==='endorsement'?interns.slice(0,2):interns.slice(4)).map((r,i)=><label key={r[0]}><input type="checkbox" defaultChecked aria-label={`Include ${r[0]}`}/><div className="avatar small">{r[0].split(' ').map(x=>x[0]).slice(0,2).join('')}</div><span><b>{r[0]}</b><small>{mode==='endorsement'?'All 8 requirements verified':'400 hours · 3/3 deliverables'}</small></span><Badge tone="emerald">Eligible</Badge></label>)}</div>
      <button className="btn btn-primary btn-full"><Icon name="file"/> Generate {mode==='endorsement'?'Consolidated Batch Endorsement PDF':'Certificate of Completion PDF'}</button>
    </section><section className="panel preview-panel"><div className="panel-head"><div><h2>Live document preview</h2><p>Generated from verified records</p></div><button className="icon-button" aria-label="Download generated document"><Icon name="download"/></button></div><div className="paper formal"><div className="letterhead"><Crest/><div><b>KOLEHIYO NG LUNGSOD NG DASMARIÑAS</b><span>OFFICE OF STUDENT INDUSTRY RELATIONS</span><small>City of Dasmariñas, Province of Cavite</small></div></div><div className="gold-rule"/><h3>{mode==='endorsement'?'LETTER OF ENDORSEMENT':'CERTIFICATE OF COMPLETION'}</h3><p>This is to formally {mode==='endorsement'?'endorse the following Bachelor of Science in Psychology students for their 400-hour practicum at Metro Dasmariñas Medical Center:':'certify that the student named below has satisfactorily completed the prescribed 400-hour practicum program:'}</p><div className="formal-name">{mode==='endorsement'?'1. Maria Clara Santos\n2. Jerome D. Mendoza':'CHRISTINE JOY LIM'}</div><p>Issued this 24th day of May 2025 at Kolehiyo ng Lungsod ng Dasmariñas.</p><div className="signature"><i/><b>MARK JOVEN S. DUMAS</b><span>Student Industry Relations Coordinator</span></div></div></section></div>
  </>
}

const cocEligibleInterns: CertificateStudent[] = [
  currentStudent,
  { name: 'Christine Joy Lim', id: '2024-00176', company: 'Unilever Philippines, Inc.', field: 'Industrial Psychology', completed: 'May 18, 2025' },
  { name: 'Jerome D. Mendoza', id: '2024-00310', company: 'Metro Dasmariñas Medical Center', field: 'Clinical Support', completed: 'May 22, 2025' },
]

function CertificateGenerator({ issuedCocs, issueCocs }: { issuedCocs: Set<string>; issueCocs: (names: string[]) => void }) {
  const [showIssued, setShowIssued] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set([currentStudent.name]))
  const [preview, setPreview] = useState<CertificateStudent | null>(null)
  const rows = cocEligibleInterns.filter(student => showIssued ? issuedCocs.has(student.name) : !issuedCocs.has(student.name))
  const toggleStudent = (name: string) => {
    const next = new Set(selected)
    if (next.has(name)) next.delete(name); else next.add(name)
    setSelected(next)
  }
  const batchIssue = () => {
    const names = rows.filter(student => selected.has(student.name)).map(student => student.name)
    if (names.length) {
      issueCocs(names)
      setPreview(rows.find(student => student.name === names[0]) || null)
    }
  }
  return <>
    <PageHeading title="Certificate of Completion" sub="Issue official COCs only to interns with all required Post-OJT deliverables verified." action={<button className="btn btn-primary" disabled={!rows.some(student => selected.has(student.name)) || showIssued} onClick={batchIssue}><Icon name="file"/> Generate Selected COCs (PDF)</button>}/>
    <div className="coc-summary">
      <div><div className="coc-summary-icon"><Icon name="shield"/></div><span><b>Eligible Interns for COC Issuance</b><small>DTR, Narrative Report, and Supervisor Evaluation have all been verified</small></span></div>
      <label className="issued-toggle"><span>View Issued COCs</span><button className={`toggle ${showIssued ? 'on' : ''}`} onClick={() => setShowIssued(!showIssued)}><i/></button></label>
    </div>
    <section className="panel table-wrap coc-table"><table><thead><tr><th><input type="checkbox" aria-label="Select all eligible interns" checked={rows.length > 0 && rows.every(student => selected.has(student.name))} onChange={e => setSelected(e.target.checked ? new Set(rows.map(student => student.name)) : new Set())}/></th>{['Student','Assigned HTE Company','Completion Record','Post-OJT Verification','COC Status','Action'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>
      {rows.map(student => <tr key={student.id}><td><input type="checkbox" aria-label={`Select ${student.name}`} checked={selected.has(student.name)} onChange={() => toggleStudent(student.name)}/></td><td><b>{student.name}</b><small>{student.id} · BS Psychology</small></td><td><b>{student.company}</b><small>{student.field}</small></td><td><b>400 / 400 hours</b><small>Completed {student.completed}</small></td><td><Badge tone="emerald"><Icon name="check" size={12}/> All 3 Post-OJT Deliverables Verified — Ready for COC</Badge></td><td><Badge tone={issuedCocs.has(student.name) ? 'emerald' : 'amber'}>{issuedCocs.has(student.name) ? 'COC Issued' : 'Ready to Issue'}</Badge></td><td><button className="btn btn-small btn-outline" onClick={() => setPreview(student)}><Icon name="eye"/> {issuedCocs.has(student.name) ? 'Preview COC' : 'Generate & Preview COC'}</button></td></tr>)}
      {!rows.length && <tr><td colSpan={7}><div className="empty-state"><Icon name="file" size={28}/><b>{showIssued ? 'No COCs have been issued yet' : 'All eligible certificates have been issued'}</b><span>Use the filter above to switch certificate records.</span></div></td></tr>}
    </tbody></table></section>
    <div className="compliance-note"><Icon name="shield"/><div><b>Controlled certificate issuance</b><span>Each confirmed certificate creates a COC_ISSUED entry in the immutable audit trail and unlocks the student copy.</span></div><Badge tone="emerald">Verified records only</Badge></div>
    {preview && <CertificateModal student={preview} issued={issuedCocs.has(preview.name)} onClose={() => setPreview(null)} onIssue={() => { issueCocs([preview.name]); setPreview(null) }}/>}
  </>
}

function ActivityTable({compact=false,cocIssued=false}:{compact?:boolean;cocIssued?:boolean}) {
  const rows=[['May 24, 2025 · 10:12','Coordinator · m.dumas@kld.edu.ph','DOC_VERIFIED','Maria Santos / Medical Clearance','10.10.4.21'],['May 24, 2025 · 09:44','Student · maria.santos@kld.edu.ph','DOC_UPLOADED','Signed Letter of Intent','10.10.8.42'],['May 24, 2025 · 08:30','Coordinator · m.dumas@kld.edu.ph','BATCH_ENDORSEMENT_GENERATED','Metro DMC / Batch 06','10.10.4.21'],['May 23, 2025 · 16:50','Student · jerome.mendoza@kld.edu.ph','SLOT_RESERVED','Metro DMC / Slot 06','10.10.9.16'],['May 23, 2025 · 15:22','Coordinator · m.dumas@kld.edu.ph','COC_ISSUED','Christine Joy Lim','10.10.4.21']]
  const visibleRows = cocIssued ? [['May 24, 2025 · 11:06','Coordinator · m.dumas@kld.edu.ph','COC_ISSUED','Maria Clara Santos / COC-2025-0142','10.10.4.21'],...rows] : rows
  return <div className="table-wrap"><table><thead><tr>{['Timestamp','User Role & Email','Action Type','Target Record',...(compact?[]:['IP Address','State Details'])].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{visibleRows.slice(0,compact?3:6).map((r,i)=><tr key={i}><td>{r[0]}</td><td>{r[1]}</td><td><code>{r[2]}</code></td><td>{r[3]}</td>{!compact&&<><td>{r[4]}</td><td><button className="text-btn">View before / after</button></td></>}</tr>)}</tbody></table></div>
}

function AuditLogs({ cocIssued }: { cocIssued: boolean }) {
  return <><PageHeading title="Audit logs & reports" sub="Read-only activity trail maintained for RA 10173 and ISO 15489-1 compliance." action={<button className="btn btn-outline"><Icon name="download"/> Export audit report</button>}/>
    <div className="compliance-note"><Icon name="shield"/><div><b>Compliance record integrity enabled</b><span>Activity records are immutable and retained according to institutional policy.</span></div><Badge tone="emerald">RA 10173 · ISO 15489-1</Badge></div>
    <div className="filterbar"><div className="searchbox"><Icon name="search"/><input placeholder="Search user, action, or record..." aria-label="Search audit log"/></div><select aria-label="Filter by action type"><option>All action types</option></select><input type="date" aria-label="Filter from date"/></div>
    <section className="panel"><ActivityTable cocIssued={cocIssued}/></section>
  </>
}

function AdminPortal({setRole,onReview,onReject,issuedCocs,issueCocs}:{setRole:(r:Role)=>void;onReview:(document:string,decision:'Verified'|'Rejected',remarks?:string)=>void;onReject:(document:string,remarks:string)=>void;issuedCocs:Set<string>;issueCocs:(names:string[])=>void}) {
  const [active,setActive]=useState(0)
  return <Shell role="admin" setRole={setRole} active={active} setActive={setActive}>
    {active===0&&<AdminDashboard go={setActive}/>}
    {active===1&&<CompaniesAdmin/>}
    {active===2&&<VerificationQueue onReview={onReview} onReject={onReject}/>}
    {active===3&&<Deployment/>}
    {active===4&&<BatchGenerator/>}
    {active===5&&<CertificateGenerator issuedCocs={issuedCocs} issueCocs={issueCocs}/>}
    {active===6&&<AuditLogs cocIssued={issuedCocs.has(currentStudent.name)}/>}
  </Shell>
}

export default function App() {
  const [role,setRole]=useState<Role>('login')
  const [preDocs,setPreDocs]=useState<DocRecord[]>(initialPreDocs)
  const [postDocs,setPostDocs]=useState<DocRecord[]>(initialPostDocs)
  const [issuedCocs,setIssuedCocs]=useState<Set<string>>(new Set())
  const applyReview = (document: string, decision: 'Verified' | 'Rejected', remarks?: string) => {
    const aliases: Record<string,string> = {
      'Signed Letter of Intent': 'Signed Letter of Intent (LOI)',
      'Medical Clearance': 'Medical Clearance / Health Certificate',
      'Student Insurance Policy': 'Student Insurance Policy / Official Receipt',
      'Signed KLD MOA': 'Signed KLD Memorandum of Agreement (MOA)',
      'Parent Consent Form': "Parent's / Guardian's Consent Form (Signed)",
    }
    const target = aliases[document] || document
    setPreDocs(docs => docs.map(doc => doc.name === target
      ? { ...doc, status: decision, remarks: decision === 'Rejected' ? remarks : undefined }
      : doc))
  }
  const rejectStudentDocument = (document: string, remarks: string) => applyReview(document, 'Rejected', remarks)
  const issueCocs = (names: string[]) => setIssuedCocs(current => new Set([...current, ...names]))
  return role==='login'
    ? <Login setRole={setRole}/>
    : role==='student'
      ? <StudentPortal setRole={setRole} preDocs={preDocs} setPreDocs={setPreDocs} postDocs={postDocs} setPostDocs={setPostDocs} cocIssued={issuedCocs.has(currentStudent.name)}/>
      : <AdminPortal setRole={setRole} onReview={applyReview} onReject={rejectStudentDocument} issuedCocs={issuedCocs} issueCocs={issueCocs}/>
}
