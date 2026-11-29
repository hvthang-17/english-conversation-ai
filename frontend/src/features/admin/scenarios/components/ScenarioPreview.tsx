import { Icon } from '../../../../shared/ui/Icon'
import { statuses, type Scenario } from '../model/scenario-fields'

export function ScenarioPreview({ topicName, title, description, learnerRole, aiRole, contextDescription, communicationGoal, levels, status, topicActive }: {
  topicName: string; title: string; description: string; learnerRole: string; aiRole: string
  contextDescription: string; communicationGoal: string; levels: string[]; status: Scenario['status']; topicActive: boolean
}) {
  return <aside className="admin-scenario-preview" aria-labelledby="scenario-preview-title">
    <div className="admin-scenario-preview-heading"><Icon name="eye" /><h3 id="scenario-preview-title">Xem trước vai mặc định</h3></div>
    <p className="admin-scenario-preview-note">Nội dung đang nhập, chưa được lưu.</p>
    <div className="admin-scenario-preview-content">
      <p className="admin-scenario-preview-topic">{topicName}</p>
      <h4>{title.trim() || 'Tên tình huống'}</h4>
      {description.trim() && <p>{description}</p>}
      <div className="admin-scenario-level-badges">{levels.map(level => <span className="level-badge" key={level}>{level}</span>)}<span className={`status-badge ${status === 'DRAFT' ? 'status-warning' : status === 'ACTIVE' && topicActive ? 'status-success' : ''}`}>{status === 'ACTIVE' && !topicActive ? 'Ẩn theo chủ đề' : statuses[status]}</span></div>
      <dl className="admin-scenario-preview-roles"><div><dt><Icon name="profile" size={20} />Người học</dt><dd>{learnerRole.trim() || 'Chưa nhập vai người học'}</dd></div>
        <div><dt><Icon name="dialogue" size={20} />Đối phương</dt><dd>{aiRole.trim() || 'Chưa nhập vai đối phương'}</dd></div></dl>
      <dl className="admin-scenario-preview-details"><div><dt>Bối cảnh</dt><dd>{contextDescription.trim() || 'Chưa nhập bối cảnh giao tiếp.'}</dd></div><div><dt><Icon name="target" size={20} />Mục tiêu giao tiếp</dt><dd>{communicationGoal.trim() || 'Chưa nhập mục tiêu giao tiếp.'}</dd></div></dl>
    </div>
    <p className="admin-scenario-preview-note">Chỉ dẫn AI là nội dung nội bộ, được rà soát riêng trước khi công khai.</p>
  </aside>
}
