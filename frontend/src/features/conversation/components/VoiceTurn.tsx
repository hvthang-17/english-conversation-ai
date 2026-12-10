import { useEffect, useId, useRef, useState } from 'react'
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
  if (draft.errorCode === 'PROVIDER_UNAVAILABLE') return draft.retryable
    ? 'Gemini đang tạm gián đoạn. Bạn có thể nhập văn bản hoặc thử chép lời sau. Thử lại có thể dùng thêm hạn mức.'
    : 'Gemini đang tạm gián đoạn. Bạn có thể nhập văn bản để tiếp tục.'
  if (draft.unknown) return 'Chưa rõ AI đã xử lý bản ghi hay chưa. Bấm thử lại có thể dùng thêm hạn mức.'
  if (draft.errorCode === 'NO_SPEECH') return 'AI chưa nghe rõ lời nói. Hãy ghi lại hoặc nhập văn bản.'
  if (draft.errorCode === 'PROVIDER_RATE_LIMIT') return 'AI đang giới hạn lượt gọi. Hãy đợi trước khi thử lại.'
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
  const [transcript, setTranscript] = useState('')
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [poll, setPoll] = useState(0)
  const [restoreAttempt, setRestoreAttempt] = useState(0)
  const [restore, setRestore] = useState<{ attempt: number; error?: string } | null>(null)
  const capture = useRef<Capture | null>(null)
  const generation = useRef(0)
  const operation = useRef<AbortController | null>(null)
  const encoded = useRef<Blob | null>(null)
  const playback = useRef<HTMLAudioElement | null>(null)
  const recordingNotice = useId()
  const codec = recordingType()
  const path = `practice-sessions/${sessionId}/audio`
  const restoring = restore?.attempt !== restoreAttempt
  const restoreError = !restoring && restore?.error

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
        if (value !== undefined) {
          const next = parseDraft(value)
          setDraft(next)
          setTranscript(next.transcript ?? '')
        }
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
        else { setDraft(next); setTranscript(next.transcript ?? '') }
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
      setTranscript('')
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
    setMode('idle'); setRecording(null); setDraft(null); setTranscript(''); setSeconds(0)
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
        if (blob.size) setRecording({ blob, url: URL.createObjectURL(blob), key: crypto.randomUUID() })
        else setError('Bản ghi trống. Hãy thử lại hoặc nhập văn bản.')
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
    setError(''); setStatus(title); onBusy(true)
    try { await run(controller.signal) } catch (failure) {
      if (controller.signal.aborted) return
      if (failure instanceof ApiError && failure.status === 401) onSessionExpired()
      else if (failure instanceof TypeError) setError('Kết nối bị gián đoạn. Hãy kiểm tra mạng và thử lại.')
      else setError(failure instanceof Error ? failure.message : 'Chưa xử lý được bản ghi.')
    } finally {
      operation.current = null
      if (!controller.signal.aborted) { setStatus(''); onBusy(false) }
    }
  }

  function upload(retry = false) {
    if (!recording) return
    return act('Đang gửi bản ghi và chép lời…', async signal => {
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
      setDraft(next); setTranscript(next.transcript ?? '')
      if (next.status === 'READY') {
        setRecording(null)
        encoded.current = null
      }
    })
  }

  function confirm() {
    if (!draft || !transcript.trim()) return
    return act('Đang gửi bản chép lời và chờ AI…', async signal => {
      const next = await mutateJson(`${path}/${draft.id}/confirm`, {
        content: transcript.trim(),
        assessPronunciation: pronunciationAvailable && draft.durationMillis <= maxRecordingSeconds * 1000,
      }, 'POST', signal)
      if (!signal.aborted) { onConfirmed(next); clear() }
    })
  }

  function discard() {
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
    {codec && !draft && <p id={recordingNotice} className="voice-limit">Bạn có thể nghe lại hoặc bỏ bản ghi trên thiết bị. Khi bấm gửi, bản ghi được chuyển tới Gemini để chép lời.
      {pronunciationAvailable ? ' Sau khi xác nhận, bản ghi gốc có thể được xử lý để chấm phát âm qua Microsoft Azure.' : null}</p>}
    {codec && !restoring && !restoreError && !recording && !draft ? <div className="actions voice-controls">
      {mode === 'idle' ? <button className="button-primary" type="button" disabled={disabled || micInUseByCoach} aria-describedby={recordingNotice} onClick={() => void start()}><Icon name="microphone" />Ghi câu trả lời</button> : null}
      {mode === 'idle' && micInUseByCoach ? <p role="status">Phần đọc lại đang dùng micro.</p> : null}
      {mode === 'recording' ? <button className="button-danger" type="button" onClick={stop}><Icon name="close" size={20} />Dừng ghi âm</button> : null}
      {mode !== 'idle' ? <button type="button" onClick={() => { clear(); setError('') }}>Hủy ghi âm</button> : null}
      {mode === 'recording' ? <span className="voice-timer" role="timer" aria-live="off" aria-label={`Đã ghi ${seconds} giây`}>{seconds} / {maxRecordingSeconds} giây</span> : null}
      {mode === 'permission' ? <span role="status">Đang chờ quyền micro…</span> : null}
      {mode === 'idle' ? <span className="voice-limit">Tối đa {maxRecordingSeconds} giây mỗi bản ghi.</span> : null}
    </div> : null}
    {recording && !draft ? <>
      <audio ref={playback} controls src={recording.url} aria-label="Nghe lại bản ghi" />
      <div className="actions">
        <button className="button-primary" type="button" disabled={disabled || Boolean(status)} aria-describedby={recordingNotice} onClick={() => void upload()}><Icon name="send" size={20} />Gửi bản ghi để chép lời</button>
        <button type="button" disabled={Boolean(status)} onClick={() => void discard()}>Bỏ bản ghi</button>
      </div>
    </> : null}
    {draft?.status === 'TRANSCRIBING' || draft?.status === 'READY' ? <div className="form-field voice-confirmation">
      {draft.status === 'READY' && pronunciationAvailable ? <p className="voice-limit">Khi xác nhận, bản ghi còn hạn có thể được chấm phát âm qua Microsoft Azure.</p> : null}
      {draft.status === 'TRANSCRIBING' && error ? <button type="button" onClick={() => { setError(''); setPoll(n => n + 1) }}>Tải lại trạng thái bản ghi</button> : null}
      <label htmlFor="voice-transcript">
        {draft.status === 'TRANSCRIBING' ? 'Đang chuyển giọng nói thành chữ…' : 'Nội dung vừa nói (sửa nhanh hoặc xóa để nói lại)'}
      </label>
      <textarea id="voice-transcript" lang="en" rows={2} maxLength={1000}
        value={draft.status === 'TRANSCRIBING' ? 'Đang nhận diện giọng nói của bạn…' : transcript}
        disabled={draft.status === 'TRANSCRIBING' || Boolean(status)}
        onChange={event => setTranscript(event.target.value)} />
      {draft.status === 'READY' ? <div className="actions">
        <button className="button-primary" type="button" disabled={disabled || Boolean(status) || !transcript.trim()} onClick={() => void confirm()}><Icon name="check" size={20} />Gửi vào hội thoại</button>
        <button type="button" disabled={Boolean(status)} onClick={() => void discard()}>Xóa &amp; nói lại</button>
      </div> : null}
    </div> : null}
    {draft && ['FAILED', 'EXPIRED', 'CONFIRMED'].includes(draft.status) ? <div>
      <p role="status">{draft.status === 'FAILED' ? draftError(draft) :
        draft.status === 'CONFIRMED' ? 'Bản chép lời đã được gửi.' : 'Bản chép lời đã hết hạn.'}</p>
      <div className="actions">
        {draft.retryable && recording ? <button type="button" disabled={disabled || Boolean(status)}
          onClick={() => void upload(true)}>{draft.unknown ? 'Đồng ý gọi lại để chép lời' : 'Thử chép lời lại'}</button> : null}
        <button type="button" disabled={Boolean(status)} onClick={() => void discard()}>Đóng bản ghi</button>
      </div>
    </div> : null}
    {status ? <p role="status">{status}</p> : null}
    {error ? <p className="form-error" role="alert">{error}</p> : null}
  </section>
}
