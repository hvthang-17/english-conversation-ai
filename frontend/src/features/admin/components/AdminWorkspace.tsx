import { useRef, useState } from 'react'
import type { SessionGuard } from '../../../shared/types/api'
import { Brand } from '../../../shared/ui/Brand'
import { Icon } from '../../../shared/ui/Icon'
import { PageHeading } from '../../../shared/ui/PageHeading'
import { AdminAccounts } from '../accounts/components/AdminAccounts'
import { AdminActivity } from '../activity/components/AdminActivity'
import { MaterialAdmin } from '../materials/components/MaterialAdmin'
import { AdminOverview } from '../overview/components/AdminOverview'
import { AdminTickets } from '../support/components/AdminTickets'
import { AdminAnnouncements } from '../announcements/components/AdminAnnouncements'
import { ProgressInbox } from '../../statistics/components/ProgressDashboard'
import { CatalogAdmin } from '../scenarios/components/CatalogAdmin'
import { AdminNavigation } from './AdminNavigation'
import { sections, type AdminSection } from '../model/navigation'
import '../styles/admin.css'
import '../styles/operations.css'

export function AdminWorkspace({ accountId, email, pending, actionError, onLogout, onSessionExpired }: SessionGuard & {
  accountId: string; email: string; pending: boolean; actionError: string; onLogout: () => void
}) {
  const [section, setSection] = useState<AdminSection>('overview')
  const [menuOpen, setMenuOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [days, setDays] = useState(7)
  const menuButton = useRef<HTMLButtonElement>(null)
  const main = useRef<HTMLElement>(null)

  function navigate(next: AdminSection) {
    setSection(next)
    setMenuOpen(false)
    main.current?.focus({ preventScroll: true })
    main.current?.scrollTo({ top: 0 })
    window.scrollTo({ top: 0 })
  }

  return <div className={`admin-shell${collapsed ? ' admin-shell-collapsed' : ''}`}
    onKeyDown={event => {
      if (event.key === 'Escape' && menuOpen) { setMenuOpen(false); menuButton.current?.focus() }
    }}>
    <a className="skip-link" href="#admin-main" onClick={event => { event.preventDefault(); main.current?.focus() }}>Đến nội dung quản trị</a>
    <header className="admin-header">
      <Brand href="#/admin" />
      <div className="admin-header-actions">
        <span className="admin-identity"><strong>Quản trị viên</strong><span>{email}</span></span>
        <button type="button" className="button-quiet" disabled={pending} onClick={onLogout}>
          <Icon name="logout" /><span>{pending ? 'Đang đăng xuất…' : 'Đăng xuất'}</span>
        </button>
        <button ref={menuButton} type="button" className="admin-menu-toggle" aria-expanded={menuOpen}
          aria-controls="admin-navigation" onClick={() => setMenuOpen(open => !open)}>
          <Icon name={menuOpen ? 'close' : 'menu'} /> Menu
        </button>
      </div>
    </header>
    <aside className={`admin-sidebar${menuOpen ? ' admin-sidebar-open' : ''}`} id="admin-navigation">
      <AdminNavigation section={section} collapsed={collapsed} onNavigate={navigate} onToggleCollapsed={() => setCollapsed(value => !value)} />
    </aside>
    <main ref={main} id="admin-main" tabIndex={-1} aria-labelledby="admin-title" className="admin-workspace">
      <PageHeading id="admin-title" title={sections[section].title} description={sections[section].description} />
      {actionError ? <p role="alert">{actionError}</p> : null}
      {section === 'overview' || section === 'audit' || section === 'ai' ? <div className="admin-operation-form">
        <label className="form-field">Kỳ thống kê<select value={days} onChange={event => setDays(Number(event.target.value))}>
          <option value={1}>24 giờ qua</option><option value={7}>7 ngày qua</option>
          <option value={30}>30 ngày qua</option><option value={90}>90 ngày qua</option>
        </select></label>
      </div> : null}
      {section === 'overview' ? <AdminOverview days={days} onSessionExpired={onSessionExpired} onNavigate={navigate} /> : null}
      {section === 'users' ? <AdminAccounts accountId={accountId} onSessionExpired={onSessionExpired} /> : null}
      {section === 'topics' ? <MaterialAdmin topicsOnly onSessionExpired={onSessionExpired} /> : null}
      {section === 'materials' ? <MaterialAdmin onSessionExpired={onSessionExpired} /> : null}
      {section === 'scenarios' ? <CatalogAdmin onSessionExpired={onSessionExpired} /> : null}
      {section === 'audit' || section === 'ai'
        ? <AdminActivity key={section + days} days={days} audit={section === 'audit'} onSessionExpired={onSessionExpired} /> : null}
      {section === 'tickets' ? <AdminTickets accountId={accountId} onSessionExpired={onSessionExpired} /> : null}
      {section === 'announcements' ? <AdminAnnouncements onSessionExpired={onSessionExpired} /> : null}
      {section === 'notifications' ? <ProgressInbox onSessionExpired={onSessionExpired} /> : null}
    </main>
  </div>
}
