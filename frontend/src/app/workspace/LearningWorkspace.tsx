import { lazy, Suspense, useEffect, useState } from 'react'
import { ApiError } from '../../shared/api/client'
import { getProfile, type Profile } from '../../features/profile/api/profile-api'
import { ProfileForm } from '../../features/profile/components/ProfileForm'
import { getTopics, type Topic } from '../../features/scenarios/api/catalog-api'
import { ScenarioList } from '../../features/scenarios/components/ScenarioList'
import { ScenarioDetail } from '../../features/scenarios/components/ScenarioDetail'
import { ReviewCards } from '../../features/review/components/ReviewCards'
import { StudyHeartbeat } from '../../features/learning/components/StudyHeartbeat'
import { ProgressInbox } from '../../features/statistics/components/ProgressDashboard'
import { SupportWorkspace } from '../../features/support/components/SupportWorkspace'
import { LearningPlanScreen } from '../../features/learning/components/LearningPlanScreen'
import { NotebookCardPanel, NotebookPanel } from '../../features/learning/components/NotebookPanel'
import { PracticeHistory } from '../../features/history/components/PracticeHistory'
import { LessonCatalog, LessonDetail } from '../../features/lessons/components/LessonCatalog'
import { ListeningAttemptScreen, ListeningHistory } from '../../features/listening/components/ListeningScreens'
import { AppFrame } from '../layouts/AppFrame'

const PracticeChat = lazy(() => import('../../features/conversation/components/PracticeChat').then(module => ({ default: module.PracticeChat })))
const LearningStats = lazy(() => import('../../features/statistics/components/LearningStats').then(module => ({ default: module.LearningStats })))
const PronunciationScreen = lazy(() => import('../../features/pronunciation/components/PronunciationScreen').then(module => ({ default: module.PronunciationScreen })))

type Props = { page: string; location: string; email: string; accountId: string; isAdmin: boolean; onSessionExpired: () => void; onLogout: () => void; pending: boolean; actionError: string; learningAvailable: boolean; lessonCatalogAvailable: boolean; lessonMaterialsAvailable: boolean; listeningAvailable: boolean; pronunciationAvailable: boolean }
const learningActivities = {
  lesson: 'LESSON', 'listening-attempt': 'LISTENING', pronunciation: 'PRONUNCIATION',
  practice: 'CHAT', review: 'REVIEW', notebook: 'REVIEW',
} as const

