import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { mutateJson } from '../../../../shared/api/client'
import { reportError } from '../../../../shared/api/errors'
import { useApiQuery } from '../../../../shared/hooks/useApiQuery'
import { useSpeech, type SpeechClip } from '../../../../shared/hooks/useSpeech'
import type { SessionGuard } from '../../../../shared/types/api'
import { Icon } from '../../../../shared/ui/Icon'
import { MaterialPreview } from './MaterialPreview'
import { TopicEditor } from '../../topics/components/TopicEditor'
import { editorGroups } from '../model/editor-groups'
import { voices, type Field, type Kind, type Editor } from '../model/material-definitions'
import { partOfSpeechLabel } from '../../../../shared/lib/part-of-speech'
import type { LessonCatalogOptions } from '../model/catalog-options'

export function MaterialEditor({ fields, kind, editor, base, editorLabel = 'Học liệu', saved, close, onSessionExpired }: SessionGuard & {
  fields: Field[]; kind: Kind; editor: Editor; base: string; editorLabel?: string; saved: () => void; close: () => void
}) {
  const fieldId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [])
  const [values, setValues] = useState(() => Object.fromEntries(fields.map(field => {
    const value = editor.source?.[field.name]
    return [field.name, value != null ? field.example ? JSON.stringify(value, null, 2) : String(value)
      : field.options?.[0] ?? (field.name === 'sort_order' ? kind === 'TOPICS' ? '0' : '1' : '')]
  })))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const speech = useSpeech()
  const [selectedTopic, setSelectedTopic] = useState<string>()
  const needsCatalog = kind !== 'TOPICS'
  const catalog = useApiQuery<LessonCatalogOptions>(
    needsCatalog ? 'admin/materials/LESSONS/lesson-catalog-options' : null, onSessionExpired)
  const lessonTopic = selectedTopic ?? catalog.data?.lessons?.find(item => item.id === values.lesson_id)?.topicId ?? ''
  const availableLessons = catalog.data?.lessons?.filter(item => item.topicId === lessonTopic) ?? []
  const scenarioOptions = catalog.data?.scenarios.filter(item =>
    item.topicId === values.topic_id && item.levels.includes(values.level ?? ''))

  function readJson(field: Field) {
    try {
      const parsed: unknown = JSON.parse(values[field.name] ?? '')
      if (Array.isArray(parsed)) return parsed
    } catch { /* Report the field label below. */ }
    throw new Error(field.label + ' cần là mảng JSON hợp lệ.')
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || (needsCatalog && !catalog.data)) return
    speech.stop()
    setBusy(true)
    setError('')
    try {
      const payload = Object.fromEntries(fields.map(field => {
        const value = values[field.name]?.trim()
        return [field.name, !value ? null : field.example ? readJson(field) : value]
      }))
      const id = editor.copy ? undefined : editor.source?.id
      await mutateJson(id ? base + '/' + id : base, payload, id ? 'PUT' : 'POST')
      saved()
    } catch (failure) { setError(reportError(failure, onSessionExpired)) }
    finally { setBusy(false) }
  }

  function preview() {
    setError('')
    try {
      const segmented = kind === 'DIALOGUES' || kind === 'LISTENING' && values.script_segments_json?.trim()
      if (segmented) {
        const field = fields.find(item => item.name === (kind === 'DIALOGUES' ? 'lines_json' : 'script_segments_json'))
        if (!field) return
        const clips: SpeechClip[] = readJson(field).map((line: unknown, index) => {
          const entry = line as { text_en?: unknown; voice_key?: unknown } | null
          const content = entry?.text_en
          if (typeof content !== 'string' || !content.trim()) throw new Error('Thiếu lời tiếng Anh ở lượt ' + (index + 1) + '.')
          if (entry?.voice_key != null && !voices.includes(String(entry.voice_key))) throw new Error('Mã giọng không hợp lệ.')
          return { id: String(index + 1), content, voiceKey: entry?.voice_key as string | undefined }
        })
        if (!clips.length) throw new Error('Nhập ít nhất một lượt nói để nghe thử.')
        speech.playSequence(clips)
      } else {
        const content = values.expression || values.transcript_en || values.reference_text
        if (!content?.trim()) throw new Error('Nhập văn bản tiếng Anh để nghe thử.')
        speech.playSequence([{ id: 'preview', content, voiceKey: values.tts_voice_key }])
      }
    } catch (failure) { setError(reportError(failure, onSessionExpired)) }
  }

  function changeLessonScope(field: 'topic_id' | 'level', value: string) {
    setValues(previous => {
      const next = { ...previous, [field]: value }
      const compatible = catalog.data?.scenarios.some(item => item.id === previous.scenario_id
        && item.topicId === next.topic_id && item.levels.includes(next.level ?? ''))
      return compatible ? next : { ...next, scenario_id: '' }
    })
  }

  function renderCatalogSelect(field: Field, topic: boolean) {
    const options = topic
      ? catalog.data?.topics.map(item => ({ id: item.id, label: item.name, active: item.active }))
      : scenarioOptions?.map(item => ({ id: item.id, label: item.title + ' · ' + item.topicName, active: item.active }))
    const value = values[field.name] ?? ''
    return <select id={fieldId + field.name} required={topic} disabled={!catalog.data || (!topic && !values.topic_id)} value={value}
      onChange={event => {
        if (topic) changeLessonScope('topic_id', event.target.value)
        else setValues({ ...values, scenario_id: event.target.value })
      }}>
      <option value="">{topic ? 'Chọn chủ đề' : values.topic_id ? 'Không liên kết tình huống' : 'Chọn chủ đề trước'}</option>
      {value && !options?.some(option => option.id === value) && <option value={value} disabled>Liên kết hiện tại không khả dụng</option>}
      {options?.map(option => <option key={option.id} value={option.id}>
        {option.label}{option.active ? '' : ' (chưa công khai)'}
      </option>)}
    </select>
  }

  function renderLessonSelect() {
    const currentLesson = values.lesson_id ?? ''
    return <div key="lesson_id" className="admin-material-field-lesson_id">
      <div className="form-field">
        <label htmlFor={fieldId + 'lesson-topic'}>Chủ đề</label>
        <select id={fieldId + 'lesson-topic'} required disabled={!catalog.data} value={lessonTopic}
          onChange={event => {
            const topicId = event.target.value
            setSelectedTopic(topicId)
            setValues(previous => ({ ...previous, lesson_id: '' }))
          }}>
          <option value="">Chọn chủ đề</option>
          {catalog.data?.topics.map(topic => <option key={topic.id} value={topic.id}>
            {topic.name}{topic.active ? '' : ' (chưa công khai)'}
          </option>)}
        </select>
      </div>
      <div className="form-field">
        <label htmlFor={fieldId + 'lesson_id'}>Bài học</label>
        <select id={fieldId + 'lesson_id'} required disabled={!lessonTopic} value={currentLesson}
          onChange={event => setValues({ ...values, lesson_id: event.target.value })}>
          <option value="">{!lessonTopic ? 'Chọn chủ đề trước' : availableLessons.length ? 'Chọn bài học' : 'Chủ đề chưa có bài học'}</option>
          {currentLesson && !availableLessons.some(lesson => lesson.id === currentLesson)
            && <option value={currentLesson} disabled>Bài học hiện tại không khả dụng</option>}
          {availableLessons.map(lesson => <option key={lesson.id} value={lesson.id}>
            {lesson.title} · {lesson.level}{lesson.active ? '' : ' (chưa công khai)'}
          </option>)}
        </select>
      </div>
    </div>
  }

  function renderField(field: Field) {
    if (field.name === 'lesson_id') return renderLessonSelect()
    return <div key={field.name} className={'admin-material-field-' + field.name}>
        <div className="form-field"><label htmlFor={fieldId + field.name}>{field.label}</label>
          {kind === 'LESSONS' && (field.name === 'topic_id' || field.name === 'scenario_id')
            ? renderCatalogSelect(field, field.name === 'topic_id')
            : field.options ? <select id={fieldId + field.name} value={values[field.name]} onChange={event => {
              const value = event.target.value
              if (field.name === 'level') changeLessonScope('level', value)
              else setValues(previous => ({ ...previous, [field.name]: value }))
            }}>
            {field.options.map(option => <option key={option} value={option}>{field.name === 'part_of_speech' ? partOfSpeechLabel(option) : option === 'WORD' ? 'Từ vựng' : option === 'PHRASE' ? 'Mẫu câu' : option === 'READ_ALOUD' ? 'Đọc thành tiếng' : option === 'SHADOWING' ? 'Nhại theo mẫu' : option === 'en-US' ? 'Tiếng Anh (Mỹ)' : option === 'en-us-voice-a-v1' ? 'Giọng A (tiếng Anh Mỹ)' : option === 'en-us-voice-b-v1' ? 'Giọng B (tiếng Anh Mỹ)' : option}</option>)}
          </select> : field.multiline || field.example
            ? <textarea id={fieldId + field.name} rows={field.example ? 8 : 3} required={!field.optional} value={values[field.name]}
              onChange={event => setValues({ ...values, [field.name]: event.target.value })} />
            : <input id={fieldId + field.name} required={!field.optional} value={values[field.name]}
              inputMode={field.name.endsWith('_id') || field.name === 'sort_order' ? 'numeric' : undefined}
              onChange={event => setValues({ ...values, [field.name]: event.target.value })} />}
        </div>
        {field.example && <div className="admin-json-tools"><span>Mảng JSON. Nội dung cần đúng cấu trúc trước khi lưu.</span>
          {!values[field.name] && <button type="button" onClick={() => setValues({ ...values, [field.name]: JSON.stringify(field.example, null, 2) })}>Chèn mẫu<span className="sr-only"> {field.label}</span></button>}
          <button type="button" disabled={!values[field.name]?.trim()} onClick={() => {
            try { setValues({ ...values, [field.name]: JSON.stringify(readJson(field), null, 2) }); setError('') }
            catch (failure) { setError(reportError(failure, onSessionExpired)) }
          }}>Định dạng JSON<span className="sr-only"> {field.label}</span></button>
        </div>}
      </div>
  }

  if (kind === 'TOPICS') return <TopicEditor values={values} source={editor.source} busy={busy} error={error} onChange={(name, value) => setValues(previous => ({ ...previous, [name]: value }))} onSubmit={event => void save(event)} close={close} />

  return <form className="admin-material-editor admin-material-editor-standalone" aria-labelledby={fieldId + 'editor-heading'} onSubmit={save}>
    <button type="button" className="button-quiet admin-editor-back" disabled={busy} onClick={close}><Icon name="back" />Về danh sách {editorLabel.toLocaleLowerCase('vi-VN')}</button>
    <h2 className="admin-material-editor-title" ref={heading} id={fieldId + 'editor-heading'} tabIndex={-1}>{(editor.copy ? 'Sao chép ' : editor.source ? 'Sửa ' : 'Thêm ') + editorLabel.toLocaleLowerCase('vi-VN')}</h2>
    <p className="hint">{editor.copy ? 'Tạo bản nháp mới từ nội dung hiện có. Bản gốc được giữ nguyên.' : 'Lưu bản nháp để rà soát. Công bố học liệu từ danh sách khi nội dung đã sẵn sàng.'}</p>
    {needsCatalog && !catalog.data && (catalog.error
      ? <p role="alert">{catalog.error} <button type="button" onClick={catalog.reload}>Tải lại danh mục</button></p>
      : <p role="status">Đang tải danh mục liên kết…</p>)}
    {kind === 'LESSONS' && catalog.data?.topics.length === 0 && <p role="status">Hãy tạo chủ đề trước khi lưu bài học.</p>}
    <div className="admin-material-editor-layout">
    <fieldset disabled={busy}>
      {editorGroups[kind].map(group => <section key={group.title} className="admin-material-form-section" aria-label={group.title}>
        <header className="admin-material-group-heading"><h3>{group.title}</h3><p>{group.description}</p></header>
        <div className="admin-material-form-grid">{group.fields.flatMap(name => fields.filter(field => field.name === name)).map(renderField)}</div>
      </section>)}
    </fieldset>
    <MaterialPreview kind={kind} values={values} />
    </div>
    {error && <p role="alert">{error}</p>}
    {speech.speechError && <p role="status">{speech.speechError}</p>}
    <div className="actions">
      <button className="primary" disabled={busy || (needsCatalog && !catalog.data?.topics.length) || (needsCatalog && kind !== 'LESSONS' && !availableLessons.some(lesson => lesson.id === values.lesson_id))}><Icon name="check" size={20} />{busy ? 'Đang lưu…' : 'Lưu bản nháp'}</button>
      <button type="button" disabled={busy} onClick={close}>Hủy</button>
      {kind !== 'LESSONS' && <button type="button" disabled={busy}
        onClick={speech.playing ? speech.stop : preview}><Icon name={speech.playing ? 'close' : 'volume'} size={20} />{speech.playing ? 'Dừng nghe thử' : 'Nghe thử'}</button>}
    </div>
  </form>
}
