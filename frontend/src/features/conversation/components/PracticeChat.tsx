import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { ApiError, getJson, mutateForm, mutateJson } from '../../../shared/api/client'
import { recordingType, toWave } from '../../../shared/lib/audio/recording'
import { PageHeading } from '../../../shared/ui/PageHeading'
import { Icon } from '../../../shared/ui/Icon'
import { SavePracticePhrase } from '../../learning/components/SavePracticePhrase'
import { SessionFeedback } from '../../feedback/components/SessionFeedback'
import { VoiceTurn } from './VoiceTurn'
import { useSpeech } from '../../../shared/hooks/useSpeech'
import type { PracticeMode } from '../types'
import { AssistantMessage } from './AssistantMessage'
import { MessageExplanation } from './MessageExplanation'
import '../styles/practice-chat.css'

type Operation = { id: string; task: string; status: string; errorCode: string | null; retryable: boolean; retryNotBefore: string | null }
type Hint = { messageId: string; operationId: string | null; status: string; hint: string | null
  errorCode: string | null; retryable: boolean; retryNotBefore: string | null }
type PronunciationWord = {
  word: string; accuracy: number | null; errorCode: string | null
  phonemes: { expectedIpa: string; accuracy: number | null }[]
}
type Pronunciation = {
  status: string; errorCode?: string | null; overall: number | null; accuracy: number | null; fluency: number | null
  recognizedText?: string | null; words?: PronunciationWord[]
}

const wordNotes: Record<string, string> = {
  MISPRONUNCIATION: 'Cần đọc rõ hơn',
  OMISSION: 'Bị lướt / thiếu từ',
  UNEXPECTEDBREAK: 'Ngắt hơi chưa tự nhiên',
  MISSINGBREAK: 'Nên ngắt nhẹ chỗ này',
  MONOTONE: 'Cần nhấn mạnh từ này',
}

type TurnCoach = {
  messageId: string
  answeredQuestion: boolean
  relevanceFeedbackVi: string
  grammarOk: boolean
  grammarFeedbackVi: string
  correctedSentence: string
  correctedSentenceIpa?: string
  vocabularyLevel: string
  levelMatchVi: string
  vocabularyTipVi: string
  naturalExpression?: string
  naturalExpressionIpa?: string
  naturalNuanceVi?: string
  similarExample?: string
  similarExampleIpa?: string
  vocabularySuggestions?: { expression: string; meaningVi: string; ipa: string }[]
}

