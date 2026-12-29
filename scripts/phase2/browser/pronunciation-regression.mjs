import assert from 'node:assert/strict'
import { withChrome, writeEvidence } from './chrome.mjs'

// Only the detail endpoint knows the previous comparable score, including across pages.
function installFixture() {
  const scores = new Map([[17, 85], [16, 0], [1, 75]])
  const previous = new Map([[17, 0], [16, 75], [1, null]])
  const attempts = Array.from({ length: 17 }, (_, index) => {
    const id = 17 - index
    return {
      id, drillId: scores.has(id) ? 1 : 2, drillMode: 'READ_ALOUD', status: 'SUCCEEDED',
      referenceText: scores.has(id) ? 'Good morning.' : 'Good evening.', locale: 'en-US',
      recognizedText: `Attempt ${id}.`, assessmentVersion: 'v1', errorCode: null,
      overall: scores.get(id) ?? 60, accuracy: null, fluency: null, completeness: null, words: [],
    }
  })
  const practice = {
    id: '1', title: 'Order tea', mode: 'VOICE', status: 'ACTIVE', selectedLevel: 'A2',
    learnerRole: 'Guest', aiRole: 'Server', communicationGoal: 'Order tea', contextDescription: 'At a cafe',
    learnerTurns: 1, maxLearnerTurns: 20, pronunciationAvailable: true, operation: null, hint: null,
    turns: [{ turnNo: 0, status: 'SUCCEEDED' }, { turnNo: 1, status: 'SUCCEEDED' }],
    messages: [
      { id: '1', sender: 'ASSISTANT', content: 'What would you like?' },
      { id: '2', sender: 'LEARNER', content: 'Tea, please.',
        pronunciation: { status: 'SKIPPED', errorCode: 'PRONUNCIATION_QUOTA', overall: null } },
      { id: '3', sender: 'ASSISTANT', content: 'Would you like milk?' },
    ],
  }
  Object.defineProperty(window, 'speechSynthesis', { value: {
    getVoices: () => [{ lang: 'en-US', localService: true }], speak() {}, cancel() {},
  } })
  window.SpeechSynthesisUtterance = class {}
  window.fetch = async input => {
    const url = new URL(input, location.href)
    if (url.origin !== location.origin) throw Error('Unexpected external request')
    switch (url.pathname) {
      case '/api/v1/auth/me': return Response.json({ id: '7', email: 'test@example.invalid', role: 'LEARNER', status: 'ACTIVE' })
      case '/api/v1/auth/csrf': return Response.json({ token: 'fixture', headerName: 'X-CSRF-TOKEN' })
      case '/api/v1/system/features': return Response.json({ learningWorkspaceAvailable: true, pronunciationAvailable: true })
      case '/api/v1/pronunciation/drills': return Response.json({ drills: [], scoringAvailable: true })
      case '/api/v1/pronunciation/attempts': {
        const page = Number(url.searchParams.get('page'))
        return Response.json({ page, hasNext: page === 0, attempts: attempts.slice(page * 15, page * 15 + 15) })
      }
      case '/api/v1/practice-sessions/1': return Response.json(practice)
      case '/api/v1/practice-sessions/2': {
        const limited = structuredClone(practice)
        limited.id = '2'
        limited.messages[1].pronunciation = { status: 'FAILED', errorCode: 'PRONUNCIATION_PROVIDER_QUOTA', overall: null }
        return Response.json(limited)
      }
      case '/api/v1/practice-sessions/2/messages/3/explanation':
      case '/api/v1/practice-sessions/1/messages/3/explanation': return Response.json({ status: 'NOT_STARTED' })
    }
    const match = url.pathname.match(/^\/api\/v1\/pronunciation\/attempts\/(\d+)$/)
    if (match) {
      const id = Number(match[1])
      return Response.json({ ...attempts.find(item => item.id === id), previousOverall: previous.get(id) ?? null })
    }
    return new Response(null, { status: 204 })
  }
}

await withChrome('pronunciation', async chrome => {
  await chrome.run('Page.addScriptToEvaluateOnNewDocument', { source: `(${installFixture})()` })
  await chrome.run('Page.navigate', { url: `${chrome.app}/#/pronunciation` })
  const rows = "document.querySelectorAll('.pronunciation-history-row')"
  const result = "document.querySelector('.pronunciation-result')?.innerText"
  async function select(index, id) {
    await chrome.js(`${rows}[${index}].click()`)
    await chrome.wait(`${result}?.includes('Attempt ${id}.')`, `attempt ${id}`)
    return chrome.js(result)
  }
  await chrome.wait(`${rows}.length === 15`, 'first history page')
  assert.match(await select(0, 17), /\b0 → 85\/100/)
  const zeroScore = await select(1, 16)
  assert.match(zeroScore, /75 → 0\/100/)
  await chrome.js("document.querySelector('.pronunciation-pagination button:last-child').click()")
  await chrome.wait(`${rows}.length === 2`, 'second history page')
  assert.equal(await chrome.js(result), zeroScore)
  assert.doesNotMatch(await select(1, 1), /So sánh với lần trước|→/)

  await chrome.js("location.hash = '/practice/1'")
  await chrome.wait("document.body.innerText.includes('bạn đã hết lượt chấm phát âm trong ngày')", 'personal quota message')
  await chrome.wait("[...document.querySelectorAll('button')].some(b => b.innerText.trim() === 'Bắt đầu nói' && !b.disabled)",
    'VOICE remains available')
  await chrome.js("location.hash = '/practice/2'")
  await chrome.wait("document.body.innerText.includes('hệ thống đã hết lượt chấm phát âm trong ngày')", 'provider quota message')
  assert.equal(await chrome.js("document.body.innerText.includes('bạn đã hết lượt chấm phát âm trong ngày')"), false)
  const evidence = { pass: true, environment: chrome.environment, cases: ['pagination', 'zero', 'no-previous-score', 'voice-quota', 'provider-quota'] }
  await writeEvidence(chrome.directory, 'summary', evidence)
  console.log(JSON.stringify(evidence))
})
