import { useState } from 'react'
import { reportError } from '../../../shared/api/errors'
import type { SessionGuard } from '../../../shared/types/api'
import { Icon } from '../../../shared/ui/Icon'
import { savePracticePhrase } from '../api/notebook-api'

export function SavePracticePhrase({ text, meaningVi, ipa, onSessionExpired }: SessionGuard & {
  text: string; meaningVi?: string; ipa?: string
}) {
  const [cardId, setCardId] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const phrase = text.trim()

  if (!phrase || phrase.length > 200) return null

  async function save() {
    setSaving(true)
    setError('')
    try {
      const card = await savePracticePhrase(phrase, meaningVi, ipa)
      setCardId(card.id)
    } catch (failure) {
      setError(reportError(failure, onSessionExpired))
    } finally {
      setSaving(false)
    }
  }

  return <span>
    {cardId ? <a className="button-link" href={`#/notebook?card=${cardId}`}>Đã lưu · Mở sổ tay</a>
      : <button type="button" disabled={saving} onClick={() => void save()}>
        <Icon name="bookmark" size={20} />{saving ? 'Đang lưu…' : meaningVi ? 'Lưu từ để ôn' : 'Lưu câu để ôn'}
      </button>}
    {error && <span role="alert">{error}</span>}
  </span>
}
