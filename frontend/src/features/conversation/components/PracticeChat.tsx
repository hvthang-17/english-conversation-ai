import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ApiError, getJson, mutateJson } from '../../../shared/api/client'
import { PageHeading } from '../../../shared/ui/PageHeading'
import { Icon } from '../../../shared/ui/Icon'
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
  MISPRONUNCIATION: 'Cần luyện phát âm',
  UNEXPECTEDBREAK: 'Ngắt không đúng chỗ',
  MISSINGBREAK: 'Thiếu chỗ ngắt',
  MONOTONE: 'Giọng đều',
}

function PronunciationDetails({ result }: { result: Pronunciation }) {
  return <details className="pronunciation-details">
    <summary>Xem chi tiết phát âm</summary>
    <div className="pronunciation-breakdown">
    {result.recognizedText ? <div className="pronunciation-recognized"><strong>Nội dung nhận diện</strong><p lang="en">{result.recognizedText}</p></div> : null}
    {result.words?.length ? <ol className="pronunciation-words" aria-label="Điểm phát âm từng từ">
      {result.words.map((word, index) => <li key={index} className={word.errorCode && wordNotes[word.errorCode] ? 'pronunciation-word-needs-practice' : undefined}>
        <div className="pronunciation-word-heading"><strong lang="en">{word.word}</strong><span className="pronunciation-word-score">{scoreLabel(word.accuracy)}<small>/100</small></span></div>
        {word.errorCode && wordNotes[word.errorCode] ? <p className="pronunciation-word-note"><Icon name="lightbulb" size={20} />{wordNotes[word.errorCode]}</p> : null}
        {word.phonemes.length ? <><p className="pronunciation-ipa-label">Âm IPA</p><ul className="pronunciation-phonemes" aria-label={`Điểm âm IPA của ${word.word}`}>{word.phonemes.map((sound, soundIndex) =>
          <li key={soundIndex}><span lang="en">/{sound.expectedIpa}/</span><span>{scoreLabel(sound.accuracy)}<small>/100</small></span></li>)}</ul></> : null}
      </li>)}
    </ol> : <p>Lượt này chưa có dữ liệu chấm theo từ.</p>}
    </div>
  </details>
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
  if (result.status === 'INSUFFICIENT_EVIDENCE') return 'Azure chưa nhận được đủ tiếng nói để chấm. Hãy thử ở lượt tiếp theo.'
  switch (result.errorCode) {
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
    case 'AZURE_INVALID_RESULT': return 'Azure trả kết quả chấm thiếu hoặc sai định dạng.'
    case 'AZURE_REJECTED':
    case 'AZURE_SDK_UNAVAILABLE':
    case 'AZURE_UNAVAILABLE': return 'Dịch vụ chấm phát âm chưa xử lý được yêu cầu.'
    default: return result.status === 'UNKNOWN' ? 'Chưa xác định được kết quả từ Azure.' : 'Lượt này chưa có điểm phát âm.'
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
  if (code === 'PROVIDER_RATE_LIMIT') return 'Gemini đang giới hạn lượt gọi. Hãy chờ rồi thử lại.'
  if (code === 'PROVIDER_AUTH') return 'Dịch vụ hội thoại chưa xác thực được. Hãy báo quản trị viên.'
  return 'Chưa nhận được phản hồi phù hợp từ AI.'
}

export function PracticeChat({ id, onSessionExpired }: { id: string; onSessionExpired: () => void }) {
  const [data, setData] = useState<Practice | null>(null)
  const [error, setError] = useState('')
  const [pending, setPending] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [draft, setDraft] = useState('')
  const [ack, setAck] = useState(false)
  const [hintAck, setHintAck] = useState<string | null>(null)
  const [voiceBusy, setVoiceBusy] = useState(false)
  const [explainBusy, setExplainBusy] = useState(false)
  const [capturing, setCapturing] = useState(false)
  const [keyboardOpen, setKeyboardOpen] = useState(false)
  const [following, setFollowing] = useState(true)
  const keyboardField = useRef<HTMLTextAreaElement>(null)
  const sending = useRef(false)
  const transcript = useRef<HTMLOListElement>(null)
  const followMessages = useRef(true)
  const speech = useSpeech()
  const draftKey = useRef<{ text: string; id: string } | null>(null)
  const hintKey = useRef<{ messageId: string; clientRequestId: string } | null>(null)
  const busy = data?.operation?.status === 'RUNNING' || data?.operation?.status === 'PENDING'

  const assessments = data?.messages.flatMap(line => line.pronunciation ? [line.pronunciation] : []) ?? []
  const scoringCount = assessments.filter(pronunciationPending).length
  const scoring = scoringCount > 0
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
    if (pending) return
    const controller = new AbortController()
    function load() {
      getJson(`practice-sessions/${id}`, controller.signal).then(practice).then(next => {
        if (!controller.signal.aborted) setData(next)
      }).catch((failure: unknown) => {
        if (controller.signal.aborted) return
        if (failure instanceof ApiError && failure.status === 401) onSessionExpired()
        else setError(failure instanceof Error ? failure.message : 'Không tải được buổi luyện.')
      })
    }
    if (!busy) load()
    const timer = busy || scoring ? setInterval(load, 1500) : undefined
    return () => { clearInterval(timer); controller.abort() }
  }, [id, refresh, busy, scoring, pending, onSessionExpired])

  async function action(path: string, title: string, body?: unknown) {
    if (pending) return null
    setPending(title); setError('')
    try {
      const next = practice(await mutateJson(`practice-sessions/${id}/${path}`, body))
      setData(next)
      return next
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) onSessionExpired()
      else setError(failure instanceof Error ? failure.message : 'Không hoàn tất được thao tác.')
      return null
    } finally { setPending('') }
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
    setError(''); setPending('Đang chờ gợi ý…')
    try {
      const result = await mutateJson(`practice-sessions/${id}/hints`, hintKey.current) as Hint
      setData(current => current && current.messages.filter(line => line.sender === 'ASSISTANT').at(-1)?.id === result.messageId
        ? { ...current, hint: result } : current)
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) onSessionExpired()
      else setError(failure instanceof Error ? failure.message : 'Không tải được gợi ý.')
    } finally { setPending('') }
  }

  const assistantMessages = data?.messages.filter(line => line.sender === 'ASSISTANT') ?? []
  const listenFirst = data?.status === 'ACTIVE' && data.mode === 'VOICE'
  const announcement = <p role="status" aria-atomic="true" className="practice-new-line">
    {listenFirst && assistantMessages.length ? `Có lời người đối thoại · Câu ${assistantMessages.length}` : ''}
  </p>
  if (!data) return <section className="practice-chat">{announcement}{error ? <><p role="alert">{error}</p><button onClick={() => { setError(''); setRefresh(r => r + 1) }}>Tải lại</button></> : <p role="status">Đang tải buổi luyện…</p>}</section>
  const operation = data.operation
  const active = data.status === 'ACTIVE'
  const audioUnavailable = !speech.supported || Boolean(speech.speechError)
  const opening = data.turns.find(turn => turn.turnNo === 0)
  const latest = data.turns.at(-1)
  const needsAction = operation?.status === 'FAILED' || operation?.status === 'UNKNOWN'
  const canSend = active && !busy && !pending && !explainBusy && opening?.status === 'SUCCEEDED' &&
    latest?.status !== 'FAILED' && data.learnerTurns < data.maxLearnerTurns && operation?.status !== 'UNKNOWN'
  const canHint = canSend
  const hint = data.hint
  const latestAssistantId = assistantMessages.at(-1)?.id
  const hintAcknowledged = hintAck === hint?.operationId

  return <section className="practice-chat" aria-labelledby="practice-title">
    {announcement}
    <a className="back-link" href="#/scenarios"><Icon name="back" />Về tình huống</a>
    <PageHeading id="practice-title" title={data.title} />
    <div className="practice-meta"><span className="level-badge">{data.selectedLevel}</span><span className="status-badge">{data.mode === 'VOICE' ? 'Luyện nghe và nói' : 'Chat văn bản'}</span><span className="practice-turn-count">{data.learnerTurns}/{data.maxLearnerTurns} lượt người học</span></div>
    <div className="practice-layout"><aside className="practice-context" aria-labelledby="practice-context-title"><h2 id="practice-context-title">Vai và mục tiêu</h2>
      <dl className="practice-roles"><div><dt>Vai của bạn</dt><dd>{data.learnerRole}</dd></div><div><dt>Người đối thoại</dt><dd>{data.aiRole}</dd></div></dl>
      <div className="practice-goal"><h3><Icon name="target" size={20} />Mục tiêu</h3><p>{data.communicationGoal}</p></div>
      <details><summary>Bối cảnh tình huống</summary><p>{data.contextDescription}</p></details>
    </aside><div className="practice-main">
    <header className="practice-thread-heading"><h2><Icon name="conversation" size={20} />Cuộc trò chuyện</h2><span className={`practice-thread-status${active ? ' is-active' : ''}`}>{active ? 'Đang luyện tập' : data.status === 'COMPLETED' ? 'Đã hoàn thành' : 'Đã đóng'}</span></header>
    <ol ref={transcript} className="practice-transcript" aria-label="Tin nhắn hội thoại" tabIndex={0} onScroll={event => {
      const element = event.currentTarget
      followMessages.current = element.scrollHeight - element.scrollTop - element.clientHeight < 80
      setFollowing(followMessages.current)
    }}>
      {data.messages.map(line => line.sender === 'LEARNER'
        ? <li key={line.id} className="practice-learner"><strong className="practice-speaker">Bạn</strong><p lang="en">{line.content}</p>
            {line.pronunciation ? line.pronunciation.status === 'SUCCEEDED'
              ? <PronunciationScoreSummary result={line.pronunciation} />
              : <p>{pronunciationStatus(line.pronunciation)}</p> : null}
            {line.pronunciation?.status === 'SUCCEEDED'
              ? <PronunciationDetails result={line.pronunciation} /> : null}
          </li>
        : <AssistantMessage key={line.id} id={line.id} sessionId={id} content={line.content} role={data.aiRole}
          index={assistantMessages.indexOf(line) + 1} listenFirst={listenFirst} capturing={capturing} speech={speech}>
          {active && assistantMessages.at(-1)?.id === line.id ? <MessageExplanation sessionId={id} messageId={line.id}
            disabled={busy || Boolean(pending) || voiceBusy || capturing}
            onBusy={setExplainBusy} onSessionExpired={onSessionExpired} /> : null}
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
      <p>{operation.status === 'UNKNOWN' ? 'Chưa biết Gemini đã xử lý yêu cầu trước hay chưa. Gọi lại có thể dùng thêm hạn mức AI.' : operationError(operation.errorCode)}</p>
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
        onSessionExpired={onSessionExpired} onBusy={setVoiceBusy} onRecording={speech.stop}
        onCapture={setCapturing} onUseKeyboard={() => setKeyboardOpen(true)}
        onConfirmed={next => { setData(practice(next)); setKeyboardOpen(false) }} /> : null}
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
        <button type="button" disabled={Boolean(pending) || busy || voiceBusy || explainBusy}
          onClick={() => { speech.stop(); void action('finish', 'Đang kết thúc…') }}>Kết thúc buổi</button>
        <button className="button-quiet practice-icon-button" type="button" title="Tải lại trạng thái" aria-label="Tải lại trạng thái" disabled={Boolean(pending)} onClick={() => { setError(''); setRefresh(r => r + 1) }}><Icon name="history" size={20} /></button>
      </div>
      {data.learnerTurns >= data.maxLearnerTurns ? <p>Đã đủ 20 lượt. Bạn có thể kết thúc buổi.</p> : null}
    </> : <p role="status" className="notice">{data.status === 'COMPLETED' ? 'Đã hoàn thành buổi luyện.' :
      'Buổi luyện đã đóng. Để hoàn thành, cần ít nhất một lượt bạn gửi câu và AI phản hồi thành công. Bạn vẫn có thể xem lại hội thoại đã lưu.'}</p>}
    </div></div>
    {!active && assessments.length > 0 ? <section className="practice-pronunciation-review" aria-labelledby="pronunciation-review-title">
      <header className="practice-review-heading"><Icon name="microphone" size={24} /><div><h2 id="pronunciation-review-title">Phát âm</h2><p>{scored.length} lượt có điểm · {scoringCount} đang chấm · {assessments.length - scored.length - scoringCount} thiếu điểm</p></div></header>
      {missingScores.size > 0 && <ul aria-label="Lý do thiếu điểm">{[...missingScores].map(([reason, count]) =>
        <li key={reason}>{count} lượt · {reason}</li>)}</ul>}
      {scored.length ? <ol className="practice-scored-turns">{scored.map((line, index) => <li key={line.id}>
        <div className="practice-scored-content"><h3>Câu đã chấm {index + 1}</h3><p lang="en">{line.content}</p></div>
        <PronunciationScoreSummary result={line.result} />
        <PronunciationDetails result={line.result} />
      </li>)}</ol> : null}
    </section> : null}
    {data.status === 'COMPLETED' ? <SessionFeedback id={id} messages={data.messages} speech={speech} onSessionExpired={onSessionExpired} /> : null}
  </section>
}
