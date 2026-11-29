import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { ReviewAudio } from './ReviewAudio'
import { Icon } from '../../../shared/ui/Icon'

export function FlipCardFrame({ expression, revealed, onFlip, disabled, badge, children, footer, focusOnMount = false }: {
  expression: string; revealed: boolean; onFlip: () => void; disabled: boolean
  badge: ReactNode; children: ReactNode; footer: ReactNode; focusOnMount?: boolean
}) {
  const backId = useId()
  const toggle = useRef<HTMLButtonElement>(null)
  const details = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const [overflow, setOverflow] = useState(false)
  const [expanded, setExpanded] = useState(false)
  useEffect(() => { if (focusOnMount) toggle.current?.focus() }, [focusOnMount])
  useEffect(() => {
    const element = details.current
    if (!element || !revealed) { setOverflow(false); return }
    const measure = () => setOverflow(element.scrollHeight > element.clientHeight + 1)
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    if (element.firstElementChild) observer.observe(element.firstElementChild)
    measure()
    return () => observer.disconnect()
  }, [revealed, children])
  useEffect(() => { if (expanded) dialog.current?.showModal() }, [expanded])
  return <div className={`review-flip-card${revealed ? ' is-revealed' : ''}`} onClick={event => {
    if (disabled || (event.target as HTMLElement).closest('button, a, input, select, textarea') || window.getSelection()?.toString()) return
    toggle.current?.focus()
    onFlip()
  }}>
    <button ref={toggle} className="review-flip-target" type="button" disabled={disabled} aria-pressed={revealed} aria-controls={backId} aria-label={`${revealed ? 'Về mặt trước' : 'Lật xem nghĩa'}: ${expression}`} onClick={onFlip} />
    <header className="review-card-toolbar">{badge}</header>
    <div className="review-card-scene"><div className="review-card-rotator">
      <div className="review-card-face review-card-front" aria-hidden={revealed} inert={revealed}><h2 lang="en">{expression}</h2>{!revealed && <ReviewAudio text={expression} label="Nghe phát âm" />}</div>
      <div id={backId} className="review-card-face review-card-back" aria-hidden={!revealed} inert={!revealed}>
        <div ref={details} className="review-card-details" role="region" aria-label={`Thông tin thẻ: ${expression}`}>{children}</div>
        <footer className="review-card-footer">{footer}{overflow && <button className="review-more-button" type="button" title="Xem đầy đủ nội dung dài" aria-label="Xem đầy đủ nội dung dài" onClick={() => setExpanded(true)}><Icon name="plus" size={20} /></button>}</footer>
      </div>
    </div></div>
    {expanded && <dialog ref={dialog} className="review-full-content" aria-label={`Thông tin đầy đủ: ${expression}`} onClick={event => event.stopPropagation()} onClose={() => setExpanded(false)}><header><h2 lang="en">{expression}</h2><button type="button" className="review-icon-button" title="Đóng" aria-label="Đóng thông tin đầy đủ" onClick={() => dialog.current?.close()}><Icon name="close" size={20} /></button></header>{children}</dialog>}
  </div>
}
