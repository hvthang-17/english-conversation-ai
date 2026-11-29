export type LessonCatalogOptions = {
  topics: { id: string; name: string; active: boolean }[]
  lessons: { id: string; title: string; topicId: string; level: string; active: boolean }[]
  scenarios: { id: string; title: string; topicId: string; topicName: string; active: boolean; levels: string[] }[]
}
