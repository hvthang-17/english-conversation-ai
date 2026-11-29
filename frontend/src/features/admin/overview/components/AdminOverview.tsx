import type { SessionGuard } from '../../../../shared/types/api'
import { Icon } from '../../../../shared/ui/Icon'
import type { AdminSection } from '../../model/navigation'
import { AdminMetrics } from './AdminMetrics'
import '../styles/overview.css'

export function AdminOverview({ days, onSessionExpired, onNavigate }: SessionGuard & { days: number; onNavigate: (section: AdminSection) => void }) {
  return <div className="admin-overview">
    <AdminMetrics days={days} onSessionExpired={onSessionExpired} />
    <section className="admin-panel" aria-labelledby="admin-work-title">
      <div className="admin-panel-heading"><h2 id="admin-work-title">Công việc quản lý</h2></div>
      <div className="admin-work-links">
        <button onClick={() => onNavigate('materials')}><Icon name="book" size={24} /><span><strong>Biên tập học liệu</strong><small>Bài học, từ và mẫu câu, bài nghe, phát âm</small></span><Icon name="chevron" /></button>
        <button onClick={() => onNavigate('scenarios')}><Icon name="dialogue" size={24} /><span><strong>Quản lý tình huống</strong><small>Vai giao tiếp, bối cảnh và chỉ dẫn theo A2–B1</small></span><Icon name="chevron" /></button>
        <button onClick={() => onNavigate('users')}><Icon name="profile" size={24} /><span><strong>Quản lý tài khoản</strong><small>Tìm người dùng và cập nhật quyền truy cập</small></span><Icon name="chevron" /></button>
      </div>
    </section>
  </div>
}
