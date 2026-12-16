import { partOfSpeechLabel } from '../../../shared/lib/part-of-speech'
import { ReviewAudio } from './ReviewAudio'

type Props = { expression: string; meaningVi: string; exampleEn: string | null; ipa: string | null; partOfSpeech?: string | null }

export function FlashcardAnswer({ meaningVi, exampleEn, ipa, partOfSpeech }: Props) {
  return <div className="card-study-content">
    <dl className="review-answer-fields">
      <div className="review-meaning"><dt>Nghĩa tiếng Việt</dt><dd>{meaningVi || 'Chưa có bản dịch.'}</dd></div>
      <div><dt>Từ loại</dt><dd>{partOfSpeechLabel(partOfSpeech)}</dd></div>
      {ipa ? <div><dt>Phiên âm</dt><dd>{ipa}</dd></div> : null}
      <div className="review-example"><dt>Ví dụ {exampleEn && <ReviewAudio text={exampleEn} label="Nghe ví dụ" example />}</dt><dd>{exampleEn ? <span lang="en">{exampleEn}</span> : 'Chưa có ví dụ.'}</dd></div>
    </dl>
  </div>
}
