import type { Kind } from '../model/material-definitions'

type Line = { speaker_label?: unknown; text_en?: unknown; text_vi?: unknown }
function linesFrom(value: string | undefined): Line[] | null {
  if (!value?.trim()) return []
  try {
    const parsed: unknown = JSON.parse(value)
    if (!Array.isArray(parsed) || parsed.some(item => !item || typeof item !== 'object')) return null
    return parsed as Line[]
  } catch { return null }
}
function content(value: unknown) { return typeof value === 'string' ? value : '' }

export function MaterialPreview({ kind, values }: { kind: Exclude<Kind, 'TOPICS'>; values: Record<string, string> }) {
  const lines = kind === 'DIALOGUES' ? linesFrom(values.lines_json) : null
  const title = values.expression || values.reference_text || values.title
  const hasPreviewContent = Boolean(title?.trim() || values.summary?.trim() || values.transcript_en?.trim() || lines?.length)
  return <aside className="admin-material-preview" aria-label="Xem trước nội dung đang nhập">
    <details open>
      <summary>Xem trước nội dung</summary>
      <p className="admin-preview-note">Nội dung đang nhập, chưa lưu.</p>
      {!hasPreviewContent && <p className="admin-preview-empty">Nhập nội dung để xem cách trình bày tại đây.</p>}
      {title && <h3 lang={kind === 'WORDS' || kind === 'PRONUNCIATION' ? 'en' : undefined}>{title}</h3>}
      {kind === 'WORDS' && <>
        {values.ipa && <p className="admin-preview-ipa" lang="en">{values.ipa}</p>}
        {values.meaning_vi && <p>{values.meaning_vi}</p>}
        {values.example_en && <blockquote><p lang="en">{values.example_en}</p>{values.example_vi && <p>{values.example_vi}</p>}</blockquote>}
      </>}
      {kind === 'LESSONS' && <>{values.level && <span className="level-badge">{values.level}</span>}{values.summary && <p>{values.summary}</p>}{values.learning_objective && <div className="admin-preview-goal"><strong>Mục tiêu học tập</strong><p>{values.learning_objective}</p></div>}</>}
      {kind === 'DIALOGUES' && (lines === null ? <p className="admin-preview-empty">Kiểm tra cấu trúc JSON để xem trước lời thoại.</p> : lines.length > 0 ? <ol className="admin-preview-dialogue">{lines.map((line, index) => <li key={index}><small>{content(line.speaker_label) || 'Lượt nói ' + (index + 1)}</small><p lang="en">{content(line.text_en)}</p>{line.text_vi ? <p>{content(line.text_vi)}</p> : null}</li>)}</ol> : <p className="admin-preview-empty">Thêm lời thoại để xem các lượt trao đổi.</p>)}
      {kind === 'LISTENING' && <>{values.instructions && <p>{values.instructions}</p>}{values.transcript_en && <div className="admin-preview-script"><strong>Kịch bản nghe</strong><p lang="en">{values.transcript_en}</p></div>}{values.translation_vi && <p>{values.translation_vi}</p>}</>}
      {kind === 'PRONUNCIATION' && <p className="admin-preview-note">{values.mode === 'SHADOWING' ? 'Nhại theo mẫu' : 'Đọc thành tiếng'}{values.locale ? ' / ' + values.locale : ''}</p>}
    </details>
  </aside>
}
