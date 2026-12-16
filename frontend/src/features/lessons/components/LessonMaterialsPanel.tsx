import '../styles/lesson-materials.css'
import { Icon } from '../../../shared/ui/Icon'
import '../styles/lesson-catalog.css'
import { useId, useState } from 'react'
import { useSpeech } from '../../../shared/hooks/useSpeech'
import { partOfSpeechLabel } from '../../../shared/lib/part-of-speech'
import { reportError } from '../../../shared/api/errors'
import { useApiQuery } from '../../../shared/hooks/useApiQuery'
import { type SessionGuard } from '../../../shared/types/api'
import { saveLanguageItem } from '../../learning/api/notebook-api'

type LanguageItem = {
  id: string; kind: 'WORD' | 'PHRASE'; expression: string; ipa: string | null
  meaningVi: string; exampleEn: string | null; exampleVi: string | null; savedCardId: string | null; partOfSpeech?: string | null
}
type Dialogue = {
  id: string; title: string
  lines: { line_no: number; speaker_label: string; text_en: string; text_vi: string; voice_key: string | null }[]
}
type Materials = { items: LanguageItem[]; dialogues: Dialogue[] }
type Speech = ReturnType<typeof useSpeech>
const materialTabs = [
  { key: 'WORD', label: 'Từ vựng', icon: 'cards', description: 'Nghe cách phát âm, đọc nghĩa và học từ qua ví dụ.' },
  { key: 'PHRASE', label: 'Mẫu câu', icon: 'conversation', description: 'Luyện những cách diễn đạt có thể dùng trong cuộc trò chuyện.' },
  { key: 'DIALOGUE', label: 'Hội thoại mẫu', icon: 'dialogue', description: 'Nghe từng vai và theo dõi cách dùng từ, mẫu câu trong ngữ cảnh.' },
] as const
type MaterialTab = typeof materialTabs[number]['key']

