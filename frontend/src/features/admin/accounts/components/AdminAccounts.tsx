import { useRef, useState, type FormEvent } from 'react'
import { reportError } from '../../../../shared/api/errors'
import { useApiQuery } from '../../../../shared/hooks/useApiQuery'
import type { Page, SessionGuard } from '../../../../shared/types/api'
import { AccountAccessReview } from './AccountAccessReview'
import { Icon } from '../../../../shared/ui/Icon'
import { Pagination } from '../../../../shared/ui/Pagination'
import { updateAccountAccess } from '../api/accounts-api'
import type { Account } from '../types'
import '../styles/accounts.css'

export function AdminAccounts({ accountId, onSessionExpired }: SessionGuard & { accountId: string }) {
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [target, setTarget] = useState<Account | null>(null)
  const [changeRole, setChangeRole] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const searchForm = useRef<HTMLFormElement>(null)
  const confirmation = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement | null>(null)
  const users = useApiQuery<Page<Account>>(
    `admin/users?${new URLSearchParams({ email: query, page: String(page) })}`, onSessionExpired)

  function clearSearch() { searchForm.current?.reset(); setQuery(''); setPage(0); setTarget(null); setError(''); setNotice('') }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const email = String(new FormData(event.currentTarget).get('email') ?? '').trim()
    if (query === email && page === 0) users.reload()
    setQuery(email); setPage(0); setTarget(null); setError(''); setNotice('')
  }

  function select(account: Account, role: boolean, button: HTMLButtonElement) {
    trigger.current = button
    setChangeRole(role); setTarget(account); setError(''); setNotice('')
    requestAnimationFrame(() => confirmation.current?.focus())
  }

  function cancel() { setTarget(null); setError(''); requestAnimationFrame(() => trigger.current?.focus()) }

  async function change() {
    if (!target || busy) return
    setBusy(true); setError(''); setNotice('')
    const status = target.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE'
    try {
      await updateAccountAccess(target.id, changeRole ? { role: target.role === 'ADMIN' ? 'LEARNER' : 'ADMIN' } : { status })
      setNotice(changeRole ? 'Đã đổi quyền và thu hồi phiên.' : status === 'LOCKED' ? 'Đã khóa tài khoản và thu hồi phiên.' : 'Đã mở tài khoản. Người dùng có thể đăng nhập lại.')
      setTarget(null); users.reload()
      requestAnimationFrame(() => searchForm.current?.querySelector('input')?.focus())
    } catch (failure) { setError(reportError(failure, onSessionExpired)) }
    finally { setBusy(false) }
  }

  return <section className="admin-panel admin-accounts-panel" aria-label="Danh sách tài khoản">
    <form ref={searchForm} className="admin-account-search" onSubmit={search}>
      <div className="form-field"><label htmlFor="admin-email-query">Email hoặc một phần email</label>
        <div className="admin-account-search-input"><Icon name="search" size={20} /><input type="search" id="admin-email-query" name="email" maxLength={254} placeholder="Nhập email để tìm tài khoản…" disabled={busy} /></div></div>
      <button className="primary" disabled={busy}><Icon name="search" size={20} />Tìm tài khoản</button>
      {query ? <button type="button" disabled={busy} onClick={clearSearch}>Xóa tìm kiếm</button> : null}
    </form>
    {notice ? <p className="admin-success" role="status">{notice}</p> : null}
    {target ? <AccountAccessReview account={target} changeRole={changeRole} busy={busy} error={error}
      panelRef={confirmation} onConfirm={() => void change()} onCancel={cancel} /> : null}
    {users.error ? <div><p role="alert">{users.error}</p><button onClick={users.reload}>Tải lại tài khoản</button></div>
      : !users.data ? <p className="loading-state" role="status">Đang tải tài khoản…</p> : <>
        <div className="admin-panel-heading"><div><h2>Danh sách tài khoản</h2><p role="status">{users.data.total.toLocaleString('vi-VN')} kết quả{query ? ` cho “${query}”` : ''}</p></div><button type="button" className="admin-account-icon-action" title="Tải lại danh sách" aria-label="Tải lại danh sách" disabled={busy || target !== null} onClick={users.reload}><Icon name="history" size={20} /></button></div>
        {!users.data.items.length ? <div className="admin-account-empty"><Icon name="search" size={32} /><h3>{query ? 'Không tìm thấy tài khoản phù hợp' : 'Chưa có tài khoản trong trang này'}</h3><p>{query ? 'Thử một phần email khác hoặc xóa tìm kiếm để xem danh sách.' : 'Tải lại danh sách để kiểm tra dữ liệu mới nhất.'}</p>{query ? <button onClick={clearSearch}>Xóa tìm kiếm</button> : <button onClick={users.reload}>Tải lại tài khoản</button>}</div> :
          <table className="admin-accounts-table">
            <caption className="sr-only">Tài khoản và quyền truy cập</caption>
            <thead><tr><th scope="col">Tài khoản</th><th scope="col">Vai trò</th><th scope="col">Trạng thái</th><th scope="col">Thao tác</th></tr></thead>
            <tbody>{users.data.items.map(account => <tr key={account.id} className={target?.id === account.id ? 'admin-account-selected' : undefined}>
              <th scope="row"><div className="admin-account-person"><span className={`admin-account-avatar ${account.role === 'ADMIN' ? 'is-admin' : ''}`} aria-hidden="true">{account.email.slice(0, 1).toUpperCase()}</span><div><strong>{account.email}</strong><span className="admin-account-id">ID {account.id}{account.id === accountId ? <span className="admin-account-you">Bạn</span> : null}</span></div></div></th>
              <td data-label="Vai trò"><span className={`admin-account-role ${account.role === 'ADMIN' ? 'is-admin' : ''}`}><Icon name={account.role === 'ADMIN' ? 'shield' : 'profile'} size={20} />{account.role === 'ADMIN' ? 'Quản trị viên' : 'Người học'}</span></td>
              <td data-label="Trạng thái"><span className={`status-badge ${account.status === 'ACTIVE' ? 'status-success' : 'status-danger'}`}>{account.status === 'ACTIVE' ? 'Đang hoạt động' : 'Đang khóa'}</span></td>
              <td>{account.id === accountId ? <span className="admin-own-account" title="Tài khoản của bạn"><Icon name="shield" size={20} /><span className="sr-only">Tài khoản của bạn</span></span> : <div className="admin-row-actions">
                <button className={`admin-account-icon-action ${account.status === 'ACTIVE' ? 'is-lock' : 'is-unlock'}`} title={account.status === 'ACTIVE' ? 'Khóa tài khoản' : 'Mở khóa tài khoản'} disabled={busy || target !== null} onClick={event => select(account, false, event.currentTarget)}>
                  <Icon name={account.status === 'ACTIVE' ? 'lock' : 'unlock'} size={20} /><span className="sr-only">{account.status === 'ACTIVE' ? 'Khóa' : 'Mở khóa'} {account.email}</span>
                </button><button className="admin-account-icon-action" title="Đổi quyền" disabled={busy || target !== null} onClick={event => select(account, true, event.currentTarget)}>
                  <Icon name="shield" size={20} /><span className="sr-only">Đổi quyền {account.email}</span>
                </button></div>}</td>
            </tr>)}</tbody>
          </table>}
        <Pagination {...users.data} onPage={next => { setPage(next); setTarget(null) }} disabled={busy || target !== null} />
      </>}
  </section>
}
