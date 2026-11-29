import { useSpeech } from '../../../shared/hooks/useSpeech'
import { Icon } from '../../../shared/ui/Icon'

export function ReviewAudio({ text, label, example = false }: { text: string; label: string; example?: boolean }) {
  const speech = useSpeech()
  const action = speech.playing ? 'Dừng phát' : label
  return <span className="review-audio-control"><button className={`review-audio-button${example ? ' is-example' : ''}`} type="button" title={speech.speechError || action} aria-label={action} onClick={() => speech.playing ? speech.stop() : speech.play('card', text)}><Icon name={speech.playing ? 'close' : example ? 'headphones' : 'volume'} size={20} /></button>{speech.speechError && <span className="sr-only" role="status">{speech.speechError}</span>}</span>
}
