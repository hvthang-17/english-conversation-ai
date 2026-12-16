import { useState } from 'react'
import { mutateJson } from '../../../shared/api/client'
import { reportError } from '../../../shared/api/errors'
import { useApiQuery } from '../../../shared/hooks/useApiQuery'
import type { SessionGuard } from '../../../shared/types/api'
import { PageHeading } from '../../../shared/ui/PageHeading'
import { DailyActivityChart, DailyGoal } from './ActivityCharts'
import { Icon } from '../../../shared/ui/Icon'
import '../styles/notifications.css'

const path = 'learning/progress'
type Score = { id: string; label: string; group: string; at: string; score: number | null; maximum: number | null; pronunciationScore: number | null }
type Dashboard = {
  level: string; timeZone: string; goalMinutes: number | null; todaySeconds: number; totalSeconds: number; streak: number
  lessons: number; tasks: number; points: number; badges: string[]; recentDays: { date: string; seconds: number }[]
  topics: { id: string; name: string; total: number; completed: number }[]
  recentCompletions: { id: string; title: string; available: boolean; at: string }[]
  listening: Score[]; pronunciation: Score[]; repeatedErrors: { ruleCode: string; category: string; sentences: number }[]
}
const badgeNames: Record<string, string> = {
  FIRST_LESSON: 'Bài đầu tiên', FIVE_LESSONS: '5 bài hoàn thành', THREE_DAY_STREAK: '3 ngày liên tiếp',
}
const questionNames: Record<string, string> = {
  MULTIPLE_CHOICE: 'Chọn đáp án', FILL_BLANK: 'Điền từ', REORDER: 'Sắp xếp', DICTATION: 'Nghe–chép',
  SCRIPTED: 'Có câu mẫu', UNSCRIPTED: 'Nói tự do', READ_ALOUD: 'Đọc theo mẫu', SHADOWING: 'Nói đuổi',
}
const ruleNames: Record<string, string> = {
  ARTICLE: 'Mạo từ', TENSE: 'Thì của động từ', AGREEMENT: 'Hòa hợp chủ ngữ và động từ', VERB_FORM: 'Dạng động từ',
  WORD_ORDER: 'Trật tự từ', PREPOSITION: 'Giới từ', WORD_CHOICE: 'Chọn từ', COLLOCATION: 'Kết hợp từ',
}
function minutes(seconds: number) { return (seconds / 60).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' phút' }

function scoreGroupLabel(group: string) {
  const tokens = group.split(/[·,]/).map(token => token.trim())
  const locales: Record<string, string> = { 'en-US': 'Giọng Mỹ', 'en-GB': 'Giọng Anh', 'en-AU': 'Giọng Úc' }
  const hasDrill = tokens.includes('READ_ALOUD') || tokens.includes('SHADOWING')
  const labels = new Set<string>()
  for (const token of tokens) {
    if (token === 'SCRIPTED' && hasDrill) continue
    const label = token === 'A2' || token === 'B1' ? token : questionNames[token] ?? locales[token]
    if (label) labels.add(label)
  }
  return [...labels].join(' · ') || 'Kết quả luyện tập'
}

