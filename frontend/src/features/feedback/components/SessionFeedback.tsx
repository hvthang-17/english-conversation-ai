import { useEffect, useId, useRef, useState } from 'react'
import { Icon } from '../../../shared/ui/Icon'
import { partOfSpeechLabel } from '../../../shared/lib/part-of-speech'
import '../styles/feedback.css'
import { ApiError, getJson, mutateJson } from '../../../shared/api/client'
import type { useSpeech } from '../../../shared/hooks/useSpeech'
import { FeedbackCoaching, type Coaching, type FeedbackMessage } from './FeedbackCoaching'

type Correction = {
  itemType: 'ERROR' | 'IMPROVEMENT'
  category: string
  originalText: string
  suggestedText: string
  explanationVi: string
}
type Suggestion = { itemType: string; expression: string; meaningVi: string; exampleEn: string; partOfSpeech?: string | null
  source?: { kind: string; messageId: string | null; excerpt: string | null; useVi: string
    meaningVerified?: boolean | null } | null }
type Review = {
  status: 'NOT_STARTED' | 'PENDING' | 'RUNNING' | 'FAILED' | 'UNKNOWN' | 'SUCCEEDED'
  errorCode: string | null
  retryable: boolean
  attempts: number
  result: {
    summary: string; strengths: string[]; goalAssessment: string; nextPractice: string
    corrections: Correction[]; suggestions: Suggestion[]; coaching?: Coaching | null
  } | null
  suggestionIds: string[]
  repeatedErrors?: { ruleCode: string; category: string; messageCount: number; example: Correction }[]
}

const ruleLabels: Partial<Record<string, string>> = {
  ARTICLE: 'Mạo từ', TENSE: 'Thì của động từ', AGREEMENT: 'Hòa hợp chủ ngữ và động từ',
  VERB_FORM: 'Dạng động từ',
  WORD_ORDER: 'Trật tự từ', PREPOSITION: 'Giới từ', WORD_CHOICE: 'Chọn từ', COLLOCATION: 'Kết hợp từ',
}
const categoryLabels: Partial<Record<string, string>> = { GRAMMAR: 'Ngữ pháp', VOCABULARY: 'Từ vựng', EXPRESSION: 'Diễn đạt' }
const feedbackErrors: Partial<Record<string, string>> = {
  FEEDBACK_INVALID: 'Kết quả chưa đối chiếu được với hội thoại.',
  PROVIDER_REQUEST_REJECTED: 'AI đã từ chối yêu cầu tạo nhận xét.',
  PROVIDER_INVALID_ARGUMENT: 'AI không chấp nhận định dạng yêu cầu nhận xét. Hãy báo quản trị viên.',
  PROVIDER_AUTH: 'Dịch vụ AI chưa xác thực được. Hãy báo quản trị viên.',
  PROVIDER_RATE_LIMIT: 'AI đang giới hạn lượt gọi. Hãy chờ rồi thử lại.',
  PROVIDER_INCOMPLETE_OR_BLOCKED: 'AI không trả về bản nhận xét hoàn chỉnh.',
}

