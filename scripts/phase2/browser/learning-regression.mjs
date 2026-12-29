import assert from 'node:assert/strict'
import { withChrome, writeEvidence } from './chrome.mjs'

function installFixture() {
  // Use a fixed clock. UTC is still the previous date at this instant.
  const OriginalDate = Date
  window.Date = class extends OriginalDate {
    constructor(...args) { super(...(args.length ? args : ['2026-12-26T17:10:00Z'])) }
  }
  const plan = { id: '1', version: 3, status: 'ACTIVE', goal: 'Hỏi đường bằng tiếng Anh',
    timeZone: 'Asia/Ho_Chi_Minh', startDate: '2026-12-25', endDate: '2026-12-31', focusSkill: null }
  const items = [
    ['1', '26', 'Overdue', '11', null], ['2', '27', 'Today', null, '12'],
    ['3', '28', 'Future', '13', null], ['4', '29', 'Future flashcard', null, '14'],
  ].map(([id, day, title, lessonId, reviewItemId]) => ({
    id, title, dueDate: '2026-12-' + day, status: 'PLANNED', available: true, position: 1, lessonId, reviewItemId,
  }))
  window.calls = { suggestions: 0, finishes: [] }
  window.fetch = async (input, options = {}) => {
    const url = new URL(input, location.href)
    if (url.origin !== location.origin) throw Error('Unexpected external request')
    switch (url.pathname) {
      case '/api/v1/auth/me': return Response.json({ id: '7', email: 'plan@example.invalid', role: 'LEARNER', status: 'ACTIVE' })
      case '/api/v1/auth/csrf': return Response.json({ token: 'fixture', headerName: 'X-CSRF-TOKEN' })
      case '/api/v1/system/features': return Response.json({ learningWorkspaceAvailable: true, lessonCatalogAvailable: true, lessonMaterialsAvailable: true })
      case '/api/v1/learning/plans': return Response.json([plan])
      case '/api/v1/learning/plans/1': return Response.json({ plan, items })
      case '/api/v1/learning/plans/1/items/2/finish':
        calls.finishes.push([options.method, JSON.parse(options.body)])
        items[1].status = 'COMPLETED'
        plan.version++
        return Response.json({ plan, items })
      case '/api/v1/learning/recommendations':
        calls.suggestions++
        return Response.json([
          ...items.map(item => ({ type: item.lessonId ? 'LESSON' : 'REVIEW_ITEM',
            id: item.lessonId ?? item.reviewItemId, title: item.title, reason: 'Ôn thêm' })),
          { type: 'LESSON', id: '14', title: 'Different source with same ID', reason: 'Bài học cùng cấp độ' },
        ])
    }
    return new Response(null, { status: 204 })
  }
}

await withChrome('learning', async chrome => {
  await chrome.run('Page.addScriptToEvaluateOnNewDocument', { source: `(${installFixture})()` })
  await chrome.run('Page.navigate', { url: chrome.app + '/#/today' })
  const titles = `[...document.querySelectorAll('.plan-suggestions-panel li strong')].map(node => node.textContent)`
  await chrome.wait(`${titles}.length > 0 && document.querySelector('.plan-item') !== null`, 'today and suggestions')
  assert.deepEqual(await chrome.js(titles), ['Different source with same ID'])
  assert.deepEqual(await chrome.js(`[...document.querySelectorAll('.plan-item a')].map(a => a.hash)`),
    ['#/notebook?card=12', '#/lessons/11'])
  assert.equal(await chrome.js("document.querySelector('.plan-completion progress').max"), 1)
  const widths = [320, 360, 768, 1440]
  for (const width of widths) {
    await chrome.run('Emulation.setDeviceMetricsOverride', { width, height: 800, deviceScaleFactor: 1, mobile: width < 768 })
    const sizes = await chrome.js(`[...document.querySelectorAll('.plan-icon-action')].map(b => [b.offsetWidth, b.offsetHeight])`)
    assert.equal(sizes.length, 7)
    assert.ok(sizes.every(([w, h]) => w >= 44 && h >= 44), 'button size at ' + width)
    assert.equal(await chrome.js('document.documentElement.scrollWidth <= innerWidth'), true, 'overflow at ' + width)
  }
  await chrome.js(`document.querySelector('[aria-label="Hoàn thành: Today"]').click()`)
  await chrome.wait(`calls.suggestions === 2 && ${titles}.length > 0 && document.querySelector('.plan-completion progress').value === 1`, 'updated progress and recommendations')
  assert.deepEqual(await chrome.js('calls.finishes'), [['POST', { result: 'COMPLETED', version: 3 }]])
  assert.deepEqual(await chrome.js(titles), ['Today', 'Different source with same ID'])
  await chrome.js("document.querySelector('.plan-navigation button:last-child').click()")
  await chrome.wait("document.querySelectorAll('.plan-item').length === 4", 'full plan')
  assert.equal(await chrome.js("document.querySelector('.plan-completion progress').max"), 4)
  const result = { pass: true, environment: chrome.environment, widths, cases: ['scheduled-sources', 'daily-progress', 'controls', 'finish-and-refresh'] }
  await writeEvidence(chrome.directory, 'summary', result)
  console.log(JSON.stringify(result))
})
