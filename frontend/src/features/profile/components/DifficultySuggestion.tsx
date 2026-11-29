import { useState } from 'react'
import { useApiQuery } from '../../../shared/hooks/useApiQuery'

type Level = 'A2' | 'B1'
type Advice = { suggestion: { currentLevel: Level; suggestedLevel: Level; sampleSize: number; threshold: number } | null }

export function DifficultySuggestion({ level, onChoose, onSessionExpired }: {
  level: Level; onChoose: (level: Level) => void; onSessionExpired: () => void
}) {
  const [dismissed, setDismissed] = useState(false)
  const { data, error, reload } = useApiQuery<Advice>('learning/recommendations/difficulty', onSessionExpired)
  const suggestion = data?.suggestion
  if (dismissed) return null
  if (error) return <p role="status">Chưa tải được gợi ý độ khó. <button type="button" onClick={reload}>Tải lại</button></p>
  if (!suggestion || suggestion.currentLevel !== level) return null
  const target = suggestion.suggestedLevel
  return <aside className="notice" aria-label="Gợi ý độ khó">
    <strong>{target === 'B1' ? 'Thử luyện ở mức B1' : 'Ôn lại ở mức A2'}</strong>
    <p>{suggestion.sampleSize} đề nghe có thể so sánh đều {target === 'B1' ? 'đạt từ' : 'dưới'} {suggestion.threshold}%.</p>
    <div className="actions">
      <button type="button" onClick={() => onChoose(target)}>Chọn {target} để luyện</button>
      <button type="button" onClick={() => { onChoose(level); setDismissed(true) }}>Giữ mức {level}</button>
    </div>
    <small>Bấm Lưu hồ sơ để xác nhận lựa chọn.</small>
  </aside>
}