export function ProgressDashboard({ onSessionExpired }: SessionGuard) {
  const [level, setLevel] = useState('')
  const result = useApiQuery<Dashboard>(path + (level ? '?level=' + level : ''), onSessionExpired)
  const data = result.data
  if (result.error) return <p role="alert">{result.error} <button onClick={result.reload}>Tải lại tiến độ</button></p>
  if (!data) return <p role="status">Đang tải tiến độ…</p>
  return <div className="stats-progress">
    <div className="stats-progress-overview">
    <DailyGoal seconds={data.todaySeconds} goal={data.goalMinutes} />
    <dl className="learning-metrics">
      <div><dt><Icon name="history" size={20} />Tổng thời gian học</dt><dd>{minutes(data.totalSeconds)}</dd></div>
      <div><dt>Chuỗi ngày liên tiếp</dt><dd>{data.streak.toLocaleString('vi-VN')} <small>ngày</small></dd></div>
      <div><dt>Bài hoàn thành</dt><dd>{data.lessons}</dd></div>
      <div><dt>Mục lộ trình hoàn thành</dt><dd>{data.tasks}</dd></div>
      <div><dt>Điểm thưởng</dt><dd>{data.points}</dd></div>
    </dl>
    </div>
    <div className="stats-progress-content">
      <section className="stats-section stats-section-wide"><h2>Thời lượng 14 ngày gần đây</h2>
        <p className="hint">Theo dõi nhịp học của bạn qua thời gian thực học mỗi ngày.</p>
        <DailyActivityChart days={data.recentDays.map(day => ({ date: day.date, value: day.seconds / 60 }))} unit="phút" />
      </section>
      <div className="stats-layout stats-progress-columns"><div className="stats-column">
      <section className="stats-section"><h2>Tiến độ theo chủ đề</h2>
        <label className="stats-level-filter" htmlFor="stats-level">Cấp độ <select id="stats-level" value={level || data.level} onChange={event => setLevel(event.target.value)}>
          <option value="A2">A2</option><option value="B1">B1</option>
        </select></label>
        {data.topics.length ? <ul className="stat-rows stats-topic-progress">{data.topics.map(topic => <li key={topic.id}>
          <span>{topic.name}</span><strong>{topic.total ? topic.completed + ' / ' + topic.total + ' bài' : 'Chưa có bài'}</strong>
          {topic.total > 0 && <progress value={topic.completed} max={topic.total} aria-label={`Tiến độ ${topic.name}: ${topic.completed} trong ${topic.total} bài`} />}
        </li>)}</ul> : <p>Chưa có chủ đề công khai.</p>}
      </section>
      </div><div className="stats-column">
      <section className="stats-section"><h2>Bài hoàn thành gần đây</h2>
        {data.recentCompletions.length ? <ul className="stat-rows">{data.recentCompletions.map(item => <li key={item.id}>
          {item.available ? <a href={'#/lessons/' + item.id}>{item.title}</a> : <span>{item.title} · Đã ẩn</span>}
          <time dateTime={item.at}>{new Date(item.at).toLocaleDateString('vi-VN', { timeZone: data.timeZone })}</time>
        </li>)}</ul> : <p>Chưa có bài hoàn thành.</p>}
        <h3>Huy hiệu đã đạt</h3>
        {data.badges.length ? <ul className="stats-badges">{data.badges.map(badge => <li key={badge}>{badgeNames[badge] ?? badge}</li>)}</ul> : <p className="empty-copy">Chưa có huy hiệu. Hoàn thành một bài học để bắt đầu ghi dấu tiến bộ.</p>}
      </section>
      <section className="stats-section stats-practice-focus"><h2>Lỗi hội thoại lặp lại</h2>
        {data.repeatedErrors.length ? <ul className="stat-rows">{data.repeatedErrors.map(error => <li key={error.ruleCode + error.category}>
          <span>{ruleNames[error.ruleCode] ?? error.ruleCode}</span><strong>{error.sentences} câu</strong>
        </li>)}</ul> : <p className="empty-copy">Chưa ghi nhận lỗi lặp lại trong hội thoại.</p>}
      </section>
      </div></div>
      <div className="stats-layout stats-score-layout">
        <ScoreHistory title="Điểm nghe" scores={data.listening} zone={data.timeZone} />
        <ScoreHistory title="Điểm phát âm" scores={data.pronunciation} zone={data.timeZone} />
      </div>
    </div>
  </div>
}

function ScoreHistory({ title, scores, zone }: { title: string; scores: Score[]; zone: string }) {
  const groups = new Map<string, Score[]>()
  for (const row of [...scores].sort((left, right) => Date.parse(right.at) - Date.parse(left.at))) {
    const existing = groups.get(row.group)
    if (existing) existing.push(row)
    else groups.set(row.group, [row])
  }
  const format = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short', timeZone: zone })
  return <section className="stats-section stats-score-section"><h2><Icon name={title === 'Điểm nghe' ? 'headphones' : 'microphone'} size={20} />{title}</h2>
    {!groups.size && <p>Chưa có dữ liệu.</p>}
    {[...groups].map(([group, rows]) => {
      const values = rows.flatMap(row => row.score != null && row.maximum ? [row.score * 100 / row.maximum]
        : row.pronunciationScore != null ? [row.pronunciationScore] : [])
      const latest = values[0]
      const first = values.at(-1)
      const delta = latest == null || first == null ? null : latest - first
      const label = scoreGroupLabel(group)
      return <details className="stats-score-group" key={group}><summary><span>{label}</span><span className="stats-result-count" aria-label={`${values.length} kết quả có điểm`}>{values.length} kết quả</span></summary>
        {values.length >= 2 && delta != null && <p className="stats-score-change">So với lần đầu trong nhóm: <strong>{delta.toLocaleString('vi-VN', { maximumFractionDigits: 1, signDisplay: 'exceptZero' })} điểm</strong> trên thang 100.</p>}
        <p className="hint">Kết quả mới nhất trước.</p>
        <div className="stats-score-scroll" tabIndex={0} role="region" aria-label={`Danh sách ${title.toLowerCase()}: ${label}`}><ul className="stat-rows">{rows.map(row => <li key={row.id}>
          <span><span className="stats-score-title">{row.label}</span><time dateTime={row.at}>{format.format(new Date(row.at))}</time></span>
          <strong>{row.score != null ? row.score + ' / ' + row.maximum
            : row.pronunciationScore != null ? row.pronunciationScore + ' / 100' : 'Chưa có dữ liệu'}</strong>
        </li>)}</ul></div>
      </details>
    })}
  </section>
}