export function SessionFeedback({ id, messages, speech, onSessionExpired }: {
  id: string; messages: FeedbackMessage[]; speech: ReturnType<typeof useSpeech>; onSessionExpired: () => void
}) {
  const [review, setReview] = useState<Review | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [acknowledged, setAcknowledged] = useState(false)
  const autoStarted = useRef(false)
  const [section, setSection] = useState<'goals' | 'corrections' | 'words'>('goals')
  const sectionId = useId()
  const path = `practice-sessions/${id}/feedback`
  const running = review?.status === 'RUNNING' || review?.status === 'PENDING'

  useEffect(() => {
    if (pending) return
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    async function load() {
      try {
        const next = await getJson(path, controller.signal) as Review
        if (controller.signal.aborted) return
        setReview(next)
        if (next.status === 'RUNNING' || next.status === 'PENDING') timer = setTimeout(() => void load(), 1800)
      } catch (failure) {
        if (controller.signal.aborted) return
        if (failure instanceof ApiError && failure.status === 401) onSessionExpired()
        else setError('Chưa tải được trạng thái nhận xét.')
      }
    }
    void load()
    return () => { controller.abort(); clearTimeout(timer) }
  }, [path, refresh, pending, onSessionExpired])

  async function generate(retry: boolean) {
    if (pending || running) return
    setPending(true); setError('')
    try {
      const next = await mutateJson(retry ? `${path}/retry` : path,
        retry ? { acknowledgeUnknown: acknowledged } : undefined) as Review
      setReview(next); setAcknowledged(false)
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) onSessionExpired()
      else setError(failure instanceof Error ? failure.message : 'Chưa tạo được nhận xét.')
    } finally { setPending(false) }
  }

  useEffect(() => {
    if (review?.status !== 'NOT_STARTED' || pending || running || autoStarted.current) return
    const timer = window.setTimeout(() => {
      autoStarted.current = true
      void generate(false)
    }, 0)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [review?.status, pending, running])

  const result = review?.result
  const errors = result?.corrections.filter(item => item.itemType === 'ERROR') ?? []
  const improvements = result?.corrections.filter(item => item.itemType === 'IMPROVEMENT') ?? []
  return <section aria-labelledby="feedback-title" aria-busy={pending || running} className="session-feedback">
    <header className="feedback-heading"><Icon name="book" /><div><h2 id="feedback-title">Nhận xét sau buổi luyện</h2><p>Nhìn lại điều bạn đã làm tốt và chọn một điều để luyện tiếp.</p></div></header>
    {error ? <div className="feedback-load-error" role="alert"><p>{error}</p><button onClick={() => { setError(''); setRefresh(value => value + 1) }}>Tải lại trạng thái</button></div> : null}
    {pending || running ? <p className="feedback-progress" role="status">Đang tạo nhận xét… Bạn có thể đọc lại hội thoại trong lúc chờ.</p> : null}
    {!review && !error && !pending ? <p role="status">Đang tải nhận xét…</p> : null}
    {review?.status === 'NOT_STARTED' && !pending ? <div className="feedback-start">
      <p>AI sẽ đọc nội dung buổi luyện để nhận xét và gợi ý cách diễn đạt.</p>
      <button className="button-primary" type="button" onClick={() => void generate(false)}><Icon name="lightbulb" />Tạo nhận xét</button>
    </div> : null}
    {review && !pending && (review.status === 'UNKNOWN' || review.status === 'FAILED') ? <div className="notice feedback-retry">
      <p role="status">{review.status === 'UNKNOWN' ? 'Chưa rõ kết quả lần gọi trước. Thử lại có thể dùng thêm hạn mức AI.' :
        feedbackErrors[review.errorCode ?? ''] ?? 'Chưa nhận được kết quả phân tích.'}</p>
      {review.retryable && review.status === 'UNKNOWN' ? <label><input type="checkbox" checked={acknowledged}
        onChange={event => setAcknowledged(event.target.checked)} /> Tôi muốn gọi lại AI</label> : null}
      {review.retryable ? <button type="button" disabled={review.status === 'UNKNOWN' && !acknowledged}
        onClick={() => void generate(true)}>Thử tạo lại nhận xét</button> : <p>Yêu cầu này chưa thể thử lại. Hội thoại vẫn có trong lịch sử.</p>}
    </div> : null}
    {result ? <div className="feedback-result">
      <p className="feedback-summary">{result.summary}</p>
      <div className="feedback-overview">
      {result.strengths.length > 0 ? <section className="feedback-overview-section feedback-strengths" aria-labelledby="feedback-strengths"><h3 id="feedback-strengths"><Icon name="check" />Điểm tốt</h3><ul>{result.strengths.map((item, index) => <li key={index}>{item}</li>)}</ul></section> : null}
      <section className="feedback-overview-section feedback-next" aria-labelledby="feedback-next-title"><h3 id="feedback-next-title"><Icon name="target" />Bước luyện tiếp theo</h3><p>{result.nextPractice}</p></section></div>
      <nav className="feedback-navigation" aria-label="Nội dung nhận xét">
        <button type="button" aria-pressed={section === 'goals'} aria-controls={`${sectionId}-goals`} onClick={() => setSection('goals')}>Mục tiêu và luyện lại</button>
        <button type="button" aria-pressed={section === 'corrections'} aria-controls={`${sectionId}-corrections`} onClick={() => setSection('corrections')}>Câu và cách diễn đạt <span>{errors.length + improvements.length}</span></button>
        <button type="button" aria-pressed={section === 'words'} aria-controls={`${sectionId}-words`} onClick={() => setSection('words')}>Từ nên ôn <span>{result.suggestions.length}</span></button>
      </nav>
      <div id={`${sectionId}-goals`} hidden={section !== 'goals'} className="feedback-panel">
      <section className="feedback-goal-assessment" aria-labelledby="feedback-goal"><h3 id="feedback-goal">Mục tiêu giao tiếp</h3><p>{result.goalAssessment}</p></section>
      {result.coaching && <FeedbackCoaching coaching={result.coaching} messages={messages} />}
      </div>
      <div id={`${sectionId}-corrections`} hidden={section !== 'corrections'} className="feedback-panel">
      {review?.repeatedErrors?.length ? <details className="feedback-repeated feedback-recurring-errors"><summary>Lỗi lặp trong buổi</summary><p className="feedback-help">Những nhóm lỗi xuất hiện ở nhiều câu trong buổi này.</p><ul>{review.repeatedErrors.map(group => <li key={group.ruleCode}>
        <div className="feedback-repeated-heading"><strong>{ruleLabels[group.ruleCode] ?? categoryLabels[group.category] ?? group.ruleCode}</strong><span>{group.messageCount} câu</span></div>
        <dl><div><dt>Câu gốc</dt><dd lang="en">{group.example.originalText}</dd></div><div><dt>Gợi ý sửa</dt><dd lang="en">{group.example.suggestedText}</dd></div></dl>
      </li>)}</ul></details> : null}
      <section className="feedback-section" aria-labelledby="feedback-errors"><div className="feedback-section-heading"><h3 id="feedback-errors">Câu cần sửa</h3><span>{errors.length} câu</span></div><p className="feedback-help">Đối chiếu câu bạn đã nói với gợi ý và đọc lý do.</p>
        {errors.length ? <Corrections items={errors} /> : <p className="feedback-no-errors"><Icon name="check" />Không có lỗi cần sửa được ghi nhận trong buổi này.</p>}
      </section>
      {improvements.length ? <section className="feedback-section" aria-labelledby="feedback-improvements"><div className="feedback-section-heading"><h3 id="feedback-improvements">{result.coaching ? 'Cách nói khác' : 'Cách diễn đạt tự nhiên hơn'}</h3><span>{improvements.length} gợi ý</span></div><Corrections items={improvements} improvement /></section> : null}
      </div>
      <div id={`${sectionId}-words`} hidden={section !== 'words'} className="feedback-panel">
      {result.suggestions.length ? <section className="feedback-section" aria-labelledby="feedback-suggestions">
        <div className="feedback-section-heading"><h3 id="feedback-suggestions">Từ và cụm từ nên ôn</h3><span>{result.suggestions.length} mục</span></div>
        {speech.speechError && <p role="status">{speech.speechError}</p>}
        {(result.coaching ? [['IN_TRANSCRIPT', 'Trong hội thoại'], ['TOPIC_EXTENSION', 'Mở rộng theo chủ đề'], ['OTHER', 'Gợi ý khác']] : [['', '']]).map(([kind, title]) => {
          const items = result.suggestions.flatMap((item, index) => (!kind || (kind === 'OTHER'
            ? item.source?.kind !== 'IN_TRANSCRIPT' && item.source?.kind !== 'TOPIC_EXTENSION'
            : item.source?.kind === kind)) ? [{ item, index }] : [])
          if (!items.length) return null
          return <div key={kind}>{title && <h4>{title}</h4>}
            <ul className="feedback-suggestions">{items.map(({ item, index }) => {
              const suggestionId = review?.suggestionIds[index]
              const audioId = `feedback-${index}`
              const unverified = item.source?.meaningVerified === false
              return <li key={suggestionId ?? index}><div className="feedback-suggestion-term"><h4 lang="en">{item.expression}</h4>
                <span>{partOfSpeechLabel(item.partOfSpeech)}</span></div>
                <div className="feedback-suggestion-content"><p>{item.meaningVi}</p>
                {unverified && <p className="feedback-unverified">Nghĩa chưa được đối chiếu với học liệu.</p>}
                <p className="feedback-example" lang="en">{item.exampleEn}</p>
                {item.source && <details><summary>Cách dùng{item.source.messageId ? ' và câu nguồn' : ''}</summary>
                  <p>{item.source.useVi}</p>
                  {item.source.messageId && <p lang="en">{messages.find(message => message.id === item.source?.messageId)?.content ?? item.source.excerpt}</p>}
                </details>}</div>
                <div className="feedback-suggestion-actions">
                  <button className="feedback-icon-action" type="button" disabled={!speech.supported} onClick={() => speech.playing === audioId ? speech.stop() : speech.play(audioId, item.expression)}
                    title={`${speech.playing === audioId ? 'Dừng' : 'Nghe'} ${item.expression}`} aria-label={`${speech.playing === audioId ? 'Dừng' : 'Nghe'} ${item.expression}`}><Icon name={speech.playing === audioId ? 'close' : 'volume'} size={20} /></button>
                  {suggestionId && !unverified && <SaveSuggestion id={suggestionId} expression={item.expression} onSessionExpired={onSessionExpired} />}
                </div>
              </li>
            })}</ul></div>
        })}
      </section> : null}
      {!result.suggestions.length && <p className="feedback-help">Buổi này chưa có từ hoặc cụm từ gợi ý để ôn.</p>}
      </div>
      <footer className="feedback-footer"><a className="button-link button-quiet feedback-icon-action" title="Báo cáo nhận xét" aria-label="Báo cáo nhận xét" href={`#/support?new&type=FEEDBACK&id=${id}&returnTo=${encodeURIComponent(`/practice/${id}`)}`}><Icon name="support" size={20} /></a></footer>
    </div> : null}
  </section>
}

