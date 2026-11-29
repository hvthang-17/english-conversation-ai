import { useRef, useState, type FormEvent } from 'react'
import { mutateJson } from '../../../../shared/api/client'
import { reportError } from '../../../../shared/api/errors'
import { useApiQuery } from '../../../../shared/hooks/useApiQuery'
import type { Page, SessionGuard } from '../../../../shared/types/api'
import { Icon } from '../../../../shared/ui/Icon'
import '../styles/support.css'
import { Pagination } from '../../../../shared/ui/Pagination'

const path = 'admin/support/tickets'
const statuses = { OPEN: 'Đã gửi', IN_REVIEW: 'Đang xử lý', RESOLVED: 'Đã giải quyết', CLOSED: 'Đã đóng' }
const kinds: Record<string, string> = { TECHNICAL: 'Báo lỗi kỹ thuật', FEEDBACK: 'Góp ý', CONTENT_REPORT: 'Báo cáo nội dung' }
type Status = keyof typeof statuses
const statusClass = (status: Status) => status === 'RESOLVED' ? 'status-success' : status === 'OPEN' ? 'status-warning' : status === 'CLOSED' ? 'support-closed' : ''
type AdminTicket = { ticket: { id: string; title: string; kind: string; status: Status; excerpt: string | null; sourceRemoved: boolean }; assignedAdminId: string | null }
type Assignee = { id: string; email: string }
type Message = { id: string; authorRole: string; body: string; createdAt: string }

