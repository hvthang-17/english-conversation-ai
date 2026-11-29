import { useRef, useState } from 'react'
import { useApiQuery } from '../../../../shared/hooks/useApiQuery'
import type { Page, SessionGuard } from '../../../../shared/types/api'
import { Icon } from '../../../../shared/ui/Icon'
import { Pagination } from '../../../../shared/ui/Pagination'
import { actionLabel, activityTime, latencyLabel, statusClass, statusLabel, statusLabels, subjectLabel, type Activity } from '../model/activity'
import '../styles/activity.css'

export function AdminActivity({ audit, days, onSessionExpired }: SessionGuard & { audit: boolean; days: number }) {
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState({ page: 0, size: 12, q: '', status: '' })
  const params = new URLSearchParams({ page: String(query.page), size: String(query.size), q: query.q, days: String(days) })
  if (!audit && query.status) params.set('status', query.status)
  const { data, error, reload } = useApiQuery<Page<Activity>>((audit ? 'admin/audit?' : 'admin/ai-attempts?') + params, onSessionExpired)
  const heading = useRef<HTMLHeadingElement>(null)
  const rows = data?.items
  const filtered = Boolean(query.q || query.status)
  const loading = !data && !error
  const range = data?.items.length ? `${(data.page * data.size + 1).toLocaleString('vi-VN')}–${(data.page * data.size + data.items.length).toLocaleString('vi-VN')}` : '0'
  function clearFilters() { setSearch(''); setQuery(previous => ({ ...previous, q: '', status: '', page: 0 })) }
  function changePage(page: number) {
    setQuery(previous => ({ ...previous, page }))
    requestAnimationFrame(() => heading.current?.focus())
  }

  return <section className="admin-panel admin-activity-panel" aria-label={audit ? 'Nhật ký quản trị' : 'Nhật ký tác vụ AI'}>
    <header className="admin-panel-heading"><div className="admin-activity-heading"><span className="admin-activity-heading-icon"><Icon name={audit ? 'shield' : 'processor'} size={24} /></span><div><h2 ref={heading} tabIndex={-1}>{audit ? 'Nhật ký thay đổi' : 'Tác vụ được ghi nhận'}</h2>
      <p>Mới nhất trước. Thời gian hiển thị theo UTC.</p></div></div>
      <button type="button" className="admin-activity-reload" title="Tải lại nhật ký" disabled={loading} onClick={reload}><Icon name="history" size={20} /><span className="sr-only">Tải lại nhật ký</span></button>
    </header>
    <form className="admin-activity-filters" role="search" aria-label={audit ? 'Tìm nhật ký quản trị' : 'Tìm tác vụ AI'} onSubmit={event => { event.preventDefault(); setQuery(previous => ({ ...previous, q: search.trim(), page: 0 })) }}>
      <div className="form-field"><label htmlFor={audit ? 'audit-search' : 'ai-search'}>Từ khóa</label>
        <div className="admin-activity-search-input"><Icon name="search" size={20} /><input id={audit ? 'audit-search' : 'ai-search'} type="search" maxLength={120} value={search}
          placeholder={audit ? 'Hành động, đối tượng hoặc ID' : 'Tác vụ, nhà cung cấp hoặc model'} onChange={event => setSearch(event.target.value)} /></div></div>
      {!audit && <div className="form-field"><label htmlFor="ai-status">Trạng thái tác vụ</label><select id="ai-status" value={query.status} onChange={event => setQuery(previous => ({ ...previous, status: event.target.value, page: 0 }))}>
        <option value="">Tất cả trạng thái</option>{Object.entries(statusLabels).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
      </select></div>}
      <button type="submit" className="button-primary" disabled={loading}><Icon name="search" size={20} />Tìm kiếm</button>
      {filtered && <button type="button" className="button-quiet" onClick={clearFilters}>Xóa bộ lọc</button>}
    </form>
    <div className="admin-activity-results-bar"><p className="admin-activity-result" role="status">{loading ? 'Đang tải kết quả…' : data ? `${data.total.toLocaleString('vi-VN')} kết quả${filtered ? ' phù hợp bộ lọc' : ''}` : 'Chưa tải được kết quả'}</p>
      <div className="admin-activity-page-size"><label htmlFor={audit ? 'audit-size' : 'ai-size'}>Số mục mỗi trang</label><select id={audit ? 'audit-size' : 'ai-size'} value={query.size} onChange={event => setQuery(previous => ({ ...previous, size: Number(event.target.value), page: 0 }))}>{[12, 24, 50].map(size => <option key={size} value={size}>{size}</option>)}</select></div></div>
    {error ? <div role="alert"><p>{error}</p><button type="button" onClick={reload}>Thử tải lại nhật ký</button></div>
      : !data ? <p className="loading-state" role="status">{audit ? 'Đang tải nhật ký quản trị…' : 'Đang tải tác vụ AI…'}</p>
        : !rows?.length ? <div className="admin-activity-empty"><Icon name={audit ? 'shield' : 'processor'} size={32} />
          <h3>{data.total > 0 ? 'Trang này không còn mục' : filtered ? 'Không có mục phù hợp' : audit ? 'Chưa có thay đổi quản trị' : 'Chưa có tác vụ AI'}</h3>
          <p>{data.total > 0 ? 'Dữ liệu có thể đã thay đổi. Về trang đầu để tiếp tục xem.' : filtered ? 'Thử từ khóa khác hoặc xóa bộ lọc để xem nhật ký.' : 'Các hoạt động được ghi nhận sẽ xuất hiện tại đây sau khi tải lại.'}</p>
          {data.total > 0 ? <button onClick={() => changePage(0)}>Về trang đầu</button> : filtered && <button onClick={clearFilters}>Xóa bộ lọc</button>}</div>
          : <>
          <div className="admin-activity-scroll" key={`${audit}-${days}-${query.page}-${query.size}-${query.q}-${query.status}`} tabIndex={0} role="region" aria-label={audit ? 'Danh sách nhật ký quản trị' : 'Danh sách tác vụ AI'}><table className={`admin-activity-table${audit ? ' admin-activity-audit' : ''}`}>
            <caption className="sr-only">{audit ? 'Bảng nhật ký quản trị' : 'Bảng tác vụ AI'}, thời gian UTC</caption>
            <thead><tr><th scope="col">Thời điểm (UTC)</th><th scope="col">{audit ? 'Hoạt động' : 'Tác vụ'}</th>
              <th scope="col">{audit ? 'Đối tượng' : 'Nhà cung cấp / model'}</th>
              {audit ? <th scope="col">Người thao tác</th> : <><th scope="col">Trạng thái</th><th scope="col">Độ trễ</th></>}</tr></thead>
            <tbody>{rows.map(item => {
              const occurred = activityTime(item.occurred)
              return <tr key={item.id}>
                <td data-label="Thời điểm (UTC)">{occurred ? <time dateTime={occurred.iso}><strong>{occurred.time}</strong><small>{occurred.date}</small></time> : item.occurred || '—'}</td>
                <th scope="row"><div className="admin-activity-action"><strong title={item.activity}>{actionLabel(item.activity)}</strong></div></th>
                <td data-label={audit ? 'Đối tượng' : 'Nhà cung cấp / model'}><strong>{audit ? subjectLabel(item.subject) : item.subject}</strong><small>{audit ? '#' + item.reference : item.reference}</small></td>
                {audit ? <td data-label="Người thao tác"><span className="admin-activity-actor"><Icon name="profile" size={20} />{item.actor ? 'ID ' + item.actor : 'Không ghi nhận'}</span></td>
                  : <><td data-label="Trạng thái"><span className={`status-badge ${statusClass(item.status)}`}>{statusLabel(item.status)}</span></td><td data-label="Độ trễ" className="admin-activity-latency">{latencyLabel(item.latency)}</td></>}
              </tr>
            })}</tbody>
          </table></div></>}
    {data && <footer className="admin-activity-pagination"><p>Hiển thị {range} trong {data.total.toLocaleString('vi-VN')} kết quả</p><Pagination page={query.page} size={query.size} total={data.total} onPage={changePage} /></footer>}
  </section>
}
