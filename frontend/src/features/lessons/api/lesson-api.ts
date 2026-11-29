import { getJson, mutateJson } from '../../../shared/api/client'
import { isLevel, type Level } from '../../../shared/lib/learning-level'

export type BookmarkKind = 'FAVORITE' | 'SAVE_FOR_LATER'
type Marks = { id: string; favorite: boolean; savedForLater: boolean }
export type AvailableLesson = Marks & {
  available: true
  title: string
  summary: string
  topicName: string
  level: Level
  learningObjective: string
  scenarioId: string | null
  scenarioTitle: string | null
}
export type Lesson = AvailableLesson | (Marks & { available: false })

function lesson(value: unknown): Lesson {
  if (!value || typeof value !== 'object' || !('id' in value) || !('available' in value) ||
    !('favorite' in value) || !('savedForLater' in value)) {
    throw new Error('Phản hồi bài học không hợp lệ.')
  }
  const data = value
  if (typeof data.id !== 'string' || typeof data.available !== 'boolean' ||
    typeof data.favorite !== 'boolean' || typeof data.savedForLater !== 'boolean') {
    throw new Error('Phản hồi bài học không hợp lệ.')
  }
  if (!data.available) return { id: data.id, available: false, favorite: data.favorite, savedForLater: data.savedForLater }
  if (!('title' in data) || !('summary' in data) || !('topicName' in data) || !('level' in data) ||
    !('learningObjective' in data) || !('scenarioId' in data) || !('scenarioTitle' in data)) {
    throw new Error('Phản hồi bài học không hợp lệ.')
  }
  if (typeof data.title !== 'string' || typeof data.summary !== 'string' || typeof data.topicName !== 'string' ||
    !isLevel(data.level) || typeof data.learningObjective !== 'string' ||
    !(data.scenarioId === null || typeof data.scenarioId === 'string') ||
    !(data.scenarioTitle === null || typeof data.scenarioTitle === 'string')) {
    throw new Error('Phản hồi bài học không hợp lệ.')
  }
  return {
    id: data.id, available: true, favorite: data.favorite, savedForLater: data.savedForLater,
    title: data.title, summary: data.summary, topicName: data.topicName, level: data.level,
    learningObjective: data.learningObjective, scenarioId: data.scenarioId, scenarioTitle: data.scenarioTitle,
  }
}

export type LessonPage = { items: Lesson[]; page: number; size: number; total: number }

export async function getLessons(query: URLSearchParams, kind: BookmarkKind | null, signal: AbortSignal) {
  const search = new URLSearchParams(query)
  if (kind) search.set('kind', kind)
  const value = await getJson(`lessons${kind ? '/saved' : ''}?${search}`, signal)
  if (!value || typeof value !== 'object' || !('items' in value) || !('page' in value) ||
    !('size' in value) || !('total' in value) || !Array.isArray(value.items) ||
    typeof value.page !== 'number' || typeof value.size !== 'number' || typeof value.total !== 'number' ||
    !Number.isInteger(value.page) || !Number.isInteger(value.size) || !Number.isInteger(value.total)) {
    throw new Error('Danh sách bài học không hợp lệ.')
  }
  return { page: value.page, size: value.size, total: value.total, items: value.items.map(lesson) }
}

export async function getLesson(id: string, signal: AbortSignal) {
  const item = lesson(await getJson(`lessons/${id}`, signal))
  if (!item.available) throw new Error('Bài học không còn khả dụng.')
  return item
}

export function setBookmark(id: string, kind: BookmarkKind, marked: boolean) {
  return mutateJson(`lessons/${id}/bookmarks/${kind}`, undefined, marked ? 'PUT' : 'DELETE')
}
