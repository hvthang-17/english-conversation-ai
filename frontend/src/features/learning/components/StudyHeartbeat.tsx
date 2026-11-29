import { useEffect } from 'react'
import { mutateJson } from '../../../shared/api/client'

type Activity = 'LESSON' | 'LISTENING' | 'PRONUNCIATION' | 'CHAT' | 'REVIEW'
const intervalMs = 30_000

export function StudyHeartbeat({ activity }: { activity?: Activity }) {
  useEffect(() => {
    if (!activity) return
    const workspace = document.getElementById('workspace-content')
    if (!workspace) return
    let stream: string | undefined
    let lastInteraction = -Infinity
    let pending = false
    const controller = new AbortController()
    function reset() { stream = undefined; lastInteraction = -Infinity }
    function send() {
      if (pending || controller.signal.aborted || document.hidden || !stream) return
      const sentStream = stream
      pending = true
      void mutateJson('learning/progress/heartbeat', { eventId: crypto.randomUUID(), streamId: sentStream, activity },
        'POST', controller.signal).catch(() => {
          if (stream === sentStream) reset()
        }).finally(() => {
          pending = false
          if (stream !== sentStream) send()
        })
    }
    function interact() {
      if (document.hidden) return
      const now = performance.now()
      if (now - lastInteraction > intervalMs) reset()
      lastInteraction = now
      if (!stream) {
        stream = crypto.randomUUID()
        send()
      }
    }
    function tick() {
      const playing = window.speechSynthesis?.speaking && !window.speechSynthesis.paused
        || Array.from(workspace?.querySelectorAll('audio') ?? []).some(audio => !audio.paused && !audio.ended)
        || workspace?.querySelector('[data-study-recording="true"]')
      const now = performance.now()
      if (document.hidden || (!playing && now - lastInteraction > intervalMs)) {
        reset()
        return
      }
      if (playing) lastInteraction = now
      if (!stream) stream = crypto.randomUUID()
      send()
    }
    const events = ['pointerdown', 'keydown', 'wheel', 'play']
    events.forEach(event => workspace.addEventListener(event, interact, true))
    document.addEventListener('visibilitychange', reset)
    const timer = window.setInterval(tick, intervalMs)
    return () => {
      controller.abort()
      window.clearInterval(timer)
      events.forEach(event => workspace.removeEventListener(event, interact, true))
      document.removeEventListener('visibilitychange', reset)
    }
  }, [activity])
  return null
}
