import { useEffect, useEffectEvent, useId, useRef, useState } from 'react'
import { Icon } from '../../../shared/ui/Icon'
import { ApiError, getJson, mutateForm, mutateJson } from '../../../shared/api/client'
import { recordingType, toWave } from '../../../shared/lib/audio/recording'

type Draft = {
  id: string; status: 'TRANSCRIBING' | 'READY' | 'CONFIRMED' | 'FAILED' | 'EXPIRED'
  durationMillis: number
  transcript: string | null; expiresAt: string | null; errorCode: string | null
  retryable: boolean; unknown: boolean; retryAt: string | null
}
type Recording = { blob: Blob; url: string; key: string }
const maxRecordingSeconds = 30
type Capture = { recorder: MediaRecorder; stream: MediaStream; timer: number; audioCtx?: AudioContext; releaseMic: () => void }

function parseDraft(value: unknown) {
  const draft = value as Partial<Draft> | null
  if (!draft || typeof draft.id !== 'string' || typeof draft.status !== 'string')
    throw new Error('Phản hồi bản chép lời không hợp lệ.')
  return draft as Draft
}

function recordingError(failure: unknown) {
  if (failure instanceof DOMException && ['NotAllowedError', 'SecurityError'].includes(failure.name))
    return 'Bạn chưa cấp quyền micro. Hãy kiểm tra quyền của trang hoặc nhập văn bản.'
  if (failure instanceof DOMException && ['NotFoundError', 'NotReadableError'].includes(failure.name))
    return 'Không truy cập được micro. Hãy kiểm tra thiết bị hoặc nhập văn bản.'
  return 'Không thể ghi âm trên thiết bị này. Bạn vẫn có thể nhập văn bản.'
}

function draftError(draft: Draft) {
  if (draft.errorCode === 'PROVIDER_UNAVAILABLE')
    return 'Chưa thể chép lời lúc này. Bạn có thể thử lại hoặc nhập văn bản.'
  if (draft.unknown) return 'Chưa có bản chép lời. Bạn có thể thử lại hoặc nhập văn bản.'
  if (draft.errorCode === 'NO_SPEECH') return 'Chưa nghe rõ. Hãy nói lại hoặc nhập văn bản.'
  if (draft.errorCode === 'PROVIDER_RATE_LIMIT') return 'Chép lời đang bận. Hãy thử lại sau.'
  return 'Chưa chép được lời từ bản ghi. Bạn có thể nhập văn bản.'
}

function release(capture: Capture) {
  window.clearInterval(capture.timer)
  if (capture.recorder.state !== 'inactive') {
    capture.recorder.onstop = null
    capture.recorder.stop()
  }
  capture.stream.getTracks().forEach(track => track.stop())
  capture.releaseMic()
  if (capture.audioCtx && capture.audioCtx.state !== 'closed') {
    void capture.audioCtx.close().catch(() => undefined)
  }
}

