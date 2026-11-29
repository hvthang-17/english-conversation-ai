export const planPath = 'learning/plans'
export const recommendationPath = 'learning/recommendations'
export type Focus = 'LISTENING' | 'PRONUNCIATION' | 'CONVERSATION' | 'REVIEW'
export type Plan = {
  id: string; goal: string; focusSkill: Focus | null; startDate: string; endDate: string
  timeZone: string; status: 'ACTIVE' | 'ARCHIVED' | 'COMPLETED'; version: number
}
export type PlanItem = {
  id: string; title: string; dueDate: string; position: number; available: boolean
  lessonId: string | null; reviewItemId: string | null; reasonCode: string
  status: 'PLANNED' | 'COMPLETED' | 'SKIPPED'; completedAt: string | null
}
export type PlanDetail = { plan: Plan; items: PlanItem[] }
export type Recommendation = { type: 'LESSON' | 'REVIEW_ITEM'; id: string; title: string; reason: string }
export const focusLabels: Record<Focus, string> = {
  LISTENING: 'Nghe', PRONUNCIATION: 'Phát âm', CONVERSATION: 'Hội thoại', REVIEW: 'Ôn từ và mẫu câu',
}

export function localDay(timeZone: string, instant = new Date()) {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(instant)
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(item => item.type === type)?.value
  return [part('year'), part('month'), part('day')].join('-')
}

export function sourceLink(lessonId: string | null, reviewItemId: string | null) {
  return lessonId ? '#/lessons/' + lessonId : reviewItemId ? '#/notebook?card=' + reviewItemId : undefined
}
