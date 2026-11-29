import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { ApiError, apiUrl, mutateJson } from '../../../shared/api/client'
import { Icon } from '../../../shared/ui/Icon'
import { PageHeading } from '../../../shared/ui/PageHeading'
import { Pagination } from '../../../shared/ui/Pagination'
import { reportError } from '../../../shared/api/errors'
import { useApiQuery } from '../../../shared/hooks/useApiQuery'
import { type Page, type SessionGuard } from '../../../shared/types/api'
import {
  attemptPath, publicationPath, startExercise, writeAnswers, type Answer, type Attempt, type Exercise,
  type History, type Question, type Result, type Version,
} from '../api/listening-api'
import '../styles/listening.css'

const statusLabels = { IN_PROGRESS: 'Đang làm', SUBMITTED: 'Đã nộp', ABANDONED: 'Đã bỏ dở' }
const historyTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' })

export function LessonListening({ lessonId, onSessionExpired }: SessionGuard & { lessonId: string }) {
  const { data, error, reload } = useApiQuery<Exercise[]>(`lessons/${lessonId}/listening`, onSessionExpired)
  return <section className="listening-section" aria-labelledby="lesson-listening-title">
    <h2 id="lesson-listening-title">Luyện nghe</h2>
    <p><a href="#/listening">Lịch sử luyện nghe</a></p>
    {error && <LoadError error={error} reload={reload} />}
    {!error && !data && <p role="status">Đang tải đề nghe…</p>}
    {data?.length === 0 && <p>Chưa có đề nghe công khai cho bài này.</p>}
    {data && <div className="listening-catalog-grid">{data.map(exercise => <ListeningExerciseCard key={exercise.id} exercise={exercise} onSessionExpired={onSessionExpired} />)}</div>}
  </section>
}

function ListeningExerciseCard({ exercise, onSessionExpired }: SessionGuard & { exercise: Exercise }) {
  const headingId = useId()
  return <article className={`listening-card listening-exercise-card listening-level-${exercise.level.toLowerCase()}`} aria-labelledby={headingId}>
    <div className="listening-exercise-art">
      <span className="listening-exercise-icon" aria-hidden="true"><Icon name="headphones" size={32} /></span>
      <span className="level-badge" aria-label={`Trình độ ${exercise.level}`}>{exercise.level}</span>
    </div>
    <h3 id={headingId}>{exercise.title}</h3>
    <p className="listening-exercise-description">{exercise.instructions}</p>
    <div className="listening-exercise-footer"><StartButton exerciseId={exercise.id} onSessionExpired={onSessionExpired}>Bắt đầu hoặc tiếp tục</StartButton></div>
  </article>
}

function StartButton({ exerciseId, onSessionExpired, children }: SessionGuard & { exerciseId: string; children: string }) {
  const request = useRef('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  async function open() {
    if (pending) return
    setPending(true)
    setError('')
    request.current ||= crypto.randomUUID()
    try {
      const attempt = await startExercise(exerciseId, request.current)
      window.location.hash = `/listening/attempts/${attempt.id}`
    } catch (failure) {
      setError(reportError(failure, onSessionExpired))
    } finally {
      setPending(false)
    }
  }
  return <div>
    <button type="button" className="button-primary" disabled={pending} onClick={() => void open()}><Icon name="volume" size={20} />{pending ? 'Đang mở…' : children}</button>
    {error && <p role="alert">{error}</p>}
  </div>
}

export function ListeningAttemptScreen({ id, onSessionExpired }: SessionGuard & { id: string }) {
  const { data, error, reload } = useApiQuery<Attempt>(`${attemptPath}/${id}`, onSessionExpired)
  return <section className="listening-section">
    <a className="back-link" href="#/listening"><Icon name="back" />Về luyện nghe</a>
    {error && <LoadError error={error} reload={reload} />}
    {!error && !data && <p role="status">Đang tải lượt luyện nghe…</p>}
    {data && <AttemptForm initial={data} reload={reload} onSessionExpired={onSessionExpired} />}
  </section>
}

