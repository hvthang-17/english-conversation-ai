import { useEffect, useId, useRef, type FormEvent } from 'react'
import { Icon } from '../../../../shared/ui/Icon'
import { statuses, type Material } from '../../materials/model/material-definitions'
import '../styles/topics.css'

export function TopicEditor({ values, source, busy, error, onChange, onSubmit, close }: {
  values: Record<string, string>; source?: Material; busy: boolean; error: string
  onChange: (name: string, value: string) => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void; close: () => void
}) {
  const id = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const status = source?.status ?? 'DRAFT'
  const codeLocked = Boolean(source && status !== 'DRAFT')
  useEffect(() => { heading.current?.focus() }, [])

  return <form className="admin-topic-editor admin-topic-editor-create" aria-labelledby={id + '-title'} onSubmit={onSubmit}>
    <button type="button" className="button-quiet admin-topic-back" disabled={busy} onClick={close}><Icon name="back" />Về danh sách chủ đề</button>
    <header className="admin-topic-editor-heading"><div className="admin-topic-heading-line"><span className="admin-topic-heading-icon"><Icon name="topics" size={24} /></span><div><h2 id={id + '-title'} ref={heading} tabIndex={-1}>{source ? 'Sửa chủ đề' : 'Thêm chủ đề'}</h2>
      <p>{source ? 'Cập nhật nội dung hiển thị. Trạng thái chủ đề được giữ nguyên khi lưu.' : 'Nhóm các bài học và tình huống cùng bối cảnh giao tiếp.'}</p></div><span className={`status-badge ${status === 'ACTIVE' ? 'status-success' : status === 'DRAFT' ? 'status-warning' : ''}`}>{statuses[status]}</span></div></header>
    <div className="admin-topic-editor-layout admin-topic-editor-layout-single"><fieldset disabled={busy}>
      <section className="admin-topic-form-section" aria-labelledby={id + '-content'}>
        <div className="admin-topic-section-intro"><h3 id={id + '-content'}>Thông tin hiển thị</h3><p>Tên và mô tả giúp người học chọn nội dung phù hợp.</p></div><div className="admin-topic-section-fields">
        <div className="form-field"><label htmlFor={id + '-name'}>Tên chủ đề</label><input id={id + '-name'} required maxLength={150} placeholder="Ví dụ: Du lịch và khám phá" value={values.name} onChange={event => onChange('name', event.target.value)} /></div>
        <div className="form-field"><label htmlFor={id + '-description'}>Mô tả <span className="admin-topic-optional">(không bắt buộc)</span></label><textarea id={id + '-description'} rows={4} maxLength={4000} aria-describedby={id + '-description-help'} placeholder="Chủ đề này giúp người học giao tiếp trong bối cảnh nào?" value={values.description} onChange={event => onChange('description', event.target.value)} />
          <small id={id + '-description-help'}>Nêu ngắn gọn các bối cảnh hoặc mục tiêu giao tiếp trong chủ đề.</small><span className="admin-topic-counter">{(values.description ?? '').length}/4000 ký tự</span></div></div>
      </section>
      <section className="admin-topic-form-section" aria-labelledby={id + '-settings'}>
        <div className="admin-topic-section-intro"><h3 id={id + '-settings'}>Mã và thứ tự</h3><p>Dùng để quản lý và sắp xếp chủ đề trong danh mục.</p></div>
        <div className="admin-topic-settings-grid"><div className="form-field"><label htmlFor={id + '-code'}>Mã chủ đề</label><input id={id + '-code'} required maxLength={50} pattern="[A-Z][A-Z0-9_]*" spellCheck={false} readOnly={codeLocked} aria-describedby={id + '-code-help'} value={values.code} onChange={event => onChange('code', event.target.value)} />
          <small id={id + '-code-help'}>{codeLocked ? 'Mã đã cố định sau khi công bố.' : 'Bắt đầu bằng chữ hoa, dùng A–Z, chữ số và dấu gạch dưới. Ví dụ: DAILY_LIFE.'}</small></div>
        <div className="form-field"><label htmlFor={id + '-order'}>Thứ tự hiển thị</label><input id={id + '-order'} required type="number" min={0} max={2147483647} step={1} aria-describedby={id + '-order-help'} value={values.sort_order} onChange={event => onChange('sort_order', event.target.value)} />
          <small id={id + '-order-help'}>Số nguyên từ 0. Số nhỏ hơn được hiển thị trước.</small></div></div>
      </section>
    </fieldset>
</div>
    {error && <p role="alert">{error}</p>}
    <div className="actions admin-topic-form-actions"><button className="primary" disabled={busy}><Icon name="check" />{busy ? 'Đang lưu…' : source ? 'Lưu thay đổi' : 'Lưu bản nháp'}</button><button type="button" disabled={busy} onClick={close}>Hủy</button>{!source && <p>Lưu thành bản nháp. Công bố từ danh sách chủ đề.</p>}</div>
  </form>
}
