import type { CSSProperties } from 'react'
import { useApiQuery } from '../../../../shared/hooks/useApiQuery'
import type { SessionGuard } from '../../../../shared/types/api'
import { Icon } from '../../../../shared/ui/Icon'
import { actionLabel } from '../../activity/model/activity'

type Metrics = {
  from: string; until: string
  accounts: { learners: number; admins: number; locked: number; registeredInPeriod: number }
  learning: { learnerMessages: number; listeningSubmissions: number; pronunciationDrills: number; reviews: number; completedConversations: number; endedConversations: number }
  catalog: { visibleTopics: number; visibleScenarios: number }
  popularContent: { type: string; id: string; title: string; uses: number }[]
  ai: { task: string; provider: string; attempts: number; retries: number; succeeded: number; failed: number; unknown: number; running: number
    quotaErrors: number; averageLatencyMs: number | null; inputTokens: number | null; outputTokens: number | null
    latencySamples: number; inputTokenSamples: number; outputTokenSamples: number }[]
  configuredLimits: { geminiGlobalPerMinute: number; geminiUserPerMinute: number; geminiConcurrent: number; geminiTotal: number
    pronunciationUserPerDay: number; pronunciationProviderPerDay: number }
}
const counts = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })
const contentTypes: Record<string, string> = { LESSON: 'Bài học', SCENARIO: 'Tình huống', LISTENING: 'Đề nghe', PRONUNCIATION: 'Bài phát âm' }
const utc = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'UTC' })