function AttemptForm({ initial, reload, onSessionExpired }: SessionGuard & { initial: Attempt; reload: () => void }) {
  const [attempt, setAttempt] = useState(initial)
  const [answers, setAnswers] = useState(initial.answers)
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [conflict, setConflict] = useState(false)
  const [pending, setPending] = useState(false)
  const [confirmAbandon, setConfirmAbandon] = useState(false)
  const operation = useRef(false)
  const editable = attempt.status === 'IN_PROGRESS'

  async function save(submit: boolean) {
    if (operation.current || conflict || !editable) return
    operation.current = true
    setPending(true)
    setNotice('')
    setError('')
    try {
      const saved = await writeAnswers(attempt.id, attempt.draftVersion, answers, submit)
      setAttempt(saved)
      setAnswers(saved.answers)
      setDirty(false)
      setNotice(submit ? 'Đã nộp bài.' : 'Đã lưu nháp trên máy chủ.')
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 409) setConflict(true)
      setError(reportError(failure, onSessionExpired))
    } finally {
      operation.current = false
      setPending(false)
    }
  }

  async function abandon() {
    if (operation.current || conflict || !editable) return
    operation.current = true
    setPending(true)
    setError('')
    try {
      await mutateJson(`${attemptPath}/${attempt.id}/abandon`)
      reload()
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 409) setConflict(true)
      setError(reportError(failure, onSessionExpired))
    } finally {
      operation.current = false
      setPending(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!pending && !conflict) void save(true)
  }

  const answeredCount = attempt.questions.filter(question => {
    const answer = answers[question.code]
    return Array.isArray(answer) ? answer.length > 0 : typeof answer === 'string' && answer.trim().length > 0
  }).length

  return <>
    <PageHeading id="listening-attempt-title" title={attempt.exercise.title} description={attempt.exercise.instructions} />
    <div className="listening-attempt-meta"><Icon name="headphones" size={20} /><span className="level-badge">{attempt.exercise.level}</span><span className={`status-badge ${attempt.status === 'SUBMITTED' ? 'status-success' : attempt.status === 'ABANDONED' ? 'listening-closed-status' : ''}`}>{statusLabels[attempt.status]}</span></div>
    <div className={attempt.status === 'ABANDONED' ? 'listening-attempt-closed' : 'listening-attempt-layout'}>
    {attempt.status !== 'ABANDONED' && <ListeningAudio key={attempt.id} id={attempt.id} />}
    <div className="listening-answer-area">
    {error && <p role="alert">{error}</p>}
    {conflict && <button type="button" onClick={reload}>Tải lại bản đã lưu</button>}
    {notice && <p className="notice" role="status">{notice}</p>}
    {editable && <form className="listening-form" onSubmit={submit}>
      <header className="listening-question-heading"><div><h2>Câu hỏi bài nghe</h2><p className="hint">Nghe và trả lời theo nội dung bạn hiểu. Câu bỏ trống được tính 0 điểm.</p></div><span className="listening-answer-count" role="status">{answeredCount}/{attempt.questions.length} câu đã điền</span></header>
      <progress className="listening-answer-progress" value={answeredCount} max={Math.max(1, attempt.questions.length)} aria-label="Số câu đã điền đáp án" />
      {attempt.questions.map((question, index) => <QuestionInput key={question.code} question={question}
        index={index} value={answers[question.code]} disabled={pending || conflict} change={value => {
          setDirty(true)
          setNotice('')
          setAnswers(previous => ({ ...previous, [question.code]: value }))
        }} />)}
      <div className="listening-submit-bar"><p className="listening-save-state" role="status">{dirty ? 'Có thay đổi chưa lưu' : 'Bạn có thể lưu nháp để làm tiếp sau'}</p>
      <div className="actions listening-submit-actions">
        <button type="button" disabled={pending || conflict || !dirty} onClick={() => void save(false)}><Icon name="bookmark" size={20} />Lưu nháp</button>
        <button type="submit" className="button-primary" disabled={pending || conflict}><Icon name="check" size={20} />{pending ? 'Đang xử lý…' : 'Nộp bài'}</button>
        <button type="button" disabled={pending || conflict} onClick={() => setConfirmAbandon(value => !value)} aria-expanded={confirmAbandon}>Bỏ dở</button>
      </div></div>
      {confirmAbandon && <div className="notice">
        <p>Bạn sẽ kết thúc lượt này và có thể mở lượt mới.</p>
        <div className="actions"><button type="button" className="button-danger" disabled={pending || conflict} onClick={() => void abandon()}>Xác nhận bỏ dở</button><button type="button" disabled={pending} onClick={() => setConfirmAbandon(false)}>Tiếp tục làm bài</button></div>
      </div>}
    </form>}
    {attempt.result && <ListeningResult result={attempt.result} questions={attempt.questions} focusOnMount={initial.status !== attempt.status} />}
    {attempt.status === 'ABANDONED' && <p className="notice">Lượt này đã bỏ dở. Bạn có thể bắt đầu một lượt mới.</p>}
    {!editable && <StartButton exerciseId={attempt.exercise.id} onSessionExpired={onSessionExpired}>Làm lại</StartButton>}
    </div></div>
  </>
}

