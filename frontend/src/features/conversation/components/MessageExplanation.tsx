import { useEffect, useId, useRef, useState } from 'react'
import { Icon } from '../../../shared/ui/Icon'
import { ApiError, getJson, mutateJson } from '../../../shared/api/client'

type Explanation = {
  status: 'NOT_STARTED' | 'PENDING' | 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'UNKNOWN'
  errorCode: string | null; retryable: boolean; retryNotBefore: string | null
  simpleEnglish: string | null; meaningVi: string | null
}

export function MessageExplanation({ sessionId, messageId, disabled, onSessionExpired }: {
  sessionId: string; messageId: string; disabled: boolean
  onSessionExpired: () => void
}) {
  const [data, setData] = useState<Explanation | null>(null)
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [review, setReview] = useState(0)
  const [meaning, setMeaning] = useState(false)
  const [requestError, setRequestError] = useState('')
  const [pollError, setPollError] = useState('')
  const error = pollError || requestError
  const key = useRef<string | null>(null)
  const mutation = useRef<AbortController | null>(null)
  const panel = useId()
  const path = `practice-sessions/${sessionId}/messages/${messageId}/explanation`
  const running = data?.status === 'RUNNING' || data?.status === 'PENDING'
  const working = pending || running

  useEffect(() => () => mutation.current?.abort(), [])

  useEffect(() => {
    if (pending) return
    const controller = new AbortController()
    const deadline = Date.now() + 100_000
    let failures = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    async function load() {
      try {
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(8000)])
        const next = await getJson(path, signal) as Explanation
        if (controller.signal.aborted) return
        setData(next)
        failures = 0
        setPollError('')
        if (next.status === 'RUNNING' || next.status === 'PENDING') {
          if (Date.now() < deadline) timer = setTimeout(() => void load(), 1500)
          else setPollError('Chưa nhận được kết quả giải thích.')
        }
      } catch (failure) {
        if (controller.signal.aborted) return
        if (failure instanceof ApiError && failure.status === 401) { onSessionExpired(); return }
        setPollError('Chưa tải được trạng thái giải thích.')
        const temporary = failure instanceof TypeError || (failure instanceof DOMException && failure.name === 'TimeoutError') ||
          (failure instanceof ApiError && (failure.status === 429 || failure.status >= 500))
        if (temporary && failures < 3 && Date.now() < deadline) {
          timer = setTimeout(() => void load(), 1500 * 2 ** failures)
          failures++
        }
      }
    }
    void load()
    return () => { controller.abort(); clearTimeout(timer) }
  }, [path, pending, review, onSessionExpired])

  async function generate(retry: boolean) {
    if (mutation.current || running || disabled) return
    const controller = new AbortController()
    mutation.current = controller
    key.current ??= crypto.randomUUID()
    setPending(true); setRequestError(''); setPollError(''); setOpen(true)
    try {
      const next = await mutateJson(path, {
        clientRequestId: key.current, retry, acknowledgeUnknown: retry && data?.status === 'UNKNOWN',
      }, 'POST', controller.signal) as Explanation
      if (!controller.signal.aborted) setData(next)
    } catch (failure) {
      if (controller.signal.aborted) return
      if (failure instanceof ApiError && failure.status === 401) onSessionExpired()
      else setRequestError(failure instanceof Error ? failure.message : 'Chưa giải thích được câu AI.')
    } finally {
      mutation.current = null
      if (!controller.signal.aborted) setPending(false)
    }
  }

  return <div className="message-explanation">
    <button className="button-quiet practice-icon-button" type="button" aria-controls={panel} aria-expanded={open}
      title={open ? 'Đóng giải thích' : 'Giải thích câu này'} aria-label={open ? 'Đóng giải thích' : 'Giải thích câu này'}
      disabled={!open && ((!data && !error) || (disabled && data?.status === 'NOT_STARTED'))}
      onClick={() => {
        if (!open && data?.status === 'NOT_STARTED' && !error) void generate(false)
        else setOpen(value => !value)
      }}><Icon name="lightbulb" size={20} /></button>
    <div className="message-explanation-panel" id={panel} hidden={!open} aria-busy={working}>
      {open ? <>
        {working || (!data && !error) ? <p role="status">{working ? 'Đang giải thích…' : 'Đang tải giải thích…'}</p> : null}
        {error ? <div><p role="alert">{error}</p>{pollError ? <button type="button" onClick={() => {
          setPollError(''); setReview(value => value + 1)
        }}>Tải lại trạng thái giải thích</button> : null}</div> : null}
        {data?.status === 'NOT_STARTED' && !pending ? <button type="button" disabled={disabled}
          onClick={() => void generate(false)}>Tạo giải thích</button> : null}
        {!pending && (data?.status === 'FAILED' || data?.status === 'UNKNOWN') ? <>
          <p role="status">{data.status === 'UNKNOWN' ? 'Chưa rõ kết quả lần trước. Gọi lại có thể dùng thêm hạn mức.' :
            data.errorCode === 'EXPLANATION_INVALID' ? 'Kết quả giải thích chưa hợp lệ.' : 'Chưa nhận được giải thích.'}</p>
          {data.retryable ? <button type="button" disabled={disabled} onClick={() => void generate(true)}>
            {data.status === 'UNKNOWN' ? 'Đồng ý gọi lại để giải thích' : 'Thử giải thích lại'}</button> : null}
        </> : null}
        {data?.status === 'SUCCEEDED' ? <>
          <p><strong>Tiếng Anh đơn giản</strong></p>
          <p lang="en">{data.simpleEnglish}</p>
          <button type="button" aria-expanded={meaning} onClick={() => setMeaning(value => !value)}>
            {meaning ? 'Ẩn nghĩa tiếng Việt' : 'Xem nghĩa tiếng Việt'}</button>
          {meaning ? <p lang="vi">{data.meaningVi}</p> : null}
        </> : null}
      </> : null}
    </div>
  </div>
}
