import type { IconName } from '../../../shared/ui/Icon'

type SectionDefinition = { title: string; label: string; icon: IconName; description: string }

export const sections = {
  overview: { title: 'Tổng quan quản trị', label: 'Tổng quan', icon: 'chart', description: 'Theo dõi hoạt động học tập và chọn công việc cần xử lý.' },
  users: { title: 'Quản lý tài khoản', label: 'Tài khoản', icon: 'profile', description: 'Tìm người dùng, quản lý quyền truy cập và trạng thái tài khoản.' },
  topics: { title: 'Quản lý chủ đề', label: 'Chủ đề', icon: 'topics', description: 'Thêm, sửa, công bố, ẩn và xóa chủ đề nháp.' },
  materials: { title: 'Quản lý học liệu', label: 'Học liệu', icon: 'book', description: 'Biên tập bài học và nội dung luyện giao tiếp A2–B1.' },
  scenarios: { title: 'Quản lý tình huống', label: 'Tình huống', icon: 'dialogue', description: 'Chọn chủ đề để quản lý vai, bối cảnh và mục tiêu giao tiếp.' },
  audit: { title: 'Nhật ký quản trị', label: 'Nhật ký quản trị', icon: 'shield', description: 'Đối chiếu các thay đổi và tài khoản thực hiện.' },
  ai: { title: 'Tác vụ AI', label: 'Tác vụ AI', icon: 'processor', description: 'Theo dõi trạng thái, nhà cung cấp và thời gian xử lý tác vụ.' },
  tickets: { title: 'Yêu cầu hỗ trợ', label: 'Yêu cầu hỗ trợ', icon: 'support', description: 'Phân công và theo dõi phản hồi cho học viên.' },
  announcements: { title: 'Thông báo quản trị', label: 'Soạn thông báo', icon: 'announcement', description: 'Soạn nháp và công bố cho đúng nhóm nhận.' },
  notifications: { title: 'Hộp thư quản trị', label: 'Hộp thư quản trị', icon: 'notification', description: 'Đọc thông báo được gửi tới tài khoản này.' },
} as const satisfies Record<string, SectionDefinition>

export type AdminSection = keyof typeof sections

export const navigation = [
  { id: 'operations', label: 'Điều hành', keys: ['overview', 'users'] },
  { id: 'content', label: 'Nội dung học tập', keys: ['topics', 'materials', 'scenarios'] },
  { id: 'monitoring', label: 'Giám sát', keys: ['audit', 'ai'] },
  { id: 'support', label: 'Hỗ trợ và thông báo', keys: ['tickets', 'announcements', 'notifications'] },
] as const satisfies readonly { id: string; label: string; keys: readonly AdminSection[] }[]