export function AdminTickets({ accountId, onSessionExpired }: SessionGuard & { accountId: string }) {
  const [page, setPage] = useState(0)
  const [status, setStatus] = useState('')
  const [selected, setSelected] = useState('')
  const queue = useApiQuery<Page<AdminTicket>>(`${path}?page=${page}${status ? '&status=' + status : ''}`, onSessionExpired)
  if (selected) return <TicketEditor id={selected} accountId={accountId} onSessionExpired={onSessionExpired}
    onBack={() => { setSelected(''); queue.reload() }} />
  return <section className="admin-panel support-admin" aria-labelledby="support-queue-title">
    <div className="admin-panel-heading"><div><h2 id="support-queue-title">Hàng đợi hỗ trợ</h2><p role="status">{queue.data ? `${queue.data.total.toLocaleString('vi-VN')} yêu cầu${status ? ' phù hợp' : ''}` : 'Theo dõi và phân công các yêu cầu cần xử lý'}</p></div><button className="support-icon" type="button" aria-label="Tải lại hàng đợi" title="Tải lại hàng đợi" onClick={queue.reload}><Icon name="history" size={20} /></button></div>
    <div className="support-toolbar"><Icon name="support" size={24} /><label>Trạng thái<select value={status} onChange={event => { setStatus(event.target.value); setPage(0) }}>
      <option value="">Tất cả</option>{Object.entries(statuses).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
    </select></label></div>
    {queue.error ? <div role="alert"><p>{queue.error}</p><button type="button" onClick={queue.reload}>Thử tải lại</button></div> : !queue.data ? <p role="status">Đang tải phiếu…</p> :
      queue.data.items.length === 0 ? <div className="support-empty"><Icon name="support" size={32} /><h3>Không có yêu cầu phù hợp</h3><p>{status ? 'Chọn trạng thái khác để xem các yêu cầu còn lại.' : 'Các yêu cầu mới sẽ xuất hiện tại đây.'}</p>{status && <button type="button" onClick={() => { setStatus(''); setPage(0) }}>Xem tất cả yêu cầu</button>}</div> :
      <table className="support-table"><caption className="sr-only">Yêu cầu hỗ trợ và người phụ trách</caption><thead><tr><th scope="col">Yêu cầu</th><th scope="col">Phụ trách</th><th scope="col">Trạng thái</th><th scope="col"><span className="sr-only">Thao tác</span></th></tr></thead><tbody>
        {queue.data.items.map(({ ticket, assignedAdminId }) => <tr key={ticket.id}>
          <th scope="row"><button className="support-title" type="button" onClick={() => setSelected(ticket.id)}>{ticket.title}</button><small>#{ticket.id} · {kinds[ticket.kind] ?? ticket.kind}</small></th>
          <td data-label="Phụ trách"><span className={`support-assignee ${assignedAdminId === accountId ? 'is-mine' : ''}`}><Icon name="profile" size={20} />{assignedAdminId ? assignedAdminId === accountId ? 'Bạn phụ trách' : 'Đã phân công' : 'Chưa phân công'}</span></td>
          <td data-label="Trạng thái"><span className={`status-badge ${statusClass(ticket.status)}`}>{statuses[ticket.status]}</span></td>
          <td><button className="support-icon" type="button" title="Mở yêu cầu" aria-label={`Mở yêu cầu: ${ticket.title}`} onClick={() => setSelected(ticket.id)}><Icon name="chevron" size={20} /></button></td>
        </tr>)}</tbody></table>}
    {queue.data && <Pagination page={page} size={queue.data.size} total={queue.data.total} onPage={setPage} />}
  </section>
}

function TicketEditor({ id, accountId, onBack, onSessionExpired }: SessionGuard & { id: string; accountId: string; onBack: () => void }) {
  const [page, setPage] = useState(0)
  const [assignee, setAssignee] = useState('')
  const [reply, setReply] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const retry = useRef<{ body: string; clientRequestId: string } | null>(null)
  const detail = useApiQuery<AdminTicket>(`${path}/${id}`, onSessionExpired)
  const messages = useApiQuery<Page<Message>>(`${path}/${id}/messages?page=${page}`, onSessionExpired)
  const admins = useApiQuery<Assignee[]>(path + '/assignees', onSessionExpired)
  const ticket = detail.data?.ticket
  const current = detail.data?.assignedAdminId ?? null
  const canWrite = current === accountId && ticket?.status !== 'CLOSED'
  const next = ticket ? (Object.keys(statuses) as Status[])[Object.keys(statuses).indexOf(ticket.status) + 1] : undefined

  async function run(action: () => Promise<void>) {
    if (pending) return
    setPending(true); setError('')
    try { await action() }
    catch (failure) { setError(reportError(failure, onSessionExpired)) }
    finally { detail.reload(); setPending(false) }
  }

  function assign(adminId?: string) {
    void run(async () => {
      await mutateJson(`${path}/${id}/assignment`, { adminId, expectedAdminId: current }, 'PATCH')
      setAssignee('')
    })
  }

  function send(event: FormEvent) {
    event.preventDefault()
    const body = reply.trim()
    if (!body) return
    if (retry.current?.body !== body) retry.current = { body, clientRequestId: crypto.randomUUID() }
    void run(async () => {
      await mutateJson(`${path}/${id}/messages`, retry.current)
      retry.current = null
      setReply('')
      if (messages.data) setPage(Math.floor(messages.data.total / messages.data.size))
      messages.reload()
    })
  }

  return <section className="admin-panel support-admin support-detail">
    <div className="support-topbar"><button className="button-quiet" type="button" disabled={pending} onClick={onBack}><Icon name="back" size={20} />Về hàng đợi</button>
      <button className="support-icon" type="button" title="Tải lại phiếu" aria-label="Tải lại phiếu" disabled={pending} onClick={() => { detail.reload(); messages.reload(); admins.reload() }}><Icon name="history" size={20} /></button></div>
    {error && <p role="alert">{error}</p>}
    {detail.error ? <p role="alert">{detail.error}</p> : !ticket ? <p role="status">Đang tải phiếu…</p> : <>
      <header className="support-detail-heading"><span><Icon name="support" size={24} /></span><div><small>Yêu cầu #{ticket.id}</small><h2>{ticket.title}</h2></div></header>
      <p>{kinds[ticket.kind]} · <span className={`status-badge ${statusClass(ticket.status)}`}>{statuses[ticket.status]}</span></p>
      <p>Phụ trách: {current === accountId ? 'Bạn' : admins.data?.find(admin => admin.id === current)?.email ?? (current ? `ID ${current}` : 'Chưa phân công')}</p>
      {ticket.sourceRemoved ? <p className="notice">Nguồn đã được gỡ.</p> : ticket.excerpt && <blockquote className="admin-user-text notice">{ticket.excerpt}</blockquote>}
      {ticket.status !== 'CLOSED' && <div className="support-management"><h3><Icon name="shield" size={20} />Xử lý yêu cầu</h3>
        {!current && <button type="button" disabled={pending} onClick={() => assign()} className="button-primary">Nhận xử lý</button>}
        <label className="form-field">Phân công quản trị viên<select value={assignee} disabled={pending || !admins.data}
          onChange={event => setAssignee(event.target.value)}>
          <option value="">Chọn người phụ trách</option>
          {admins.data?.filter(admin => admin.id !== current).map(admin => <option key={admin.id} value={admin.id}>{admin.email}</option>)}
        </select></label>
        {admins.error && <p role="alert">{admins.error}</p>}
        <button type="button" disabled={pending || !assignee} onClick={() => assign(assignee)}>Lưu phân công</button>
        {canWrite && next && <button type="button" disabled={pending} onClick={() => void run(async () => {
          await mutateJson(`${path}/${id}/status`, { status: next }, 'PATCH')
        })}>Chuyển sang {statuses[next].toLowerCase()}</button>}
      </div>}
      <section className="support-conversation" aria-labelledby="support-conversation-title"><h3 id="support-conversation-title"><Icon name="conversation" size={20} />Trao đổi với học viên</h3>
      {messages.error ? <p role="alert">{messages.error}</p> : messages.data ? <>
        <ol className="support-messages" tabIndex={0} aria-label="Nội dung trao đổi">{messages.data.items.map(message => <li className={message.authorRole === 'ADMIN' ? 'is-admin' : 'is-learner'} key={message.id}><div>
          <strong>{message.authorRole === 'ADMIN' ? 'Quản trị viên' : 'Học viên'}</strong>
          <p className="admin-user-text">{message.body}</p><time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleString('vi-VN')}</time>
        </div></li>)}</ol>
        <Pagination page={page} size={messages.data.size} total={messages.data.total} onPage={setPage} />
      </> : <p role="status">Đang tải trao đổi…</p>}
      {messages.data?.items.length === 0 && <p className="support-help">Chưa có trao đổi trong trang này.</p>}
      {!canWrite && <p className="support-readonly"><Icon name="lock" size={20} />{ticket.status === 'CLOSED' ? 'Yêu cầu đã đóng. Bạn có thể xem lại nội dung trao đổi.' : 'Chỉ người phụ trách mới có thể phản hồi. Nhận hoặc cập nhật phân công ở phía trên.'}</p>}
      {canWrite && <form className="support-reply" onSubmit={send}><label className="form-field">Phản hồi học viên<textarea required rows={4} maxLength={4000}
        value={reply} disabled={pending} onChange={event => setReply(event.target.value)} /></label>
        <div className="support-reply-actions"><span>{reply.length}/4000 ký tự</span><button type="submit" className="button-primary" disabled={pending || !reply.trim()}><Icon name="send" size={20} />{pending ? 'Đang xử lý…' : 'Gửi phản hồi'}</button></div>
      </form>}
      </section>
    </>}
  </section>
}