function SaveSuggestion({ id, expression, onSessionExpired }: { id: string; expression: string; onSessionExpired: () => void }) {
  const [saving, setSaving] = useState(false)
  const [cardId, setCardId] = useState<string>()
  const [error, setError] = useState('')
  async function save() {
    if (saving || cardId) return
    setSaving(true); setError('')
    try {
      const card = await mutateJson(`learning/cards/from-suggestion/${id}`) as { id: string } | undefined
      if (!card?.id || !/^[1-9][0-9]*$/.test(card.id)) throw new Error('Không nhận được mã thẻ ôn tập.')
      setCardId(card.id)
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) onSessionExpired()
      else setError(failure instanceof Error ? failure.message : 'Chưa lưu được thẻ.')
    } finally { setSaving(false) }
  }
  if (cardId) return <div className="feedback-saved"><span role="status"><Icon name="check" size={20} />Đã lưu thẻ.</span> <a className="button-link feedback-icon-action" title={`Mở thẻ ${expression}`} aria-label={`Mở thẻ ${expression}`} href={`#/notebook?card=${cardId}`}><Icon name="notebook" size={20} /></a></div>
  return <><button className="feedback-icon-action" type="button" title={saving ? 'Đang lưu…' : `Lưu thẻ ${expression}`} aria-label={saving ? `Đang lưu thẻ ${expression}` : `Lưu thẻ ${expression}`} disabled={saving} onClick={() => void save()}>
    <Icon name="bookmark" size={20} />
  </button>{error ? <p role="alert">{error}</p> : null}</>
}

function Corrections({ items, improvement = false }: { items: Correction[]; improvement?: boolean }) {
  const [expanded, setExpanded] = useState(false)
  const listId = useId()
  const visible = expanded ? items : items.slice(0, 3)
  return <><ul id={listId} className={`feedback-corrections${improvement ? ' feedback-improvement-list' : ''}`}>{visible.map((item, index) => <li key={index}>
    {categoryLabels[item.category] ? <span className="status-badge">{categoryLabels[item.category]}</span> : null}
    <dl><div><dt>Câu gốc</dt><dd lang="en">{item.originalText}</dd></div>
      <div><dt>{improvement ? 'Cách nói gợi ý' : 'Gợi ý sửa'}</dt><dd lang="en">{item.suggestedText}</dd></div></dl>
    <p><strong>Giải thích</strong>{item.explanationVi}</p>
  </li>)}</ul>{items.length > 3 ? <button className="feedback-expand" type="button" aria-controls={listId} aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>{expanded ? 'Thu gọn danh sách' : `Xem thêm ${items.length - 3} ${improvement ? 'gợi ý' : 'câu'}`}<Icon name="chevron" size={20} /></button> : null}</>
}