export function AdminMetrics({ days, onSessionExpired }: SessionGuard & { days: number }) {
  const { data, error, reload } = useApiQuery<Metrics>(`admin/metrics?days=${days}`, onSessionExpired)
  if (error) return <div className="admin-panel"><p role="alert">{error}</p><button className="overview-refresh" type="button" aria-label="Tải lại số liệu" title="Tải lại số liệu" onClick={reload}><Icon name="history" size={20} /></button></div>
  if (!data) return <p role="status">Đang tải số liệu vận hành…</p>
  const { accounts, learning, configuredLimits: limits } = data
  const rate = learning.endedConversations ? `${counts.format(100 * learning.completedConversations / learning.endedConversations)}%` : 'Chưa có dữ liệu'
  const samples = (value: number | null, count: number, unit = '') => value === null ? 'Chưa có dữ liệu' :
    `${counts.format(value)}${unit} (${count} mẫu)`
  const maxUses = Math.max(1, ...data.popularContent.map(item => item.uses))
  return <div className="admin-overview-metrics">
    <section className="admin-panel admin-operations" aria-labelledby="operations-learning">
      <div className="admin-panel-heading"><div><h2 id="operations-learning">Hoạt động học tập</h2>
        <p>{utc.format(new Date(data.from))} – {utc.format(new Date(data.until))} UTC</p></div>
        <button className="overview-refresh" type="button" aria-label="Tải lại số liệu" title="Tải lại số liệu" onClick={reload}><Icon name="history" size={20} /></button></div>
      <div className="overview-group-heading"><Icon name="profile" size={20} /><h3>Tài khoản</h3><span>Số hiện có, riêng đăng ký tính trong kỳ</span></div>
      <dl className="admin-metrics overview-account-metrics">
        <div><dt>Học viên hiện có</dt><dd>{counts.format(accounts.learners)}</dd></div>
        <div><dt>Quản trị viên hiện có</dt><dd>{counts.format(accounts.admins)}</dd></div>
        <div className={accounts.locked > 0 ? 'has-warning' : ''}><dt>Tài khoản đang khóa</dt><dd>{counts.format(accounts.locked)}</dd></div>
        <div><dt>Đăng ký trong kỳ</dt><dd>{counts.format(accounts.registeredInPeriod)}</dd></div>
      </dl>
      <div className="overview-group-heading"><Icon name="chart" size={20} /><h3>Luyện tập trong kỳ</h3></div>
      <dl className="admin-metrics overview-learning-metrics">
        <div><dt><Icon name="conversation" size={20} />Tin nhắn học viên</dt><dd>{counts.format(learning.learnerMessages)}</dd></div>
        <div><dt><Icon name="headphones" size={20} />Bài nghe đã nộp</dt><dd>{counts.format(learning.listeningSubmissions)}</dd></div>
        <div><dt><Icon name="microphone" size={20} />Lượt phát âm thành công</dt><dd>{counts.format(learning.pronunciationDrills)}</dd></div>
        <div><dt><Icon name="cards" size={20} />Lượt ôn thẻ</dt><dd>{counts.format(learning.reviews)}</dd></div>
      </dl>
      <div className="overview-completion">
        {learning.endedConversations > 0 && <div className="overview-completion-chart" role="img" aria-label={`${learning.completedConversations} buổi hoàn thành, ${learning.endedConversations - learning.completedConversations} buổi bỏ dở`} style={{ '--completion-angle': `${Math.max(0, Math.min(100, 100 * learning.completedConversations / learning.endedConversations))}%` } as CSSProperties}><span>{rate}<small>hoàn thành</small></span></div>}
        <div className="overview-completion-copy"><div><h3>Hoàn thành hội thoại</h3><strong>{rate}</strong></div>
        {learning.endedConversations > 0 && <meter min={0} max={learning.endedConversations} value={learning.completedConversations} aria-label="Số buổi hội thoại hoàn thành trên tổng buổi kết thúc" />}
        <p><span className="overview-chart-key is-complete" />{counts.format(learning.completedConversations)} hoàn thành <span className="overview-chart-key is-incomplete" />{counts.format(learning.endedConversations - learning.completedConversations)} bỏ dở</p>
        <p className="hint">Mẫu số gồm buổi hoàn thành và bỏ dở theo thời điểm kết thúc. Lượt học lấy từ dữ liệu học viên đã lưu.</p>
      </div></div>
    </section>
    <section className="admin-panel admin-operations" aria-labelledby="operations-content">
      <h2 id="operations-content">Nội dung được sử dụng nhiều</h2>
      <div className="overview-catalog-counts"><span><Icon name="topics" size={20} /><strong>{data.catalog.visibleTopics}</strong> chủ đề đang mở</span><span><Icon name="dialogue" size={20} /><strong>{data.catalog.visibleScenarios}</strong> tình huống công khai</span></div>
      {data.popularContent.length ? <ul className="overview-popular" tabIndex={0} aria-label="Nội dung được sử dụng nhiều, cuộn để xem thêm">{data.popularContent.map(item => <li key={item.type + item.id}>
        <div><span><strong>{item.title}</strong><small>{contentTypes[item.type] ?? item.type}</small></span><b>{counts.format(item.uses)} lượt</b></div><meter min={0} max={maxUses} value={item.uses} aria-label={`${item.title}: ${item.uses} lượt sử dụng`} />
      </li>)}</ul> : <p>Chưa có hoạt động trong kỳ.</p>}
    </section>
    <section className="admin-panel admin-operations" aria-labelledby="operations-ai">
      <h2 id="operations-ai">Tác vụ AI theo nhà cung cấp</h2>
      <p className="hint">Theo dõi kết quả xử lý và hạn mức trong kỳ thống kê.</p>
      {data.ai.length > 0 && <dl className="overview-ai-summary">
        <div><dt>Thành công</dt><dd>{counts.format(data.ai.reduce((sum, row) => sum + row.succeeded, 0))}</dd></div>
        <div><dt>Lần gọi lỗi</dt><dd>{counts.format(data.ai.reduce((sum, row) => sum + row.failed, 0))}</dd></div>
        <div><dt>Đang chạy / chưa rõ</dt><dd>{counts.format(data.ai.reduce((sum, row) => sum + row.running, 0))} / {counts.format(data.ai.reduce((sum, row) => sum + row.unknown, 0))}</dd></div>
        <div><dt>Lỗi hạn mức</dt><dd>{counts.format(data.ai.reduce((sum, row) => sum + row.quotaErrors, 0))}</dd></div>
      </dl>}
      <details className="overview-ai-detail"><summary>Xem số liệu theo tác vụ và nhà cung cấp</summary>
      {data.ai.length ? <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="Bảng số liệu AI">
        <table className="admin-metrics-table">
          <thead><tr><th scope="col">Tác vụ / dịch vụ</th><th scope="col">Lần gọi / thử lại</th><th scope="col">Kết quả</th><th scope="col">Lỗi quota</th>
            <th scope="col">Độ trễ trung bình</th><th scope="col">Token vào / ra</th></tr></thead>
          <tbody>{data.ai.map(row => <tr key={row.provider + ':' + row.task}>
            <th scope="row">{actionLabel(row.task)} · {row.provider}</th><td>{row.attempts} / {row.retries}</td>
            <td>{row.succeeded} thành công · {row.failed} lỗi · {row.unknown} chưa rõ · {row.running} đang chạy</td><td>{row.quotaErrors}</td>
            <td>{samples(row.averageLatencyMs, row.latencySamples, ' ms')}</td>
            <td>{samples(row.inputTokens, row.inputTokenSamples)} / {samples(row.outputTokens, row.outputTokenSamples)}</td>
          </tr>)}</tbody>
        </table>
      </div> : <p>Chưa có lượt gọi được ghi trong kỳ.</p>}
      <p className="hint">Lỗi hạn mức chỉ tính những lần đã gọi dịch vụ. Yêu cầu bị chặn trước khi gọi được loại khỏi thống kê. Độ trễ và token chỉ tổng hợp những lần có số liệu. TTS tạo audio chưa có nhật ký lần gọi tại đây.</p>
      </details>
      <details className="overview-ai-detail"><summary>Hạn mức ứng dụng đang đặt</summary>
        <ul>
          <li>Hội thoại: {limits.geminiGlobalPerMinute} lượt/phút toàn hệ thống, {limits.geminiUserPerMinute} lượt/phút mỗi người, {limits.geminiConcurrent} lượt đồng thời.
            {limits.geminiTotal > 0 ? ` Trần tổng ${limits.geminiTotal} lần gọi.` : ''}</li>
          <li>Chấm phát âm dùng chung cho bài mẫu, hội thoại và đọc lại. Mỗi người có {limits.pronunciationUserPerDay} lượt/ngày. Hệ thống có {limits.pronunciationProviderPerDay} lần gọi/ngày, kể cả lần thử lại. Hạn mức đặt lại lúc 00:00 UTC.</li>
        </ul>
      </details>
    </section>
  </div>
}