function ListeningAudio({ id }: { id: string }) {
  const audio = useRef<HTMLAudioElement>(null)
  const [rate, setRate] = useState(1)
  const [failed, setFailed] = useState(false)
  const src = apiUrl(`${attemptPath}/${id}/audio`)
  return <section className="listening-card listening-player" aria-labelledby="listening-audio-title"><header className="listening-panel-heading"><Icon name="headphones" /><h2 id="listening-audio-title">Nghe tình huống</h2></header><p className="hint">Nghe lại khi cần. Chọn tốc độ phù hợp trước khi trả lời.</p>
    <audio ref={audio} src={src} controls preload="metadata" aria-label="Phát audio bài nghe"
      onLoadedMetadata={event => { event.currentTarget.playbackRate = rate }} onError={() => setFailed(true)} />
    <div className="listening-player-actions"><label>Tốc độ phát <select value={rate} onChange={event => {
      const next = Number(event.target.value)
      setRate(next)
      if (audio.current) audio.current.playbackRate = next
    }}><option value={1}>1×</option><option value={0.75}>0,75×</option></select></label>
    <button type="button" onClick={() => {
      if (audio.current) { audio.current.currentTime = 0; void audio.current.play().catch(() => setFailed(true)) }
    }} disabled={failed}><Icon name="history" size={20} />Nghe lại từ đầu</button></div>
    {failed && <div role="alert"><p>Chưa phát được audio. Bạn vẫn có thể lưu nháp.</p>
      <button type="button" onClick={() => { setFailed(false); audio.current?.load() }}>Thử tải lại audio</button></div>}
  </section>
}

function QuestionInput({ question, index, value, disabled, change }: {
  question: Question; index: number; value: Answer | undefined; disabled: boolean; change: (value: Answer) => void
}) {
  const name = useId()
  const ordered = Array.isArray(value) ? value : []
  return <fieldset className="listening-card listening-question" disabled={disabled}>
    <legend><span className="listening-question-number">Câu {index + 1}</span><span className="listening-question-type">{{ MULTIPLE_CHOICE: 'Chọn đáp án', FILL_BLANK: 'Điền từ', DICTATION: 'Nghe và chép lại', REORDER: 'Sắp xếp' }[question.type]}</span><span className="listening-question-prompt">{question.prompt}</span></legend>
    {question.type === 'MULTIPLE_CHOICE' && question.options.map(option => <label key={option.code} className="listening-choice">
      <input type="radio" name={name} checked={option.code === value} onChange={() => change(option.code)} /> {option.text}
    </label>)}
    {question.type === 'REORDER' && <>
      <p>Bấm từng lựa chọn theo thứ tự bạn nghe được.</p>
      <ol aria-label="Thứ tự đã chọn">{ordered.map(code => <li key={code}>{optionLabel(question, code)}</li>)}</ol>
      <div className="actions">
        {question.options.map(option => <button key={option.code} type="button" disabled={ordered.includes(option.code)}
          onClick={() => change([...ordered, option.code])}>{option.text}</button>)}
        {ordered.length > 0 && <button type="button" onClick={() => change(ordered.slice(0, -1))}>Bỏ mục cuối</button>}
      </div>
    </>}
    {(question.type === 'FILL_BLANK' || question.type === 'DICTATION') && <label className="form-field">
      Đáp án câu {index + 1}
      <textarea rows={question.type === 'DICTATION' ? 3 : 2} maxLength={400} lang="en"
        value={typeof value === 'string' ? value : ''} onChange={event => change(event.target.value)} />
    </label>}
  </fieldset>
}

function optionLabel(question: Question | undefined, answer: string) {
  return question?.options.find(option => option.code === answer)?.text ?? answer
}