export function LessonMaterialsPanel({ id, onSessionExpired }: SessionGuard & { id: string }) {
  const { data, error, reload } = useApiQuery<Materials>(`lessons/${id}/materials`, onSessionExpired)
  const speech = useSpeech()
  const [rate, setRate] = useState(1)
  const [loop, setLoop] = useState(false)
  const [showEnglish, setShowEnglish] = useState(true)
  const [showVietnamese, setShowVietnamese] = useState(false)
  const [recallMode, setRecallMode] = useState(false)
  const [tab, setTab] = useState<MaterialTab>('WORD')
  const [dialogueId, setDialogueId] = useState('')
  const tabsId = useId()
  function selectTab(next: MaterialTab) { speech.stop(); setTab(next) }
  const dialogue = data?.dialogues.find(item => item.id === dialogueId) ?? data?.dialogues[0]

  return <section className="lesson-materials" aria-labelledby="lesson-materials-title">
    <header className="lesson-materials-heading"><h2 id="lesson-materials-title">Khám phá nội dung</h2><p>Chọn phần bạn muốn học. Nghe, xem ví dụ và lưu nội dung cần ôn vào sổ tay.</p></header>
    {error ? <div role="alert"><p>{error}</p><button type="button" onClick={reload}>Thử tải lại học liệu</button></div> : null}
    {!data && !error ? <p role="status">Đang tải học liệu…</p> : null}
    {data ? <>
      <div className="materials-tabs" role="tablist" aria-label="Nội dung bài học">{materialTabs.map((item, index) => <button key={item.key} id={`${tabsId}-${item.key}-tab`} role="tab" type="button" aria-selected={tab === item.key} aria-controls={`${tabsId}-${item.key}-panel`} tabIndex={tab === item.key ? 0 : -1} onClick={() => selectTab(item.key)} onKeyDown={event => {
        let next: number
        if (event.key === 'ArrowRight') next = (index + 1) % materialTabs.length
        else if (event.key === 'ArrowLeft') next = (index + materialTabs.length - 1) % materialTabs.length
        else if (event.key === 'Home') next = 0
        else if (event.key === 'End') next = materialTabs.length - 1
        else return
        event.preventDefault()
        const target = materialTabs[next]
        if (!target) return
        selectTab(target.key)
        document.getElementById(`${tabsId}-${target.key}-tab`)?.focus()
      }}><Icon name={item.icon} size={20} /><span>{item.label}</span><span className="materials-tab-count">{item.key === 'DIALOGUE' ? data.dialogues.length : data.items.filter(row => row.kind === item.key).length}</span></button>)}</div>
      <div className="material-controls materials-playback">
        <label>Tốc độ <select value={rate} onChange={event => {
          const next = Number(event.target.value)
          setRate(next)
          speech.updateRate(next)
        }}><option value={1}>1×</option><option value={0.75}>0,75×</option></select></label>
        <button className="material-icon-action" type="button" title="Dừng phát" aria-label="Dừng phát" disabled={!speech.playing} onClick={speech.stop}><Icon name="close" size={20} /></button>
        {tab !== 'DIALOGUE' && <button className="materials-recall-toggle" type="button" aria-pressed={recallMode} onClick={() => setRecallMode(value => !value)}>
          <Icon name="cards" size={20} />Tự nhớ nghĩa
        </button>}
      </div>
      {speech.speechError ? <p role="status">{speech.speechError}</p> : null}
      {materialTabs.slice(0, 2).map(section => {
          const items = data.items.filter(item => item.kind === section.key)
          return <section className={`materials-tab-panel${section.key === 'WORD' ? ' materials-words-panel' : ''}`} key={section.key} id={`${tabsId}-${section.key}-panel`} role="tabpanel" aria-labelledby={`${tabsId}-${section.key}-tab`} hidden={tab !== section.key} tabIndex={0}><header className="materials-panel-heading"><h3>{section.label}</h3><p>{section.description}</p></header>
            {items.length ? <ul className="material-list material-study-grid">{items.map(item => <MaterialCard key={item.id} item={item}
              play={() => speech.play(`item-${item.id}`, item.expression, rate)} playing={speech.playing === `item-${item.id}`}
              recallMode={recallMode} onSessionExpired={onSessionExpired} />)}</ul> : <p className="materials-empty">Chưa có {section.label.toLocaleLowerCase('vi-VN')} trong bài này. Bạn có thể chọn phần khác để tiếp tục học.</p>}
          </section>
        })}
      <section className="materials-tab-panel sample-dialogues" id={`${tabsId}-DIALOGUE-panel`} role="tabpanel" aria-labelledby={`${tabsId}-DIALOGUE-tab`} hidden={tab !== 'DIALOGUE'} tabIndex={0}>
        <header className="materials-panel-heading"><h3>Hội thoại mẫu</h3><p>{materialTabs[2].description}</p></header>
        {data.dialogues.length > 1 && <label className="materials-dialogue-select">Chọn hội thoại<select value={dialogue?.id ?? ''} onChange={event => { speech.stop(); setDialogueId(event.target.value) }}>{data.dialogues.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>}
        {dialogue ? <>
        <div className="material-controls">
          <label><input type="checkbox" checked={showEnglish} onChange={event => setShowEnglish(event.target.checked)} /> Lời tiếng Anh</label>
          <label><input type="checkbox" checked={showVietnamese} onChange={event => setShowVietnamese(event.target.checked)} /> Bản dịch tiếng Việt</label>
          <label><input type="checkbox" checked={loop} onChange={event => {
            setLoop(event.target.checked)
            speech.updateLoop(event.target.checked)
          }} /> Nghe lặp</label>
        </div>
        <DialoguePlayer key={dialogue.id} dialogue={dialogue} speech={speech}
          rate={rate} loop={loop} showEnglish={showEnglish} showVietnamese={showVietnamese} />
        </> : <p className="materials-empty">Chưa có hội thoại mẫu trong bài này. Bạn có thể học từ vựng hoặc mẫu câu trước.</p>}
      </section>
    </> : null}
  </section>
}

function MaterialCard({ item, playing, play, recallMode, onSessionExpired }: SessionGuard & {
  item: LanguageItem; playing: boolean; play: () => void; recallMode: boolean
}) {
  const [savedCardId, setSavedCardId] = useState(item.savedCardId)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function save() {
    if (pending || savedCardId) return
    setPending(true)
    setError('')
    try {
      const card = await saveLanguageItem(item.id)
      if (!card?.id || !/^[1-9]\d*$/.test(card.id)) throw new Error('Chưa nhận được mã thẻ đã lưu. Hãy thử lại.')
      setSavedCardId(card.id)
    } catch (failure) {
      setError(reportError(failure, onSessionExpired))
    } finally {
      setPending(false)
    }
  }

  return <li className="lesson-material-card" aria-current={playing || undefined}>
    <div className="materials-item-heading"><h4 lang="en">{item.expression}</h4><div className="materials-item-actions"><button className="material-icon-action" type="button" title={playing ? 'Nghe lại' : 'Nghe phát âm'} onClick={play} aria-label={`Nghe ${item.expression}`}><Icon name="volume" size={20} /></button>
      <span role="status">{savedCardId ? <a className="button-link material-icon-action" href={`#/notebook?card=${savedCardId}`} title="Đã lưu — Mở thẻ trong sổ tay" aria-label={`Đã lưu ${item.expression}, mở thẻ trong sổ tay`}><Icon name="check" size={20} /></a> : null}</span>
      {!savedCardId ? <button className="material-icon-action" type="button" title="Lưu vào sổ tay" disabled={pending} onClick={() => void save()}
        aria-label={pending ? 'Đang lưu…' : `Lưu vào sổ tay: ${item.expression}`}><Icon name="bookmark" size={20} /></button> : null}
    </div></div>
    <div className="materials-item-meta"><span className="status-badge">{partOfSpeechLabel(item.partOfSpeech)}</span>
    {item.ipa ? <p className="hint">{item.ipa}</p> : null}</div>
    {recallMode ? <details className="materials-recall-answer">
      <summary aria-label={`Hiện nghĩa của ${item.expression}`}>Hiện nghĩa</summary>
      <p className="materials-item-meaning">{item.meaningVi}</p>
      {item.exampleVi && <p className="hint">{item.exampleVi}</p>}
    </details> : <p className="materials-item-meaning">{item.meaningVi}</p>}
    {item.exampleEn ? <p className="material-example" lang="en">{item.exampleEn}</p> : null}
    <div className="materials-item-end">{!recallMode && item.exampleVi ? <p className="hint">{item.exampleVi}</p> : null}{error ? <p role="alert">{error}</p> : null}</div>
  </li>
}

function DialoguePlayer({ dialogue, speech, rate, loop, showEnglish, showVietnamese }: {
  dialogue: Dialogue; speech: Speech; rate: number; loop: boolean; showEnglish: boolean; showVietnamese: boolean
}) {
  const clips = dialogue.lines.map(line => ({ id: `line-${dialogue.id}-${line.line_no}`,
    content: line.text_en, voiceKey: line.voice_key }))
  const current = clips.findIndex(clip => clip.id === speech.playing)
  const speakers = [...new Set(dialogue.lines.map(line => line.speaker_label))]

  return <article className="lesson-dialogue" aria-labelledby={`dialogue-${dialogue.id}`}>
    <h4 id={`dialogue-${dialogue.id}`}>{dialogue.title}</h4>
    <div className="material-controls"><button className="button-primary" type="button" onClick={() => speech.playSequence(clips, rate, loop)}>
      <Icon name="volume" size={20} />Nghe hội thoại</button><span role="status">{current >= 0 ? `Đang phát câu ${current + 1}` : ''}</span></div>
    <ol className="dialogue-lines" tabIndex={0} aria-label="Nội dung hội thoại mẫu">
      {dialogue.lines.map((line, index) => <li className={`dialogue-message ${speakers.indexOf(line.speaker_label) % 2 === 0 ? 'dialogue-message-left' : 'dialogue-message-right'}`} key={line.line_no} aria-current={current === index || undefined}>
        <div className="dialogue-message-heading"><strong>{line.speaker_label}</strong>
        <button className="material-icon-action dialogue-listen" type="button" title={`Nghe câu ${line.line_no}`} onClick={() => {
          const clip = clips[index]
          if (clip) speech.playSequence([clip], rate, loop)
        }}
          aria-label={`Nghe lại câu ${line.line_no}`}><Icon name="volume" size={20} /></button>
        </div>
        {showEnglish ? <p lang="en">{line.text_en}</p> : null}
        {showVietnamese ? <p className="hint">{line.text_vi}</p> : null}
      </li>)}
    </ol>
  </article>
}
