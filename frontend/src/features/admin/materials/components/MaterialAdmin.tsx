import { useId, useRef, useState } from 'react'
import { mutateJson } from '../../../../shared/api/client'
import { reportError } from '../../../../shared/api/errors'
import { useApiQuery } from '../../../../shared/hooks/useApiQuery'
import type { Page, SessionGuard } from '../../../../shared/types/api'
import { Pagination } from '../../../../shared/ui/Pagination'

import { definitions, type Material, type Kind, type Editor } from '../model/material-definitions'
import { MaterialEditor } from './MaterialEditor'
import { MaterialTable } from './MaterialTable'
import { TopicList } from '../../topics/components/TopicList'
import { Icon } from '../../../../shared/ui/Icon'
import { materialSections, type MaterialSection } from '../model/material-sections'
import type { LessonCatalogOptions } from '../model/catalog-options'
import '../styles/materials.css'

export function MaterialAdmin({ onSessionExpired, topicsOnly = false }: SessionGuard & { topicsOnly?: boolean }) {
  const [section, setSection] = useState<MaterialSection>('LESSONS')
  const [locked, setLocked] = useState(false)
  const panelId = useId()
  if (topicsOnly) return <section className="admin-panel admin-topic-panel" aria-label="Danh sách chủ đề">
    <MaterialList kind="TOPICS" onSessionExpired={onSessionExpired} />
  </section>
  const current = materialSections[section]
  return <div className="admin-material-workspace">
    <nav className="admin-material-sections" aria-label="Loại học liệu">
      {(Object.keys(materialSections) as MaterialSection[]).map(key => <button type="button" key={key}
        aria-pressed={section === key} aria-controls={panelId} disabled={locked} onClick={() => setSection(key)}>
        <Icon name={materialSections[key].icon} /><span>{materialSections[key].label}</span>{section === key && <Icon name="check" size={20} className="admin-material-section-check" />}
      </button>)}
    </nav>
    <section id={panelId} className="admin-panel" aria-label={current.label}>
      {!locked && <div className="admin-material-context"><span><Icon name={current.icon} size={24} /></span><div><strong>{current.label}</strong><p>{current.description}</p></div></div>}
      <MaterialList key={section} kind={current.kind} expressionKind={'expressionKind' in current ? current.expressionKind : undefined}
        sectionLabel={current.label} onLockChange={setLocked} onSessionExpired={onSessionExpired} />
    </section>
  </div>
}

