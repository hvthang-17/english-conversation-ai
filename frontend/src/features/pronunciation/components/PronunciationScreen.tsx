import { useEffect, useRef, useState } from 'react'
import { ApiError, getJson, mutateForm } from '../../../shared/api/client'
import { useSpeech } from '../../../shared/hooks/useSpeech'
import { usePronunciationRecorder } from '../hooks/usePronunciationRecorder'
import { PageHeading } from '../../../shared/ui/PageHeading'
import { Icon } from '../../../shared/ui/Icon'
import { SavePracticePhrase } from '../../learning/components/SavePracticePhrase'
import '../styles/pronunciation.css'

type Drill = { id: number; lessonId: number; lessonTitle: string; level: string; referenceText: string; locale: string; mode: 'READ_ALOUD' | 'SHADOWING' }
type Catalog = { drills: Drill[]; scoringAvailable: boolean }
type Phoneme = { expectedIpa: string; accuracy: number | null }
type Word = { word: string; accuracy: number | null; errorCode: string | null; phonemes: Phoneme[] }
type Attempt = {
  id: number; drillId: number; drillMode: Drill['mode']; status: string; errorCode: string | null
  referenceText: string; locale: string; recognizedText: string | null; words: Word[]
  assessmentVersion: string
  overall: number | null; accuracy: number | null; fluency: number | null; completeness: number | null
}
type History = { attempts: Attempt[]; page: number; hasNext: boolean }

const api = 'pronunciation'
const inProgress = (status: string) => status === 'PENDING' || status === 'RUNNING'
const modeName = (mode: Drill['mode']) => mode === 'SHADOWING' ? 'Nói đuổi' : 'Đọc theo mẫu'
const scoreLabels = {
  overall: 'Tổng điểm', accuracy: 'Độ chính xác', fluency: 'Độ trôi chảy', completeness: 'Mức đọc đủ câu mẫu',
} as const

function wordAssessment(word: Word) {
  switch (word.errorCode) {
    case 'OMISSION': return { label: 'Thiếu từ', tone: 'poor' }
    case 'INSERTION': return { label: 'Thêm từ', tone: 'fair' }
    case 'MISPRONUNCIATION': return { label: 'Cần luyện lại', tone: 'poor' }
    case 'MONOTONE': return { label: 'Ngữ điệu đều', tone: 'fair' }
  }
  if (word.accuracy === null) return { label: 'Chưa có điểm', tone: '' }
  if (word.accuracy < 55) return { label: 'Cần luyện lại', tone: 'poor' }
  if (word.accuracy < 78) return { label: 'Có thể cải thiện', tone: 'fair' }
  return { label: 'Phát âm rõ', tone: 'good' }
}

const ipaArticulationTips: Record<string, string> = {
  θ: '/θ/ (th vô thanh): Đặt nhẹ đầu lưỡi giữa hai hàm răng và đẩy hơi ra, không rung cổ họng (vd: think, thank).',
  ð: '/ð/ (th hữu thanh): Đặt đầu lưỡi giữa hai hàm răng giống /θ/ nhưng làm rung dây thanh (vd: this, that).',
  ʃ: '/ʃ/ (sh): Chu nhẹ môi ra trước, nâng mặt lưỡi gần vòm miệng và đẩy hơi dài (vd: she, shop).',
  ʒ: '/ʒ/: Khẩu hình giống /ʃ/ nhưng rung cổ họng (vd: television, usual).',
  tʃ: '/tʃ/ (ch): Chặn hơi bằng đầu lưỡi sau lợi trên rồi bật nhanh qua khẩu hình chu môi (vd: check, chair).',
  dʒ: '/dʒ/ (j): Khẩu hình giống /tʃ/ nhưng bật âm có rung cổ họng (vd: job, orange).',
  r: '/r/: Cuộn nhẹ đầu lưỡi lên phía sau lợi nhưng không chạm vòm miệng, hơi tròn môi (vd: red, right).',
  ɹ: '/r/: Cuộn nhẹ đầu lưỡi lên phía sau lợi nhưng không chạm vòm miệng, hơi tròn môi (vd: red, right).',
  l: '/l/: Chạm đầu lưỡi chắc vào phần lợi ngay sau răng cửa trên, để hơi thoát hai bên lưỡi (vd: like, feel).',
  æ: '/æ/: Hạ thấp hàm dưới, mở rộng miệng theo chiều ngang như vừa nói /a/ vừa pha /e/ (vd: cat, bad).',
  ɪ: '/ɪ/: Môi thả lỏng, đọc ngắn và dứt khoát hơn âm "i" tiếng Việt (vd: sit, ship).',
  v: '/v/: Răng cửa trên chạm nhẹ lên môi dưới và rung cổ họng đẩy hơi ra (vd: very, five).',
  w: '/w/: Tròn môi nhỏ như chuẩn bị huýt sáo rồi mở nhanh ra âm sau (vd: water, we).',
  ŋ: '/ŋ/ (ng): Nâng cuống lưỡi chạm ngạc mềm, đẩy âm vang qua mũi, không bật /g/ ở cuối (vd: sing, morning).',
  z: '/z/: Đầu lưỡi gần lợi trên như /s/ nhưng giữ cổ họng rung liên tục (vd: zoo, is).',
}

