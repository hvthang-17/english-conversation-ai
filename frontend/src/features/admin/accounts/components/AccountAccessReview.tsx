import type { RefObject } from 'react'
import { Icon } from '../../../../shared/ui/Icon'
import type { Account } from '../types'

export function AccountAccessReview({ account, changeRole, busy, error, panelRef, onConfirm, onCancel }: {
  account: Account; changeRole: boolean; busy: boolean; error: string
  panelRef: RefObject<HTMLDivElement | null>; onConfirm: () => void; onCancel: () => void
}) {
  const locking = account.status === 'ACTIVE'
  const current = changeRole ? account.role === 'ADMIN' ? 'Quản trị viên' : 'Người học' : locking ? 'Đang hoạt động' : 'Đang khóa'
  const next = changeRole ? account.role === 'ADMIN' ? 'Người học' : 'Quản trị viên' : locking ? 'Đang khóa' : 'Đang hoạt động'
  return <div ref={panelRef} className={`admin-account-review ${changeRole || locking ? 'is-sensitive' : ''}`} tabIndex={-1} aria-labelledby="account-confirm-title">
    <header><Icon name={changeRole ? 'shield' : locking ? 'lock' : 'unlock'} size={24} /><div>
      <h2 id="account-confirm-title">{changeRole ? 'Xác nhận đổi quyền' : locking ? 'Xác nhận khóa tài khoản' : 'Xác nhận mở khóa'}</h2>
      <p>{account.email}</p><small>ID {account.id}</small>
    </div></header>
    <div className="admin-account-change">
      <dl><dt>{changeRole ? 'Vai trò hiện tại' : 'Trạng thái hiện tại'}</dt><dd>{current}</dd></dl>
      <Icon name="chevron" />
      <dl><dt>Sau thay đổi</dt><dd>{next}</dd></dl>
    </div>
    <p className="admin-account-impact"><Icon name="shield" size={20} /><span>{changeRole
      ? account.role === 'LEARNER' ? 'Tài khoản được cấp quyền quản trị hệ thống. Các phiên hiện có sẽ bị thu hồi.' : 'Tài khoản trở về quyền người học. Các phiên hiện có sẽ bị thu hồi.'
      : locking ? 'Người dùng không thể đăng nhập. Toàn bộ phiên hiện có sẽ bị thu hồi.' : 'Người dùng có thể đăng nhập lại bằng tài khoản này.'}</span></p>
    {error ? <p role="alert">{error}</p> : null}
    <div className="admin-account-review-actions">
      <button className={changeRole || locking ? 'button-danger' : 'primary'} disabled={busy} onClick={onConfirm}>
        {busy ? 'Đang cập nhật…' : 'Xác nhận ' + (changeRole ? 'đổi quyền' : locking ? 'khóa' : 'mở khóa')}
      </button><button disabled={busy} onClick={onCancel}>Hủy</button>
    </div>
  </div>
}
