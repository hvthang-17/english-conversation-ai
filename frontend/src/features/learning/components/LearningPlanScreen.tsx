import { useEffect, useState, type FormEvent } from 'react'
import { mutateJson } from '../../../shared/api/client'
import { reportError } from '../../../shared/api/errors'
import { useApiQuery } from '../../../shared/hooks/useApiQuery'
import type { SessionGuard } from '../../../shared/types/api'
import { PlanSourcePicker } from './PlanSourcePicker'
import { PageHeading } from '../../../shared/ui/PageHeading'
import { Icon } from '../../../shared/ui/Icon'
import { focusLabels, localDay, planPath, recommendationPath, sourceLink, type Plan, type PlanDetail,
  type PlanItem, type Recommendation } from '../api/plan-api'
import '../styles/plans.css'

const defaultZone = 'Asia/Ho_Chi_Minh'
const statusLabel = { PLANNED: 'Chưa làm', COMPLETED: 'Hoàn thành', SKIPPED: 'Đã bỏ qua' }
const planStatusLabel = { ACTIVE: 'Đang học', ARCHIVED: 'Đã lưu trữ', COMPLETED: 'Đã hoàn thành' }
function displayDate(value: string) { return value.split('-').reverse().join('/') }

function useLocalDay(zone: string) {
  const [clock, setClock] = useState(() => ({ zone, day: localDay(zone) }))
  useEffect(() => {
    const update = () => {
      const day = localDay(zone)
      setClock(current => current.zone === zone && current.day === day ? current : { zone, day })
    }
    const timer = window.setInterval(update, 1000)
    window.addEventListener('focus', update)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', update)
      document.removeEventListener('visibilitychange', update)
    }
  }, [zone])
  return clock.zone === zone ? clock.day : localDay(zone)
}

export function LearningPlanScreen({ onSessionExpired }: SessionGuard) {
  const [view, setView] = useState<'today' | 'plan'>('today')
  const [selectedId, setSelectedId] = useState('')
  const [historyPage, setHistoryPage] = useState(0)
  const list = useApiQuery<Plan[]>(planPath, onSessionExpired)
  const history = useApiQuery<Plan[]>(view === 'plan' && historyPage > 0 ? planPath + '?page=' + historyPage : null, onSessionExpired)
  const availablePlans = historyPage === 0 ? list.data : history.data
  const active = list.data?.find(plan => plan.status === 'ACTIVE')
  const planId = view === 'today' ? active?.id : selectedId || active?.id
  const [recent, setRecent] = useState<PlanDetail>()
  const [notice, setNotice] = useState('')
  return <section className={`learning-plans${view === 'today' ? ' is-today' : ''}`} aria-labelledby="plans-title">
    <PageHeading id="plans-title" title={view === 'today' ? 'Hôm nay' : 'Lộ trình học'} description={view === 'today' ? 'Chọn một việc nhỏ để tiếp tục luyện tiếng Anh.' : 'Sắp xếp nội dung và thời gian học theo mục tiêu của bạn.'} />
    <nav className="actions plan-navigation" aria-label="Kế hoạch học">
      <button type="button" aria-pressed={view === 'today'} onClick={() => setView('today')}><Icon name="target" size={20} />Hôm nay</button>
      <button type="button" aria-pressed={view === 'plan'} onClick={() => { setSelectedId(''); setHistoryPage(0); setView('plan') }}><Icon name="notebook" size={20} />Lộ trình</button>
    </nav>
    {notice && <p role="status" className="notice">{notice}</p>}
    {list.error && <p role="alert">{list.error} <button onClick={list.reload}>Tải lại</button></p>}
    {!list.data && !list.error && <p role="status">Đang tải kế hoạch…</p>}
    {list.data && <>
      {view === 'plan' && list.data.length > 0 && <label className="form-field">Kế hoạch
        <select value={planId ?? ''} onChange={event => setSelectedId(event.target.value)}>
          {!active && <option value="">Kế hoạch mới</option>}
          {historyPage > 0 && active && <option value={active.id}>Kế hoạch đang học · {active.goal}</option>}
          {availablePlans?.map(plan => <option key={plan.id} value={plan.id}>
            {displayDate(plan.startDate)} · {plan.goal} ({planStatusLabel[plan.status]})
          </option>)}
        </select>
      </label>}
      {view === 'plan' && (historyPage > 0 || (availablePlans?.length ?? 0) === 20) &&
        <nav className="actions" aria-label="Trang lịch sử kế hoạch">
          <button type="button" disabled={historyPage === 0} onClick={() => {
            setHistoryPage(page => page - 1); setSelectedId('')
          }}>Trang trước</button>
          <span>Trang {historyPage + 1}</span>
          <button type="button" disabled={availablePlans?.length !== 20} onClick={() => {
            setHistoryPage(page => page + 1); setSelectedId('')
          }}>Trang tiếp</button>
          {history.error && <button type="button" onClick={history.reload}>Tải lại lịch sử</button>}
          {historyPage > 0 && availablePlans?.length === 0 && <span>Không còn kế hoạch ở trang này.</span>}
        </nav>}
      <PlanContent key={planId ?? 'new'} id={planId || undefined} todayOnly={view === 'today'}
        initial={recent?.plan.id === planId ? recent : undefined} onSessionExpired={onSessionExpired}
        onOpenPlan={() => setView('plan')}
        onRefresh={() => { setRecent(undefined); setSelectedId(''); setHistoryPage(0); list.reload() }}
        onCreated={detail => {
          setRecent(detail); setSelectedId(detail.plan.id); setHistoryPage(0); list.reload()
          setNotice('Đã tạo kế hoạch học.')
        }} />
    </>}
  </section>
}