function articulationHintsFor(words: Word[]) {
  const seen = new Set<string>()
  const hints: string[] = []
  for (const w of words) {
    if (w.errorCode !== 'MISPRONUNCIATION' && w.errorCode !== 'OMISSION' && (w.accuracy === null || w.accuracy >= 65)) continue
    for (const p of w.phonemes) {
      if (p.accuracy !== null && p.accuracy >= 65) continue
      const key = p.expectedIpa.replace(/[ˈˌː/]/g, '')
      const tip = ipaArticulationTips[key]
      if (tip && !seen.has(tip)) {
        seen.add(tip)
        hints.push(tip)
        if (hints.length >= 3) return hints
      }
    }
  }
  return hints
}

function statusText(status: string, error: string | null) {
  if (status === 'PENDING' && error === 'AZURE_QUOTA') return 'Dịch vụ đang bận, sẽ tự thử lại một lần.'
  if (status === 'PENDING') return 'Đang chờ chấm.'
  if (status === 'RUNNING') return 'Dịch vụ đang chấm bản ghi.'
  if (status === 'SUCCEEDED') return 'Đã chấm.'
  if (status === 'INSUFFICIENT_EVIDENCE') return 'Chưa đủ tiếng nói để chấm. Hãy thu lại ở nơi yên tĩnh.'
  if (status === 'UNKNOWN') return 'Chưa xác định được kết quả. Bạn có thể thu một bản mới.'
  if (error === 'AZURE_QUOTA') return 'Dịch vụ đã chạm hạn mức. Hãy thử sau.'
  return 'Chấm thất bại. Bạn có thể nghe mẫu và thu một bản mới.'
}

function showFailure(failure: unknown, onExpired: () => void) {
  if (failure instanceof ApiError && failure.status === 401) onExpired()
  return failure instanceof Error ? failure.message : 'Có lỗi khi xử lý yêu cầu.'
}

