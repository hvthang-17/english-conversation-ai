import { useRef, useState, type FormEvent } from 'react'
import { mutateJson } from '../../../shared/api/client'
import { reportError } from '../../../shared/api/errors'
import { useApiQuery } from '../../../shared/hooks/useApiQuery'
import type { Page, SessionGuard } from '../../../shared/types/api'
import { PageHeading } from '../../../shared/ui/PageHeading'
import { Icon } from '../../../shared/ui/Icon'
import { Pagination } from '../../../shared/ui/Pagination'
import '../styles/support.css'

type Source = { type: 'LESSON' | 'AI_MESSAGE' | 'FEEDBACK'; id: string }
type Kind = 'FEEDBACK' | 'TECHNICAL' | 'CONTENT_REPORT'
type Ticket = { id: string; kind: Kind; status: keyof typeof statuses; title: string; excerpt: string | null; sourceRemoved: boolean; updatedAt: string }
type Message = { id: string; authorRole: 'ADMIN' | 'LEARNER'; body: string; createdAt: string }
type Preview = { excerpt: string; revision: string }
const path = 'support/tickets'
const statuses = { OPEN: 'Đã gửi', IN_REVIEW: 'Đang xử lý', RESOLVED: 'Đã giải quyết', CLOSED: 'Đã đóng' }
const kinds = { FEEDBACK: 'Góp ý', TECHNICAL: 'Báo lỗi kỹ thuật', CONTENT_REPORT: 'Báo cáo nội dung' }
const badge = (status: Ticket['status']) => status === 'OPEN' ? 'status-warning' : status === 'RESOLVED' ? 'status-success' : status === 'CLOSED' ? 'support-status-closed' : ''
const sourceNames = { LESSON: 'Bài học', AI_MESSAGE: 'Câu trả lời của AI', FEEDBACK: 'Bản nhận xét cuối buổi' }

function supportHref(query = '', returnTo?: string) {
  const params = new URLSearchParams(query)
  if (returnTo) params.set('returnTo', returnTo)
  return `#/support${params.size ? '?' + params.toString() : ''}`
}

export function SupportWorkspace({ location, onSessionExpired }: SessionGuard & { location: string }) {
  const params = new URLSearchParams(location.split('?')[1])
  const requestedReturn = params.get('returnTo')
  const returnTo = requestedReturn && /^\/practice\/[1-9]\d*$/.test(requestedReturn) ? requestedReturn : undefined
  const id = params.get('ticket')
  const sourceId = params.get('id')
  const type = params.get('type')
  const source: Source | undefined = sourceId && /^[1-9]\d*$/.test(sourceId) && (type === 'LESSON' || type === 'AI_MESSAGE' || type === 'FEEDBACK')
    ? { id: sourceId, type } : undefined
  return <section className="learning-panel support-page" aria-labelledby="support-title">
    {returnTo && <a className="back-link" href={'#' + returnTo}><Icon name="back" size={20} />Quay lại cuộc hội thoại</a>}
    <PageHeading id="support-title" title="Hỗ trợ" description="Gửi thắc mắc, góp ý và theo dõi phản hồi trong cùng một nơi." />
    <nav className="support-navigation" aria-label="Điều hướng hỗ trợ">
      <a className="button-link" aria-current={!params.has('new') ? 'page' : undefined} href={supportHref('', returnTo)}><Icon name="support" size={20} />Yêu cầu của tôi</a>
      <a className="button-link" aria-current={params.has('new') ? 'page' : undefined} href={supportHref('new', returnTo)}><Icon name="plus" size={20} />Gửi yêu cầu</a>
    </nav>
    {id && /^[1-9]\d*$/.test(id) ? <TicketDetail key={id} id={id} onSessionExpired={onSessionExpired} /> :
      params.has('new') ? <TicketForm key={location} source={source} returnTo={returnTo} onSessionExpired={onSessionExpired} /> :
        <TicketList returnTo={returnTo} onSessionExpired={onSessionExpired} />}
  </section>
}

