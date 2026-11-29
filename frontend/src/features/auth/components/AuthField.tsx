import { useState } from 'react'
import { Icon } from '../../../shared/ui/Icon'

type Props = { name: string; label: string; autoComplete: string; type?: 'email' | 'password'; minLength?: number; error?: string; hint?: string; recoveryLink?: boolean }

export function AuthField({ name, label, autoComplete, type = 'password', minLength, error, hint, recoveryLink = false }: Props) {
  const [visible, setVisible] = useState(false)
  const description = [hint ? `${name}-hint` : '', error ? `${name}-error` : ''].filter(Boolean).join(' ') || undefined
  return <div className="form-field auth-field">
    <div className="auth-field-heading"><label htmlFor={name}>{label}</label>{recoveryLink && <a href="#/forgot-password">Quên mật khẩu?</a>}</div>
    <div className={`auth-input-row${type === 'password' ? ' auth-input-password' : ''}`}>
      <input id={name} name={name} type={type === 'password' && visible ? 'text' : type} autoComplete={autoComplete}
        required maxLength={type === 'email' ? 254 : 128} minLength={minLength}
        aria-invalid={Boolean(error)} aria-describedby={description} autoCapitalize="none" spellCheck={false} />
      {type === 'password' ? <button className="auth-password-toggle" type="button" aria-controls={name}
        aria-pressed={visible} aria-label={`${visible ? 'Ẩn' : 'Hiện'} ${label.toLocaleLowerCase('vi')}`} title={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} onClick={() => setVisible(value => !value)}><Icon name={visible ? 'eyeOff' : 'eye'} size={20} /></button> : null}
    </div>
    {hint ? <small id={`${name}-hint`}>{hint}</small> : null}
    {error ? <small className="form-error-text" id={`${name}-error`}>{error}</small> : null}
  </div>
}