type Notification = { id: string; kind: string; title: string; body: string; read: boolean; at: string
  supportTicketId?: string | null; pronunciationAttemptId?: string | null
  practiceSessionId?: string | null; practiceMessageId?: string | null }

function pronunciationResultLink(item: Notification) {
  if (item.pronunciationAttemptId) return `#/pronunciation?attempt=${item.pronunciationAttemptId}`
  if (item.practiceSessionId && item.practiceMessageId)
    return `#/practice/${item.practiceSessionId}?pronunciation=${item.practiceMessageId}`
}
export function ProgressInbox({ onSessionExpired }: SessionGuard) {
  const [page, setPage] = useState(0)
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  const result = useApiQuery<Notification[]>(path + '/notifications?page=' + page, onSessionExpired)
  const unread = result.data?.filter(item => !item.read).length ?? 0
  const format = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' })
  async function read(id: string) {
    setPending(id); setError('')
    try { await mutateJson(path + '/notifications/' + id + '/read', undefined, 'PUT'); result.reload() }
    catch (failure) { setError(reportError(failure, onSessionExpired)) }
    finally { setPending('') }
  }
  return <section className="learning-panel notifications-page" aria-labelledby="notification-title"><PageHeading id="notification-title" title="Thông báo" description="Theo dõi lời nhắc học và những cập nhật dành cho bạn." />
    <header className="notifications-overview"><span className="notifications-overview-icon"><Icon name="conversation" size={24} /></span><div><h2>Hộp thông báo</h2><p>{result.data ? `${result.data.length} thông báo trên trang này` : 'Các thông báo đã lưu của bạn'}</p></div>{result.data && <span className={`status-badge ${unread ? '' : 'status-success'}`}>{unread ? `${unread} chưa đọc trên trang này` : 'Không có thông báo chưa đọc trên trang này'}</span>}<button type="button" className="notifications-reload" title="Tải lại thông báo" aria-label="Tải lại thông báo" disabled={!!pending || !result.data && !result.error} onClick={result.reload}><Icon name="history" size={20} /></button></header>
    {error && <p role="alert">{error}</p>}
    {result.error ? <p role="alert">{result.error} <button onClick={result.reload}>Tải lại</button></p>
      : !result.data ? <p className="notifications-empty" role="status">Đang tải thông báo…</p> : !result.data.length ? <div className="notifications-empty"><Icon name="conversation" size={32} /><h2>Chưa có thông báo ở trang này</h2><p>Lời nhắc và cập nhật mới sẽ xuất hiện tại đây.</p><a className="back-link" href="#/today">Về việc học hôm nay</a></div>
      : <ul className="notification-list" aria-label="Danh sách thông báo">{result.data.map(item => {
        const resultLink = pronunciationResultLink(item)
        return <li key={item.id} className={item.read ? 'notification-read' : 'notification-unread'}>
        <article aria-labelledby={'notification-' + item.id}><div className="notification-heading"><span className="notification-kind-icon"><Icon name={item.kind === 'REMINDER' ? 'history' : 'conversation'} size={24} /></span><div><p className="notification-kind">{item.kind === 'REMINDER' ? 'Nhắc luyện tập' : 'Cập nhật'}</p><h2 id={'notification-' + item.id}>{item.title}</h2></div><span className={`status-badge ${item.read ? 'notification-read-badge' : ''}`}>{item.read ? 'Đã đọc' : 'Chưa đọc'}</span></div>
        <p className="notification-body">{item.body}</p>
        <time className="notification-time" dateTime={item.at}>{format.format(new Date(item.at))}</time>
        {(item.kind === 'REMINDER' || item.supportTicketId || resultLink || !item.read) && <footer className="notification-footer"><div className="notification-actions">
        {resultLink && <a className="button-link" href={resultLink}>Xem kết quả phát âm</a>}
        {item.kind === 'REMINDER' && <a className="button-link notification-icon-action" href="#/today" title="Mở Hôm nay" aria-label="Mở Hôm nay"><Icon name="target" size={20} /></a>}
        {item.kind === 'SUPPORT' && item.supportTicketId && <a href={`#/support?ticket=${item.supportTicketId}`}>Mở phiếu hỗ trợ</a>}
        {!item.read && <button className="notification-icon-action" type="button" title="Đánh dấu đã đọc" aria-label={pending === item.id ? 'Đang cập nhật…' : 'Đánh dấu đã đọc'} disabled={!!pending} onClick={() => void read(item.id)}><Icon name="check" size={20} /></button>}</div></footer>}
        </article>
      </li>})}</ul>}
    {(page > 0 || result.data?.length === 20) && <nav className="notifications-pagination" aria-label="Trang thông báo">
      <button disabled={page === 0 || !!pending} onClick={() => setPage(page - 1)}>Trang trước</button>
      <span>Trang {page + 1}</span>
      <button disabled={result.data?.length !== 20 || !!pending} onClick={() => setPage(page + 1)}>Trang tiếp</button>
    </nav>}
  </section>
}
