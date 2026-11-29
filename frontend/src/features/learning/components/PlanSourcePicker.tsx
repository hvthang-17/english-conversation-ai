import { useState } from 'react'
import { useApiQuery } from '../../../shared/hooks/useApiQuery'
import type { Page, SessionGuard } from '../../../shared/types/api'
import { Pagination } from '../../../shared/ui/Pagination'
import type { LessonPage } from '../../lessons/api/lesson-api'
import type { NotebookCard } from '../api/notebook-api'

export function PlanSourcePicker({ onSessionExpired, optional = false }: SessionGuard & { optional?: boolean }) {
  const [type, setType] = useState<'LESSON' | 'REVIEW_ITEM'>('LESSON')
  const [page, setPage] = useState(0)
  const lessons = useApiQuery<LessonPage>(type === 'LESSON' ? 'lessons?page=' + page : null, onSessionExpired)
  const cards = useApiQuery<Page<NotebookCard>>(type === 'REVIEW_ITEM' ? 'learning/notebook?page=' + page : null, onSessionExpired)
  const query = type === 'LESSON' ? lessons : cards
  const data = query.data
  const options = type === 'LESSON'
    ? lessons.data?.items.flatMap(item => item.available ? [{ id: item.id, title: item.title }] : [])
    : cards.data?.items.map(item => ({ id: item.id, title: item.expression }))
  return <>
    <label className="form-field">Loại nội dung<select value={type} onChange={event => {
      setType(event.target.value === 'LESSON' ? 'LESSON' : 'REVIEW_ITEM'); setPage(0)
    }}>
      <option value="LESSON">Bài học</option><option value="REVIEW_ITEM">Từ và mẫu câu đã lưu</option>
    </select></label>
    <label className="form-field">Nội dung học<select name="manualSource" key={type + page} required={!optional}>
      <option value="">{optional ? 'Giữ nguồn hiện tại' : 'Chọn bài học hoặc thẻ'}</option>
      {options?.map(item => <option key={item.id} value={type + ':' + item.id}>{item.title}</option>)}
    </select></label>
    {query.error ? <p role="alert">{query.error} <button type="button" onClick={query.reload}>Tải lại nguồn</button></p>
      : !data ? <p role="status">Đang tải nguồn học…</p>
      : !options?.length ? <p role="status">Trang này chưa có nguồn khả dụng.</p> : null}
    {data && <Pagination page={page} size={data.size} total={data.total} onPage={setPage} />}
  </>
}
