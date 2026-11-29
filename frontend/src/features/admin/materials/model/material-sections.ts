export const materialSections = {
  LESSONS: { kind: 'LESSONS', label: 'Bài học', icon: 'book', description: 'Quản lý bài học, trình độ và mục tiêu học tập theo chủ đề.' },
  WORDS: { kind: 'WORDS', expressionKind: 'WORD', label: 'Từ vựng', icon: 'cards', description: 'Biên tập từ vựng, phiên âm, nghĩa và ví dụ Anh–Việt.' },
  PHRASES: { kind: 'WORDS', expressionKind: 'PHRASE', label: 'Mẫu câu', icon: 'conversation', description: 'Quản lý các cách diễn đạt và mẫu câu dùng trong giao tiếp.' },
  DIALOGUES: { kind: 'DIALOGUES', label: 'Hội thoại mẫu', icon: 'dialogue', description: 'Biên tập lời thoại, vai người nói và bản dịch theo bài học.' },
  LISTENING: { kind: 'LISTENING', label: 'Đề nghe', icon: 'headphones', description: 'Quản lý kịch bản nghe, câu hỏi và các phiên bản đề nghe.' },
  PRONUNCIATION: { kind: 'PRONUNCIATION', label: 'Bài phát âm', icon: 'microphone', description: 'Quản lý câu đọc mẫu và cách luyện phát âm theo bài học.' },
} as const

export type MaterialSection = keyof typeof materialSections
