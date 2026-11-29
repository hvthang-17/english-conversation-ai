import { lazy, Suspense, useRef, useState } from 'react'
import { reportError } from '../../../shared/api/errors'
import { useApiQuery } from '../../../shared/hooks/useApiQuery'
import { notebookPath, submitReview, type NotebookCard } from '../../learning/api/notebook-api'
import type { ReviewStatus } from '../types'
import { type Page, type SessionGuard } from '../../../shared/types/api'
import { Pagination } from '../../../shared/ui/Pagination'
import { PageHeading } from '../../../shared/ui/PageHeading'
import { Icon } from '../../../shared/ui/Icon'
import { FlashcardAnswer } from './FlashcardAnswer'
import { FlipCardFrame } from './FlipCardFrame'
import '../styles/review.css'

const ScheduledReview = lazy(() => import('./ScheduledReview'))

export function ReviewCards({ onSessionExpired }: SessionGuard) {
  const [mode, setMode] = useState<'flip' | 'scheduled'>('flip')
  return <section aria-labelledby="review-title" className="learning-panel review-page">
    <PageHeading id="review-title" title="Thẻ ghi nhớ" description="Nhớ nghĩa trước khi lật, rồi chọn mức ghi nhớ để tiếp tục ôn." />
    <div className="review-navigation"><div className="review-modes" role="group" aria-label="Chế độ ôn">
      <button type="button" aria-pressed={mode === 'flip'} onClick={() => setMode('flip')}><Icon name="cards" size={20} />Lật thẻ</button>
      <button type="button" aria-pressed={mode === 'scheduled'} onClick={() => setMode('scheduled')}><Icon name="history" size={20} />Ôn theo lịch</button>
    </div><a className="review-notebook-link" href="#/notebook"><Icon name="notebook" size={20} />Sổ tay ôn tập</a>
    </div>
    {mode === 'flip' ? <FlipCards onSessionExpired={onSessionExpired} /> :
      <Suspense fallback={<p role="status">Đang mở chế độ ôn theo lịch…</p>}>
        <ScheduledReview onSessionExpired={onSessionExpired} />
      </Suspense>}
  </section>
}

function FlipCards({ onSessionExpired }: SessionGuard) {
  const [filter, setFilter] = useState('')
  const [page, setPage] = useState(0)
  const [notice, setNotice] = useState('')
  const [revealed, setRevealed] = useState<string | null>(null)
  const query = useApiQuery<Page<NotebookCard>>(`${notebookPath}?page=${page}&size=12${filter ? '&status='+filter : ''}`, onSessionExpired)
  return <>
    <div className="review-library-toolbar"><div className="review-filter">
      <label htmlFor="review-status">Trạng thái thẻ</label>
      <select id="review-status" value={filter} onChange={event => { setFilter(event.target.value); setPage(0); setRevealed(null) }}>
        <option value="">Tất cả</option>
        <option value="NEEDS_REVIEW">Cần ôn</option>
        <option value="REMEMBERED">Đã nhớ</option>
      </select>
    </div><div className="review-library-summary">{query.data ? <p role="status">{query.data.total.toLocaleString('vi-VN')} thẻ{filter ? ' phù hợp' : ' trong danh sách'}</p> : null}{notice ? <p className="review-inline-notice" role="status"><Icon name="check" size={20} />{notice}</p> : null}</div><button className="review-icon-button" type="button" title="Tải lại thẻ" aria-label="Tải lại thẻ" disabled={!query.data && !query.error} onClick={query.reload}><Icon name="history" size={20} /></button></div>
    {query.error ? <div role="alert"><p>{query.error}</p><button onClick={query.reload}>Thử tải lại</button></div> :
      !query.data ? <p className="review-loading" role="status">Đang tải thẻ…</p> : <>
        {query.data.items.length === 0 ? <div className="empty-state"><Icon name="cards" /><h2>Chưa có thẻ trong mục này</h2><p>Lưu từ và mẫu câu từ phần nhận xét cuối buổi để ôn lại tại đây.</p><a href="#/scenarios">Chọn tình huống luyện tập</a></div> : null}
        <ul className="flashcard-grid">{query.data.items.map(card => <li key={card.id}>
          <Flashcard card={card} revealed={revealed === card.id}
            onFlip={() => setRevealed(revealed === card.id ? null : card.id)} onSessionExpired={onSessionExpired} onAnswered={answer => {
            setNotice(answer === 'REMEMBERED' ? 'Đã đánh dấu thẻ là đã nhớ.' : 'Đã chuyển thẻ về cần ôn.')
            setRevealed(null)
            if (page > 0 && filter && answer !== filter && query.data?.items.length === 1) setPage(page - 1)
            else query.reload()
          }} />
        </li>)}</ul>
        <Pagination page={page} size={query.data.size} total={query.data.total} onPage={next => { setPage(next); setRevealed(null) }} />
      </>}
  </>
}

function Flashcard({ card, revealed, onFlip, onSessionExpired, onAnswered }: SessionGuard & {
  card: NotebookCard; revealed: boolean; onFlip: () => void; onAnswered: (answer: ReviewStatus) => void
}) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const retry = useRef<{ result: ReviewStatus; clientRequestId: string } | null>(null)
  async function answer(result: ReviewStatus) {
    if (pending) return
    if (retry.current?.result !== result) retry.current = { result, clientRequestId: crypto.randomUUID() }
    setPending(true); setError('')
    try {
      await submitReview(card.id, { mode: 'FLASHCARD', ...retry.current })
      retry.current = null
      onAnswered(result)
    } catch (failure) { setError(reportError(failure, onSessionExpired)) }
    finally { setPending(false) }
  }

  return <article className="flashcard" aria-busy={pending}>
    <FlipCardFrame expression={card.expression} revealed={revealed} onFlip={onFlip} disabled={pending}
      badge={<><span className={`status-badge ${card.status === 'REMEMBERED' ? 'status-success' : ''}`}>{card.status === 'REMEMBERED' ? 'Đã nhớ' : 'Cần ôn'}</span><span className="review-card-kind">{card.itemType === 'PHRASE' ? 'Mẫu câu' : 'Từ vựng'}</span></>}
      footer={<div className="review-grade-actions"><button className="review-icon-button" type="button" title="Cần ôn lại" aria-label="Cần ôn lại" disabled={pending} onClick={() => void answer('NEEDS_REVIEW')}><Icon name="history" size={20} /></button><button className="review-icon-button button-primary" type="button" title="Đã nhớ" aria-label="Đã nhớ" disabled={pending} onClick={() => void answer('REMEMBERED')}><Icon name="check" size={20} /></button></div>}>
      {revealed ? <FlashcardAnswer {...card} /> : null}
    </FlipCardFrame>
    {error ? <p role="alert">{error}</p> : null}
  </article>
}
