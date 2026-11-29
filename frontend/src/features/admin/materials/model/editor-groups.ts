import type { Kind } from './material-definitions'

type Group = { title: string; description: string; fields: string[] }
export const editorGroups: Record<Exclude<Kind, 'TOPICS'>, Group[]> = {
  LESSONS: [
    { title: 'Thông tin bài học', description: 'Đặt tên, chọn chủ đề và trình độ phù hợp.', fields: ['title', 'topic_id', 'level', 'scenario_id', 'summary'] },
    { title: 'Mục tiêu học tập', description: 'Nêu rõ điều người học có thể thực hiện sau bài học.', fields: ['objective_code', 'learning_objective'] },
  ],
  WORDS: [
    { title: 'Nội dung học', description: 'Nhập cách diễn đạt tiếng Anh và nghĩa tiếng Việt.', fields: ['expression', 'meaning_vi', 'ipa'] },
    { title: 'Ví dụ sử dụng', description: 'Đặt nội dung trong bối cảnh giao tiếp; ví dụ và bản dịch cần đi cùng nhau khi công bố.', fields: ['example_en', 'example_vi'] },
    { title: 'Bài học và hiển thị', description: 'Loại nội dung theo thẻ đang quản lý. Thứ tự nhỏ hơn được hiển thị trước.', fields: ['lesson_id', 'kind', 'sort_order'] },
  ],
  DIALOGUES: [
    { title: 'Thông tin hội thoại', description: 'Liên kết hội thoại với bài học và đặt tiêu đề dễ nhận biết.', fields: ['title', 'lesson_id', 'sort_order'] },
    { title: 'Lời thoại và bản dịch', description: 'Mỗi lượt nói gồm người nói, câu tiếng Anh, bản dịch và mã giọng.', fields: ['lines_json'] },
  ],
  LISTENING: [
    { title: 'Thông tin đề nghe', description: 'Chọn bài học và hướng dẫn người học cần làm gì khi nghe.', fields: ['title', 'lesson_id', 'sort_order', 'instructions'] },
    { title: 'Kịch bản và giọng đọc', description: 'Kịch bản tiếng Anh cần khớp nội dung các lượt nói nếu có. Nghe thử dùng giọng cục bộ; MP3 được tạo khi công bố.', fields: ['tts_voice_key', 'transcript_en', 'translation_vi', 'script_segments_json'] },
    { title: 'Câu hỏi và đáp án', description: 'Rà câu hỏi, đáp án được chấp nhận và giải thích trước khi công bố.', fields: ['questions_json'] },
  ],
  PRONUNCIATION: [
    { title: 'Nội dung luyện đọc', description: 'Nhập câu tiếng Anh làm mẫu và chọn cách luyện.', fields: ['reference_text', 'mode', 'locale'] },
    { title: 'Bài học và hiển thị', description: 'Liên kết câu mẫu với bài học và đặt thứ tự hiển thị.', fields: ['lesson_id', 'sort_order'] },
  ],
}
