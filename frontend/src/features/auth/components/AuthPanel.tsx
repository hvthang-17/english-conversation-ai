import { useEffect, useRef, type FormEvent } from 'react'
import type { User } from '../model/user'
import { AuthField } from './AuthField'
import { AccountLifecycleActions } from './AccountLifecycleActions'
import { PageHeading } from '../../../shared/ui/PageHeading'
import { Icon } from '../../../shared/ui/Icon'
import '../styles/auth.css'

type Props = {
  page: string
  user: User | null
  pending: boolean
  message: string
  error: string
  fields: Record<string, string>
  submit: (event: FormEvent<HTMLFormElement>) => Promise<void>
  refresh: () => Promise<void>
  onSessionExpired: () => void
  onDeleted: () => void
}

export function AuthPanel({ page, user, pending, message, error, fields, submit, refresh, onSessionExpired, onDeleted }: Props) {
  const registering = page === 'register' && !user
  const errorMessage = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    const firstField = Object.keys(fields).find(name => fields[name] && document.getElementById(name))
    if (firstField) document.getElementById(firstField)?.focus()
    else if (error) errorMessage.current?.focus()
  }, [fields, error])
  function field(name: string, label: string, type: 'email' | 'password', autocomplete: string, minLength?: number) {
    return <AuthField name={name} label={label} type={type} autoComplete={autocomplete} minLength={minLength} error={fields[name]} hint={name === 'newPassword' ? 'Từ 12 đến 128 ký tự.' : undefined} recoveryLink={name === 'password' && !registering} />
  }
  if (user) return <section className="account-page" aria-labelledby="account-title" aria-busy={pending}>
    <PageHeading id="account-title" title="Tài khoản của bạn" description="Quản lý thông tin đăng nhập và bảo mật tài khoản." />
    {message ? <p role="status" className="notice">{message}</p> : null}
    {error ? <p role="alert" className="form-error" ref={errorMessage} tabIndex={-1}>{error}</p> : null}
    <section className="account-summary" aria-labelledby="account-summary-title">
      <div className="account-summary-heading"><span className="account-section-icon"><Icon name="profile" size={24} /></span><div><h2 id="account-summary-title">Thông tin tài khoản</h2><p>{user.email}</p></div></div>
      <dl className="account-details"><div><dt>Vai trò</dt><dd>{user.role === 'ADMIN' ? 'Quản trị viên' : 'Người học'}</dd></div><div><dt>Trạng thái</dt><dd><span className={`status-badge ${user.status === 'ACTIVE' ? 'status-success' : 'status-warning'}`}>{user.status === 'ACTIVE' ? 'Đang hoạt động' : 'Đã khóa'}</span></dd></div></dl>
      <button type="button" disabled={pending} onClick={() => void refresh()}><Icon name="history" size={20} />Kiểm tra phiên</button>
    </section>
    <section className="account-security" aria-labelledby="account-password-title">
      <header className="account-section-intro"><span className="account-section-icon"><Icon name="shield" size={24} /></span><h2 id="account-password-title">Đổi mật khẩu</h2><p>Sau khi đổi, bạn cần đăng nhập lại trên mọi thiết bị.</p></header>
      <form className="auth-form account-password-form" key="password" onSubmit={event => void submit(event)}>
        <fieldset disabled={pending}><legend className="sr-only">Đổi mật khẩu tài khoản</legend>
          {field('currentPassword', 'Mật khẩu hiện tại', 'password', 'current-password')}
          <div className="account-new-passwords">{field('newPassword', 'Mật khẩu mới', 'password', 'new-password', 12)}{field('confirmation', 'Nhập lại mật khẩu mới', 'password', 'new-password', 12)}</div>
          <div className="account-password-actions"><button className="button-primary" type="submit"><Icon name="check" size={20} />{pending ? 'Đang xử lý…' : 'Đổi mật khẩu'}</button></div>
        </fieldset>
      </form>
    </section>
    <AccountLifecycleActions onSessionExpired={onSessionExpired} onDeleted={onDeleted} />
  </section>
  return <section className="auth-panel auth-entry-panel" aria-labelledby="auth-title" aria-busy={pending}>
    <nav className="segmented-nav" aria-label="Tài khoản"><a href="#/login" aria-current={!registering ? 'page' : undefined}>Đăng nhập</a><a href="#/register" aria-current={registering ? 'page' : undefined}>Đăng ký</a></nav>
    <div className="auth-heading"><h1 id="auth-title" tabIndex={-1}>{registering ? 'Tạo tài khoản' : 'Chào mừng bạn trở lại'}</h1>
    <p>{registering ? 'Chọn bài học và bắt đầu luyện giao tiếp.' : 'Đăng nhập để tiếp tục luyện tập.'}</p></div>
    {message ? <p role="status" className="notice">{message}</p> : null}
    {error ? <p role="alert" className="form-error" ref={errorMessage} tabIndex={-1}>{error}</p> : null}
    <form className="auth-form" key={page} onSubmit={event => void submit(event)}>
      <fieldset disabled={pending}>
      <legend className="sr-only">{registering ? 'Thông tin đăng ký' : 'Thông tin đăng nhập'}</legend>
      {field('email', 'Email', 'email', 'email')}
      {registering ? <>{field('newPassword', 'Mật khẩu', 'password', 'new-password', 12)}{field('confirmation', 'Nhập lại mật khẩu mới', 'password', 'new-password', 12)}</> : field('password', 'Mật khẩu', 'password', 'current-password')}
      <button className="button-primary auth-submit" type="submit">{pending ? 'Đang xử lý…' : registering ? 'Tạo tài khoản' : 'Đăng nhập'}<Icon name={registering ? 'plus' : 'chevron'} size={20} /></button>
      </fieldset>
    </form>
  </section>
}
