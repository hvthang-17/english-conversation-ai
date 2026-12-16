import { useEffect, useId, useRef, useState } from 'react'
import { Icon } from '../../../shared/ui/Icon'
import '../styles/learning.css'
import { PageHeading } from '../../../shared/ui/PageHeading'
import { reportError } from '../../../shared/api/errors'
import { useApiQuery } from '../../../shared/hooks/useApiQuery'
import { type Page, type SessionGuard } from '../../../shared/types/api'
import { type ReviewStatus } from '../../review/types'
import { FlashcardAnswer } from '../../review/components/FlashcardAnswer'
import { ReviewAudio } from '../../review/components/ReviewAudio'
import { deleteCard, notebookPath, type NotebookCard } from '../api/notebook-api'
import { Pagination } from '../../../shared/ui/Pagination'

const labels: Record<ReviewStatus, string> = { NEEDS_REVIEW: 'Cần ôn', REMEMBERED: 'Đã nhớ' }

export function NotebookPanel({ onSessionExpired }: SessionGuard) {
  const filterId = useId()
  const [filter, setFilter] = useState('')
  const [page, setPage] = useState(0)
  const [deleted, setDeleted] = useState('')
  const result = useApiQuery<Page<NotebookCard>>(`${notebookPath}?page=${page}${filter ? `&status=${filter}` : ''}`, onSessionExpired)
  const data = result.data

  function afterDelete() {
    setDeleted('Đã xóa thẻ và lịch sử ôn của thẻ.')
    if (page > 0 && data?.items.length === 1) setPage(page - 1)
    else result.reload()
  }

  return <section className="notebook" aria-labelledby="notebook-title">
    <PageHeading id="notebook-title" title="Sổ tay ôn tập" description="Lưu giữ và tra cứu những từ, mẫu câu bạn muốn học thêm." action={<a className="button-link button-primary" href="#/review"><Icon name="cards" />Mở thẻ ghi nhớ</a>} />
    <div className="learning-toolbar">
    <div className="notebook-filter"><label htmlFor={filterId}>Trạng thái thẻ</label><select id={filterId} value={filter} onChange={event => { setFilter(event.target.value); setPage(0) }}>
      <option value="">Tất cả thẻ</option>
      {Object.entries(labels).map(([status, label]) => <option key={status} value={status}>{label}</option>)}
    </select></div>{data ? <p role="status"><Icon name="cards" size={20} />{data.total.toLocaleString('vi-VN')} thẻ trong danh sách</p> : null}<button type="button" className="notebook-icon-action" title="Tải lại sổ tay" aria-label="Tải lại sổ tay" disabled={!data && !result.error} onClick={result.reload}><Icon name="history" size={20} /></button></div>
    {deleted ? <p className="notice" role="status">{deleted}</p> : null}
    {result.error ? <div role="alert"><p>{result.error}</p><button type="button" onClick={result.reload}>Thử tải lại sổ tay</button></div> : null}
    {!data && !result.error ? <p role="status">Đang tải sổ tay…</p> : null}
    {data ? <>
      {data.items.length > 0 ? <ul className="notebook-list">{data.items.map(card => <NotebookEntry key={card.id}
        card={card} onDeleted={afterDelete} onSessionExpired={onSessionExpired} />)}</ul>
        : <div className="empty-state" role="status"><Icon name="notebook" size={32} /><p>{filter ? 'Chưa có thẻ trong trạng thái này.' : 'Chưa có thẻ. Hãy lưu từ hoặc mẫu câu trong một bài học.'}</p>{filter ? <button type="button" onClick={() => { setFilter(''); setPage(0) }}>Xem tất cả thẻ</button> : <a href="#/lessons">Khám phá bài học</a>}</div>}
      <Pagination page={page} size={data.size} total={data.total} onPage={setPage} />
    </> : null}
  </section>
}

