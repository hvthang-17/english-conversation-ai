export type Activity = { id: string; activity: string; subject: string; reference: string
  actor: string | null; status: string | null; latency: string | null; occurred: string }

const actions: Record<string, string> = {
  USER_ACCESS_UPDATED: 'Cập nhật quyền truy cập', TOPIC_CREATED: 'Tạo chủ đề', TOPIC_UPDATED: 'Cập nhật chủ đề',
  SCENARIO_CREATED: 'Tạo tình huống', SCENARIO_UPDATED: 'Cập nhật tình huống',
  SUPPORT_ASSIGNED: 'Phân công phiếu', SUPPORT_REPLIED: 'Trả lời phiếu', SUPPORT_STATUS_UPDATED: 'Đổi trạng thái phiếu',
  ANNOUNCEMENT_CREATED: 'Tạo bản nháp', ANNOUNCEMENT_UPDATED: 'Cập nhật bản nháp',
  ANNOUNCEMENT_PUBLISHED: 'Công bố thông báo', ANNOUNCEMENT_ARCHIVED: 'Ẩn thông báo',
  CHAT: 'Hội thoại', HINT: 'Gợi ý trả lời', FEEDBACK: 'Nhận xét', TRANSCRIBE: 'Chép lời', PRONUNCIATION: 'Phát âm',
}
const subjects: Record<string, string> = { USER: 'Tài khoản', TOPIC: 'Chủ đề', SCENARIO: 'Tình huống', SUPPORT_TICKET: 'Phiếu hỗ trợ', ANNOUNCEMENT: 'Thông báo' }
export const statusLabels: Record<string, string> = { RUNNING: 'Đang xử lý', SUCCEEDED: 'Thành công', FAILED: 'Thất bại', UNKNOWN: 'Chưa rõ kết quả' }
export function actionLabel(code: string) { return actions[code] ?? code }
export function subjectLabel(code: string) { return subjects[code] ?? code }
export function statusLabel(code: string | null) { return code ? statusLabels[code] ?? code : 'Chưa có trạng thái' }
export function statusClass(code: string | null) {
  return code === 'SUCCEEDED' ? 'status-success' : code === 'FAILED' ? 'status-danger' : code === 'UNKNOWN' ? 'status-warning' : ''
}
export function latencyLabel(value: string | null) {
  if (value == null || value.trim() === '') return '—'
  const numeric = Number(value)
  return Number.isFinite(numeric) && numeric >= 0 ? numeric.toLocaleString('vi-VN') + ' ms' : '—'
}
const dateFormat = new Intl.DateTimeFormat('vi-VN', { timeZone: 'UTC', day: '2-digit', month: '2-digit', year: 'numeric' })
const timeFormat = new Intl.DateTimeFormat('vi-VN', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
export function activityTime(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}/.test(value)) return null
  let iso = value.replace(' ', 'T').replace(/(\.\d{3})\d+/, '$1')
  if (!/(?:Z|[+-]\d{2}:\d{2})$/i.test(iso)) iso += 'Z'
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? null : { iso: date.toISOString(), date: dateFormat.format(date), time: timeFormat.format(date) }
}