export function LearningWorkspace(props: Props) {
  const [retry, setRetry] = useState(0)
  const cardId = new URLSearchParams(props.location.split('?')[1]).get('card')
  return <AppFrame page={props.page} email={props.email} isAdmin={props.isAdmin} pending={props.pending} learningAvailable={props.learningAvailable} lessonCatalogAvailable={props.lessonCatalogAvailable} lessonMaterialsAvailable={props.lessonMaterialsAvailable} listeningAvailable={props.listeningAvailable} pronunciationAvailable={props.pronunciationAvailable} onLogout={props.onLogout}><div className="learning-workspace">{props.learningAvailable && <StudyHeartbeat key={props.location} activity={learningActivities[props.page as keyof typeof learningActivities]} />}{props.actionError ? <p role="alert">{props.actionError}</p> : null}<Suspense fallback={<p role="status">Đang tải trang học…</p>}>{
    props.page === 'admin' ? <p role="alert">Trang này yêu cầu quyền quản trị. <a href="#/scenarios">Về tình huống</a></p> :
    props.page === 'review' ? <ReviewCards onSessionExpired={props.onSessionExpired} /> :
    props.page === 'notifications' ? <ProgressInbox onSessionExpired={props.onSessionExpired} /> :
    props.page === 'support' ? <SupportWorkspace location={props.location} onSessionExpired={props.onSessionExpired} /> :
    props.page === 'today' ? <LearningPlanScreen onSessionExpired={props.onSessionExpired} /> :
    props.page === 'notebook' ? cardId && /^[1-9][0-9]*$/.test(cardId)
      ? <NotebookCardPanel key={cardId} id={cardId} onSessionExpired={props.onSessionExpired} />
      : <NotebookPanel onSessionExpired={props.onSessionExpired} /> :
    props.page === 'history' ? <PracticeHistory onSessionExpired={props.onSessionExpired} /> :
    props.page === 'stats' ? <LearningStats onSessionExpired={props.onSessionExpired} /> :
    props.page === 'pronunciation' ? <PronunciationScreen key={props.location} lessonId={new URLSearchParams(props.location.split('?')[1]).get('lesson') ?? undefined} selectedDrillId={new URLSearchParams(props.location.split('?')[1]).get('drill') ?? undefined}
      linkedAttemptId={new URLSearchParams(props.location.split('?')[1]).get('attempt') ?? undefined} onSessionExpired={props.onSessionExpired} /> :
    props.page === 'listening' ? <ListeningHistory onSessionExpired={props.onSessionExpired} isAdmin={props.isAdmin} /> :
    props.page === 'listening-attempt' ? <ListeningAttemptScreen key={props.location} id={props.location.split(/[/?]/)[3] ?? ''} onSessionExpired={props.onSessionExpired} /> :
    props.page === 'lesson' ? <LessonDetail key={props.location} id={props.location.split(/[/?]/)[2] ?? ''} onSessionExpired={props.onSessionExpired} progressAvailable={props.learningAvailable} materialsAvailable={props.lessonMaterialsAvailable} listeningAvailable={props.listeningAvailable} pronunciationAvailable={props.pronunciationAvailable} /> :
    props.page === 'practice' ? <PracticeChat key={props.location.split('?')[0]} id={props.location.split(/[/?]/)[2] ?? ''}
      linkedPronunciationId={new URLSearchParams(props.location.split('?')[1]).get('pronunciation') ?? undefined} onSessionExpired={props.onSessionExpired} /> :
    props.page === 'scenario' ? <ScenarioDetail key={props.location} location={props.location} onSessionExpired={props.onSessionExpired} practiceAvailable={props.learningAvailable} /> :
    <WorkspaceContent key={retry} {...props} onRetry={() => setRetry(r => r + 1)} />
  }</Suspense></div></AppFrame>
}
function WorkspaceContent({ page, location, learningAvailable, onSessionExpired, onRetry }: Props & { onRetry: () => void }) {
  const [data, setData] = useState<{ profile: Profile | null; topics: Topic[] } | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    const profile = getProfile(controller.signal).catch((e: unknown) => { if (e instanceof ApiError && e.status === 404 && e.code === 'PROFILE_NOT_FOUND') return null; throw e })
    Promise.all([profile, getTopics(controller.signal)]).then(([profile, topics]) => {
      if (!controller.signal.aborted) setData({ profile, topics })
    }).catch((e: unknown) => { if (controller.signal.aborted) return; if (e instanceof ApiError && e.status === 401) onSessionExpired(); else setError(e instanceof Error ? e.message : 'Không thể tải dữ liệu. Hãy thử lại.') })
    return () => controller.abort()
  }, [onSessionExpired])
  if (error) return <div role="alert"><p>{error}</p><button onClick={onRetry}>Thử tải lại</button></div>
  if (!data) return <p role="status">Đang tải hồ sơ và chủ đề…</p>
  if (page === 'profile') return <ProfileForm profile={data.profile} topics={data.topics} learningAvailable={learningAvailable}
    onSaved={profile => setData(previous => previous ? { ...previous, profile } : previous)}
    onAvatarSaved={avatarUrl => setData(previous => previous?.profile
      ? { ...previous, profile: { ...previous.profile, avatarUrl } } : previous)}
    onSessionExpired={onSessionExpired} />
  if (page === 'lessons' || page === 'saved-lessons') return <LessonCatalog key={location} location={location} topics={data.topics}
    preferredTopicIds={data.profile?.topicIds ?? []} saved={page === 'saved-lessons'} onSessionExpired={onSessionExpired} />
  return <ScenarioList location={location} defaultLevel={data.profile?.selectedLevel ?? 'A2'}
    preferredTopicIds={data.profile?.topicIds ?? []} topics={data.topics} onSessionExpired={onSessionExpired} />
}