function MaterialList({ kind, expressionKind, sectionLabel, onLockChange, onSessionExpired }: SessionGuard & { kind: Kind; expressionKind?: 'WORD' | 'PHRASE'; sectionLabel?: string; onLockChange?: (locked: boolean) => void }) {
  const [page, setPage] = useState(0)
  const [editor, setEditor] = useState<Editor>()
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmation, setConfirmation] = useState<{ row: Material; action: 'publish' | 'archive' | 'delete' }>()
  const confirmationPanel = useRef<HTMLDivElement>(null)
  const actionTrigger = useRef<HTMLButtonElement | null>(null)
  const editorTrigger = useRef<HTMLButtonElement | null>(null)
  const listHeading = useRef<HTMLHeadingElement>(null)
  const base = 'admin/materials/' + kind
  const query = useApiQuery<Page<Material>>(base + '?page=' + page + (expressionKind ? '&expressionKind=' + expressionKind : ''), onSessionExpired)
  const catalog = useApiQuery<LessonCatalogOptions>(kind === 'TOPICS' ? null : 'admin/materials/LESSONS/lesson-catalog-options', onSessionExpired)
  const visibleItems = query.data?.items.filter(row => !expressionKind || row.kind === expressionKind)
  const { label, labelField } = definitions[kind]
  const fields = definitions[kind].fields.map(field => expressionKind && field.name === 'kind' ? { ...field, options: [expressionKind] } : expressionKind && field.name === 'expression' ? { ...field, label: expressionKind === 'WORD' ? 'Từ tiếng Anh' : 'Mẫu câu tiếng Anh' } : field)
  const isTopic = kind === 'TOPICS'
  const addLabel = isTopic ? 'Thêm chủ đề' : 'Tạo bản nháp'

  function openEditor(value: Editor, button: HTMLButtonElement) {
    editorTrigger.current = button
    setEditor(value); setNotice(''); onLockChange?.(true)
  }

  function closeEditor() {
    setEditor(undefined); onLockChange?.(false)
    requestAnimationFrame(() => {
      const previous = editorTrigger.current
      const target = previous?.isConnected ? previous : document.getElementById(previous?.id ?? '')
      if (target) target.focus()
      else listHeading.current?.focus()
    })
  }

  function requestConfirmation(row: Material, action: 'publish' | 'archive' | 'delete', button: HTMLButtonElement) {
    actionTrigger.current = button
    setError(''); setNotice(''); setConfirmation({ row, action }); onLockChange?.(true)
    requestAnimationFrame(() => confirmationPanel.current?.focus())
  }

  function cancelConfirmation() {
    setConfirmation(undefined); setError(''); onLockChange?.(false)
    requestAnimationFrame(() => actionTrigger.current?.focus())
  }

  async function confirm() {
    if (!confirmation || busy) return
    const { row, action } = confirmation
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (action === 'delete') {
        await mutateJson(base + '/' + row.id, undefined, 'DELETE')
        if (visibleItems?.length === 1 && page > 0) setPage(page - 1)
      } else {
        const path = kind === 'LISTENING' && action === 'publish'
          ? 'admin/listening-exercises/' + row.id + '/publish' : base + '/' + row.id + '/' + action
        await mutateJson(path)
      }
      query.reload()
      setConfirmation(undefined); onLockChange?.(false)
      setNotice(isTopic ? { publish: 'Đã công bố chủ đề.', archive: 'Đã ẩn chủ đề.', delete: 'Đã xóa chủ đề nháp.' }[action] : { publish: 'Đã công bố học liệu.', archive: 'Đã ẩn học liệu.', delete: 'Đã xóa bản nháp.' }[action])
      requestAnimationFrame(() => listHeading.current?.focus())
    } catch (failure) { setError(reportError(failure, onSessionExpired)) }
    finally { setBusy(false) }
  }

  const editorView = editor ? <MaterialEditor fields={fields} kind={kind} editor={editor} base={base} editorLabel={sectionLabel ?? label}
      onSessionExpired={onSessionExpired} close={closeEditor}
      saved={() => { setEditor(undefined); onLockChange?.(false); setNotice(editor?.source?.status && editor.source.status !== 'DRAFT' && !editor.copy ? 'Đã lưu chủ đề.' : 'Đã lưu bản nháp.'); setPage(0); query.reload(); requestAnimationFrame(() => listHeading.current?.focus()) }} /> : null

  if (editor) return <div className={isTopic ? 'admin-topic-edit-workspace' : 'admin-material-edit-workspace'}>{editorView}</div>

  return <>
    <div className="admin-panel-heading"><div className={isTopic ? 'admin-topic-list-heading' : undefined}>{isTopic && <Icon name="topics" size={24} />}<div><h2 ref={listHeading} tabIndex={-1}>{isTopic ? 'Danh sách chủ đề' : sectionLabel ?? label}</h2><p>{query.data ? query.data.total.toLocaleString('vi-VN') + (isTopic ? ' chủ đề trong danh mục' : ' học liệu') : 'Đang tải danh sách…'}</p></div></div>
      <button id={isTopic ? 'topic-create' : 'material-create-' + kind} className="primary" disabled={!!editor || !!confirmation} onClick={event => openEditor({}, event.currentTarget)}><Icon name="plus" size={20} />{addLabel}</button>
    </div>
    {notice && <p className="admin-success" role="status">{notice}</p>}
    {catalog.error && <p role="alert">Chưa tải được tên bài học và chủ đề. Bảng tạm hiển thị ID. <button type="button" onClick={catalog.reload}>Tải lại tên</button></p>}
    {editorView}
    {confirmation && <div ref={confirmationPanel} tabIndex={-1} className="admin-confirmation" aria-label="Xác nhận thay đổi">
      <p><strong>{String(confirmation.row[labelField])}</strong></p>
      <p>{confirmation.action === 'delete' ? (isTopic ? 'Xóa vĩnh viễn chủ đề nháp này?' : 'Xóa vĩnh viễn bản nháp chưa có tham chiếu?')
        : confirmation.action === 'archive' ? (isTopic ? 'Ẩn chủ đề cùng các bài học và tình huống trong danh mục. Lịch sử được giữ lại.' : 'Ẩn học liệu khỏi danh mục và giữ lịch sử?')
          : kind === 'LISTENING' ? 'Công bố sẽ tạo MP3 bằng Azure nếu chưa có audio và ẩn đề đang công khai của cùng bài.'
            : isTopic ? 'Công bố chủ đề trong danh mục người học?' : 'Công bố học liệu cho người học?'}</p>
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <button className={confirmation.action === 'publish' ? 'primary' : 'button-danger'} disabled={busy} onClick={() => void confirm()}>{busy ? 'Đang xử lý…' : (isTopic ? { publish: 'Công bố chủ đề', archive: 'Ẩn chủ đề', delete: 'Xóa chủ đề nháp' } : { publish: 'Công bố học liệu', archive: 'Ẩn học liệu', delete: 'Xóa bản nháp' })[confirmation.action]}</button>
        <button disabled={busy} onClick={cancelConfirmation}>Hủy</button>
      </div>
    </div>}
    {query.error ? <p role="alert">{query.error} <button onClick={query.reload}>Tải lại</button></p>
      : !query.data ? <p className="loading-state" role="status">{isTopic ? 'Đang tải chủ đề…' : 'Đang tải học liệu…'}</p>
      : visibleItems?.length === 0 ? <div className="admin-material-empty"><Icon name={isTopic ? 'topics' : 'book'} size={32} /><h3>{isTopic ? 'Chưa có chủ đề trong trang này' : 'Chưa có ' + (sectionLabel ?? label).toLocaleLowerCase('vi-VN') + ' trong trang này'}</h3><p>Chọn “{addLabel}” để bắt đầu biên tập nội dung.</p></div>
      : isTopic ? <TopicList rows={visibleItems ?? []} disabled={!!editor || !!confirmation} onEdit={(row, button) => openEditor({ source: row }, button)} onAction={requestConfirmation} />
      : <MaterialTable kind={kind} label={sectionLabel ?? label} rows={visibleItems ?? []} catalog={catalog.data} loadingNames={!catalog.data && !catalog.error} disabled={!!editor || !!confirmation}
        onEdit={(row, button) => openEditor({ source: row, copy: row.status !== 'DRAFT' }, button)} onAction={requestConfirmation} />}
    {query.data && <Pagination page={page} size={query.data.size} total={query.data.total}
      onPage={setPage} disabled={!!editor || !!confirmation} />}
  </>
}

