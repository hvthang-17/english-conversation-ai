import { useState } from 'react'

export type FeedbackMessage = { id: string; sender: string; content: string }
export type Coaching = {
  analyzedTurns: number; totalTurns: number
  turns: { learnerMessageId: string; assistantMessageId: string | null; status: string; questionQuality: string
    explanationVi: string; adviceKind: string; suggestionEn: string | null }[]
  goals: { labelVi: string; status: string; learnerMessageIds: string[] }[]
  replay: { learnerMessageId: string; criterionVi: string; transferQuestionEn: string } | null
}

const answers: Partial<Record<string, string>> = { COMPLETE: 'Đủ ý', PARTIAL: 'Thiếu ý', OFF_TOPIC: 'Chưa đúng câu hỏi', UNCERTAIN: 'Chưa đủ căn cứ' }
const goals: Partial<Record<string, string>> = { MET: 'Đã đạt', PARTIAL: 'Đạt một phần', NOT_MET: 'Chưa đạt', UNCERTAIN: 'Chưa đủ căn cứ' }
const advice: Partial<Record<string, string>> = { PRESERVE_MEANING: 'Cách nói khác', FILL_IN: 'Câu trả lời gợi ý', CLARIFY: 'Cách hỏi lại' }

export function FeedbackCoaching({ coaching, messages }: { coaching: Coaching; messages: FeedbackMessage[] }) {
  const byId = new Map(messages.map(message => [message.id, message]))
  const replay = coaching.replay
  const replayTurn = coaching.turns.find(turn => turn.learnerMessageId === replay?.learnerMessageId)
  const question = replayTurn?.assistantMessageId ? byId.get(replayTurn.assistantMessageId)?.content : undefined
  return <>
    <section className="feedback-section feedback-coaching" aria-label="Kết quả theo mục tiêu">
      <h3>Kết quả theo mục tiêu</h3>
      <p>Đã phân tích {coaching.analyzedTurns}/{coaching.totalTurns} lượt trả lời.</p>
      <ul className="feedback-goals">{coaching.goals.map(goal => <li key={goal.labelVi}>
        <div className="feedback-goal-heading"><strong>{goal.labelVi}</strong><span className={`status-badge feedback-goal-status feedback-goal-status-${goal.status.toLowerCase()}`}>{goals[goal.status] ?? 'Chưa đủ căn cứ'}</span></div>
        {goal.learnerMessageIds.length > 0 && <details><summary>Xem câu làm căn cứ</summary>
          <ul>{goal.learnerMessageIds.map(id => <li key={id} lang="en">{byId.get(id)?.content}</li>)}</ul>
        </details>}
      </li>)}</ul>
    </section>
    {replay && question && <ReplayPractice key={replay.learnerMessageId} question={question} replay={replay}
      original={byId.get(replay.learnerMessageId)?.content} sample={replayTurn?.suggestionEn} />}
    <details className="feedback-repeated">
      <summary>Xem từng lượt ({coaching.analyzedTurns})</summary>
      <ol className="feedback-turns">{coaching.turns.map(turn => <li key={turn.learnerMessageId}>
        <strong className="status-badge">{answers[turn.status] ?? 'Chưa đủ căn cứ'}</strong>
        {turn.assistantMessageId && <p className="feedback-turn-question"><strong>Người đối thoại</strong> <span lang="en">{byId.get(turn.assistantMessageId)?.content}</span></p>}
        <p className="feedback-turn-answer"><strong>Bạn</strong> <span lang="en">{byId.get(turn.learnerMessageId)?.content}</span></p>
        <p>{turn.explanationVi}</p>
        {turn.suggestionEn && <div className="feedback-turn-suggestion">
          <strong>{advice[turn.adviceKind] ?? 'Gợi ý trả lời'}</strong>
          <p lang="en">{turn.suggestionEn}</p>
          {turn.adviceKind === 'FILL_IN' && <p className="feedback-help">Điền thông tin của bạn vào phần trong ngoặc vuông.</p>}
        </div>}
      </li>)}</ol>
    </details>
  </>
}

function ReplayPractice({ question, replay, original, sample }: {
  question: string; replay: NonNullable<Coaching['replay']>; original?: string; sample?: string | null
}) {
  const [answer, setAnswer] = useState('')
  const [transfer, setTransfer] = useState(false)
  return <details className="feedback-repeated feedback-replay">
    <summary>Luyện lại câu này</summary>
    <p><strong>Mục tiêu</strong> {replay.criterionVi}</p>
    <p lang="en">{question}</p>
    {original && <details><summary>Xem câu trả lời ban đầu</summary><p lang="en">{original}</p></details>}
    <label className="form-field">Câu trả lời mới<textarea lang="en" value={answer} onChange={event => setAnswer(event.target.value)}
      rows={3} maxLength={1000} /></label>
    {sample && <details><summary>Xem mẫu gợi ý</summary><p lang="en">{sample}</p></details>}
    {answer.trim() && <p>Đọc lại câu mới và tự đối chiếu với mục tiêu ở trên.</p>}
    <button type="button" onClick={() => setTransfer(value => !value)} aria-expanded={transfer}>
      {transfer ? 'Ẩn câu hỏi tương tự' : 'Thử câu hỏi tương tự'}
    </button>
    {transfer && <div><p lang="en">{replay.transferQuestionEn}</p>
      <label className="form-field">Câu trả lời cho tình huống tương tự<textarea lang="en" rows={3} maxLength={1000} /></label>
      <p>Thử trả lời bằng lời của mình rồi đối chiếu với cùng mục tiêu.</p>
    </div>}
  </details>
}
