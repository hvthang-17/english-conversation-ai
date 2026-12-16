import { mutateJson } from '../../../shared/api/client'
import type { ReviewStatus } from '../../review/types'

export type NotebookCard = {
  id: string; sourceLanguageItemId: string | null; itemType: 'VOCABULARY' | 'PHRASE'
  expression: string; meaningVi: string; exampleEn: string | null; ipa: string | null
  status: ReviewStatus; lastReviewedAt: string | null; partOfSpeech?: string | null
}

export type ReviewAttempt = {
  id: string; mode: 'FLASHCARD' | 'QUICK_QUIZ' | 'SPACED_REVIEW'; result: ReviewStatus | null
  correct: boolean | null; reviewedAt: string
  rating: Rating | null; nextReviewAt: string | null; scheduleVersion: number | null
}

export type Rating = 'AGAIN' | 'HARD' | 'GOOD' | 'EASY'
export type ScheduledCard = { card: NotebookCard; nextReviewAt: string | null; scheduleVersion: number }
export type ReviewQueue = {
  dueCount: number; newCount: number; newEligibleCount: number; newRemainingToday: number
  nextDueAt: string | null; nextLocalDayAt: string; timeZone: string; items: ScheduledCard[]
}

type ReviewInput = { mode: 'FLASHCARD'; result: ReviewStatus; clientRequestId: string }
  | ScheduledReviewInput
export type ScheduledReviewInput = { mode: 'SPACED_REVIEW'; rating: Rating; scheduleVersion: number; clientRequestId: string }

export const notebookPath = 'learning/notebook'

export function saveLanguageItem(id: string) {
  return mutateJson(`${notebookPath}/from-language-item/${id}`) as Promise<NotebookCard>
}

export function savePracticePhrase(expression: string, meaningVi?: string, ipa?: string) {
  return mutateJson(`${notebookPath}/phrases`, { expression, meaningVi, ipa }) as Promise<NotebookCard>
}

export function submitReview(cardId: string, input: ReviewInput) {
  return mutateJson(`${notebookPath}/${cardId}/attempts`, input) as Promise<ReviewAttempt>
}

export function deleteCard(cardId: string) {
  return mutateJson(`${notebookPath}/${cardId}`, undefined, 'DELETE')
}
