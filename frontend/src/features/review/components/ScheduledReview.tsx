import { useRef, useState } from 'react'
import { ApiError } from '../../../shared/api/client'
import { reportError } from '../../../shared/api/errors'
import { useApiQuery } from '../../../shared/hooks/useApiQuery'
import type { SessionGuard } from '../../../shared/types/api'
import { notebookPath, submitReview, type Rating, type ReviewQueue, type ScheduledCard, type ScheduledReviewInput } from '../../learning/api/notebook-api'
import { FlashcardAnswer } from './FlashcardAnswer'
import { FlipCardFrame } from './FlipCardFrame'
import { Icon, type IconName } from '../../../shared/ui/Icon'

const choices: { rating: Rating; label: string; description: string; icon: IconName }[] = [
  { rating: 'AGAIN', label: 'Quên', description: 'Không nhớ hoặc nhớ sai', icon: 'history' },
  { rating: 'HARD', label: 'Khó', description: 'Nhớ đúng nhưng mất nhiều công', icon: 'lightbulb' },
  { rating: 'GOOD', label: 'Tốt', description: 'Nhớ đúng sau ít suy nghĩ', icon: 'check' },
  { rating: 'EASY', label: 'Dễ', description: 'Nhớ đúng ngay', icon: 'target' },
]

function formatTime(at: string, zone: string) {
  return new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: zone }).format(new Date(at))
}

type Batch = { items: ScheduledCard[]; timeZone: string; index: number; graded: number }

export default function ScheduledReview({ onSessionExpired }: SessionGuard) {
  const query = useApiQuery<ReviewQueue>(`${notebookPath}/spaced`, onSessionExpired)
  const [batch, setBatch] = useState<Batch>()
  const [notice, setNotice] = useState('')
  const data = query.data
  const current = batch?.items[batch.index]

  function advance(due: string | null) {
    if (!batch) return
    if (due) setNotice(`Lần ôn tiếp theo: ${formatTime(due, batch.timeZone)}.`)
    else setNotice('Đã bỏ qua thẻ trong đợt này.')
    setBatch({ ...batch, index: batch.index + 1, graded: batch.graded + (due ? 1 : 0) })
    if (batch.index + 1 === batch.items.length) query.reload()
  }

  return <div className="scheduled-review">
    {current && batch ? <>
      <div className="scheduled-progress"><p>Thẻ {batch.index + 1} / {batch.items.length}<span>Đã chấm {batch.graded}</span></p><progress value={batch.index} max={batch.items.length} aria-label={`Đã xem ${batch.index} trong ${batch.items.length} thẻ`} /></div>
      <ScheduledFlashcard key={current.card.id} entry={current} onSessionExpired={onSessionExpired} onAdvance={advance}
        onConflict={message => { setNotice(message); setBatch(undefined); query.reload() }} />
    </> : <section className="scheduled-queue" aria-labelledby="scheduled-queue-title">
      <header className="scheduled-queue-heading"><span><Icon name="cards" size={24} /></span><div><h2 id="scheduled-queue-title">Lịch ôn hôm nay</h2><p>Ôn thẻ đến hạn và học thêm từ, mẫu câu đã lưu.</p></div></header>
      {batch ? <h3 className="scheduled-complete">Đã chấm {batch.graded} / {batch.items.length} thẻ trong đợt</h3> : null}
      {query.error ? <p role="alert">{query.error} <button type="button" onClick={query.reload}>Tải lại</button></p> :
        !data ? <p role="status">Đang tải lịch ôn…</p> : <>
        <dl className="review-counts">
          <div><dt>Thẻ đến hạn</dt><dd>{data.dueCount.toLocaleString('vi-VN')}</dd></div>
          <div><dt>Thẻ mới hôm nay</dt><dd>{data.newEligibleCount.toLocaleString('vi-VN')}</dd></div>
        </dl>
        <div className="scheduled-queue-actions">
        {data.items.length ? <button className="button-primary" type="button" onClick={() => {
          setNotice('')
          setBatch({ items: data.items, timeZone: data.timeZone, index: 0, graded: 0 })
        }}><Icon name="cards" size={20} />{batch ? 'Tiếp tục ôn' : 'Bắt đầu ôn'}</button> : <>
          {data.newCount === 0 && !data.nextDueAt ? <p>Chưa có thẻ. <a href="#/notebook">Mở sổ tay</a></p> : null}
          {data.newCount > 0 && data.newRemainingToday === 0 ? <p>Đã hết suất thẻ mới hôm nay. Có thể học thẻ mới từ <time dateTime={data.nextLocalDayAt}>{formatTime(data.nextLocalDayAt, data.timeZone)}</time>.</p> : null}
          {data.nextDueAt ? <p>Thẻ tiếp theo đến hạn <time dateTime={data.nextDueAt}>{formatTime(data.nextDueAt, data.timeZone)}</time>.</p> : null}
          <button type="button" onClick={query.reload}>Cập nhật hàng đợi</button>
        </>}
        </div>
      </>}
    </section>}
    {notice && <p className="scheduled-notice" role="status">{notice}</p>}
  </div>
}