export function NotebookCardPanel({ id, onSessionExpired }: SessionGuard & { id: string }) {
  const card = useApiQuery<NotebookCard>(notebookPath + '/' + id, onSessionExpired)
  const [deleted, setDeleted] = useState(false)
  return <section className="notebook" aria-labelledby="notebook-card-title">
    <PageHeading id="notebook-card-title" title="Chi tiết thẻ đã lưu" action={<a href="#/notebook">Về sổ tay</a>} />
    <p><a href="#/today">Về Hôm nay</a></p>
    {deleted ? <p role="status">Đã xóa thẻ.</p> : card.error
      ? <p role="alert">{card.error} <button type="button" onClick={card.reload}>Tải lại</button></p> : card.data
        ? <ul className="notebook-list"><NotebookEntry card={card.data} onDeleted={() => setDeleted(true)}
          onSessionExpired={onSessionExpired} /></ul>
        : <p role="status">Đang tải thẻ…</p>}
  </section>
}

function NotebookEntry({ card, onDeleted, onSessionExpired }: SessionGuard & { card: NotebookCard; onDeleted: () => void }) {
  const id = useId()
  const [confirming, setConfirming] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const cancelButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (confirming && dialog.current && !dialog.current.open) {
      dialog.current.showModal()
      cancelButton.current?.focus()
    }
  }, [confirming])

  function cancelDelete() {
    dialog.current?.close()
    setConfirming(false); setError('')
  }

  async function remove() {
    if (pending) return
    setPending(true)
    setError('')
    try {
      await deleteCard(card.id)
      dialog.current?.close()
      setConfirming(false)
      onDeleted()
    } catch (failure) {
      setError(reportError(failure, onSessionExpired))
    } finally {
      setPending(false)
    }
  }

  return <li className={`g3-card notebook-entry ${card.itemType === 'PHRASE' ? 'notebook-phrase' : 'notebook-word'}`} aria-labelledby={`${id}-expression`} aria-busy={pending}>
    <div className="notebook-entry-heading">
      <span className="notebook-kind"><Icon name={card.itemType === 'PHRASE' ? 'conversation' : 'book'} size={20} />{card.itemType === 'PHRASE' ? 'Mẫu câu' : 'Từ vựng'}</span>
      <button className="button-quiet button-danger notebook-icon-action" type="button" title="Xóa khỏi sổ tay" aria-label={`Xóa khỏi sổ tay: ${card.expression}`} aria-haspopup="dialog" disabled={pending} onClick={() => { setError(''); setConfirming(true) }}><Icon name="trash" size={20} /></button>
    </div>
    <div className="notebook-expression"><h2 id={`${id}-expression`} lang="en">{card.expression}</h2><ReviewAudio text={card.expression} label="Nghe phát âm" /></div>
    <div className="notebook-answer"><FlashcardAnswer {...card} /></div>
    {confirming ? <dialog ref={dialog} className="notebook-delete-dialog" aria-labelledby={`${id}-delete-title`} aria-describedby={`${id}-delete-description`} aria-busy={pending} onCancel={event => { event.preventDefault(); if (!pending) cancelDelete() }} onKeyDown={event => {
      if (event.key !== 'Tab') return
      const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
      const first = buttons[0], last = buttons.at(-1)
      if (!first) event.preventDefault()
      else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }}><h2 id={`${id}-delete-title`}>Xóa “{card.expression}”?</h2><p id={`${id}-delete-description`}>Xóa từ hoặc mẫu câu này khỏi sổ tay và lịch sử ôn của mục này. Thao tác không thể hoàn tác.</p>
      {error ? <p role="alert">{error}</p> : null}
      <div className="actions"><button ref={cancelButton} type="button" disabled={pending} onClick={cancelDelete}>Hủy</button><button type="button" className="button-danger" disabled={pending} onClick={() => void remove()}>{pending ? 'Đang xóa…' : 'Xác nhận xóa'}</button></div>
    </dialog> : null}
  </li>
}