export function PronunciationScreen({ onSessionExpired, lessonId, selectedDrillId, linkedAttemptId }: {
  onSessionExpired: () => void; lessonId?: string; selectedDrillId?: string; linkedAttemptId?: string
}) {
  const [catalog, setCatalog] = useState<Catalog | null>(null)
  const [history, setHistory] = useState<History | null>(null)
  const [page, setPage] = useState(0)
  const [reload, setReload] = useState(0)
  const [attemptId, setAttemptId] = useState<number>()
  const [catalogError, setCatalogError] = useState('')
  const [historyError, setHistoryError] = useState('')
  const mic = usePronunciationRecorder()
  const speech = useSpeech()
  const preview = useRef<HTMLAudioElement>(null)
  const expired = useRef(onSessionExpired)
  useEffect(() => { expired.current = onSessionExpired }, [onSessionExpired])

  useEffect(() => {
    const action = new AbortController()
    getJson(`${api}/drills`, action.signal).then(value => {
      setCatalog(value as Catalog)
    }).catch(failure => {
      if (!action.signal.aborted) setCatalogError(showFailure(failure, () => expired.current()))
    })
    return () => action.abort()
  }, [reload])

  useEffect(() => {
    const action = new AbortController()
    getJson(`${api}/attempts?page=${page}`, action.signal).then(value => {
      setHistory(value as History)
    }).catch(failure => {
      if (!action.signal.aborted) setHistoryError(showFailure(failure, () => expired.current()))
    })
    return () => action.abort()
  }, [page, reload])

  const drills = catalog?.drills.filter(item => !lessonId || item.lessonId.toString() === lessonId) ?? []
  const drill = drills.find(item => item.id.toString() === selectedDrillId)
  const lessonGroups = [...new Map(drills.map(item => [item.lessonId, { id: item.lessonId, title: item.lessonTitle }])).values()]
  const selectedLesson = lessonGroups.find(item => item.id.toString() === lessonId)
  const choices = drills.filter(item => item.lessonId === selectedLesson?.id)
  function refresh() {
    setCatalogError('')
    setHistoryError('')
    setReload(value => value + 1)
  }

  if (linkedAttemptId && /^[1-9]\d{0,18}$/.test(linkedAttemptId)) return <section className="pronunciation-screen">
    <a className="back-link" href="#/notifications"><Icon name="back" />Về thông báo</a>
    <PageHeading id="linked-pronunciation-title" title="Lượt luyện phát âm" />
    <AttemptResult id={linkedAttemptId} previousAttempts={history?.attempts ?? []}
      onSessionExpired={onSessionExpired} onFinished={refresh} speech={speech} canPlay onPlay={speech.stop} />
    <a className="back-link" href="#/pronunciation">Mở lịch sử phát âm</a>
  </section>

  return <section className="pronunciation-screen" aria-labelledby="pronunciation-title">
    {lessonId ? <a className="back-link" href={selectedDrillId ? `#/pronunciation?lesson=${lessonId}` : '#/pronunciation'}><Icon name="back" />{selectedDrillId ? 'Về danh sách mẫu câu' : 'Về chủ đề phát âm'}</a> : null}
    <PageHeading id="pronunciation-title" title={lessonId ? selectedLesson?.title ?? 'Bài luyện phát âm' : 'Luyện phát âm'} description={selectedDrillId ? drill ? modeName(drill.mode) : 'Luyện câu mẫu đã chọn.' : lessonId ? 'Chọn câu mẫu và kiểu luyện để bắt đầu.' : 'Chọn chủ đề, nghe câu mẫu và luyện bằng giọng của bạn.'} />
    <div className="pronunciation-layout"><div className="pronunciation-main">{!selectedDrillId && <div className="pronunciation-picker">
      {catalogError ? <p role="alert">{catalogError} <button type="button" onClick={refresh}>Tải lại</button></p> : null}
      {!catalog && !catalogError ? <p role="status">Đang tải bài phát âm…</p> : null}
      {catalog ? <>
        {!lessonId ? <>
          <header className="pronunciation-catalog-heading"><h2>Chọn chủ đề luyện</h2><span>{lessonGroups.length} chủ đề</span></header>
          <PronunciationTopics lessons={lessonGroups} />
        </> : null}
        {!drills.length ? <p>Chưa có bài phát âm khả dụng.</p> : null}
        {lessonId && <section className="pronunciation-drill-choices" aria-label="Các bài luyện">
          {selectedLesson ? <>
            <h2>Chọn câu mẫu</h2>
            <ul>{choices.map(item => <li key={item.id}>
              <a className="pronunciation-drill-option" href={`#/pronunciation?lesson=${item.lessonId}&drill=${item.id}`}>
                <span className="pronunciation-option-heading"><span className="pronunciation-option-mode"><Icon name={item.mode === 'SHADOWING' ? 'headphones' : 'microphone'} size={20} />{modeName(item.mode)}</span><span className="level-badge">{item.level}</span></span>
                <strong className="pronunciation-option-sentence" lang="en">{item.referenceText}</strong>
                <span className="pronunciation-option-footer" aria-hidden="true"><Icon name="chevron" size={20} /></span>
              </a>
            </li>)}</ul>
          </> : null}
        </section>}
      </> : null}</div>}
      {selectedDrillId && !catalog && !catalogError ? <p role="status">Đang tải bài luyện…</p> : null}
      {selectedDrillId && catalogError ? <p role="alert">{catalogError} <button type="button" onClick={refresh}>Tải lại</button></p> : null}
      {selectedDrillId && catalog && !drill ? <p role="status">Mẫu câu không còn khả dụng. Hãy quay lại để chọn mẫu câu khác.</p> : null}
      {drill && catalog ? <DrillRecorder key={drill.id} drill={drill} scoringAvailable={catalog.scoringAvailable} mic={mic} speech={speech} preview={preview}
        onSessionExpired={() => expired.current()} onSubmitted={id => {
          setAttemptId(id)
          setPage(0)
          refresh()
        }} /> : null}

      {attemptId !== undefined ? <AttemptResult key={attemptId} id={attemptId}
        previousAttempts={history?.attempts ?? []}
        onSessionExpired={() => expired.current()} onFinished={refresh}
        speech={speech} canPlay={mic.phase === 'idle'} onPlay={() => preview.current?.pause()} /> : null}
    </div>{!lessonId && <section className="pronunciation-history" aria-labelledby="pronunciation-history-title">
      <header className="pronunciation-section-heading"><Icon name="history" /><h2 id="pronunciation-history-title">Lịch sử phát âm</h2></header><p className="pronunciation-help">Mở một lượt để xem lại nhận xét.</p>
      {historyError ? <p role="alert">{historyError} <button type="button" onClick={refresh}>Tải lại</button></p> : null}
      {!history && !historyError ? <p role="status">Đang tải lịch sử…</p> : null}
      {history?.attempts.length === 0 ? <p className="pronunciation-history-empty">Chưa có lượt chấm trên trang này. Nghe mẫu và gửi một bản ghi để bắt đầu.</p> : null}
      {history?.attempts.length ? <div className="pronunciation-history-scroll" key={history.page} tabIndex={0} role="region" aria-label="Danh sách lịch sử phát âm"><ul className="pronunciation-history-list">{history.attempts.map(item => <li key={item.id}>
        <button className="pronunciation-history-row" type="button" aria-pressed={attemptId === item.id} onClick={() => setAttemptId(item.id)}>
          <span className={`pronunciation-history-icon ${item.status === 'SUCCEEDED' ? 'is-complete' : ''}`}><Icon name={item.status === 'SUCCEEDED' ? 'check' : 'microphone'} size={20} /></span>
          <span className="pronunciation-history-copy"><strong lang="en">{item.referenceText}</strong><small>{modeName(item.drillMode)}</small></span>
          <span className={`status-badge ${item.status === 'SUCCEEDED' ? 'status-success' : 'status-warning'}`} title={statusText(item.status, item.errorCode)}>{item.status === 'SUCCEEDED' ? 'Đã chấm' : inProgress(item.status) ? 'Đang xử lý' : 'Chưa có kết quả'}</span>
          <span className="pronunciation-history-score">{item.overall !== null ? <><strong>{item.overall}<small>/100 điểm</small></strong><meter min={0} max={100} value={item.overall} aria-label="Tổng điểm phát âm" /></> : <small>Chưa có điểm</small>}</span>
          <Icon name="chevron" size={20} />
        </button>
      </li>)}</ul></div> : null}
      {history && (history.attempts.length > 0 || page > 0) ? <nav className="pronunciation-pagination" aria-label="Phân trang lịch sử phát âm"><button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>Trang trước</button><span>Trang {page + 1}</span>
        <button type="button" disabled={!history.hasNext || page !== history.page} onClick={() => setPage(page + 1)}>Trang sau</button></nav> : null}

    </section>}</div>
  </section>
}