export function VoiceTurn({ sessionId, disabled, pronunciationAvailable, onConfirmed, onSessionExpired, onBusy, onRecording, onCapture, onUseKeyboard, acquireMic, micInUseByCoach }: {
  sessionId: string; disabled: boolean; pronunciationAvailable: boolean; onConfirmed: (value: unknown) => void
  onSessionExpired: () => void; onBusy: (busy: boolean) => void; onRecording: () => void
  onCapture: (capturing: boolean) => void; onUseKeyboard: () => void
  acquireMic: () => (() => void) | null; micInUseByCoach: boolean
}) {
  const [mode, setMode] = useState<'idle' | 'permission' | 'recording' | 'stopping'>('idle')
  const [seconds, setSeconds] = useState(0)
  const [recording, setRecording] = useState<Recording | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [poll, setPoll] = useState(0)
  const [restoreAttempt, setRestoreAttempt] = useState(0)
  const [restore, setRestore] = useState<{ attempt: number; error?: string } | null>(null)
  const capture = useRef<Capture | null>(null)
  const generation = useRef(0)
  const operation = useRef<AbortController | null>(null)
  const submittedDraft = useRef<string | null>(null)
  const encoded = useRef<Blob | null>(null)
  const playback = useRef<HTMLAudioElement | null>(null)
  const recordingNotice = useId()
  const codec = recordingType()
  const path = `practice-sessions/${sessionId}/audio`
  const restoring = restore?.attempt !== restoreAttempt
  const restoreError = !restoring && restore?.error
  const busy = Boolean(status) || (!disabled && !error &&
    (draft?.status === 'TRANSCRIBING' || (draft?.status === 'READY' && Boolean(draft.transcript?.trim()))))

  useEffect(() => { onBusy(busy) }, [busy, onBusy])

  useEffect(() => () => {
    generation.current++
    if (capture.current) release(capture.current)
    capture.current = null
    operation.current?.abort()
    onCapture(false)
    onBusy(false)
  }, [onBusy, onCapture])

  useEffect(() => () => {
    if (recording) URL.revokeObjectURL(recording.url)
  }, [recording])

  useEffect(() => {
    const controller = new AbortController()
    async function recover() {
      try {
        const value = await getJson(path, controller.signal)
        if (controller.signal.aborted) return
        if (value !== undefined) setDraft(parseDraft(value))
        setRestore({ attempt: restoreAttempt })
      } catch (failure) {
        if (controller.signal.aborted) return
        if (failure instanceof ApiError && failure.status === 401) onSessionExpired()
        else setRestore({ attempt: restoreAttempt, error: 'Chưa thể kiểm tra bản chép lời đang chờ.' })
      }
    }
    void recover()
    return () => controller.abort()
  }, [path, restoreAttempt, onSessionExpired])

  const processingId = draft?.status === 'TRANSCRIBING' ? draft.id : null
  useEffect(() => {
    if (!processingId) return
    const controller = new AbortController()
    let timer: number
    async function refresh() {
      try {
        const next = parseDraft(await getJson(`${path}/${processingId}`, controller.signal))
        if (controller.signal.aborted) return
        if (next.status === 'TRANSCRIBING') timer = window.setTimeout(() => void refresh(), 1500)
        else setDraft(next)
      } catch (failure) {
        if (controller.signal.aborted) return
        if (failure instanceof ApiError && failure.status === 401) onSessionExpired()
        else setError('Không đọc được trạng thái bản ghi. Hãy tải lại trạng thái.')
      }
    }
    timer = window.setTimeout(() => void refresh(), 1000)
    return () => { controller.abort(); window.clearTimeout(timer) }
  }, [path, processingId, poll, onSessionExpired])

  const draftExpiry = draft?.status === 'READY' ? draft.expiresAt : null
  useEffect(() => {
    if (!draftExpiry) return
    const timer = window.setTimeout(() => {
      setDraft(previous => previous?.status === 'READY'
        ? { ...previous, status: 'EXPIRED', transcript: null } : previous)
    }, Math.max(0, Date.parse(draftExpiry) - Date.now()))
    return () => window.clearTimeout(timer)
  }, [draftExpiry])

  function clear() {
    generation.current++
    if (capture.current) release(capture.current)
    capture.current = null
    encoded.current = null
    playback.current?.pause()
    setMode('idle'); setRecording(null); setDraft(null); setSeconds(0)
    onCapture(false)
  }

  function stop() {
    const current = capture.current
    if (!current || current.recorder.state !== 'recording') return
    setMode('stopping')
    current.recorder.stop()
    release(current)
  }

  async function start() {
    if (disabled || !codec || mode !== 'idle' || restoring || restoreError) return
    const releaseMic = acquireMic()
    if (!releaseMic) return
    clear()
    const version = generation.current
    setError(''); setMode('permission')
    onCapture(true)
    onRecording()
    let stream: MediaStream | undefined
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } })
      if (generation.current !== version) {
        stream.getTracks().forEach(track => track.stop())
        releaseMic()
        return
      }
      const recorder = new MediaRecorder(stream, { mimeType: codec, audioBitsPerSecond: 64_000 })
      const chunks: Blob[] = []
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data) }
      recorder.onstop = () => {
        if (generation.current !== version) return
        if (capture.current) release(capture.current)
        capture.current = null
        const blob = new Blob(chunks, { type: recorder.mimeType || codec })
        setMode('idle')
        onCapture(false)
        if (blob.size) {
          const nextRecording = { blob, url: URL.createObjectURL(blob), key: crypto.randomUUID() }
          setRecording(nextRecording)
          void uploadCapture(nextRecording)
        } else setError('Bản ghi trống. Hãy thử lại hoặc nhập văn bản.')
      }
      recorder.onerror = () => {
        if (generation.current !== version) return
        clear()
        setError('Ghi âm bị gián đoạn. Hãy thử lại hoặc nhập văn bản.')
      }
      recorder.start()
      const started = performance.now()
      let audioCtx: AudioContext | undefined
      let analyser: AnalyserNode | undefined
      let samples: Uint8Array<ArrayBuffer> | undefined
      let hasSpoken = false
      let lastSpeechAt = started
      try {
        audioCtx = new AudioContext()
        const source = audioCtx.createMediaStreamSource(stream)
        analyser = audioCtx.createAnalyser()
        analyser.fftSize = 1024
        source.connect(analyser)
        samples = new Uint8Array(new ArrayBuffer(analyser.fftSize))
      } catch {
        audioCtx = undefined
      }
      const timer = window.setInterval(() => {
        const now = performance.now()
        const elapsed = (now - started) / 1000
        setSeconds(Math.min(maxRecordingSeconds, Math.floor(elapsed)))
        if (analyser && samples) {
          analyser.getByteTimeDomainData(samples)
          let sum = 0
          for (let i = 0; i < samples.length; i++) {
            const v = ((samples[i] ?? 128) - 128) / 128
            sum += v * v
          }
          const rms = Math.sqrt(sum / samples.length)
          if (rms > 0.025) {
            hasSpoken = true
            lastSpeechAt = now
          } else if (hasSpoken && now - lastSpeechAt >= 1800) {
            stop()
            return
          }
        }
        if (elapsed >= maxRecordingSeconds) stop()
      }, 200)
      capture.current = { recorder, stream, timer, audioCtx, releaseMic }
      setMode('recording')
    } catch (failure) {
      stream?.getTracks().forEach(track => track.stop())
      releaseMic()
      if (generation.current === version) {
        setMode('idle'); setError(recordingError(failure)); onCapture(false)
      }
    }
  }

  async function act(title: string, run: (signal: AbortSignal) => Promise<void>) {
    if (operation.current) return
    const controller = new AbortController()
    operation.current = controller
    setError(''); setStatus(title)
    try { await run(controller.signal) } catch (failure) {
      if (controller.signal.aborted) return
      if (failure instanceof ApiError && failure.status === 401) onSessionExpired()
      else if (failure instanceof TypeError) setError('Kết nối bị gián đoạn. Hãy kiểm tra mạng và thử lại.')
      else setError(failure instanceof Error ? failure.message : 'Chưa xử lý được bản ghi.')
    } finally {
      operation.current = null
      if (!controller.signal.aborted) setStatus('')
    }
  }

  function uploadCapture(recording: Recording, retry = false) {
    return act('Đang chép lời…', async signal => {
      playback.current?.pause()
      const wav = encoded.current ?? await toWave(recording.blob, maxRecordingSeconds)
      if (signal.aborted) return
      encoded.current = wav
      const form = new FormData()
      form.set('file', wav, 'recording.wav')
      form.set('clientRequestId', recording.key)
      form.set('retry', String(retry))
      const next = parseDraft(await mutateForm(path, form, signal))
      if (signal.aborted) return
      setDraft(next)
      if (next.status === 'READY') {
        setRecording(null)
        encoded.current = null
      }
    })
  }

  function sendDraft(ready: Draft, retry = false) {
    const content = ready.transcript?.trim()
    if (!content || (!retry && disabled) || operation.current) return
    if (ready.expiresAt && Date.parse(ready.expiresAt) <= Date.now()) return
    submittedDraft.current = ready.id
    return act('Đang xử lý câu trả lời…', async signal => {
      const next = await mutateJson(`${path}/${ready.id}/confirm`, {
        content,
        assessPronunciation: pronunciationAvailable && ready.durationMillis <= maxRecordingSeconds * 1000,
      }, 'POST', signal)
      if (!signal.aborted) { onConfirmed(next); clear() }
    })
  }

  const sendReadyDraft = useEffectEvent((ready: Draft) => {
    if (submittedDraft.current !== ready.id) void sendDraft(ready)
  })

  useEffect(() => {
    if (draft?.status !== 'READY' || !draft.transcript?.trim() || disabled || status) return
    const timer = window.setTimeout(() => sendReadyDraft(draft), 0)
    return () => window.clearTimeout(timer)
  }, [disabled, draft, status])

  function discard() {
    if (!draft && recording && encoded.current) {
      return act('Đang hủy bản ghi…', async signal => {
        await mutateJson(`${path}/by-request?clientRequestId=${encodeURIComponent(recording.key)}`, undefined, 'DELETE', signal)
        if (!signal.aborted) clear()
      })
    }
    if (!draft || draft.status === 'EXPIRED' || draft.status === 'CONFIRMED') {
      clear(); setError('')
      return
    }
    return act('Đang hủy bản chép lời…', async signal => {
      await mutateJson(`${path}/${draft.id}`, undefined, 'DELETE', signal)
      if (!signal.aborted) clear()
    })
  }

  return <section className="voice-turn" data-study-recording={mode === 'recording'} aria-label="Ghi câu trả lời">
    {restoring ? <p role="status">Đang kiểm tra bản chép lời đang chờ…</p> : null}
    {restoreError ? <div>
      <p role="alert">{restoreError}</p>
      <button type="button" onClick={() => setRestoreAttempt(n => n + 1)}>Thử tải lại bản chép lời</button>
    </div> : null}
    {!codec ? <><p>Trình duyệt hoặc kết nối hiện tại chưa hỗ trợ ghi âm. Bạn vẫn có thể nhập văn bản.</p><button type="button" onClick={onUseKeyboard}>Dùng văn bản</button></> : null}
    {codec && !draft && !recording && <p id={recordingNotice} className="voice-limit">Khi dừng ghi, câu nhận diện sẽ được tự động gửi vào cuộc trò chuyện.</p>}
    {codec && !restoring && !restoreError && !recording && !draft ? <div className="actions voice-controls">
      <button className="button-primary" type="button" aria-describedby={recordingNotice}
        disabled={mode === 'idle' ? disabled || micInUseByCoach : mode !== 'recording'}
        onClick={mode === 'recording' ? stop : () => void start()}>
        <Icon name={mode === 'recording' ? 'close' : 'microphone'} size={20} />
        {mode === 'recording' ? 'Dừng nói' : 'Bắt đầu nói'}
      </button>
      {mode === 'idle' && micInUseByCoach ? <p role="status">Phần đọc lại đang dùng micro.</p> : null}
      {mode !== 'idle' ? <button type="button" onClick={() => { clear(); setError('') }}>Hủy ghi âm</button> : null}
      {mode === 'recording' ? <span className="voice-timer" role="timer" aria-live="off" aria-label={`Đã ghi ${seconds} giây`}>{seconds} / {maxRecordingSeconds} giây</span> : null}
      {mode === 'permission' ? <span role="status">Đang chờ quyền micro…</span> : null}
    </div> : null}
    {recording && !draft && !status ? <>
      <audio ref={playback} controls src={recording.url} aria-label="Nghe lại bản ghi" />
      <div className="actions">
        <button className="button-primary" type="button" disabled={disabled || Boolean(status)} onClick={() => void uploadCapture(recording)}>Thử chép lời lại</button>
        <button type="button" disabled={Boolean(status)} onClick={() => void discard()}>Bỏ bản ghi</button>
      </div>
    </> : null}
    {draft?.status === 'TRANSCRIBING' && !status && (error
      ? <button type="button" onClick={() => { setError(''); setPoll(n => n + 1) }}>Tải lại trạng thái bản ghi</button>
      : <p role="status">Đang chép lời…</p>)}
    {draft?.status === 'READY' && !status && (error || !draft.transcript?.trim()
      ? <div className="actions">
        {draft.transcript?.trim()
          ? <button type="button" onClick={() => void sendDraft(draft, true)}>Thử gửi lại</button>
          : <p role="status">Chưa nghe rõ. Bạn có thể nói lại.</p>}
        <button type="button" onClick={() => void discard()}>Bỏ bản ghi</button>
      </div>
      : <p role="status">Đang xử lý câu trả lời…</p>)}
    {draft && ['FAILED', 'EXPIRED', 'CONFIRMED'].includes(draft.status) ? <div>
      <p role="status">{draft.status === 'FAILED' ? draftError(draft) :
        draft.status === 'CONFIRMED' ? 'Bản chép lời đã được gửi.' : 'Bản chép lời đã hết hạn.'}</p>
      <div className="actions">
        {draft.retryable && recording ? <button type="button" disabled={disabled || Boolean(status)}
          onClick={() => void uploadCapture(recording, true)}>Thử chép lời lại</button> : null}
        <button type="button" disabled={Boolean(status)} onClick={() => void discard()}>Đóng bản ghi</button>
      </div>
    </div> : null}
    {status ? <p role="status">{status}</p> : null}
    {error ? <p className="form-error" role="alert">{error}</p> : null}
  </section>
}