function TicketList({ onSessionExpired, returnTo }: SessionGuard & { returnTo?: string }) {
  const [page,setPage] = useState(0)
  const query = useApiQuery<Page<Ticket>>(`${path}?page=${page}`,onSessionExpired)
  if (query.error) return <p role="alert">{query.error} <button type="button" onClick={query.reload}>Tải lại</button></p>
  if (!query.data) return <p role="status">Đang tải phiếu…</p>
  return <div className="support-panel">
    <div className="support-list-heading"><h2>Yêu cầu của tôi</h2><span>{query.data.total.toLocaleString('vi-VN')} yêu cầu</span><button className="support-refresh" type="button" title="Tải lại yêu cầu" aria-label="Tải lại yêu cầu" onClick={query.reload}><Icon name="history" size={20} /></button></div>
    {query.data.items.length ? <ul className="support-list">{query.data.items.map(ticket =>
      <li key={ticket.id}><div><a href={supportHref(`ticket=${ticket.id}`, returnTo)}>{ticket.title}</a>
        <p className="hint">{kinds[ticket.kind]} · <Time value={ticket.updatedAt} /></p></div>
        <span className={`status-badge ${badge(ticket.status)}`}>{statuses[ticket.status]}</span></li>)}</ul> : <div className="support-user-empty"><Icon name="support" size={32} /><h3>Bạn chưa gửi yêu cầu nào</h3><p>Gửi thắc mắc hoặc góp ý để nhận hỗ trợ.</p><a className="button-link" href={supportHref('new', returnTo)}>Gửi yêu cầu đầu tiên</a></div>}
    <Pagination page={page} size={query.data.size} total={query.data.total} onPage={setPage} />
  </div>
}

function TicketForm({ source, returnTo, onSessionExpired }: SessionGuard & { source?: Source; returnTo?: string }) {
  const [report,setReport] = useState(Boolean(source))
  const [kind,setKind] = useState<Kind>(source ? 'CONTENT_REPORT' : 'FEEDBACK')
  const [title,setTitle] = useState('')
  const [body,setBody] = useState('')
  const [preview,setPreview] = useState<Preview>()
  const [pending,setPending] = useState(false)
  const [error,setError] = useState('')
  const request = useRef<{ fingerprint: string; id: string } | null>(null)
  const target = report ? source : undefined

  async function previewSource() {
    if (!target || pending) return
    setPending(true); setError(''); setPreview(undefined)
    try { setPreview(await mutateJson(path+'/preview',target) as Preview) }
    catch (failure) { setError(reportError(failure,onSessionExpired)) }
    finally { setPending(false) }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending || !title.trim() || !body.trim() || target && !preview) return
    const payload = {kind, title:title.trim(), body:body.trim(), sources:target ? [target] : [],
      previewRevision:target ? preview?.revision : undefined}
    const fingerprint = JSON.stringify(payload)
    if (request.current?.fingerprint !== fingerprint) request.current = { fingerprint, id:crypto.randomUUID() }
    setPending(true); setError('')
    try {
      const ticket = await mutateJson(path,{...payload,clientRequestId:request.current.id}) as Ticket
      window.location.hash = supportHref(`ticket=${ticket.id}`, returnTo)
    } catch (failure) { setError(reportError(failure,onSessionExpired)) }
    finally { setPending(false) }
  }

  return <form className="support-panel support-user-compose" onSubmit={event => void submit(event)}>
    <h2><Icon name="send" size={24} />{target ? 'Báo cáo nội dung' : 'Gửi yêu cầu hỗ trợ'}</h2><p className="support-user-hint">Mô tả điều bạn gặp phải để nhóm hỗ trợ hiểu và phản hồi phù hợp.</p>
    {target ? <div className="notice">
      <p>{sourceNames[target.type]}</p>
      {preview ? <blockquote className="support-excerpt">{preview.excerpt}</blockquote> : <p>Xem đoạn trích đã lọc trước khi gửi.</p>}
      <div className="actions">
        <button type="button" disabled={pending} onClick={() => void previewSource()}>{preview ? 'Xem lại đoạn trích' : 'Xem đoạn trích'}</button>
        <button type="button" disabled={pending} onClick={() => {setReport(false); setKind('FEEDBACK'); setError('')}}>Chuyển sang phiếu thường</button>
      </div>
    </div> : <label className="form-field">Loại yêu cầu
      <select value={kind} onChange={event => setKind(event.target.value as Kind)} disabled={pending}>
        <option value="FEEDBACK">Góp ý</option><option value="TECHNICAL">Báo lỗi kỹ thuật</option>
      </select>
    </label>}
    <label className="form-field">Tiêu đề<input placeholder="Tóm tắt vấn đề hoặc góp ý của bạn" required maxLength={200} value={title} disabled={pending} onChange={event => setTitle(event.target.value)} /></label>
    <label className="form-field">{target ? 'Lý do báo cáo' : 'Nội dung yêu cầu'}
      <textarea placeholder="Bạn gặp vấn đề ở đâu? Bạn đã thử những cách nào?" required maxLength={4000} rows={5} value={body} disabled={pending} onChange={event => setBody(event.target.value)} />
    </label>
    <p className="support-counter">{body.length}/4000 ký tự</p>
    <p className="hint">Tránh đưa mật khẩu hoặc thông tin liên hệ cá nhân vào phiếu.</p>
    {error && <p role="alert">{error}</p>}
    <button className="button-primary" disabled={pending || !title.trim() || !body.trim() || Boolean(target && !preview)}>
      <Icon name="send" size={20} />{pending ? 'Đang xử lý…' : target ? 'Gửi báo cáo' : 'Gửi yêu cầu'}
    </button>
  </form>
}