function PronunciationTopics({ lessons }: { lessons: { id: number; title: string }[] }) {
  const [page, setPage] = useState(0)
  const pageCount = Math.max(1, Math.ceil(lessons.length / 9))
  const currentPage = Math.min(page, pageCount - 1)
  const visibleLessons = lessons.slice(currentPage * 9, (currentPage + 1) * 9)

  return <div className="pronunciation-topic-pages">
    <div className="pronunciation-topic-carousel">
      <button className="pronunciation-topic-arrow is-previous" type="button" aria-label="Xem chủ đề trước" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}><Icon name="chevron" size={20} /></button>
      <ul className="pronunciation-topic-grid" aria-label="Các chủ đề luyện phát âm">
        {visibleLessons.map(item => <li key={item.id}><a className="pronunciation-topic-card" href={`#/pronunciation?lesson=${item.id}`}><strong>{item.title}</strong><Icon name="chevron" size={20} /></a></li>)}
      </ul>
      <button className="pronunciation-topic-arrow" type="button" aria-label="Xem chủ đề tiếp theo" disabled={currentPage + 1 >= pageCount} onClick={() => setPage(currentPage + 1)}><Icon name="chevron" size={20} /></button>
    </div>
    {pageCount > 1 ? <p className="pronunciation-topic-page" role="status">Trang {currentPage + 1}/{pageCount}</p> : null}
  </div>
}

