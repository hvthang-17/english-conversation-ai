export function DailyActivityChart({ days: sourceDays, unit }: {
  days: { date: string; value: number }[]; unit: 'phút' | 'lượt'
}) {
  const days = [...sourceDays].sort((left, right) => left.date.localeCompare(right.date))
  const maximum = Math.max(1, ...days.map(day => day.value))
  const format = (value: number) => value.toLocaleString('vi-VN', { maximumFractionDigits: 1 })
  if (!days.length) return <p className="empty-copy">Chưa có hoạt động trong khoảng thời gian này.</p>
  const total = days.reduce((sum, day) => sum + day.value, 0)
  const peak = days.reduce((best, day) => day.value > best.value ? day : best)
  return <>
    <dl className="stats-chart-summary">
      <div><dt>Tổng trong các ngày hiển thị</dt><dd>{format(total)} <span>{unit}</span></dd></div>
      <div><dt>Nhiều nhất trong một ngày</dt><dd>{format(peak.value)} <span>{unit}</span></dd></div>
    </dl>
    <div className="stats-chart-scroll" tabIndex={0} role="region" aria-label={`Biểu đồ hoạt động theo ngày, đơn vị ${unit}`}>
      <ol className="stats-day-chart">{days.map(day => <li key={day.date} className={day.value > 0 && day.value === peak.value ? 'stats-day-peak' : undefined}>
        <span className="stats-bar-value">{format(day.value)}</span>
        <span className="stats-bar-track" aria-hidden="true"><span style={{ height: `${Math.max(0, day.value) / maximum * 100}%` }} /></span>
        <time dateTime={day.date} aria-label={day.date.split('-').reverse().join('/')}>{day.date.slice(8)}/{day.date.slice(5, 7)}</time>
      </li>)}</ol>
    </div>
    <details className="stats-chart-data"><summary>Xem số liệu từng ngày</summary><ul className="stat-rows">{days.map(day => <li key={day.date}><time dateTime={day.date}>{day.date.split('-').reverse().join('/')}</time><strong>{format(day.value)} {unit}</strong></li>)}</ul></details>
  </>
}

export function DailyGoal({ seconds, goal }: { seconds: number; goal: number | null }) {
  const minutes = (seconds / 60).toLocaleString('vi-VN', { maximumFractionDigits: 1 })
  const percent = goal != null && goal > 0 ? Math.floor(seconds / (goal * 60) * 100) : null
  return <section className="stats-daily-goal" aria-labelledby="daily-goal-title">
    <div className="stats-goal-ring">
      <svg viewBox="0 0 120 120" aria-hidden="true"><circle className="stats-ring-track" cx="60" cy="60" r="50" /><circle className="stats-ring-value" cx="60" cy="60" r="50" pathLength="100" strokeDasharray={`${Math.min(100, Math.max(0, percent ?? 0))} 100`} /></svg>
      <strong>{percent == null ? '—' : percent.toLocaleString('vi-VN') + '%'}</strong>
    </div>
    <div><h2 id="daily-goal-title">Thời gian học hôm nay</h2><p className="stats-goal-value">{minutes} <span>phút</span></p>
      <p>{percent == null ? 'Chưa đặt mục tiêu thời gian.' : `Mục tiêu ${goal} phút mỗi ngày.`}</p>
      {percent == null ? <a href="#/profile">Đặt mục tiêu học tập</a> : percent >= 100 ? <p className="stats-goal-met">Đã đạt mục tiêu thời gian hôm nay.</p> : null}
    </div>
  </section>
}
