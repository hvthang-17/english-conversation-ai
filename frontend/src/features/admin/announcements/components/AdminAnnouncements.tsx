import { useId, useRef, useState, type FormEvent } from 'react'
import { mutateJson } from '../../../../shared/api/client'
import { reportError } from '../../../../shared/api/errors'
import { useApiQuery } from '../../../../shared/hooks/useApiQuery'
import type { Page, SessionGuard } from '../../../../shared/types/api'
import { Pagination } from '../../../../shared/ui/Pagination'
import { Icon } from '../../../../shared/ui/Icon'
import '../styles/announcements.css'

const path = 'admin/announcements'
const labels = { DRAFT: 'Bản nháp', PUBLISHED: 'Đã công bố', ARCHIVED: 'Đã ẩn', EXPIRED: 'Hết hạn' }
const badgeClass = (status: keyof typeof labels) => status === 'PUBLISHED' ? 'status-success' : status === 'DRAFT' || status === 'EXPIRED' ? 'status-warning' : ''
const dateText = (iso: string) => new Date(iso).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })
type Draft = { title: string; body: string; audienceRole: 'LEARNER' | 'ADMIN' | null; audienceLevel: 'A2' | 'B1' | null; expiresAt: string | null }
type Announcement = { id: string; draft: Draft; status: keyof typeof labels; version: number; recipients: number; publishedAt: string | null }
type Preview = { draft: Draft; estimatedRecipients: number }
const empty: Draft = { title: '', body: '', audienceRole: 'LEARNER', audienceLevel: null, expiresAt: null }
const group = (draft: Draft) => draft.audienceRole === 'ADMIN' ? 'Quản trị viên' :
  draft.audienceRole === 'LEARNER' ? 'Học viên' + (draft.audienceLevel ? ' ' + draft.audienceLevel : '') : 'Mọi vai trò'