function ListeningResult({ result, questions, focusOnMount = false }: { result: Result; questions: Question[]; focusOnMount?: boolean }) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (focusOnMount) {
      heading.current?.focus({ preventScroll: true })
      heading.current?.scrollIntoView({ block: 'start' })
    }
  }, [focusOnMount])
  return <section className="listening-card listening-result" aria-labelledby="listening-result">
    <header className="listening-result-heading"><div><h2 id="listening-result" ref={heading} tabIndex={-1}>Kết quả bài nghe</h2><p>Đối chiếu đáp án và xem giải thích từng câu.</p></div><p className="listening-score"><strong>{result.score}/{result.maxScore}</strong><span>điểm</span></p></header>
    <details className="listening-transcript"><summary>Lời thoại bài nghe</summary><p lang="en">{result.transcriptEn}</p>{result.translationVi && <details><summary>Xem bản dịch</summary><p>{result.translationVi}</p></details>}</details>
    <ol className="listening-result-list">
      {result.details.map(detail => {
        const question = questions.find(item => item.code === detail.questionCode)
        const render = (values: string[]) => values.map(value => optionLabel(question, value))
          .join(question?.type === 'REORDER' ? ' → ' : ' / ')
        const response = detail.answerValue
        const hasResponse = Array.isArray(response) ? response.length > 0 : Boolean(response?.trim())
        return <li key={detail.questionCode}>
          <div className="listening-result-row"><h3>{question?.prompt}</h3><span className={`status-badge ${detail.pointsAwarded > 0 ? 'status-success' : 'status-warning'}`}>{detail.pointsAwarded > 0 ? 'Đúng' : 'Chưa đúng'} ({detail.pointsAwarded}/1)</span></div>
          <dl className="listening-answer-comparison"><div><dt>Bạn trả lời</dt><dd>{hasResponse && response ? render(Array.isArray(response) ? response : [response]) : 'Bỏ trống'}</dd></div>
          <div><dt>Đáp án</dt><dd>{render(detail.accepted)}</dd></div></dl>
          <p className="listening-answer-explanation"><strong>Giải thích</strong>{detail.explanationVi}</p>
        </li>
      })}
    </ol>
  </section>
}