function ScheduledFlashcard({ entry, onSessionExpired, onAdvance, onConflict }: SessionGuard & {
  entry: ScheduledCard; onAdvance: (due: string | null) => void; onConflict: (message: string) => void
}) {
  const { card } = entry
  const sending = useRef(false)
  const [revealed, setRevealed] = useState(false)
  const [pending, setPending] = useState(false)
  const [request, setRequest] = useState<ScheduledReviewInput>()
  const [error, setError] = useState('')

  async function grade(rating: Rating) {
    if (sending.current) return
    const input = request ?? { mode: 'SPACED_REVIEW', rating, scheduleVersion: entry.scheduleVersion, clientRequestId: crypto.randomUUID() }
    sending.current = true
    setRequest(input)
    setPending(true)
    setError('')
    try {
      const saved = await submitReview(card.id, input)
      if (!saved.nextReviewAt) throw new Error('Chưa nhận được lịch ôn tiếp theo.')
      onAdvance(saved.nextReviewAt)
    } catch (failure) {
      if (failure instanceof ApiError && (failure.status === 404 || failure.status === 409))
        onConflict(failure.message)
      else setError(reportError(failure, onSessionExpired))
    } finally {
      sending.current = false
      setPending(false)
    }
  }

  return <article className="flashcard scheduled-card" aria-busy={pending}>
    <FlipCardFrame expression={card.expression} revealed={revealed} onFlip={() => setRevealed(value => !value)} disabled={pending} focusOnMount
      badge={<><span className="status-badge">Ôn theo lịch</span><button className="review-icon-button" type="button" title="Bỏ qua thẻ này" aria-label="Bỏ qua thẻ này" disabled={pending || !!request} onClick={() => onAdvance(null)}><Icon name="chevron" size={20} /></button></>}
      footer={<fieldset className="review-ratings" disabled={pending}>
        <legend className="sr-only">Bạn nhớ thẻ này đến mức nào?</legend>
        {choices.map(choice => <button key={choice.rating} type="button" disabled={!!request && request.rating !== choice.rating}
          className="review-icon-button" title={`${choice.label}: ${choice.description}`} aria-label={request && !pending && request.rating === choice.rating ? `Thử lại: ${choice.label}` : `${choice.label}: ${choice.description}`} onClick={() => void grade(choice.rating)}>
          <Icon name={choice.icon} size={20} />
        </button>)}
      </fieldset>}>
      {revealed ? <FlashcardAnswer {...card} /> : null}
    </FlipCardFrame>
    {pending ? <p role="status">Đang lưu lượt ôn…</p> : null}
    {error ? <p role="alert">{error}</p> : null}
  </article>
}