const localDate = (iso: string | null) => {
  if (!iso) return ''
  const date = new Date(iso)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

export function AdminAnnouncements({ onSessionExpired }: SessionGuard) {
  const [page, setPage] = useState(0)
  const [editor, setEditor] = useState<Announcement | 'new'>()
  const list = useApiQuery<Page<Announcement>>(`${path}?page=${page}`, onSessionExpired)
  if (editor) return <AnnouncementEditor key={editor === 'new' ? 'new' : editor.id}
    initial={editor === 'new' ? undefined : editor} onSessionExpired={onSessionExpired}
    onBack={() => { setEditor(undefined); list.reload() }} />
  return <section className="admin-panel announcements" aria-labelledby="announcements-list-title">
    <div className="admin-panel-heading"><div><h2 id="announcements-list-title">Danh sách thông báo</h2><p role="status">{list.data ? `${list.data.total.toLocaleString('vi-VN')} thông báo` : 'Quản lý bản nháp và thông báo đã công bố'}</p></div><div className="announcements-actions">
      <button className="announcements-icon" type="button" title="Tải lại thông báo" aria-label="Tải lại thông báo" onClick={list.reload}><Icon name="history" size={20} /></button>
      <button className="button-primary" type="button" onClick={() => setEditor('new')}><Icon name="plus" size={20} />Soạn thông báo</button>
    </div></div>
    {list.error ? <div className="notice" role="alert"><p>{list.error}</p><button type="button" onClick={list.reload}>Thử tải lại</button></div> : !list.data ? <p role="status">Đang tải thông báo…</p> :
      list.data.items.length === 0 ? <div className="announcements-empty"><Icon name="announcement" size={32} /><h3>Chưa có thông báo</h3><p>Soạn bản nháp, chọn người nhận và xem trước khi công bố.</p><button type="button" onClick={() => setEditor('new')}><Icon name="plus" size={20} />Soạn thông báo đầu tiên</button></div> :
      <table className="announcements-table"><caption className="sr-only">Nội dung, người nhận và trạng thái thông báo</caption>
        <thead><tr><th scope="col">Thông báo</th><th scope="col">Người nhận</th><th scope="col">Trạng thái</th><th scope="col">Thời gian</th><th scope="col"><span className="sr-only">Thao tác</span></th></tr></thead>
        <tbody>{list.data.items.map(item => <tr key={item.id}>
          <th scope="row"><button className="announcements-title" type="button" onClick={() => setEditor(item)}>{item.draft.title}</button><p className="announcements-excerpt">{item.draft.body}</p></th>
          <td data-label="Người nhận"><span className="announcements-audience"><Icon name="profile" size={20} />{group(item.draft)}</span><small>{item.status === 'DRAFT' ? 'Chưa công bố' : `${item.recipients.toLocaleString('vi-VN')} người nhận còn lưu`}</small></td>
          <td data-label="Trạng thái"><span className={`status-badge ${badgeClass(item.status)}`}>{labels[item.status]}</span></td>
          <td data-label="Thời gian">{item.publishedAt ? <><small>Đã công bố</small><time dateTime={item.publishedAt}>{dateText(item.publishedAt)}</time></> : <span className="announcements-muted">Chưa công bố</span>}{item.draft.expiresAt && <small>Hết hạn {dateText(item.draft.expiresAt)}</small>}</td>
          <td><button className="announcements-icon" type="button" title={item.status === 'DRAFT' ? 'Sửa bản nháp' : 'Xem thông báo'} aria-label={`${item.status === 'DRAFT' ? 'Sửa bản nháp' : 'Xem thông báo'}: ${item.draft.title}`} onClick={() => setEditor(item)}><Icon name={item.status === 'DRAFT' ? 'edit' : 'eye'} size={20} /></button></td>
        </tr>)}</tbody>
      </table>}
    {list.data && <Pagination page={page} size={list.data.size} total={list.data.total} onPage={setPage} />}
  </section>
}

function AnnouncementEditor({ initial, onBack, onSessionExpired }: SessionGuard & { initial?: Announcement; onBack: () => void }) {
  const editorId = useId()
  const [saved, setSaved] = useState(initial)
  const [draft, setDraft] = useState(initial?.draft ?? empty)
  const [preview, setPreview] = useState<Preview>()
  const [expiry, setExpiry] = useState(() => localDate(initial?.draft.expiresAt ?? null))
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [confirmArchive, setConfirmArchive] = useState(false)
  const createKey = useRef<{ payload: string; id: string } | null>(null)
  const publishRetry = useRef<{ id: string; version: number } | null>(null)
  const editable = !saved || saved.status === 'DRAFT'
  const valid = Boolean(draft.title.trim() && draft.body.trim() && draft.audienceRole)

  function change(next: Draft) { publishRetry.current = null; setDraft(next); setPreview(undefined); setNotice('') }
  function copy() {
    setSaved(undefined)
    setDraft({ ...draft, audienceRole: draft.audienceRole ?? 'LEARNER' })
    setExpiry(''); setPreview(undefined); setError(''); setNotice('')
    createKey.current = null
    publishRetry.current = null
  }
  function payload(): Draft {
    return { ...draft, title: draft.title.trim(), body: draft.body.trim(),
      expiresAt: expiry ? new Date(expiry).toISOString() : null }
  }
  async function run(action: () => Promise<void>) {
    if (pending) return
    setPending(true); setError(''); setNotice('')
    try { await action() }
    catch (failure) { setError(reportError(failure, onSessionExpired)) }
    finally { setPending(false) }
  }
  async function saveDraft(value: Draft) {
    const serialized = JSON.stringify(value)
    if (createKey.current?.payload !== serialized) createKey.current = { payload: serialized, id: crypto.randomUUID() }
    const result = await (saved ? mutateJson(`${path}/${saved.id}`, { draft: value, version: saved.version }, 'PUT')
      : mutateJson(path, { draft: value, clientRequestId: createKey.current.id })) as Announcement
    setSaved(result)
    return result
  }
  function save(event: FormEvent) {
    event.preventDefault()
    if (!valid) return
    void run(async () => { await saveDraft(payload()); setPreview(undefined); setNotice('Đã lưu bản nháp.') })
  }
  function publish() {
    if (!preview) return
    void run(async () => {
      const item = publishRetry.current ?? await saveDraft(preview.draft)
      publishRetry.current = { id: item.id, version: item.version }
      const result = await mutateJson(`${path}/${item.id}/publish`, { version: item.version }) as Announcement
      publishRetry.current = null
      setSaved(result); setPreview(undefined)
      setNotice(`Đã công bố cho ${result.recipients} tài khoản.`)
    })
  }

  return <section className="admin-panel announcements announcements-editor" aria-labelledby={`${editorId}-title`}>
    <button className="button-quiet announcements-back" type="button" disabled={pending} onClick={onBack}><Icon name="back" size={20} />Về danh sách thông báo</button>
    <header className="announcements-editor-heading"><span className="announcements-emblem"><Icon name="announcement" size={24} /></span><div><h2 id={`${editorId}-title`}>{editable ? saved ? 'Chỉnh sửa bản nháp' : 'Soạn thông báo' : 'Chi tiết thông báo'}</h2><p>{editable ? 'Chuẩn bị nội dung và chọn đúng nhóm người nhận trước khi công bố.' : 'Nội dung đã công bố được giữ nguyên. Bạn có thể tạo một bản nháp mới từ thông báo này.'}</p></div><span className={`status-badge ${badgeClass(saved?.status ?? 'DRAFT')}`}>{labels[saved?.status ?? 'DRAFT']}</span></header>
    {notice && <p className="admin-success" role="status">{notice}</p>}
    {error && <p className="notice notice-danger" role="alert">{error}</p>}
    {editable ? <form onSubmit={save}>
      <div className="announcements-editor-layout">
        <section className="announcements-compose" aria-labelledby={`${editorId}-content`}>
          <h3 id={`${editorId}-content`}>Nội dung thông báo</h3>
          <label className="form-field">Tiêu đề<input value={draft.title} required maxLength={200} placeholder="Thông tin chính bạn muốn gửi"
            disabled={pending} aria-describedby={`${editorId}-title-count`} onChange={event => change({ ...draft, title: event.target.value })} /></label>
          <p className="announcements-counter" id={`${editorId}-title-count`}>{draft.title.length}/200 ký tự</p>
          <label className="form-field">Nội dung<textarea value={draft.body} required maxLength={1000} rows={8} placeholder="Viết ngắn gọn, nêu rõ điều người nhận cần biết hoặc thực hiện."
            disabled={pending} aria-describedby={`${editorId}-body-count`} onChange={event => change({ ...draft, body: event.target.value })} /></label>
          <p className="announcements-counter" id={`${editorId}-body-count`}>{draft.body.length}/1000 ký tự</p>
        </section>
        <section className="announcements-settings" aria-labelledby={`${editorId}-audience`}>
          <h3 id={`${editorId}-audience`}><Icon name="profile" size={20} />Người nhận và thời hạn</h3>
          <label className="form-field">Vai trò người nhận<select value={draft.audienceRole ?? ''} disabled={pending}
            onChange={event => change({ ...draft, audienceRole: event.target.value === 'ADMIN' ? 'ADMIN' : 'LEARNER', audienceLevel: null })}>
            {draft.audienceRole === null && <option value="" disabled>Chọn vai trò</option>}
            <option value="LEARNER">Học viên</option><option value="ADMIN">Quản trị viên</option>
          </select></label>
          {draft.audienceRole === 'LEARNER' && <label className="form-field">Trình độ<select value={draft.audienceLevel ?? ''} disabled={pending}
            onChange={event => change({ ...draft, audienceLevel: (event.target.value || null) as Draft['audienceLevel'] })}>
            <option value="">Tất cả trình độ</option><option value="A2">A2</option><option value="B1">B1</option>
          </select></label>}
          <label className="form-field">Hết hạn (không bắt buộc)<input type="datetime-local" value={expiry} disabled={pending} aria-describedby={`${editorId}-expiry-hint`}
            onChange={event => { publishRetry.current = null; setExpiry(event.target.value); setPreview(undefined) }} /></label>
          <p className="announcements-hint" id={`${editorId}-expiry-hint`}>Theo giờ trên thiết bị. Để trống nếu không đặt hạn.</p>
          <div className="announcements-recipient-note"><Icon name="announcement" size={20} /><p>Gửi đến <strong>{group(draft)}</strong>. Xem trước để kiểm tra số người nhận dự kiến.</p></div>
        </section>
      </div>
      <div className="announcements-editor-actions"><p>Lưu nháp để tiếp tục soạn sau.</p><div className="announcements-actions">
        <button type="submit" disabled={pending || !valid}><Icon name="bookmark" size={20} />Lưu bản nháp</button>
        <button type="button" className="button-primary" disabled={pending || !valid} onClick={() => void run(async () => {
          const next = await mutateJson(path + '/preview', payload()) as Preview
          setPreview(next)
        })}><Icon name="eye" size={20} />{pending ? 'Đang xử lý…' : 'Xem trước'}</button>
      </div></div>
    </form> : saved && <>
      <div className="announcements-detail-meta"><span><Icon name="profile" size={20} />{group(saved.draft)}</span><span>{saved.recipients.toLocaleString('vi-VN')} người nhận còn lưu</span>{saved.publishedAt && <span>Đã công bố <time dateTime={saved.publishedAt}>{dateText(saved.publishedAt)}</time></span>}{saved.draft.expiresAt && <span>Hết hạn <time dateTime={saved.draft.expiresAt}>{dateText(saved.draft.expiresAt)}</time></span>}</div>
      <article className="announcements-message"><h3>{saved.draft.title}</h3><p>{saved.draft.body}</p></article>
      <div className="announcements-actions announcements-detail-actions">
        <button type="button" disabled={pending} onClick={copy}><Icon name="copy" size={20} />Tạo bản nháp từ nội dung này</button>
        {(saved.status === 'PUBLISHED' || saved.status === 'EXPIRED') && <button className="announcements-icon" type="button" title="Ẩn thông báo" aria-label="Ẩn thông báo" disabled={pending}
          onClick={() => setConfirmArchive(true)}><Icon name="eyeOff" size={20} /></button>}
      </div>
      {confirmArchive && <div className="notice announcements-archive">
        <h3>Ẩn thông báo này?</h3><p>Thông báo sẽ biến mất khỏi hộp thư người nhận.</p>
        <div className="announcements-actions"><button type="button" className="button-danger" disabled={pending} onClick={() => void run(async () => {
          setSaved(await mutateJson(`${path}/${saved.id}/archive`) as Announcement); setConfirmArchive(false)
        })}>Xác nhận ẩn</button><button type="button" disabled={pending} onClick={() => setConfirmArchive(false)}>Hủy</button></div>
      </div>}
    </>}
    {preview && editable && <section className="announcements-preview" aria-labelledby={`${editorId}-preview`}>
      <header><Icon name="eye" size={24} /><div><h3 id={`${editorId}-preview`}>Kiểm tra trước khi công bố</h3><p>Nội dung hiển thị trong hộp thư người nhận.</p></div></header>
      <article className="announcements-message"><h4>{preview.draft.title}</h4><p>{preview.draft.body}</p></article>
      <div className="announcements-publish"><div><strong>{preview.estimatedRecipients.toLocaleString('vi-VN')} người nhận dự kiến</strong><p>{group(preview.draft)}. Danh sách xác định khi công bố.</p>{preview.draft.expiresAt && <p>Hết hạn {dateText(preview.draft.expiresAt)}</p>}</div><button className="button-primary" type="button" disabled={pending} onClick={publish}><Icon name="send" size={20} />Xác nhận công bố</button></div>
    </section>}
  </section>
}