function normalizeTokens(text: string) {
  return text.toLowerCase().match(/[a-z']+/g) ?? []
}

function wordTier(word: PronunciationWord, mismatched = false): 'good' | 'fair' | 'poor' {
  if (mismatched || word.errorCode === 'MISPRONUNCIATION' || word.errorCode === 'OMISSION' || (word.accuracy !== null && word.accuracy < 65)) {
    return 'poor'
  }
  if (word.errorCode === 'MONOTONE' || (word.accuracy !== null && word.accuracy < 84)) {
    return 'fair'
  }
  return 'good'
}

function PronunciationDetails({ result, content, speech }: {
  result: Pronunciation
  content: string
  speech: ReturnType<typeof useSpeech>
}) {
  const words = result.words ?? []
  const expectedTokens = normalizeTokens(content)
  const expectedSet = new Set(expectedTokens)
  const recognizedNormalized = normalizeTokens(result.recognizedText ?? '').join(' ')
  const contentNormalized = expectedTokens.join(' ')
  const transcriptMismatch = Boolean(recognizedNormalized && contentNormalized && recognizedNormalized !== contentNormalized)

  const tiers = words.map(w => {
    const token = w.word.toLowerCase().replace(/[^a-z']/g, '')
    const mismatched = Boolean(expectedSet.size > 0 && token && !expectedSet.has(token))
    return { word: w, mismatched, tier: wordTier(w, mismatched) }
  })

  const stressWords = tiers.filter(t => t.word.errorCode === 'MONOTONE').map(t => t.word.word)
  const omittedWords = tiers.filter(t => t.word.errorCode === 'OMISSION').map(t => t.word.word)
  const mismatchedWords = tiers.filter(t => t.mismatched).map(t => t.word.word)
  const clarifyWords = tiers.filter(t => !t.mismatched && t.word.errorCode !== 'OMISSION' && t.tier === 'poor').map(t => t.word.word)
  const fairWords = tiers.filter(t => !t.mismatched && t.word.errorCode !== 'MONOTONE' && t.tier === 'fair').map(t => t.word.word)

  return <div className="coach-section">
    <div className="coach-section-title">
      <strong>Phát âm &amp; Ngữ điệu</strong>
      <button type="button" className="coach-listen-btn" onClick={() => speech.play(`sample-${content}`, content, 0.85)}>
        <Icon name="volume" size={20} />Nghe mẫu
      </button>
    </div>
    {transcriptMismatch && result.recognizedText ? <p className="coach-muted">
      <strong>Hệ thống nghe thành:</strong> “<span lang="en">{result.recognizedText}</span>” (khác với câu bạn xác nhận).
    </p> : null}
    {tiers.length ? <div className="pronunciation-word-chips" aria-label="Đánh giá phát âm từng từ">
      {tiers.map(({ word, mismatched, tier }, index) => {
        const ipa = word.phonemes?.map(p => p.expectedIpa).join('') ?? ''
        const note = mismatched
          ? 'Phát âm lệch khiến hệ thống nghe nhầm sang từ khác'
          : word.errorCode && wordNotes[word.errorCode]
            ? wordNotes[word.errorCode]
            : (tier === 'good' ? 'Phát âm tốt' : tier === 'fair' ? 'Cần đọc rõ hơn' : 'Cần luyện lại từ này')
        return <span key={index} className={`pronunciation-chip-col is-${tier}`} title={note}>
          <span lang="en" className="pronunciation-chip-word">{word.word}</span>
          {ipa ? <span lang="en" className="pronunciation-chip-ipa">/{ipa}/</span> : null}
        </span>
      })}
    </div> : null}
    <ul className="pronunciation-tips">
      {mismatchedWords.length > 0 ? <li><strong>Nghe nhầm sang từ khác:</strong> <span lang="en">{mismatchedWords.join(', ')}</span> — âm phát ra bị lệch khỏi từ bạn định nói.</li> : null}
      {omittedWords.length > 0 ? <li><strong>Bị lướt / thiếu:</strong> <span lang="en">{omittedWords.join(', ')}</span> — hãy đọc đầy đủ từ này.</li> : null}
      {clarifyWords.length > 0 ? <li><strong>Chưa rõ:</strong> <span lang="en">{clarifyWords.join(', ')}</span> — bấm Nghe mẫu, tách rõ từng âm tiết rồi đọc lại.</li> : null}
      {fairWords.length > 0 ? <li><strong>Âm cuối nhẹ / chưa nét:</strong> <span lang="en">{fairWords.join(', ')}</span> — chú ý bật rõ âm cuối.</li> : null}
      {stressWords.length > 0 ? <li><strong>Cần nhấn mạnh:</strong> <span lang="en">{stressWords.join(', ')}</span> (nói nhẹ các từ nối xung quanh).</li> : null}
      {mismatchedWords.length === 0 && omittedWords.length === 0 && clarifyWords.length === 0 && fairWords.length === 0 && stressWords.length === 0
        ? <li>Phát âm rõ ràng và ngữ điệu tự nhiên!</li> : null}
    </ul>
  </div>
}

function CoachPracticeMic({ sessionId, reference, speech, onSessionExpired, acquireMic, micInUseByVoice }: {
  sessionId: string
  reference: string
  speech: ReturnType<typeof useSpeech>
  onSessionExpired: () => void
  acquireMic: () => (() => void) | null
  micInUseByVoice: boolean
}) {
  const [recording, setRecording] = useState(false)
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState('')
  const [retryResult, setRetryResult] = useState<Pronunciation | null>(null)
  const recorderRef = useRef<{ recorder: MediaRecorder; stream: MediaStream; releaseMic: () => void } | null>(null)
  const generation = useRef(0)
  const [starting, setStarting] = useState(false)
  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const request = useRef<AbortController | null>(null)
  const codec = recordingType()

  useEffect(() => () => {
    generation.current++
    if (stopTimer.current) clearTimeout(stopTimer.current)
    request.current?.abort()
    const active = recorderRef.current
    if (active) {
      active.recorder.onstop = null
      if (active.recorder.state !== 'inactive') active.recorder.stop()
      active.stream.getTracks().forEach(track => track.stop())
      active.releaseMic()
      recorderRef.current = null
    }
  }, [])

  const [pendingClip, setPendingClip] = useState<Blob | null>(null)

  async function submitClip() {
    if (!pendingClip || checking) return
    const blob = pendingClip
    const version = generation.current
    setPendingClip(null)
    setError('')
    setChecking(true)
    try {
      const wav = await toWave(blob, 30)
      if (version !== generation.current) return
      const form = new FormData()
      form.set('file', wav, 'coach-retry.wav')
      form.set('reference', reference)
      form.set('clientRequestId', crypto.randomUUID())
      const controller = new AbortController()
      request.current = controller
      const res = await mutateForm(`practice-sessions/${sessionId}/coach-practice`, form, controller.signal) as {
        recognizedText?: string; overall?: number; accuracy?: number; fluency?: number
        words?: { word: string; accuracy: number | null; errorCode: string | null; phonemes?: { expectedIpa: string; accuracy: number | null }[] }[]
      }
      if (version !== generation.current) return
      setRetryResult({
        status: 'SUCCEEDED',
        overall: res.overall ?? null,
        accuracy: res.accuracy ?? null,
        fluency: res.fluency ?? null,
        recognizedText: res.recognizedText ?? '',
        words: (res.words ?? []).map(w => ({
          word: w.word,
          accuracy: w.accuracy ?? null,
          errorCode: w.errorCode,
          phonemes: (w.phonemes ?? []).map(p => ({ expectedIpa: p.expectedIpa, accuracy: p.accuracy })),
        })),
      })
    } catch (failure) {
      if (version !== generation.current) return
      if (failure instanceof ApiError && failure.status === 401) onSessionExpired()
      else setError(failure instanceof Error ? failure.message : 'Chưa chấm được lần đọc lại.')
    } finally {
      if (version === generation.current) setChecking(false)
    }
  }

  async function toggleMic() {
    if (checking || starting) return
    if (recording && recorderRef.current) {
      const { recorder } = recorderRef.current
      if (recorder.state === 'recording') recorder.stop()
      return
    }
    if (!codec) { setError('Trình duyệt chưa hỗ trợ ghi âm.'); return }
    const releaseMic = acquireMic()
    if (!releaseMic) return
    setError('')
    setPendingClip(null)
    setRetryResult(null)
    const version = generation.current
    setStarting(true)
    let stream: MediaStream | undefined
    try {
      speech.stop()
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } })
      if (version !== generation.current) { stream.getTracks().forEach(t => t.stop()); releaseMic(); return }
      const recorder = new MediaRecorder(stream, { mimeType: codec, audioBitsPerSecond: 64_000 })
      const activeStream = stream
      const chunks: Blob[] = []
      recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data) }
      recorder.onstop = async () => {
        activeStream.getTracks().forEach(t => t.stop())
        releaseMic()
        recorderRef.current = null
        if (stopTimer.current) clearTimeout(stopTimer.current)
        if (version !== generation.current) return
        setRecording(false)
        const blob = new Blob(chunks, { type: recorder.mimeType || codec })
        if (blob.size) setPendingClip(blob)
        else setError('Bản ghi trống. Hãy ghi lại.')
      }
      recorder.onerror = () => {
        recorder.onstop = null
        if (recorder.state !== 'inactive') recorder.stop()
        activeStream.getTracks().forEach(t => t.stop())
        releaseMic()
        recorderRef.current = null
        if (stopTimer.current) clearTimeout(stopTimer.current)
        if (version === generation.current) { setRecording(false); setError('Ghi âm bị gián đoạn. Hãy thử lại.') }
      }
      recorder.start()
      recorderRef.current = { recorder, stream, releaseMic }
      setRecording(true)
      stopTimer.current = setTimeout(() => {
        if (recorder.state === 'recording') recorder.stop()
      }, 30_000)
    } catch {
      stream?.getTracks().forEach(t => t.stop())
      releaseMic()
      if (version === generation.current) setError('Không truy cập được micro.')
    } finally {
      if (version === generation.current) setStarting(false)
    }
  }

  return <div className="coach-retry-box">
    <p className="coach-muted">Ghi tối đa 30 giây. Bản ghi chỉ được gửi khi bạn bấm “Gửi chấm”.</p>
    <div className="coach-section-title">
      <strong>Đọc lại câu này để kiểm tra</strong>
      <button type="button" className={recording ? 'button-danger coach-mic-btn' : 'button-primary coach-mic-btn'}
        disabled={checking || starting || micInUseByVoice} onClick={() => void toggleMic()}>
        <Icon name={recording ? 'close' : 'microphone'} size={20} />
        {recording ? 'Dừng thu' : checking ? 'Đang chấm…' : starting ? 'Đang chờ quyền micro…' : pendingClip ? 'Ghi lại' : 'Bấm đọc lại'}
      </button>
    </div>
    {pendingClip && <div className="actions">
      <span role="status">Đã dừng thu. Bản ghi chưa được gửi.</span>
      <button type="button" className="button-primary" onClick={() => void submitClip()}>Gửi chấm</button>
      <button type="button" onClick={() => setPendingClip(null)}>Hủy bản đọc</button>
    </div>}
    {micInUseByVoice ? <p role="status" className="coach-muted">Phần ghi hội thoại đang dùng micro.</p> : null}
    {error ? <p role="alert" className="form-error">{error}</p> : null}
    {retryResult ? <PronunciationDetails result={retryResult} content={reference} speech={speech} /> : null}
  </div>
}