function DrillRecorder({ drill, scoringAvailable, onSubmitted, onSessionExpired, mic, speech, preview }: {
  drill: Drill; scoringAvailable: boolean; onSubmitted: (id: number) => void; onSessionExpired: () => void
  mic: ReturnType<typeof usePronunciationRecorder>; speech: ReturnType<typeof useSpeech>
  preview: React.RefObject<HTMLAudioElement | null>
}) {
  const [posting, setPosting] = useState(false)
  const [error, setError] = useState('')
  const upload = useRef<AbortController | null>(null)
  useEffect(() => () => upload.current?.abort(), [])
  const busy = mic.phase !== 'idle'
  const tooLong = Boolean(mic.recording && mic.recording.seconds > 30)
  const sampleLines = drill.referenceText.split(/(?<=[.!?])\s+/)

  async function submit() {
    if (!mic.recording || upload.current || tooLong) return
    speech.stop()
    preview.current?.pause()
    const action = new AbortController()
    upload.current = action
    setPosting(true)
    setError('')
    const body = new FormData()
    body.set('requestId', mic.recording.key)
    body.set('audio', mic.recording.wav, 'recording.wav')
    try {
      const result = await mutateForm(`${api}/drills/${drill.id}/attempts`, body, action.signal) as Attempt
      if (action.signal.aborted) return
      mic.discard()
      onSubmitted(result.id)
    } catch (failure) {
      if (!action.signal.aborted) setError(showFailure(failure, onSessionExpired))
    } finally {
      if (!action.signal.aborted) {
        upload.current = null
        setPosting(false)
      }
    }
  }

  return <section className="pronunciation-practice" data-study-recording={mic.phase === 'recording'} aria-label="Bài luyện đã chọn">
    <div className="pronunciation-drill-meta"><span className="level-badge">{drill.level}</span><span>{drill.lessonTitle}</span></div>
    <h2>{modeName(drill.mode)}</h2>
    <p>{drill.mode === 'SHADOWING' ? 'Nghe mẫu, dừng phát rồi thu âm lời bạn vừa nghe.' : 'Đọc từ hoặc đoạn dưới đây bằng giọng của bạn.'}</p>
    <blockquote className="pronunciation-sample" lang="en-US">{drill.referenceText}</blockquote>
    <div className="pronunciation-actions">
      <button type="button" disabled={busy || posting} onClick={() => {
        preview.current?.pause()
        speech.play('sample', drill.referenceText)
      }}><Icon name="volume" />Nghe mẫu</button>
      <button type="button" disabled={busy || posting} onClick={() => {
        preview.current?.pause()
        speech.play('sample', drill.referenceText, 0.75)
      }}>Nghe chậm</button>
      {speech.playing === 'sample' ? <button type="button" onClick={speech.stop}>Dừng phát mẫu</button> : null}
    </div>
    {sampleLines.length > 1 ? <details className="pronunciation-line-details"><summary>Nghe từng câu mẫu</summary><ol className="pronunciation-sample-lines" aria-label="Nghe từng câu mẫu">{sampleLines.map((line, index) =>
      <li key={index}><span lang="en-US">{line}</span>{' '}
        <button type="button" disabled={busy || posting} onClick={() => {
          preview.current?.pause()
          speech.play('sample', line)
        }}>Nghe câu {index + 1}</button>
      </li>)}</ol></details> : null}
    {speech.speechError ? <p role="status">{speech.speechError}</p> : null}
    <div className="pronunciation-recording-area"><h3><Icon name="microphone" />Bản ghi của bạn</h3><p className="pronunciation-help">Có thể thu tối đa 60 giây. Để gửi chấm, hãy giữ bản ghi trong 30 giây.</p>
      {!mic.supported ? <p role="status">Trình duyệt này chưa hỗ trợ thu âm.</p> : null}
      {mic.phase === 'recording' ? <p className="pronunciation-recording-status"><span>Đang thu</span><span role="timer" aria-live="off">{mic.seconds} / 60 giây</span></p> : null}
      {mic.phase === 'permission' ? <p role="status">Đang chờ quyền micro…</p> : null}
      {mic.phase === 'converting' ? <p role="status">Đang chuẩn bị bản nghe lại…</p> : null}
      {mic.error ? <p role="alert">{mic.error}</p> : null}
      <div className="pronunciation-actions">
        {!busy && mic.supported ? <button className="button-primary" type="button" disabled={posting} onClick={() => {
          speech.stop()
          preview.current?.pause()
          setError('')
          void mic.start()
        }}><Icon name="microphone" />{mic.recording ? 'Thu lại' : 'Bắt đầu thu'}</button> : null}
        {mic.phase === 'recording' ? <button className="button-danger" type="button" onClick={mic.stop}><Icon name="close" />Dừng thu</button> : null}
        {busy || mic.recording ? <button type="button" disabled={posting} onClick={() => {
          preview.current?.pause()
          mic.discard()
          setError('')
        }}>Hủy bản ghi</button> : null}
      </div>
      {mic.recording ? <div className="pronunciation-preview">
        <p>Nghe lại bản ghi của bạn</p>
        <audio ref={preview} controls preload="metadata" src={mic.recording.url} onPlay={speech.stop} />
        {tooLong ? <p role="alert">Bản ghi dài hơn 30 giây. Hãy thu lại một đoạn ngắn hơn để gửi chấm.</p> : null}
        <p>Khi bấm gửi, bản ghi được chuyển đến hệ thống chấm phát âm để phân tích, có thể qua Microsoft Azure hoặc dịch vụ chấm phát âm local tùy cấu hình. Tệp tạm được dọn sau khi xử lý, với hạn lưu 1 giờ.</p>
        <button className="button-primary" type="button" disabled={!scoringAvailable || posting || tooLong} onClick={() => void submit()}>
          {posting ? 'Đang gửi…' : error ? 'Gửi lại bản này' : 'Gửi chấm'}
        </button>
      </div> : null}
      {!scoringAvailable ? <p role="status">Chấm phát âm chưa khả dụng. Bạn vẫn có thể nghe mẫu, thu âm và nghe lại trên thiết bị.</p> : null}
      {error ? <p role="alert">{error}</p> : null}
    </div>
  </section>
}

