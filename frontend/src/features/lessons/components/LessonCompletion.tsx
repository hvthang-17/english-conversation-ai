import { useState } from 'react'
import { mutateJson } from '../../../shared/api/client'
import { reportError } from '../../../shared/api/errors'
import { useApiQuery } from '../../../shared/hooks/useApiQuery'
import type { SessionGuard } from '../../../shared/types/api'

export function LessonCompletion({ id, onSessionExpired }: SessionGuard & { id: string }) {
  const path = 'learning/progress/lessons/' + id
  const state = useApiQuery<{ completed: boolean; canMark: boolean }>(path, onSessionExpired)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  async function mark() {
    if (busy) return
    setBusy(true); setError('')
    try { await mutateJson(path); setDone(true) }
    catch (failure) { setError(reportError(failure, onSessionExpired)) }
    finally { setBusy(false) }
  }
  if (done || state.data?.completed) return <p role="status">Đã hoàn thành bài học.</p>
  if (state.error) return <p role="alert">{state.error} <button onClick={state.reload}>Tải lại</button></p>
  return <>
    {state.data?.canMark && <button type="button" disabled={busy} onClick={() => void mark()}>Đánh dấu đã học</button>}
    {error && <p role="alert">{error}</p>}
  </>
}