function PlanContent({ id, initial, todayOnly, onCreated, onRefresh, onOpenPlan, onSessionExpired }: SessionGuard & {
  id?: string; initial?: PlanDetail; todayOnly: boolean; onCreated: (detail: PlanDetail) => void
  onRefresh: () => void; onOpenPlan: () => void
}) {
  const query = useApiQuery<PlanDetail>(id ? planPath + '/' + id : null, onSessionExpired)
  const [saved, setSaved] = useState(initial)
  const detail = saved ?? query.data
  const plan = detail?.plan
  const zone = plan?.timeZone ?? defaultZone
  const today = useLocalDay(zone)
  const [editor, setEditor] = useState<'edit' | 'replace'>()
  const [editingItem, setEditingItem] = useState<string>()
  const [adding, setAdding] = useState<Recommendation | 'manual'>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const active = plan?.status === 'ACTIVE'
  const overdueItems = active ? detail?.items.filter(item => item.dueDate < today && item.status === 'PLANNED') ?? [] : []
  const todayItems = detail?.items.filter(item => item.dueDate === today) ?? []
  const progressItems = todayOnly ? todayItems : detail?.items ?? []
  const visibleItems = todayOnly ? [...todayItems, ...overdueItems] : progressItems
  const completedItems = progressItems.filter(item => item.status === 'COMPLETED').length
  const suggestions = useApiQuery<Recommendation[]>(recommendationPath + (plan?.focusSkill ? '?focus=' + plan.focusSkill : ''), onSessionExpired)
  const scheduledSources = new Set(todayOnly ? (detail?.items ?? []).filter(item => item.status === 'PLANNED')
    .map(item => item.lessonId ? 'LESSON:' + item.lessonId : 'REVIEW_ITEM:' + item.reviewItemId) : [])
  const availableSuggestions = (suggestions.data ?? []).filter(entry => !scheduledSources.has(entry.type + ':' + entry.id))

  async function write(path: string, body: object, method: 'POST' | 'PUT', message: string, creating = false) {
    if (busy) return
    setBusy(true); setError(''); setStatus('')
    try {
      const next = await mutateJson(path, body, method) as PlanDetail
      if (creating) onCreated(next)
      else setSaved(next)
      if (path.endsWith('/finish') && 'result' in body && body.result === 'COMPLETED') suggestions.reload()
      setStatus(message); setEditor(undefined); setEditingItem(undefined); setAdding(undefined)
    } catch (failure) { setError(reportError(failure, onSessionExpired)) }
    finally { setBusy(false) }
  }

  function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const settings = {
      goal: form.get('goal'), focusSkill: form.get('focusSkill') || null,
      startDate: form.get('startDate'), days: Number(form.get('days')),
    }
    if (editor === 'edit' && plan)
      void write(planPath + '/' + plan.id, { settings, version: plan.version }, 'PUT', 'Đã lưu kế hoạch.')
    else void write(planPath, { settings, ...(active && plan ? { replaceId: plan.id, version: plan.version } : {}) },
      'POST', 'Đã tạo kế hoạch.', true)
  }

  function saveItem(event: FormEvent<HTMLFormElement>, item?: PlanItem, recommendation?: Recommendation) {
    event.preventDefault()
    if (!plan) return
    const form = new FormData(event.currentTarget)
    const [sourceType, sourceId] = String(form.get('manualSource') ?? '').split(':')
    const dueDate = String(form.get('dueDate'))
    const position = item ? Number(form.get('position')) : (detail?.items.filter(entry => entry.dueDate === dueDate).length ?? 0) + 1
    const source = recommendation ? { type: recommendation.type, id: recommendation.id }
      : sourceId && (sourceType === 'LESSON' || sourceType === 'REVIEW_ITEM') ? { type: sourceType, id: sourceId } : undefined
    if (!item && !source) return
    const base = planPath + '/' + plan.id + '/items'
    void write(item ? base + '/' + item.id : base, {
      dueDate, position, version: plan.version, ...(source ? { source } : {}), ...(!item && recommendation ? { recommended: true } : {}),
    }, item ? 'PUT' : 'POST', item ? 'Đã cập nhật mục học.' : 'Đã thêm mục học.')
  }

  if (id && !detail) return query.error
    ? <p role="alert">{query.error} <button onClick={query.reload}>Tải lại</button></p>
    : <p role="status">Đang tải nội dung kế hoạch…</p>

  const minDay = plan && today > plan.startDate ? today : plan?.startDate ?? today
  const initialDue = plan && minDay > plan.endDate ? plan.endDate : minDay
  return <>
    {status && <p role="status" className="notice">{status}</p>}
    {error && <p role="alert">{error} {id && <button type="button" onClick={() => {
      setSaved(undefined); setError(''); setEditingItem(undefined); setAdding(undefined); setEditor(undefined); onRefresh()
    }}>Tải lại kế hoạch</button>}</p>}
    <section className="plan-panel" aria-labelledby="plan-items">
      <div className="plan-panel-heading"><span className="plan-heading-icon"><Icon name={todayOnly ? 'target' : 'notebook'} size={24} /></span><div><h2 id="plan-items">{todayOnly ? 'Việc học hôm nay' : 'Các mục đã xếp lịch'}</h2><p>{todayOnly ? 'Tập trung vào từng việc nhỏ để duy trì nhịp học.' : 'Theo dõi các nội dung và thời gian bạn đã lên kế hoạch.'}</p></div></div>
      {plan && <><div className="plan-goal"><p>{plan.goal}</p>
        <div className="plan-context"><span><Icon name="history" size={20} />{todayOnly ? displayDate(today) : displayDate(plan.startDate) + ' – ' + displayDate(plan.endDate)}</span>{plan.focusSkill && <span className="level-badge">{focusLabels[plan.focusSkill]}</span>}{!todayOnly && <span className="status-badge">{planStatusLabel[plan.status]}</span>}</div></div>
        {progressItems.length > 0 && <div className={`plan-completion${completedItems === progressItems.length ? ' is-complete' : ''}`}><p><span>Tiến độ{todayOnly ? ' hôm nay' : ''}</span><strong>{completedItems}/{progressItems.length} mục hoàn thành</strong></p><progress value={completedItems} max={progressItems.length} aria-label={`${completedItems} trong ${progressItems.length} mục hoàn thành`} /></div>}
        {active && <div className="actions plan-management-actions">
          <button disabled={busy} onClick={() => { setEditor('edit'); setAdding(undefined); setEditingItem(undefined) }}><Icon name="edit" size={20} />Sửa kế hoạch</button>
          <button disabled={busy} onClick={() => { setEditor('replace'); setAdding(undefined); setEditingItem(undefined) }}><Icon name="plus" size={20} />Kế hoạch mới</button>
          <button className="button-primary" disabled={busy} onClick={() => { setAdding('manual'); setEditor(undefined); setEditingItem(undefined) }}><Icon name="plus" size={20} />Thêm mục học</button>
        </div>}
      </>}
      {!plan && todayOnly && <div className="actions">
        <p className="hint">Bạn có thể mở một gợi ý bên dưới hoặc tạo lộ trình riêng.</p>
        <button type="button" onClick={onOpenPlan}>Tạo kế hoạch</button>
      </div>}
      {((!plan && !todayOnly) || editor) && <form className="plan-form" onSubmit={saveSettings} key={editor ?? 'create'}>
        <fieldset disabled={busy}>
          <legend>{editor === 'edit' ? 'Sửa kế hoạch' : 'Tạo kế hoạch'}</legend>
          {editor === 'replace' && <p>Khi lưu, kế hoạch đang hoạt động sẽ được lưu trữ.</p>}
          <label className="form-field">Mục tiêu<textarea name="goal" required maxLength={1000}
            defaultValue={editor === 'edit' ? plan?.goal : undefined} /></label>
          <label className="form-field">Trọng tâm<select name="focusSkill" defaultValue={editor === 'edit' ? plan?.focusSkill ?? '' : ''}>
            <option value="">Tất cả kỹ năng</option>
            {Object.entries(focusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>
          <label className="form-field">Ngày bắt đầu<input name="startDate" type="date" required
            defaultValue={editor === 'edit' ? plan?.startDate : today} /></label>
          <label className="form-field">Thời lượng<select name="days" defaultValue={editor === 'edit' && plan?.startDate !== plan?.endDate ? '7' : '1'}>
            <option value="1">1 ngày</option><option value="7">7 ngày</option>
          </select></label>
          <div className="actions"><button type="submit" className="button-primary">Lưu kế hoạch</button>
            {editor && <button type="button" onClick={() => setEditor(undefined)}>Hủy</button>}</div>
        </fieldset>
      </form>}
      {active && plan && adding === 'manual' && <form className="plan-form" onSubmit={event => saveItem(event)}>
        <fieldset disabled={busy}><legend>Thêm mục thủ công</legend>
          <label className="form-field">Ngày học<input name="dueDate" type="date" min={plan.startDate}
            max={plan.endDate} defaultValue={initialDue} required /></label>
          <PlanSourcePicker onSessionExpired={onSessionExpired} />
          <div className="actions"><button type="submit">Xác nhận thêm</button>
            <button type="button" onClick={() => setAdding(undefined)}>Hủy</button></div>
        </fieldset>
      </form>}
      {plan && !visibleItems.length && <p className="empty-state">{todayOnly ? 'Hôm nay chưa có mục học.' : 'Kế hoạch chưa có mục học.'}</p>}
      {plan && !!visibleItems.length && <ul className="plan-items">
        {visibleItems.map(item => {
          const href = item.available ? sourceLink(item.lessonId, item.reviewItemId) : undefined
          const itemPath = planPath + '/' + plan.id + '/items/' + item.id + '/finish'
          return <li key={item.id} className={`plan-item plan-item-${item.status.toLowerCase()}`}>
            <div className="plan-item-content"><span className={`status-badge ${item.status === 'COMPLETED' ? 'status-success' : ''}`}>{active && item.status === 'PLANNED' && item.dueDate < today ? 'Quá hạn' : statusLabel[item.status]}</span><strong>{item.title}</strong><p><time dateTime={item.dueDate}>{displayDate(item.dueDate)}</time>{!item.available && ' — Không còn khả dụng'}</p></div>
            <div className="actions">
              {href && <a className="button-link" href={href}><Icon name={item.lessonId ? 'book' : 'cards'} size={20} />{item.lessonId ? 'Mở bài học' : 'Mở thẻ đã lưu'}</a>}
              {active && item.status === 'PLANNED' && <>
                <button className="plan-icon-action" title="Đánh dấu hoàn thành" aria-label={`Hoàn thành: ${item.title}`} disabled={busy || !item.available} onClick={() => void write(itemPath, { version: plan.version, result: 'COMPLETED' }, 'POST', 'Đã ghi hoàn thành.')}><Icon name="check" size={20} /></button>
                <button className="plan-icon-action button-quiet" title="Bỏ qua mục học" aria-label={`Bỏ qua: ${item.title}`} disabled={busy} onClick={() => void write(itemPath, { version: plan.version, result: 'SKIPPED' }, 'POST', 'Đã bỏ qua mục học.')}><Icon name="chevron" size={20} /></button>
                <button className="plan-icon-action button-quiet" title="Sửa mục học" aria-label={`Sửa: ${item.title}`} disabled={busy} onClick={() => { setEditingItem(item.id); setAdding(undefined); setEditor(undefined) }}><Icon name="edit" size={20} /></button>
              </>}
            </div>
            {editingItem === item.id && <form className="plan-form" onSubmit={event => saveItem(event, item)}>
              <fieldset disabled={busy}><legend>Sửa mục học</legend>
                <label className="form-field">Ngày học<input name="dueDate" type="date" min={plan.startDate} max={plan.endDate} required defaultValue={item.dueDate} /></label>
                <label className="form-field">Vị trí<input name="position" type="number" min={1} required defaultValue={item.position} /></label>
                <PlanSourcePicker optional onSessionExpired={onSessionExpired} />
                <div className="actions"><button type="submit">Lưu mục</button><button type="button" onClick={() => setEditingItem(undefined)}>Hủy</button></div>
              </fieldset>
            </form>}
          </li>
        })}
      </ul>}
    </section>
    <section className="plan-panel plan-suggestions-panel" aria-labelledby="plan-suggestions">
      <div className="plan-section-heading"><Icon name="lightbulb" size={24} /><div><h2 id="plan-suggestions">Gợi ý cho bạn</h2><p>Chọn một bài học hoặc thẻ ôn{active ? ' để học ngay hoặc thêm vào kế hoạch' : ' để bắt đầu'}.</p></div></div>
      {suggestions.error ? <p role="alert">{suggestions.error} <button onClick={suggestions.reload}>Tải lại gợi ý</button></p>
        : !suggestions.data ? <p role="status">Đang tải gợi ý…</p>
        : !availableSuggestions.length ? <div className="plan-empty-suggestions"><p>{suggestions.data.length
          ? 'Các gợi ý đều đã có trong danh sách việc cần làm.' : 'Chưa có gợi ý phù hợp.'}</p><a className="back-link" href="#/scenarios">Chọn tình huống luyện tập</a></div>
        : <ul className="plan-items">{availableSuggestions.map(entry => <li key={entry.type + entry.id}>
          <div><span className="plan-source-kind"><Icon name={entry.type === 'LESSON' ? 'book' : 'cards'} size={20} />{entry.type === 'LESSON' ? 'Bài học' : 'Từ và mẫu câu đã lưu'}</span><strong>{entry.title}</strong><p>{entry.reason}</p></div>
          <div className="actions">
            <a className="button-link" href={sourceLink(entry.type === 'LESSON' ? entry.id : null, entry.type === 'REVIEW_ITEM' ? entry.id : null)}>
              {entry.type === 'LESSON' ? 'Mở bài học' : 'Mở thẻ đã lưu'}
            </a>
            {active && <button className="plan-icon-action" title="Thêm vào kế hoạch" aria-label={`Thêm vào kế hoạch: ${entry.title}`} disabled={busy} onClick={() => { setAdding(entry); setEditingItem(undefined); setEditor(undefined) }}><Icon name="plus" size={20} /></button>}
          </div>
          {active && plan && adding && adding !== 'manual' && adding.id === entry.id && adding.type === entry.type &&
            <form className="plan-form" onSubmit={event => saveItem(event, undefined, entry)}>
              <fieldset disabled={busy}><legend>Xếp ngày học</legend>
                <label className="form-field">Ngày học<input name="dueDate" type="date" min={plan.startDate} max={plan.endDate} defaultValue={initialDue} required /></label>
                <div className="actions"><button type="submit">Xác nhận thêm</button><button type="button" onClick={() => setAdding(undefined)}>Hủy</button></div>
              </fieldset>
            </form>}
        </li>)}</ul>}
    </section>
  </>
}
