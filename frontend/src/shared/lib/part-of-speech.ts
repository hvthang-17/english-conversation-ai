export const partOfSpeechLabels: Record<string, string> = {
  NOUN: 'Danh từ', VERB: 'Động từ', ADJECTIVE: 'Tính từ', ADVERB: 'Trạng từ',
  PRONOUN: 'Đại từ', DETERMINER: 'Từ hạn định', PREPOSITION: 'Giới từ',
  CONJUNCTION: 'Liên từ', INTERJECTION: 'Thán từ',
  NOUN_PHRASE: 'Cụm danh từ', VERB_PHRASE: 'Cụm động từ',
  ADJECTIVE_PHRASE: 'Cụm tính từ', ADVERB_PHRASE: 'Cụm trạng từ',
  PREPOSITIONAL_PHRASE: 'Cụm giới từ', PHRASAL_VERB: 'Động từ có tiểu từ',
  SENTENCE: 'Câu hoàn chỉnh', EXPRESSION: 'Cách nói cố định', UNKNOWN: 'Chưa phân loại',
}

export function partOfSpeechLabel(code?: string | null) {
  return (code && partOfSpeechLabels[code]) || partOfSpeechLabels.UNKNOWN
}
