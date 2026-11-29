import { Icon } from '../../../../shared/ui/Icon'
import { definitions, statuses, type Kind, type Material } from '../model/material-definitions'
import type { LessonCatalogOptions } from '../model/catalog-options'

type TableKind = Exclude<Kind, 'TOPICS'>
const columns = {
  LESSONS: ['Bài học', 'Trình độ và mục tiêu', 'Chủ đề'],
  WORDS: ['Nội dung tiếng Anh', 'Nghĩa và ví dụ', 'Bài học'],
  DIALOGUES: ['Hội thoại mẫu', 'Lời thoại', 'Bài học'],
  LISTENING: ['Đề nghe', 'Kịch bản', 'Bài học'],
  PRONUNCIATION: ['Câu đọc mẫu', 'Cách luyện', 'Bài học'],
} as const

function text(value: unknown) { return value == null || value === '' ? '—' : String(value) }

function dialogueSummary(value: unknown) {
  if (!Array.isArray(value) || !value.length) return 'Chưa có lời thoại.'
  const first: unknown = value[0]
  const line = first && typeof first === 'object' && 'text_en' in first ? text(first.text_en) : ''
  return `${value.length} lượt nói${line ? ': ' + line : ''}`
}

export function MaterialTable({ kind, label, rows, catalog, loadingNames, disabled, onEdit, onAction }: {
  kind: TableKind; label: string; rows: Material[]; disabled: boolean
  catalog?: LessonCatalogOptions; loadingNames: boolean
  onEdit: (row: Material, button: HTMLButtonElement) => void
  onAction: (row: Material, action: 'publish' | 'archive' | 'delete', button: HTMLButtonElement) => void
}) {
  const headers = columns[kind]
  const relatedNames = new Map(kind === 'LESSONS'
    ? catalog?.topics.map(topic => [topic.id, topic.name])
    : catalog?.lessons.map(lesson => [lesson.id, lesson.title]))
  return <table className="admin-material-table">
    <caption className="sr-only">Danh sách {label.toLocaleLowerCase('vi-VN')}</caption>
    <thead><tr>{headers.map(header => <th scope="col" key={header}>{header}</th>)}<th scope="col">Trạng thái</th><th scope="col">Thao tác</th></tr></thead>
    <tbody>{rows.map(row => {
      const title = text(row[definitions[kind].labelField])
      const relatedId = text(kind === 'LESSONS' ? row.topic_id : row.lesson_id)
      const relatedName = relatedNames.get(relatedId)
      const copy = row.status !== 'DRAFT'
      const editLabel = copy ? 'Sao chép thành bản nháp' : 'Sửa bản nháp'
      const actionLabel = row.status === 'ACTIVE' ? 'Ẩn học liệu' : 'Công bố học liệu'
      return <tr key={row.id}>
        <th scope="row"><strong lang={kind === 'WORDS' || kind === 'PRONUNCIATION' ? 'en' : undefined}>{title}</strong>
          {kind === 'LESSONS' && <p>{text(row.summary)}</p>}
          {kind === 'WORDS' && row.ipa ? <p lang="en">{text(row.ipa)}</p> : null}
          {kind === 'LISTENING' && <p>{text(row.instructions)}</p>}
        </th>
        <td data-label={headers[1]}>
          {kind === 'LESSONS' ? <><span className="level-badge">{text(row.level)}</span><p>{text(row.learning_objective)}</p></>
            : kind === 'WORDS' ? <><span>{text(row.meaning_vi)}</span>{row.example_en ? <p lang="en">{text(row.example_en)}</p> : null}{row.example_vi ? <p>{text(row.example_vi)}</p> : null}</>
              : kind === 'DIALOGUES' ? <p lang="en">{dialogueSummary(row.lines_json)}</p>
                : kind === 'LISTENING' ? <p lang="en">{text(row.transcript_en)}</p>
                  : <><span>{row.mode === 'SHADOWING' ? 'Nhại theo mẫu' : row.mode === 'READ_ALOUD' ? 'Đọc thành tiếng' : text(row.mode)}</span><p>{text(row.locale)}</p></>}
        </td>
        <td data-label={headers[2]} className="admin-material-relation">
          {relatedName ? <><span>{relatedName}</span><small>#{relatedId}</small></>
            : <><span>{relatedId === '—' ? 'Chưa gắn ' + headers[2].toLocaleLowerCase('vi-VN') : '#' + relatedId}</span>{loadingNames && <small>Đang tải tên…</small>}</>}
        </td>
        <td data-label="Trạng thái"><span className={`status-badge ${row.status === 'ACTIVE' ? 'status-success' : row.status === 'DRAFT' ? 'status-warning' : ''}`}>{statuses[row.status]}</span></td>
        <td><div className="admin-row-actions">
          <button id={'material-edit-' + kind + '-' + row.id} className="admin-material-icon-action" title={editLabel} disabled={disabled} onClick={event => onEdit(row, event.currentTarget)}>
            <Icon name={copy ? 'copy' : 'edit'} /><span className="sr-only">{editLabel} {title}</span>
          </button>
          {(row.status === 'DRAFT' || row.status === 'ACTIVE' || kind !== 'LISTENING') && <button className="admin-material-icon-action" title={actionLabel} disabled={disabled} onClick={event => onAction(row, row.status === 'ACTIVE' ? 'archive' : 'publish', event.currentTarget)}>
            <Icon name={row.status === 'ACTIVE' ? 'eyeOff' : 'eye'} /><span className="sr-only">{actionLabel} {title}</span>
          </button>}
          {row.status === 'DRAFT' && <button className="admin-material-icon-action button-danger" title="Xóa bản nháp" disabled={disabled} onClick={event => onAction(row, 'delete', event.currentTarget)}>
            <Icon name="trash" /><span className="sr-only">Xóa bản nháp {title}</span>
          </button>}
        </div></td>
      </tr>
    })}</tbody>
  </table>
}