export function ListeningHistory({ isAdmin, onSessionExpired }: SessionGuard & { isAdmin: boolean }) {
  const [exercisePage, setExercisePage] = useState(0)
  const [page, setPage] = useState(0)
  const [historySize, setHistorySize] = useState(5)
  const historySizeId = useId()
  const { data: catalog, error: catalogError, reload: reloadCatalog } =
    useApiQuery<Page<Exercise>>(`listening/exercises?page=${exercisePage}`, onSessionExpired)
  const { data, error, reload } = useApiQuery<Page<History>>(`${attemptPath}?page=${page}&size=${historySize}`, onSessionExpired)
  useEffect(() => {
    function onVisible() {
      if (document.visibilityState === 'visible') { reloadCatalog(); reload() }
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [reloadCatalog, reload])

  return <section className="listening-section" aria-labelledby="listening-title">
    <PageHeading id="listening-title" title="Luyện nghe" description="Lắng nghe những tình huống quen thuộc, trả lời và kiểm tra điều bạn hiểu." />
    <section aria-labelledby="listening-catalog-title">
      <div className="listening-section-heading"><h2 id="listening-catalog-title">Chọn một bài nghe</h2>{catalog && <span className="listening-catalog-count">{catalog.total.toLocaleString('vi-VN')} bài nghe</span>}</div>
      {catalogError && <LoadError error={catalogError} reload={reloadCatalog} />}
      {!catalog && !catalogError && <p role="status">Đang tải đề nghe…</p>}
      {catalog && <>
        {catalog.total === 0 && <p className="empty-state" role="status">Chưa có đề nghe công khai. Hãy quay lại khi có bài mới.</p>}
        <div className="listening-catalog-grid">{catalog.items.map(exercise => <ListeningExerciseCard key={exercise.id} exercise={exercise} onSessionExpired={onSessionExpired} />)}</div>
        <Pagination page={exercisePage} size={catalog.size} total={catalog.total} onPage={setExercisePage} />
      </>}
    </section>
    <section className="listening-section listening-history-panel" aria-labelledby="listening-history-title">
      <div className="listening-history-heading"><div><h2 id="listening-history-title">Lịch sử luyện nghe</h2><p>Xem kết quả hoặc tiếp tục bài đang làm.</p></div>
        <label htmlFor={historySizeId}>Số lượt mỗi trang<select id={historySizeId} value={historySize} onChange={event => { setHistorySize(Number(event.target.value)); setPage(0) }}>
          {[5, 10, 20].map(size => <option key={size} value={size}>{size} lượt</option>)}
        </select></label>
      </div>
      {error && <LoadError error={error} reload={reload} />}
      {!error && !data && <p role="status">Đang tải lịch sử…</p>}
      {data && <>
        {data.items.length === 0 && <div className="empty-state"><p role="status">{page === 0 ? 'Chưa có lượt luyện nghe. Chọn một bài nghe phía trên để bắt đầu.' : 'Trang này chưa có lượt luyện nghe.'}</p>{page > 0 && <button onClick={() => setPage(page - 1)}>Về trang trước</button>}</div>}
        {data.items.length > 0 && <>
        <p className="listening-history-count" role="status">{page * data.size + 1}–{page * data.size + data.items.length} trong {data.total.toLocaleString('vi-VN')} lượt luyện</p>
        <div className="listening-history-scroll" key={`${page}-${historySize}`} tabIndex={0} role="region" aria-label="Danh sách lịch sử luyện nghe">
          <ul className="listening-history">{data.items.map(item => <li key={item.id}>
            <a className="listening-history-row" href={`#/listening/attempts/${item.id}`}>
              <span className={`listening-history-icon is-${item.status.toLowerCase()}`}><Icon name={item.status === 'SUBMITTED' ? 'check' : item.status === 'IN_PROGRESS' ? 'headphones' : 'history'} size={20} /></span>
              <div className="listening-history-copy"><strong>{item.exercise.title}</strong><time dateTime={item.startedAt}>{historyTime.format(new Date(item.startedAt))}</time></div>
              <span className="level-badge">{item.exercise.level}</span>
              <span className={`status-badge listening-history-status is-${item.status.toLowerCase()}`}>{statusLabels[item.status]}</span>
              <div className="listening-history-points">{item.score !== null && item.maxScore > 0 ? <><strong>{item.score}<span>/{item.maxScore} điểm</span></strong><meter min={0} max={item.maxScore} value={item.score} aria-label={`Điểm bài ${item.exercise.title}`} /></> : <span>Chưa có điểm</span>}</div>
              <Icon name="chevron" size={20} />
            </a>
          </li>)}</ul>
        </div></>}

        <Pagination page={page} size={data.size} total={data.total} onPage={setPage} />
      </>}
    </section>
    {isAdmin && <PublishExercises onSessionExpired={onSessionExpired} onPublished={() => {
      setExercisePage(0)
      reloadCatalog()
    }} />}
  </section>
}

function PublishExercises({ onSessionExpired, onPublished }: SessionGuard & { onPublished: () => void }) {
  const { data, error, reload } = useApiQuery<Version[]>(publicationPath, onSessionExpired)
  const [selected, setSelected] = useState<Version>()
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  const [failure, setFailure] = useState('')
  async function publish(version: Version) {
    if (pending) return
    setPending(true)
    setFailure('')
    setMessage('')
    try {
      await mutateJson(`${publicationPath}/${version.id}/publish`)
      setMessage(`Đã công khai ${version.title}.`)
      setSelected(undefined)
      reload()
      onPublished()
    } catch (error) {
      setFailure(reportError(error, onSessionExpired))
    } finally {
      setPending(false)
    }
  }
  return <section className="listening-section" aria-labelledby="listening-publish">
    <h2 id="listening-publish">Công khai đề nghe</h2>
    {error && <LoadError error={error} reload={reload} />}
    {message && <p role="status">{message}</p>}
    {failure && <p role="alert">{failure}</p>}
    {!data && !error && <p role="status">Đang tải các phiên bản đề…</p>}
    {data?.map(version => version.status === 'DRAFT' ? <div key={version.id} className="listening-card">
      <h3>{version.title} · {version.level}</h3>
      {selected?.id === version.id ? <>
        <p>Azure Speech có thể nhận một yêu cầu tạo audio. Khi công khai, phiên bản trước đó của bài sẽ được ẩn.</p>
        <div className="actions">
          <button type="button" className="button-primary" disabled={pending} onClick={() => void publish(version)}>
            {pending ? 'Đang chuẩn bị…' : 'Xác nhận công khai'}
          </button>
          <button type="button" disabled={pending} onClick={() => setSelected(undefined)}>Hủy</button>
        </div>
      </> : <button type="button" disabled={pending} onClick={() => setSelected(version)}>Chuẩn bị công khai</button>}
    </div> : null)}
    {data && data.every(version => version.status !== 'DRAFT') && <p>Không có phiên bản nháp.</p>}
  </section>
}

function LoadError({ error, reload }: { error: string; reload: () => void }) {
  return <div role="alert"><p>{error}</p><button type="button" onClick={reload}>Thử tải lại</button></div>
}
