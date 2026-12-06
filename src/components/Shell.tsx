import { useState, type ReactNode } from 'react'
import { ADMIN_NAV, STUDENT_NAV } from '../data/mockData'
import type { PortalRole, Role } from '../types'
import { Badge, Crest, Icon } from './primitives'
import { RoleSwitcher } from './RoleSwitcher'

const WORKSPACE_COPY: Record<PortalRole, {
  navLabel: string
  navAriaLabel: string
  crumbLabel: string
  avatarInitials: string
  profileName: string
  profileDetail: string
}> = {
  student: {
    navLabel: 'STUDENT WORKSPACE',
    navAriaLabel: 'Student workspace',
    crumbLabel: 'STUDENT DESK',
    avatarInitials: 'MS',
    profileName: 'Maria Clara Santos',
    profileDetail: '2024-00142',
  },
  admin: {
    navLabel: 'COORDINATOR WORKSPACE',
    navAriaLabel: 'Coordinator workspace',
    crumbLabel: 'COORDINATOR DESK',
    avatarInitials: 'MD',
    profileName: 'Mark Joven S. Dumas',
    profileDetail: 'OJT Coordinator',
  },
}

const NOTIFICATIONS = [
  { tone: 'rose', title: 'Document action required', body: 'Your insurance policy scan was rejected. Review the coordinator remarks.', age: '12 minutes ago' },
  { tone: 'green', title: 'Medical clearance verified', body: 'Your submission was approved by the coordinator.', age: 'Yesterday' },
  { tone: 'amber', title: 'LOI is under review', body: 'Your document was added to the verification queue.', age: '2 days ago' },
]

/**
 * Application chrome shared by both portals: navigation rail (a horizontal rail
 * at >=801px, an off-canvas drawer below), breadcrumb, notification menu and
 * role switcher. Page bodies are passed as children.
 */
export function Shell({ role, onChangeRole, activePage, onChangePage, children }: {
  role: PortalRole
  onChangeRole: (role: Role) => void
  activePage: number
  onChangePage: (page: number) => void
  children: ReactNode
}) {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)

  const navItems = role === 'student' ? STUDENT_NAV : ADMIN_NAV
  const copy = WORKSPACE_COPY[role]
  const activeItem = navItems[activePage]

  const goToPage = (page: number) => {
    onChangePage(page)
    setDrawerOpen(false)
  }

  return <div className="app-shell bg-[#f3f0e8] selection:bg-amber-200">
    <aside className={drawerOpen ? 'sidebar open' : 'sidebar'}>
      <div className="sidebar-brand">
        <Crest/>
        <div><b>KLD</b><span>Practicum Desk</span></div>
        <button className="mobile-close" onClick={() => setDrawerOpen(false)} aria-label="Close navigation"><Icon name="x"/></button>
      </div>
      <div className="nav-label">{copy.navLabel}</div>
      <nav aria-label={copy.navAriaLabel}>
        {navItems.map((item, index) =>
          <button
            key={item.label}
            className={activePage === index ? 'active' : ''}
            onClick={() => goToPage(index)}
            aria-current={activePage === index ? 'page' : undefined}
          >
            <Icon name={item.icon}/>
            <span className="nav-text">
              <span className="nav-label-text">{item.label}</span>
              {item.count !== undefined && <i>{item.count}</i>}
            </span>
          </button>,
        )}
      </nav>
      <div className="sidebar-help"><Icon name="shield"/><div><b>Need assistance?</b><span>Contact Student Industry Relations</span></div></div>
      <div className="sidebar-profile">
        <div className="avatar">{copy.avatarInitials}</div>
        <div><b>{copy.profileName}</b><span>{copy.profileDetail}</span></div>
        <Icon name="chevron" size={15}/>
      </div>
    </aside>

    {drawerOpen && <div className="backdrop" onClick={() => setDrawerOpen(false)}/>}

    <main className="main">
      <header className="topbar">
        <button className="mobile-menu" onClick={() => setDrawerOpen(true)} aria-label="Open navigation" aria-expanded={drawerOpen}><Icon name="menu"/></button>
        <div className="crumb"><span>{copy.crumbLabel}</span><i/><b>{activeItem.label}</b></div>
        <div className="header-right">
          {role === 'student' && <div className="placement-pill"><Icon name="building" size={14}/><span>Placed: <b>Metro Dasmariñas Medical Center</b></span><i/>400 Hrs</div>}
          <div className="notification-wrap">
            <button className="bell" onClick={() => setNotificationsOpen(!notificationsOpen)} aria-label="Open notifications"><Icon name="bell"/><i/></button>
            {notificationsOpen && <div className="notification-menu">
              <div className="notification-menu-head"><b>Notifications</b><Badge tone="rose">2 new</Badge></div>
              {NOTIFICATIONS.map((notification, index) =>
                <button
                  key={notification.title}
                  onClick={index === 0
                    ? () => { onChangePage(2); setNotificationsOpen(false) }
                    : undefined}
                >
                  <span className={`notification-dot ${notification.tone}`}/>
                  <div><b>{notification.title}</b><p>{notification.body}</p><small>{notification.age}</small></div>
                </button>,
              )}
            </div>}
          </div>
          <RoleSwitcher role={role} onChangeRole={onChangeRole}/>
        </div>
      </header>
      <div className="content">{children}</div>
    </main>
  </div>
}