function AttemptResult({ id, previousAttempts, onSessionExpired, onFinished, speech, canPlay, onPlay }: {
  id: number | string; previousAttempts: Attempt[]; onSessionExpired: () => void; onFinished: () => void
  speech: ReturnType<typeof useSpeech>; canPlay: boolean; onPlay: () => void
}) {
  const [attempt, setAttempt] = useState<Attempt | null>(null)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const callbacks = useRef({ onSessionExpired, onFinished })
  useEffect(() => { callbacks.current = { onSessionExpired, onFinished } }, [onSessionExpired, onFinished])

  useEffect(() => {
    const action = new AbortController()
    let timer = 0
    let wasPending = false
    async function load() {
      try {
        const value = await getJson(`${api}/attempts/${id}`, action.signal) as Attempt
        if (action.signal.aborted) return
        setAttempt(value)
        if (inProgress(value.status)) {
          wasPending = true
          timer = window.setTimeout(() => void load(), 2500)
        } else if (wasPending) {
          callbacks.current.onFinished()
        }
      } catch (failure) {
        if (!action.signal.aborted) setError(showFailure(failure, callbacks.current.onSessionExpired))
      }
    }
    void load()
    return () => { action.abort(); window.clearTimeout(timer) }
  }, [id, retry])

  return <section className="pronunciation-result" aria-label="Kết quả chấm">
    <h2>Kết quả phát âm</h2>
    {error ? <p role="alert">{error} <button type="button" onClick={() => {
      setError('')
      setRetry(retry + 1)
    }}>Tải lại kết quả</button></p> : null}
    {!attempt && !error ? <p role="status">Đang tải kết quả…</p> : null}
    {attempt ? <>
      <p role="status" className="notice">{statusText(attempt.status, attempt.errorCode)}</p>
      <div className="pronunciation-result-text"><h3>Câu mẫu</h3>
        {attempt.referenceText.split(/(?<=[.!?])\s+/).map((sentence, index) => <div className="actions" key={index}>
          <span lang="en-US">{sentence}</span>
          <SavePracticePhrase key={sentence} text={sentence} onSessionExpired={onSessionExpired} />
        </div>)}
      </div>
      {attempt.recognizedText ? <div className="pronunciation-result-text"><h3>Lời nhận dạng</h3><p lang="en-US">{attempt.recognizedText}</p></div> : null}
      {attempt.status === 'SUCCEEDED' ? <>
        <dl className="pronunciation-scores">
          {(Object.keys(scoreLabels) as (keyof typeof scoreLabels)[]).map(metric => {
            const score = attempt[metric]
            return score === null ? null : <div key={metric}><dt>{scoreLabels[metric]}</dt>
              <dd>{score.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}/100</dd></div>
          })}
        </dl>
        {(() => {
          const prev = previousAttempts.find(a => a.id < attempt.id && a.drillId === attempt.drillId
            && a.referenceText === attempt.referenceText && a.locale === attempt.locale
            && a.assessmentVersion === attempt.assessmentVersion && a.status === 'SUCCEEDED' && a.overall !== null)
          if (!prev || prev.overall === null || attempt.overall === null) return null
          const delta = Math.round((attempt.overall - prev.overall) * 10) / 10
          return <p className="notice" role="status">
            <strong>So sánh với lần trước:</strong> {prev.overall} → {attempt.overall}/100 ({delta >= 0 ? `+${delta}` : delta} điểm)
          </p>
        })()}
        {attempt.words.length ? <>
          <p className="pronunciation-help">Bấm vào từng từ để nghe giọng mẫu. Dùng nhãn dưới từ để chọn phần cần luyện lại.</p>
          <div className="pronunciation-word-chips" aria-label="Đánh giá phát âm từng từ">
            {attempt.words.map((word, index) => {
              const { label, tone } = wordAssessment(word)
              const ipa = word.phonemes.map(s => s.expectedIpa).join('')
              return <button key={index} type="button" disabled={!canPlay}
                className={`pronunciation-chip-btn${tone ? ' is-' + tone : ''}`}
                onClick={() => { onPlay(); speech.play(`word-${index}`, word.word) }}>
                <span lang="en-US" className="pronunciation-chip-word">{word.word}</span>
                {ipa ? <span lang="en" className="pronunciation-chip-ipa">/{ipa}/</span> : null}
                <span>{label}</span>
              </button>
            })}
          </div>
          <ul className="pronunciation-tips">
            {attempt.words.some(w => w.errorCode === 'OMISSION') ? <li><strong>Bị lướt / thiếu:</strong> <span lang="en">{attempt.words.filter(w => w.errorCode === 'OMISSION').map(w => w.word).join(', ')}</span> — hãy đọc đầy đủ từ này.</li> : null}
            {attempt.words.some(w => w.errorCode === 'INSERTION') ? <li><strong>Đọc thêm từ:</strong> <span lang="en">{attempt.words.filter(w => w.errorCode === 'INSERTION').map(w => w.word).join(', ')}</span>. Nghe lại cả câu và bám sát mẫu.</li> : null}
            {attempt.words.some(w => wordAssessment(w).label === 'Cần luyện lại') ? <li>Nghe mẫu những từ cần luyện lại, đọc chậm từng từ rồi ghép vào câu.</li> : null}
            {attempt.words.some(w => w.errorCode === 'MONOTONE') ? <li><strong>Cần nhấn mạnh:</strong> <span lang="en">{attempt.words.filter(w => w.errorCode === 'MONOTONE').map(w => w.word).join(', ')}</span> (nói nhẹ các từ nối xung quanh).</li> : null}
            {articulationHintsFor(attempt.words).map((hint, idx) => <li key={`ipa-${idx}`}><strong>Khẩu hình gợi ý:</strong> {hint}</li>)}
          </ul>
        </> : null}
        {speech.playing?.startsWith('word-') ? <button type="button" onClick={speech.stop}>Dừng nghe từ</button> : null}
        {speech.speechError ? <p role="status">{speech.speechError}</p> : null}
      </> : null}
    </> : null}
  </section>
}
