import { Fragment, useEffect, useRef, useState } from 'react'
import { mutateJson } from '../../../shared/api/client'
import { reportError } from '../../../shared/api/errors'
import { useApiQuery } from '../../../shared/hooks/useApiQuery'
import { type HistoryEntry } from '../types'
import { type Page, type SessionGuard } from '../../../shared/types/api'
import { Pagination } from '../../../shared/ui/Pagination'
import { PageHeading } from '../../../shared/ui/PageHeading'
import { Icon } from '../../../shared/ui/Icon'
import '../styles/history.css'

const dateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' })
const dayLabel = new Intl.DateTimeFormat('vi-VN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' })
function formatDay(value?: string) { return value ? dayLabel.format(new Date(value)) : '' }

export function PracticeHistory({ onSessionExpired }: SessionGuard) {
  const [page, setPage] = useState(0)
  const [confirm, setConfirm] = useState<{ id?: string; title?: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const cancelButton = useRef<HTMLButtonElement>(null)
  const resultsHeading = useRef<HTMLHeadingElement>(null)
  const awaitingPage = useRef(false)
  const query = useApiQuery<Page<HistoryEntry>>(`learning/history?page=${page}&size=12`, onSessionExpired)

  useEffect(() => {
    if (confirm && dialog.current && !dialog.current.open) {
      dialog.current.showModal()
      cancelButton.current?.focus()
    }
  }, [confirm])

  useEffect(() => {
    if (query.data && awaitingPage.current) {
      awaitingPage.current = false
      resultsHeading.current?.focus({ preventScroll: true })
      resultsHeading.current?.scrollIntoView({ block: 'start' })
    }
  }, [query.data])

  function changePage(next: number) {
    awaitingPage.current = true
    setPage(next)
  }

  function closeConfirmation() {
    dialog.current?.close()
    setConfirm(null)
  }

  async function remove() {
    if (!confirm || busy) return
    const id = confirm.id
    setBusy(true); setError(''); setNotice('')
    try {
      await mutateJson(id ? `learning/history/${id}` : 'learning/data', undefined, 'DELETE')
      closeConfirmation()
      setNotice(id ? 'Đã xóa buổi luyện. Các thẻ đã lưu vẫn còn.' : 'Đã xóa dữ liệu học tập. Tài khoản và hồ sơ vẫn còn.')
      if (page > 0 && (!id || query.data?.items.length === 1)) setPage(id ? page - 1 : 0)
      else query.reload()
    } catch (failure) { setError(reportError(failure, onSessionExpired)) }
    finally { setBusy(false) }
  }

  return <section aria-labelledby="history-title" className="learning-panel history-page">
    <PageHeading id="history-title" title="Lịch sử luyện tập" description="Tiếp tục buổi đang luyện hoặc xem lại hội thoại và nhận xét đã lưu." action={<a className="button-link button-primary" href="#/scenarios"><Icon name="plus" />Chọn tình huống</a>} />
    {notice ? <p className="notice" role="status">{notice}</p> : null}
    {error && !confirm ? <p role="alert">{error}</p> : null}
    {confirm ? <dialog ref={dialog} className="history-delete-dialog" aria-labelledby="delete-title" aria-describedby="delete-description" aria-busy={busy} onCancel={event => { event.preventDefault(); if (!busy) closeConfirmation() }} onKeyDown={event => {
      if (event.key !== 'Tab') return
      const controls = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
      const first = controls[0], last = controls.at(-1)
      if (!first) event.preventDefault()
      else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }}>
      <span className="history-delete-icon"><Icon name="trash" size={24} /></span>
      <h2 id="delete-title">{confirm.id ? `Xóa buổi “${confirm.title}”?` : 'Xóa toàn bộ dữ liệu học tập?'}</h2>
      <p id="delete-description">{confirm.id ? 'Hội thoại, nhận xét, điểm phát âm và bản ghi tạm của buổi này sẽ được dọn. Thẻ đã lưu vẫn còn trong sổ tay.' :
        'Buổi luyện, thẻ, lượt ôn, bài đã lưu, lượt luyện nghe và lượt chấm phát âm sẽ bị xóa. Tài khoản, hồ sơ, ảnh đại diện và lịch luyện tập vẫn được giữ.'}</p>
      <p>Thống kê sẽ cập nhật theo dữ liệu còn lại. Bạn không thể hoàn tác thao tác này.</p>
      {error ? <p role="alert">{error}</p> : null}
      <div className="actions"><button ref={cancelButton} disabled={busy} onClick={closeConfirmation}>Hủy</button><button className="button-danger" disabled={busy} onClick={() => void remove()}>{busy ? 'Đang xóa…' : 'Xác nhận xóa'}</button></div>
    </dialog> : null}
    {query.error ? <div role="alert"><p>{query.error}</p><button onClick={query.reload}>Thử tải lại</button></div> :
      !query.data ? <p role="status">Đang tải lịch sử…</p> : <>
        <section className="history-results" aria-labelledby="history-list-title">
        <header className="history-toolbar"><span className="history-toolbar-icon"><Icon name="history" size={24} /></span><div><h2 id="history-list-title" ref={resultsHeading} tabIndex={-1}>Các buổi luyện của bạn</h2><p role="status">{query.data.total.toLocaleString('vi-VN')} buổi đã lưu</p></div><button className="history-icon-action" type="button" title="Tải lại lịch sử" aria-label="Tải lại lịch sử" disabled={busy} onClick={query.reload}><Icon name="history" size={20} /></button></header>
        {query.data.items.length > 0 ? <div className="history-range"><span>Mới nhất trước</span><span>Hiển thị {page * query.data.size + 1}–{page * query.data.size + query.data.items.length}</span></div> : null}
        {query.data.items.length === 0 ? <div className="empty-state"><Icon name="history" /><h2>{query.data.total === 0 ? 'Chưa có buổi luyện nào' : 'Trang này chưa có buổi luyện'}</h2><p>{query.data.total === 0 ? 'Chọn một tình huống để bắt đầu cuộc trò chuyện đầu tiên.' : 'Bạn có thể quay lại trang trước để xem các buổi đã lưu.'}</p>{page > 0 ? <button onClick={() => changePage(page - 1)}>Về trang trước</button> : <a href="#/scenarios">Chọn tình huống</a>}</div> : null}
        <ul className="history-list">{query.data.items.map((item, index, items) => <Fragment key={item.id}>
          {formatDay(items[index - 1]?.startedAt) !== formatDay(item.startedAt) ? <li className="history-day"><h3>{formatDay(item.startedAt)}</h3></li> : null}
          <li className={`history-entry${item.status === 'ACTIVE' ? ' is-active' : ''}`}>
          <div className="history-info"><div className="history-title-row"><span className="level-badge">{item.level}</span><h4><a href={`#/practice/${item.id}`}>{item.title}</a></h4></div>
          <p className="history-meta"><span><Icon name="history" size={20} /><time dateTime={item.startedAt}>{dateTime.format(new Date(item.startedAt))}</time></span><span><Icon name="conversation" size={20} />{item.learnerTurns.toLocaleString('vi-VN')} lượt trả lời</span></p></div>
          <div className="history-status"><span className={`status-badge ${item.status === 'COMPLETED' ? 'status-success' : item.status === 'ACTIVE' ? 'status-warning' : 'history-closed'}`}>{item.status === 'COMPLETED' ? 'Hoàn thành' : item.status === 'ACTIVE' ? 'Đang luyện' : 'Đã đóng'}</span>
            {item.feedbackStatus === 'SUCCEEDED' ? <span className="history-feedback"><Icon name="check" size={20} />Có nhận xét</span> : ['PENDING', 'RUNNING'].includes(item.feedbackStatus) ? <span className="history-feedback is-pending"><Icon name="history" size={20} />Đang tạo nhận xét</span> : null}</div>
          <div className="history-actions"><a className={`button-link history-icon-action${item.status === 'ACTIVE' ? ' history-resume' : ''}`} href={`#/practice/${item.id}`} title={item.status === 'ACTIVE' ? 'Tiếp tục luyện' : 'Xem lại buổi luyện'} aria-label={`${item.status === 'ACTIVE' ? 'Tiếp tục luyện' : 'Xem lại'}: ${item.title}`}><Icon name="chevron" size={20} /></a>
          <button className="history-icon-action button-quiet button-danger" type="button" title="Xóa buổi luyện" aria-label={`Xóa buổi: ${item.title}`} disabled={busy} onClick={() => {
            setError(''); setConfirm({ id: item.id, title: item.title })
          }}><Icon name="trash" size={20} /></button></div>
        </li></Fragment>)}</ul>
        <Pagination page={page} size={query.data.size} total={query.data.total} onPage={changePage} disabled={busy} />
        </section>
      </>}
    <details className="history-data-management"><summary>Quản lý dữ liệu học tập</summary><p>Xóa dữ liệu khi bạn muốn bắt đầu lại. Thao tác này không thể hoàn tác.</p><button className="button-danger" disabled={busy} onClick={() => { setError(''); setConfirm({}) }}>Xóa toàn bộ dữ liệu học tập</button></details>
  </section>
}