type CoachError = { message: string; retryAt?: number }

function coachFailure(failure: unknown): CoachError {
  if (!(failure instanceof ApiError)) {
    return { message: 'Không nhận được phản hồi. Thử lại có thể dùng thêm hạn mức Gemini.', retryAt: Date.now() }
  }
  const delay = failure.retryAfterSeconds ??
    (['COACH_BUSY', 'ADMISSION_BUSY', 'ADMISSION_UNAVAILABLE'].includes(failure.code) ? 3 : undefined)
  return { message: failure.message, retryAt: delay === undefined ? undefined : Date.now() + delay * 1000 }
}

function CoachFailure({ error, busy, onRetry }: { error: CoachError; busy: boolean; onRetry: () => void }) {
  const { retryAt } = error
  const [now, setNow] = useState(Date.now)
  const remaining = retryAt === undefined ? 0 : Math.max(0, Math.ceil((retryAt - now) / 1000))
  useEffect(() => {
    if (!remaining) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [remaining])
  return <div className="coach-error">
    <p role="alert">{error.message}</p>
    {retryAt !== undefined && <button type="button" disabled={busy || remaining > 0} onClick={onRetry}>
      {remaining > 0 ? `Thử lại sau ${remaining} giây` : 'Thử phân tích lại'}
    </button>}
  </div>
}

function PersonalizedCoachPanel({ sessionId, selectedLine, targetLevel, speech, coachMap, loadingId, errorMap, onAnalyze, onSessionExpired, acquireMic, micInUseByVoice }: {
  sessionId: string
  selectedLine: { id: string; content: string; pronunciation?: Pronunciation | null } | null
  targetLevel: string
  speech: ReturnType<typeof useSpeech>
  coachMap: Record<string, TurnCoach>
  loadingId: string | null
  errorMap: Record<string, CoachError | undefined>
  onAnalyze: (messageId: string, retry?: boolean) => void
  onSessionExpired: () => void
  acquireMic: () => (() => void) | null
  micInUseByVoice: boolean
}) {
  if (!selectedLine) {
    return <aside id="practice-coach" tabIndex={-1} className="practice-coach-panel" aria-label="Góp ý cá nhân hóa">
      <div className="coach-empty">
        <Icon name="lightbulb" size={24} />
        <h3>Góp ý cá nhân hóa ({targetLevel})</h3>
        <p>Sau khi gửi câu trả lời đầu tiên, bạn có thể chọn phân tích từng câu.</p>
      </div>
    </aside>
  }

  const coach = coachMap[selectedLine.id]
  const loading = loadingId === selectedLine.id
  const error = errorMap[selectedLine.id]
  const pron = selectedLine.pronunciation

  return <aside id="practice-coach" tabIndex={-1} className="practice-coach-panel" aria-label="Góp ý cá nhân hóa" data-session={sessionId}>
    <header className="coach-panel-header">
      <div className="coach-said-wrap">
        <h3>Câu bạn vừa nói</h3>
        <div className="coach-said-row">
          <p className="coach-quote" lang="en">“{selectedLine.content}”</p>
          <button type="button" className="practice-icon-button coach-speak-btn" title="Nghe câu của bạn bằng giọng mẫu" aria-label="Nghe câu của bạn bằng giọng mẫu"
            onClick={() => speech.play(`said-${selectedLine.id}`, selectedLine.content, 0.9)}>
            <Icon name="volume" size={20} />
          </button>
        </div>
      </div>
      <span className="level-badge">Mục tiêu {targetLevel}</span>
    </header>

    {loading ? <p className="coach-loading" role="status">Đang phân tích câu trả lời, ngữ pháp và từ vựng…</p> : null}
    {error && <CoachFailure key={selectedLine.id} error={error} busy={loadingId !== null}
      onRetry={() => onAnalyze(selectedLine.id, true)} />}

    {coach ? <>
      <div className="coach-badges">
        <span className={`status-badge ${coach.answeredQuestion ? 'is-ok' : 'status-warning'}`}>
          {coach.answeredQuestion ? '✓ Phù hợp ngữ cảnh' : '⚠ Cần bám vào ngữ cảnh'}
        </span>
        <span className={`status-badge ${coach.grammarOk ? 'is-ok' : 'status-warning'}`}>
          {coach.grammarOk ? '✓ Ngữ pháp ổn' : '⚠ Cần chỉnh ngữ pháp'}
        </span>
      </div>

      {!coach.answeredQuestion ? <div className="coach-callout is-warning">
        <strong>Cách bám vào ngữ cảnh</strong>
        <p>{coach.relevanceFeedbackVi}</p>
      </div> : null}

      <div className="coach-section coach-suggestion-box">
        <div className="coach-section-title">
          <strong>Câu gợi ý nên nói</strong>
          <button type="button" className="coach-listen-btn" onClick={() => speech.play(`coach-${selectedLine.id}`, coach.correctedSentence, 0.9)}>
            <Icon name="volume" size={20} />Nghe câu gợi ý
          </button>
        </div>
        <p className="coach-corrected" lang="en">{coach.correctedSentence}</p>
        {coach.correctedSentenceIpa ? <p className="coach-ipa" lang="en">{coach.correctedSentenceIpa}</p> : null}
      </div>

      <div className="coach-section">
        <strong>Ngữ pháp &amp; Trình độ {targetLevel}</strong>
        <p>{coach.grammarFeedbackVi}</p>
        <p className="coach-muted">{coach.levelMatchVi}</p>
      </div>

      <div className="coach-section">
        <strong>Gợi ý từ vựng</strong>
        <p>{coach.vocabularyTipVi}</p>
        {!!coach.vocabularySuggestions?.length && <ul>{coach.vocabularySuggestions.map((item, index) => <li key={index}>
          <strong lang="en">{item.expression}</strong>{item.ipa && <> · <span>{item.ipa}</span></>}
          <p>{item.meaningVi}</p>
          <SavePracticePhrase key={`${selectedLine.id}:${item.expression}`} text={item.expression}
            meaningVi={item.meaningVi} ipa={item.ipa} onSessionExpired={onSessionExpired} />
        </li>)}</ul>}
      </div>

      {coach.naturalExpression ? <div className="coach-section">
        <div className="coach-section-title">
          <strong>Cách nói tự nhiên hơn</strong>
          <button type="button" className="coach-listen-btn" onClick={() => speech.play(`natural-${selectedLine.id}`, coach.naturalExpression ?? '', 0.9)}>
            <Icon name="volume" size={20} />Nghe mẫu
          </button>
        </div>
        <p className="coach-corrected" lang="en">{coach.naturalExpression}</p>
        {coach.naturalExpressionIpa && <p className="coach-ipa">{coach.naturalExpressionIpa}</p>}
        <SavePracticePhrase key={coach.naturalExpression} text={coach.naturalExpression}
          ipa={coach.naturalExpressionIpa} onSessionExpired={onSessionExpired} />
        {coach.naturalNuanceVi ? <p className="coach-muted">{coach.naturalNuanceVi}</p> : null}
        {coach.similarExample ? <p className="coach-muted"><strong>Ví dụ tương tự:</strong> <span lang="en">{coach.similarExample}</span></p> : null}
        {coach.similarExampleIpa && <p className="coach-ipa">{coach.similarExampleIpa}</p>}
      </div> : null}

      <CoachPracticeMic key={selectedLine.id} sessionId={sessionId} reference={coach.correctedSentence} speech={speech}
        onSessionExpired={onSessionExpired} acquireMic={acquireMic} micInUseByVoice={micInUseByVoice} />
      <SavePracticePhrase key={coach.correctedSentence} text={coach.correctedSentence}
        ipa={coach.correctedSentenceIpa} onSessionExpired={onSessionExpired} />
    </> : !loading && !error ? <button type="button" className="button-primary" disabled={loadingId !== null} onClick={() => onAnalyze(selectedLine.id)}>
      <Icon name="lightbulb" size={20} />{loadingId ? 'Đang phân tích câu khác…' : 'Phân tích câu này'}
    </button> : null}

    {pron ? <div className="coach-pron-wrap">
      {pron.status === 'SUCCEEDED'
        ? <PronunciationDetails result={pron} content={selectedLine.content} speech={speech} />
        : <p className="coach-muted">{pronunciationStatus(pron)}</p>}
    </div> : null}
  </aside>
}

function scoreLabel(value: number | null) {
  return value !== null && Number.isFinite(value) ? value.toLocaleString('vi-VN', { maximumFractionDigits: 1 }) : '—'
}

function PronunciationScoreSummary({ result }: { result: Pronunciation }) {
  return <dl className="pronunciation-score-summary" aria-label="Điểm phát âm của lượt nói">
    {([['Tổng điểm', result.overall], ['Chính xác', result.accuracy], ['Trôi chảy', result.fluency]] as const).map(([label, value]) =>
      <div key={label}><dt>{label}</dt><dd>{scoreLabel(value)}{value !== null && <small>/100</small>}</dd></div>)}
  </dl>
}

function pronunciationScores(result: Pronunciation) {
  return [
    result.overall === null ? null : `Tổng ${result.overall}/100`,
    result.accuracy === null ? null : `Chính xác ${result.accuracy}/100`,
    result.fluency === null ? null : `Trôi chảy ${result.fluency}/100`,
  ].filter(Boolean).join(' · ')
}

function pronunciationPending(result: Pronunciation) {
  return ['PENDING_PREPARATION', 'PENDING', 'RUNNING'].includes(result.status)
}

function pronunciationStatus(result: Pronunciation) {
  if (pronunciationPending(result)) return 'Đang chấm phát âm. Bạn có thể tiếp tục hội thoại.'
  if (result.status === 'NOT_RECORDED') return 'Chưa có thông tin chấm phát âm cho lượt này.'
  if (result.status === 'INSUFFICIENT_EVIDENCE') return 'Hệ thống chưa nhận được đủ tiếng nói rõ để chấm. Hãy thử nói rõ hơn ở lượt tiếp theo.'
  switch (result.errorCode) {
    case 'PRONUNCIATION_QUOTA': return 'Câu này chưa được chấm vì bạn đã hết lượt chấm phát âm trong ngày.'
    case 'PRONUNCIATION_PROVIDER_QUOTA': return 'Khi bạn gửi câu này, hệ thống đã hết lượt chấm phát âm trong ngày.'
    case 'AZURE_QUOTA': return 'Đã chạm hạn mức chấm phát âm. Hãy thử sau.'
    case 'TOO_LONG': return 'Bản ghi vượt giới hạn chấm phát âm 30 giây.'
    case 'AUDIO_EXPIRED': return 'Bản ghi đã hết hạn để chấm phát âm.'
    case 'ASSESSMENT_DISABLED': return 'Chấm phát âm đang tắt hoặc chưa khả dụng.'
    case 'ASSESSMENT_NOT_REQUESTED': return 'Lượt này chưa yêu cầu chấm phát âm.'
    case 'PREPARATION_FAILED':
    case 'ASSESSMENT_UNAVAILABLE': return 'Chưa thể chuẩn bị lượt chấm phát âm.'
    case 'AUDIO_MISSING':
    case 'AUDIO_UNAVAILABLE':
      return 'Không tìm thấy bản ghi để chấm phát âm.'
    case 'AZURE_INVALID_RESULT': return 'Hệ thống trả kết quả chấm thiếu hoặc sai định dạng.'
    case 'AZURE_REJECTED':
    case 'AZURE_SDK_UNAVAILABLE':
    case 'AZURE_UNAVAILABLE': return 'Dịch vụ chấm phát âm chưa xử lý được yêu cầu.'
    default: return result.status === 'UNKNOWN' ? 'Chưa xác định được kết quả chấm phát âm.' : 'Lượt này chưa có điểm phát âm.'
  }
}
type Practice = {
  id: string; status: string; mode: PracticeMode; title: string; selectedLevel: string; learnerRole: string; aiRole: string
  communicationGoal: string; contextDescription: string; learnerTurns: number; maxLearnerTurns: number
  pronunciationAvailable: boolean
  messages: { id: string; sender: string; content: string; pronunciation?: Pronunciation | null }[]
  turns: { clientRequestId: string; requestId: string; turnNo: number; status: string }[]
  operation: Operation | null; hint: Hint | null
}

function practice(value: unknown): Practice {
  const result = value as Partial<Practice> | null
  if (!result || typeof result.id !== 'string' || typeof result.title !== 'string' ||
      (result.mode !== 'TEXT' && result.mode !== 'VOICE') ||
      !Array.isArray(result.messages) || !Array.isArray(result.turns)) {
    throw new Error('Phản hồi buổi luyện không hợp lệ.')
  }
  return result as Practice
}

function operationError(code: string | null) {
  if (code === 'PROVIDER_RATE_LIMIT') return 'Dịch vụ đang bận. Hãy thử lại sau.'
  if (code === 'PROVIDER_AUTH') return 'Dịch vụ hội thoại chưa xác thực được. Hãy báo quản trị viên.'
  return 'Chưa nhận được phản hồi phù hợp từ AI.'
}

export function PracticeChat({ id, linkedPronunciationId, onSessionExpired }: {
  id: string; linkedPronunciationId?: string; onSessionExpired: () => void
}) {
  const [data, setData] = useState<Practice | null>(null)
  const [error, setError] = useState('')
  const [pending, setPending] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [draft, setDraft] = useState('')
  const [ack, setAck] = useState(false)
  const [hintAck, setHintAck] = useState<string | null>(null)
  const [voiceBusy, setVoiceBusy] = useState(false)
  const [capturing, setCapturing] = useState(false)
  const [micOwner, setMicOwner] = useState<'voice' | 'coach' | null>(null)
  const microphone = useRef<symbol | null>(null)
  const [keyboardOpen, setKeyboardOpen] = useState(false)
  const [selectedTurnId, setSelectedTurnId] = useState<string | null>(null)
  const [coachMap, setCoachMap] = useState<Record<string, TurnCoach>>({})
  const [coachLoadingId, setCoachLoadingId] = useState<string | null>(null)
  const [coachErrorMap, setCoachErrorMap] = useState<Record<string, CoachError | undefined>>({})
  const coachQueue = useRef(Promise.resolve())
  const queuedCoachIds = useRef(new Set<string>())
  const coachLifecycle = useRef<AbortController | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    coachLifecycle.current = controller
    return () => controller.abort()
  }, [])
  const [following, setFollowing] = useState(true)
  const keyboardField = useRef<HTMLTextAreaElement>(null)
  const sending = useRef(false)
  const transcript = useRef<HTMLOListElement>(null)
  const followMessages = useRef(true)
  const speech = useSpeech()
  const lastAutoPlayedId = useRef<string | null>(null)
  const draftKey = useRef<{ text: string; id: string } | null>(null)
  const hintKey = useRef<{ messageId: string; clientRequestId: string } | null>(null)
  const statusRead = useRef<AbortController | null>(null)
  const busy = data?.operation?.status === 'RUNNING' || data?.operation?.status === 'PENDING'

  const assessments = data?.messages.flatMap(line => line.pronunciation ? [line.pronunciation] : []) ?? []
  const scoringCount = assessments.filter(pronunciationPending).length
  useEffect(() => {
    if (followMessages.current && transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight
  }, [data?.messages.length])
  const scored = data?.messages.flatMap(line => {
    const scores = line.pronunciation?.status === 'SUCCEEDED' ? pronunciationScores(line.pronunciation) : ''
    return scores && line.pronunciation ? [{ id: line.id, content: line.content, result: line.pronunciation }] : []
  }) ?? []
  const missingScores = new Map<string, number>()
  for (const assessment of assessments) {
    if (pronunciationPending(assessment) || (assessment.status === 'SUCCEEDED' && pronunciationScores(assessment))) continue
    const reason = pronunciationStatus(assessment)
    missingScores.set(reason, (missingScores.get(reason) ?? 0) + 1)
  }

  useEffect(() => {
    if (keyboardOpen) keyboardField.current?.focus()
  }, [keyboardOpen])

  useEffect(() => {
    if (pending || voiceBusy) return
    const controller = new AbortController()
    statusRead.current = controller
    let timer: ReturnType<typeof setTimeout> | undefined
    async function load(keepPolling: boolean) {
      if (controller.signal.aborted) return
      try {
        const next = practice(await getJson(`practice-sessions/${id}`, controller.signal))
        if (controller.signal.aborted) return
        setData(next)
        keepPolling = next.operation?.status === 'RUNNING' || next.operation?.status === 'PENDING' ||
          next.messages.some(line => line.pronunciation && pronunciationPending(line.pronunciation))
      } catch (failure) {
        if (controller.signal.aborted) return
        if (failure instanceof ApiError && failure.status === 401) { onSessionExpired(); return }
        setError(failure instanceof Error ? failure.message : 'Không tải được buổi luyện.')
      }
      if (keepPolling) timer = setTimeout(() => void load(true), 1500)
    }
    void load(false)
    return () => { clearTimeout(timer); controller.abort() }
  }, [id, refresh, pending, voiceBusy, onSessionExpired])

  const onVoiceBusy = useCallback((working: boolean) => {
    if (working) {
      statusRead.current?.abort()
      setRefresh(current => current + 1)
    }
    setVoiceBusy(working)
  }, [])

  function acquireMicrophone(owner: 'voice' | 'coach') {
    if (microphone.current !== null) return null
    const lease = Symbol()
    microphone.current = lease
    setMicOwner(owner)
    return () => {
      if (microphone.current !== lease) return
      microphone.current = null
      setMicOwner(null)
    }
  }

  function reload() {
    statusRead.current?.abort()
    setError(''); setRefresh(current => current + 1)
  }

  async function action(path: string, title: string, body?: unknown) {
    if (pending) return null
    statusRead.current?.abort()
    setPending(title); setError('')
    try {
      const next = practice(await mutateJson(`practice-sessions/${id}/${path}`, body))
      setData(next)
      return next
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) onSessionExpired()
      else setError(failure instanceof Error ? failure.message : 'Không hoàn tất được thao tác.')
      return null
    } finally { setPending(''); setRefresh(current => current + 1) }
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = draft.trim()
    if (!canSend || voiceBusy || capturing || !text || sending.current) return
    if (draftKey.current?.text !== text) draftKey.current = { text, id: crypto.randomUUID() }
    const key = draftKey.current.id
    sending.current = true
    const next = await action('turns', 'Đang gửi câu và chờ phản hồi…', { content: text, clientRequestId: key }).finally(() => { sending.current = false })
    if (next?.turns.some(turn => turn.clientRequestId === key)) {
      setDraft(''); setKeyboardOpen(false); draftKey.current = null
    }
  }

  async function getHint(messageId: string) {
    if (pending) return
    if (hintKey.current?.messageId !== messageId) hintKey.current = { messageId, clientRequestId: crypto.randomUUID() }
    statusRead.current?.abort()
    setError(''); setPending('Đang chờ gợi ý…')
    try {
      const result = await mutateJson(`practice-sessions/${id}/hints`, hintKey.current) as Hint
      setData(current => current && current.messages.filter(line => line.sender === 'ASSISTANT').at(-1)?.id === result.messageId
        ? { ...current, hint: result } : current)
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) onSessionExpired()
      else setError(failure instanceof Error ? failure.message : 'Không tải được gợi ý.')
    } finally { setPending(''); setRefresh(current => current + 1) }
  }

  const assistantMessages = useMemo(() => data?.messages.filter(line => line.sender === 'ASSISTANT') ?? [], [data?.messages])
  const learnerMessages = data?.messages.filter(line => line.sender === 'LEARNER') ?? []
  const latestLearner = learnerMessages.at(-1) ?? null
  const activeCoachLine = learnerMessages.find(m => m.id === selectedTurnId) ?? latestLearner
  const listenFirst = data?.status === 'ACTIVE' && data.mode === 'VOICE'
  const latestAssistant = assistantMessages.at(-1)

  function analyzeTurn(messageId: string, retry = false) {
    const signal = coachLifecycle.current?.signal
    if (!signal || signal.aborted || coachMap[messageId] || queuedCoachIds.current.has(messageId)) return
    queuedCoachIds.current.add(messageId)
    coachQueue.current = coachQueue.current.then(async () => {
      try {
        if (signal.aborted) return
        setCoachLoadingId(messageId)
        setCoachErrorMap(prev => ({ ...prev, [messageId]: undefined }))
        const path = `practice-sessions/${id}/messages/${messageId}/coach`
        const result = await mutateJson(retry ? path + '?retry=true' : path, {}, 'POST', signal) as TurnCoach
        if (!signal.aborted) setCoachMap(prev => ({ ...prev, [messageId]: result }))
      } catch (failure) {
        if (signal.aborted) return
        if (failure instanceof ApiError && failure.status === 401) onSessionExpired()
        else {
          const error = coachFailure(failure)
          setCoachErrorMap(prev => ({ ...prev, [messageId]: error }))
        }
      } finally {
        queuedCoachIds.current.delete(messageId)
        if (!signal.aborted) setCoachLoadingId(null)
      }
    })
  }

  useEffect(() => {
    if (!listenFirst || !speech.supported || !latestAssistant || micOwner) return
    if (lastAutoPlayedId.current === latestAssistant.id) return
    lastAutoPlayedId.current = latestAssistant.id
    speech.play(latestAssistant.id, latestAssistant.content)
  }, [listenFirst, latestAssistant, micOwner, speech])

  const announcement = <p role="status" aria-atomic="true" className="practice-new-line">
    {listenFirst && assistantMessages.length ? `Có lời người đối thoại · Câu ${assistantMessages.length}` : ''}
  </p>
  if (!data) return <section className="practice-chat">{announcement}{error ? <><p role="alert">{error}</p><button onClick={reload}>Tải lại</button></> : <p role="status">Đang tải buổi luyện…</p>}</section>
  const operation = data.operation
  const active = data.status === 'ACTIVE'
  const audioUnavailable = !speech.supported || Boolean(speech.speechError)
  const opening = data.turns.find(turn => turn.turnNo === 0)
  const latest = data.turns.at(-1)
  const needsAction = operation?.status === 'FAILED' || operation?.status === 'UNKNOWN'
  const canSend = active && !busy && !pending && opening?.status === 'SUCCEEDED' &&
    latest?.status !== 'FAILED' && data.learnerTurns < data.maxLearnerTurns && operation?.status !== 'UNKNOWN'
  const canHint = canSend
  const hint = data.hint
  const latestAssistantId = assistantMessages.at(-1)?.id
  const hintAcknowledged = hintAck === hint?.operationId
  const linkedScore = scored.find(line => line.id === linkedPronunciationId)

  return <section className="practice-chat" aria-labelledby="practice-title">
    {announcement}
    <a className="back-link" href="#/scenarios"><Icon name="back" />Về tình huống</a>
    <PageHeading id="practice-title" title={data.title} />
    {linkedPronunciationId && <section className="practice-pronunciation-review" aria-label="Kết quả phát âm từ thông báo">
      <a className="back-link" href="#/notifications">Về thông báo</a>
      <h2>Kết quả phát âm</h2>
      {linkedScore ? <>
        <p lang="en">{linkedScore.content}</p>
        <PronunciationScoreSummary result={linkedScore.result} />
        <PronunciationDetails result={linkedScore.result} content={linkedScore.content} speech={speech} />
        <SavePracticePhrase key={linkedScore.id} text={linkedScore.content} onSessionExpired={onSessionExpired} />
      </> : <p role="status">Kết quả phát âm của lượt này không còn khả dụng.</p>}
    </section>}
    <div className="practice-meta"><span className="level-badge">{data.selectedLevel}</span><span className="status-badge">{data.mode === 'VOICE' ? 'Luyện nghe và nói' : 'Chat văn bản'}</span><span className="practice-turn-count">{data.learnerTurns}/{data.maxLearnerTurns} lượt người học</span></div>
    <div className="practice-layout"><aside className="practice-context" aria-labelledby="practice-context-title"><h2 id="practice-context-title">Vai và mục tiêu</h2>
      <dl className="practice-roles"><div><dt>Vai của bạn</dt><dd>{data.learnerRole}</dd></div><div><dt>Người đối thoại</dt><dd>{data.aiRole}</dd></div></dl>
      <div className="practice-goal"><h3><Icon name="target" size={20} />Mục tiêu</h3><p>{data.communicationGoal}</p></div>
      <details><summary>Bối cảnh tình huống</summary><p>{data.contextDescription}</p></details>
    </aside>
    <div className="practice-workspace-grid">
    <div className="practice-main">
    <header className="practice-thread-heading"><h2><Icon name="conversation" size={20} />Cuộc trò chuyện</h2><span className={`practice-thread-status${active ? ' is-active' : ''}`}>{active ? 'Đang luyện tập' : data.status === 'COMPLETED' ? 'Đã hoàn thành' : 'Đã đóng'}</span></header>
    <ol ref={transcript} className="practice-transcript" aria-label="Tin nhắn hội thoại" tabIndex={0} onScroll={event => {
      const element = event.currentTarget
      followMessages.current = element.scrollHeight - element.scrollTop - element.clientHeight < 80
      setFollowing(followMessages.current)
    }}>
      {data.messages.map(line => line.sender === 'LEARNER'
        ? <li key={line.id} className={`practice-learner${activeCoachLine?.id === line.id ? ' is-selected' : ''}`}>
            <div className="practice-message-heading">
              <strong className="practice-speaker">Bạn</strong>
              <button type="button" className="learner-inspect-btn" onClick={() => {
                setSelectedTurnId(line.id)
                document.getElementById('practice-coach')?.focus()
              }}
                aria-pressed={activeCoachLine?.id === line.id}>{activeCoachLine?.id === line.id ? 'Đang xem góp ý' : 'Xem góp ý'}</button>
            </div>
            <p lang="en">{line.content}</p>
            {coachMap[line.id]?.answeredQuestion === false
              ? <span className="learner-mini-warn">⚠ Chưa trả lời đúng câu hỏi</span> : null}
            {line.pronunciation?.status === 'SUCCEEDED' && line.pronunciation.words?.length
              ? (() => {
                  const expected = new Set(normalizeTokens(line.content))
                  return <div className="learner-mini-chips">
                    {line.pronunciation.words.map((w, i) => {
                      const token = w.word.toLowerCase().replace(/[^a-z']/g, '')
                      const mismatched = Boolean(expected.size > 0 && token && !expected.has(token))
                      return <span key={i} lang="en" className={`pronunciation-chip is-${wordTier(w, mismatched)}`}>{w.word}</span>
                    })}
                  </div>
                })() : null}
          </li>
        : <AssistantMessage key={line.id} id={line.id} sessionId={id} content={line.content} role={data.aiRole}
          index={assistantMessages.indexOf(line) + 1} listenFirst={listenFirst} capturing={micOwner !== null} speech={speech}>
          {!listenFirst && <SavePracticePhrase text={line.content} onSessionExpired={onSessionExpired} />}
          {active && assistantMessages.at(-1)?.id === line.id ? <MessageExplanation sessionId={id} messageId={line.id}
            disabled={busy || Boolean(pending) || voiceBusy || capturing}
            onSessionExpired={onSessionExpired} /> : null}
        </AssistantMessage>)}
    </ol>
    {!following ? <div className="practice-scroll-actions"><button type="button" onClick={() => {
      if (transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight
      followMessages.current = true; setFollowing(true); transcript.current?.focus({ preventScroll: true })
    }}>Về tin mới nhất<Icon name="chevron" size={20} /></button></div> : null}
    {audioUnavailable ? <p className="practice-audio-notice" role="status">{speech.speechError || 'Trình duyệt chưa hỗ trợ phát giọng đọc.'}
      {listenFirst ? ' Bạn có thể mở phụ đề trên từng câu.' : ' Bạn có thể đọc câu trả lời trên màn hình.'}</p> : null}
    {error ? <p role="alert" className="form-error">{error}</p> : null}
    {pending || busy ? <p className="practice-processing" role="status"><Icon name="conversation" size={20} />{pending || 'Đang chuẩn bị phản hồi…'}</p> : null}
    {active && needsAction && operation && operation.task !== 'HINT' && !busy ? <div className="notice">
      <p>{operation.status === 'UNKNOWN' ? 'Chưa có phản hồi. Bạn có thể thử lại.' : operationError(operation.errorCode)}</p>
      {operation.retryable && operation.status === 'UNKNOWN' ? <label><input type="checkbox" checked={ack} onChange={event => setAck(event.target.checked)} /> Tôi đồng ý gọi lại</label> : null}
      {operation.retryable ? <button disabled={Boolean(pending) || operation.status === 'UNKNOWN' && !ack}
        onClick={() => { void action(`operations/${operation.id}/retry`, 'Đang thử lại…', { acknowledgeUnknown: ack }).then(() => setAck(false)) }}>Thử lại phản hồi</button> : null}
      {operation.id !== opening?.requestId ? <button disabled={Boolean(pending)}
        onClick={() => void action(`operations/${operation.id}/skip`, 'Đang bỏ qua…')}>Bỏ qua phản hồi</button> : null}
    </div> : null}
    {active && hint?.hint && <aside className="notice practice-hint" role="status"><strong><Icon name="lightbulb" size={20} />Gợi ý khi bí câu</strong><p lang="en">{hint.hint}</p></aside>}
    {active && hint && (hint.status === 'FAILED' || hint.status === 'UNKNOWN') && <aside className="notice practice-hint">
      <p role="status">{hint.status === 'UNKNOWN' ? 'Chưa rõ kết quả lần xin gợi ý trước. Gọi lại có thể dùng thêm hạn mức.'
        : operationError(hint.errorCode)}</p>
      {hint.retryable && hint.status === 'UNKNOWN' && <label><input type="checkbox" checked={hintAcknowledged}
        onChange={event => setHintAck(event.target.checked ? hint.operationId : null)} /> Tôi đồng ý gọi lại để xin gợi ý</label>}
      {hint.retryable && hint.operationId && <button type="button"
        disabled={!canHint || voiceBusy || capturing || (hint.status === 'UNKNOWN' && !hintAcknowledged)}
        onClick={() => { void action(`operations/${hint.operationId}/retry`, 'Đang thử tạo gợi ý…',
          { acknowledgeUnknown: hintAcknowledged }).then(() => setHintAck(null)) }}>Thử lại gợi ý</button>}
    </aside>}
    {active ? <>
      {listenFirst ? <VoiceTurn key={id} sessionId={id} pronunciationAvailable={data.pronunciationAvailable} disabled={!canSend || keyboardOpen}
        onSessionExpired={onSessionExpired} onBusy={onVoiceBusy} onRecording={speech.stop}
        acquireMic={() => acquireMicrophone('voice')} micInUseByCoach={micOwner === 'coach'}
        onCapture={setCapturing} onUseKeyboard={() => setKeyboardOpen(true)}
        onConfirmed={value => {
          const next = practice(value)
          setData(next)
          setKeyboardOpen(false)
          const line = next.messages.filter(message => message.sender === 'LEARNER').at(-1)
          if (line && line.id !== latestLearner?.id) {
            setSelectedTurnId(line.id)
            analyzeTurn(line.id)
          }
        }} /> : null}
      {listenFirst && !keyboardOpen ? <button type="button" className="practice-keyboard" disabled={capturing || voiceBusy}
        onClick={() => setKeyboardOpen(true)}>Nhập câu trả lời bằng bàn phím</button> : null}
      {!listenFirst || keyboardOpen ? <form className="practice-composer" onSubmit={event => void send(event)}>
        <div className="form-field"><label className="sr-only" htmlFor="practice-message">Câu tiếng Anh của bạn</label>
          <textarea id="practice-message" ref={keyboardField} value={draft} onChange={event => setDraft(event.target.value)}
            disabled={Boolean(pending)} maxLength={1000} rows={2} lang="en" placeholder="Viết câu trả lời của bạn…" required onKeyDown={event => {
              if (event.key === 'Enter' && !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey && !event.nativeEvent.isComposing && event.nativeEvent.keyCode !== 229) {
                event.preventDefault()
                event.currentTarget.form?.requestSubmit()
              }
            }} />
        </div>
        <div className="actions"><button className="button-primary practice-icon-button" title="Gửi tin nhắn" aria-label="Gửi tin nhắn" disabled={!canSend || voiceBusy || capturing || !draft.trim()}><Icon name="send" size={20} /></button>
          {listenFirst ? <button className="practice-icon-button" type="button" title="Đóng ô gõ" aria-label="Đóng ô gõ" disabled={Boolean(pending)} onClick={() => setKeyboardOpen(false)}><Icon name="close" size={20} /></button> : null}
        </div>
      </form> : null}
      <div className="actions practice-session-actions">
        {latestAssistantId && (!hint || hint.status === 'NOT_STARTED') && <button type="button" disabled={!canHint || voiceBusy || capturing}
          onClick={() => void getHint(latestAssistantId)}><Icon name="lightbulb" size={20} />Xin gợi ý</button>}
        <button type="button" disabled={Boolean(pending) || busy || voiceBusy}
          onClick={() => { speech.stop(); void action('finish', 'Đang kết thúc…') }}>Kết thúc buổi</button>
        <button className="button-quiet practice-icon-button" type="button" title="Tải lại trạng thái" aria-label="Tải lại trạng thái" disabled={Boolean(pending)} onClick={reload}><Icon name="history" size={20} /></button>
      </div>
      {data.learnerTurns >= data.maxLearnerTurns ? <p>Đã đủ 20 lượt. Bạn có thể kết thúc buổi.</p> : null}
    </> : <p role="status" className="notice">{data.status === 'COMPLETED' ? 'Đã hoàn thành buổi luyện.' :
      'Buổi luyện đã đóng. Để hoàn thành, cần ít nhất một lượt bạn gửi câu và AI phản hồi thành công. Bạn vẫn có thể xem lại hội thoại đã lưu.'}</p>}
    </div>
    <PersonalizedCoachPanel sessionId={id} selectedLine={activeCoachLine} targetLevel={data.selectedLevel}
      speech={speech} coachMap={coachMap} loadingId={coachLoadingId} errorMap={coachErrorMap}
      acquireMic={() => acquireMicrophone('coach')} micInUseByVoice={micOwner === 'voice'}
      onAnalyze={analyzeTurn} onSessionExpired={onSessionExpired} />
    </div></div>
    {!active && assessments.length > 0 ? <section className="practice-pronunciation-review" aria-labelledby="pronunciation-review-title">
      <header className="practice-review-heading"><Icon name="microphone" size={24} /><div><h2 id="pronunciation-review-title">Phát âm</h2><p>{scored.length} lượt có điểm · {scoringCount} đang chấm · {assessments.length - scored.length - scoringCount} thiếu điểm</p></div></header>
      {missingScores.size > 0 && <ul aria-label="Lý do thiếu điểm">{[...missingScores].map(([reason, count]) =>
        <li key={reason}>{count} lượt · {reason}</li>)}</ul>}
      {scored.length ? <ol className="practice-scored-turns">{scored.map((line, index) => <li key={line.id}>
        <div className="practice-scored-content"><h3>Câu đã chấm {index + 1}</h3><p lang="en">{line.content}</p></div>
        <PronunciationScoreSummary result={line.result} />
        <PronunciationDetails result={line.result} content={line.content} speech={speech} />
      </li>)}</ol> : null}
    </section> : null}
    {data.status === 'COMPLETED' ? <SessionFeedback id={id} messages={data.messages} speech={speech} onSessionExpired={onSessionExpired} /> : null}
  </section>
}