function TicketDetail({ id, onSessionExpired }: SessionGuard & { id: string }) {
  const [page,setPage] = useState(0)
  const [body,setBody] = useState('')
  const [pending,setPending] = useState(false)
  const [error,setError] = useState('')
  const request = useRef<{ body: string; clientRequestId: string } | null>(null)
  const ticket = useApiQuery<Ticket>(`${path}/${id}`,onSessionExpired)
  const thread = useApiQuery<Page<Message>>(`${path}/${id}/messages?page=${page}`,onSessionExpired)
  const data = ticket.data
  async function reply(event: FormEvent) {
    event.preventDefault()
    if (pending || !body.trim()) return
    if (request.current?.body !== body.trim()) request.current = {body:body.trim(),clientRequestId:crypto.randomUUID()}
    setPending(true); setError('')
    try {
      await mutateJson(`${path}/${id}/messages`,request.current)
      request.current = null
      setBody('')
      if (thread.data) setPage(Math.floor(thread.data.total / thread.data.size))
      thread.reload()
      ticket.reload()
    } catch (failure) { setError(reportError(failure,onSessionExpired)); ticket.reload() }
    finally { setPending(false) }
  }
  if (ticket.error) return <p role="alert">{ticket.error} <button onClick={ticket.reload}>Tải lại</button></p>
  if (!data) return <p role="status">Đang tải phiếu…</p>
  return <div className="support-panel">
    <h2>{data.title}</h2>
    <p>{kinds[data.kind]} · <span className={`status-badge ${badge(data.status)}`}>{statuses[data.status]}</span></p>
    {data.sourceRemoved ? <p className="notice">Nguồn đã được gỡ.</p> :
      data.excerpt ? <blockquote className="support-excerpt">{data.excerpt}</blockquote> : null}
    <div className="support-list-heading"><h3>Trao đổi với nhóm hỗ trợ</h3><button className="support-refresh" type="button" title="Tải lại trao đổi" aria-label="Tải lại trao đổi" onClick={() => {ticket.reload();thread.reload()}}><Icon name="history" size={20} /></button></div>
    {thread.error ? <p role="alert">{thread.error}</p> : thread.data ? <>
      <ol className="support-user-thread" key={page} tabIndex={0} aria-label="Nội dung trao đổi hỗ trợ">{thread.data.items.map(message => <li key={message.id} className={message.authorRole === 'LEARNER' ? 'is-mine' : 'is-support'}>
        <div><strong>{message.authorRole === 'ADMIN' ? 'Hỗ trợ' : 'Bạn'}</strong>
          <p className="support-message">{message.body}</p><Time value={message.createdAt} /></div>
      </li>)}</ol>
      <Pagination page={page} size={thread.data.size} total={thread.data.total} onPage={setPage} />
    </> : <p role="status">Đang tải trao đổi…</p>}
    {thread.data?.items.length === 0 && <p className="support-user-hint">Chưa có trao đổi trong trang này.</p>}
    {error && <p role="alert">{error}</p>}
    {data.status !== 'CLOSED' ? <form className="support-user-reply" onSubmit={event => void reply(event)}>
      <label className="form-field">Bổ sung thông tin
        <textarea required rows={4} maxLength={4000} value={body} disabled={pending} onChange={event => setBody(event.target.value)} />
      </label>
      <button className="button-primary" disabled={pending || !body.trim()}><Icon name="send" size={20} />{pending ? 'Đang gửi…' : 'Gửi phản hồi'}</button>
    </form> : <p>Phiếu đã đóng.</p>}
  </div>
}

function Time({ value }: { value: string }) {
  return <time dateTime={value}>{new Date(value).toLocaleString('vi-VN')}</time>
}
