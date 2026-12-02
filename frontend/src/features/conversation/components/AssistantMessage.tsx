import { useState, type ReactNode } from 'react'
import { Icon } from '../../../shared/ui/Icon'
import type { useSpeech } from '../../../shared/hooks/useSpeech'

export function AssistantMessage({ id, sessionId, content, role, index, listenFirst, capturing, speech, children }: {
  id: string; sessionId: string; content: string; role: string; index: number; listenFirst: boolean; capturing: boolean
  speech: ReturnType<typeof useSpeech>
  children?: ReactNode
}) {
  const [heard, setHeard] = useState(false)
  const playing = speech.playing === id
  const playLabel = playing ? 'Dừng phát' : heard && listenFirst ? 'Nghe lại' : 'Nghe lời người đối thoại'

  function play(rate?: number) {
    if (speech.play(id, content, rate)) setHeard(true)
  }

  return <li className={`practice-assistant${listenFirst ? ' practice-listen-card' : ''}`}>
    <div className="practice-message-heading"><strong className="practice-speaker">{role}</strong>{listenFirst ? <span>Câu {index}</span> : null}</div>
    <p lang="en">{content}</p>
    <div className="actions voice-playback">
      {speech.supported ? <button className={`practice-icon-button${listenFirst ? ' button-primary' : ''}`} type="button" disabled={capturing} title={playLabel} aria-label={playLabel}
        onClick={() => playing ? speech.stop() : play()}><Icon name={playing ? 'close' : 'volume'} size={20} /></button> : null}
      {speech.supported && listenFirst ? <button type="button" disabled={capturing}
        onClick={() => play(0.75)}>Nghe chậm</button> : null}
      {children}
      <a className="button-link button-quiet practice-icon-button practice-report" title="Báo cáo nội dung câu này" aria-label="Báo cáo nội dung câu này" href={`#/support?new&type=AI_MESSAGE&id=${id}&returnTo=${encodeURIComponent(`/practice/${sessionId}`)}`}><Icon name="support" size={20} /></a>
    </div>
  </li>
}
