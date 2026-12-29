import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { request } from 'node:http'
import { setTimeout as delay } from 'node:timers/promises'
import { withChrome, writeEvidence } from './chrome.mjs'

// Only the isolated Spring test supplies credentials and its random loopback port, via stdin.
const { port, scenarioId, admin } = JSON.parse(readFileSync(0, 'utf8'))
assert.ok(Number.isInteger(port) && port > 1024 && port <= 65535)
const learner = { email: 'learner-' + randomUUID() + '@example.test', password: randomUUID() }
const key = () => ({ clientRequestId: randomUUID() })

function proxy(route, req, res) {
  if (!route.startsWith('/api/v1/')) return 404
  return new Promise((resolve, reject) => {
    const upstream = request({ hostname: '127.0.0.1', port, path: req.url, method: req.method, headers: req.headers }, reply => {
      res.writeHead(reply.statusCode, reply.headers)
      reply.once('error', reject).pipe(res).once('finish', resolve)
    })
    upstream.once('error', reject)
    req.pipe(upstream)
  })
}

// All API steps use the same Chrome session and CSRF rules as the React UI.
async function browserRequest(path, method, body, expected) {
  const headers = {}
  if (method !== 'GET') {
    const csrf = await (await fetch('/api/v1/auth/csrf')).json()
    headers[csrf.headerName] = csrf.token
    if (body) headers['Content-Type'] = 'application/json'
  }
  const response = await fetch('/api/v1/' + path, { method, headers, body: JSON.stringify(body) })
  if (expected ? response.status !== expected : !response.ok) {
    const error = await response.json().catch(() => ({}))
    throw Error(method + ' ' + path + ' returned ' + response.status + ' ' + (error.code ?? ''))
  }
  if (response.headers.get('content-type')?.includes('audio/')) return (await response.blob()).size
  const text = await response.text()
  return text ? JSON.parse(text) : null
}

await withChrome('journeys', async ({ run, js, wait, directory, app, environment }) => {
  const passed = []
  const pass = code => { passed.push(code); console.log('PASS ' + code) }
  const api = (path, method = 'GET', body, expected) =>
    js('window.testApi(' + [path, method, body, expected].map(value => JSON.stringify(value) ?? 'undefined').join(',') + ')')
  const post = (path, body) => api(path, 'POST', body)
  const go = hash => js('location.hash = ' + JSON.stringify('/' + hash))
  const visible = text => 'document.body.innerText.includes(' + JSON.stringify(text) + ')'
  async function click(label) {
    const button = "[...document.querySelectorAll('button')].find(b => !b.disabled && b.innerText.trim() === " + JSON.stringify(label) + ')'
    await wait('Boolean(' + button + ')', label)
    await js(button + '.click()')
  }
  async function record(start, stop) {
    await click(start)
    await wait(visible(stop), 'recording')
    await delay(1500)
    await click(stop)
  }
  async function form(register) {
    await wait("!!document.querySelector('#" + (register ? 'newPassword' : 'password') + "')", 'account form')
    await js('(' + function submit({ email, password }) {
      const field = document.querySelector('#email')
      field.value = email
      for (const input of field.form.querySelectorAll('input[type=password]')) input.value = password
      field.form.requestSubmit()
    } + ')(' + JSON.stringify(learner) + ')')
    await wait(register ? "location.hash === '#/login'" : "location.hash !== '#/login'", 'account transition')
  }
  async function switchAccount(credentials) {
    await post('auth/logout')
    return post('auth/login', credentials)
  }

  await run('Browser.grantPermissions', { origin: app, permissions: ['audioCapture'] })
  await run('Page.addScriptToEvaluateOnNewDocument', { source: 'window.testApi = ' + browserRequest })
  await run('Page.navigate', { url: app + '/#/register' })
  await form(true)
  await form(false)
  const user = await api('auth/me')
  assert.equal(user.role, 'LEARNER')
  await api('profile/me', 'PUT', { displayName: 'Học viên thử', selectedLevel: 'A2',
    learningGoal: 'Giao tiếp khi đi du lịch', dailyGoalMinutes: 20, topicIds: [] })
  assert.equal((await api('profile/me')).displayName, 'Học viên thử')
  pass('E2E-01')

  const lesson = await api('lessons/101')
  const results = await api('lessons?q=' + encodeURIComponent(lesson.title))
  assert.ok(results.items.some(row => row.id === lesson.id))
  await api('lessons/101/bookmarks/FAVORITE', 'PUT')
  assert.equal((await api('lessons/101')).favorite, true)
  const word = (await api('lessons/101/materials')).items.find(item => item.kind === 'WORD')
  await go('lessons/101')
  await wait(visible(word.expression), 'lesson vocabulary')
  pass('E2E-02')

  const notebook = 'learning/notebook'
  const card = await post(notebook + '/from-language-item/' + word.id)
  const exercises = notebook + '/' + card.id + '/attempts'
  await post(exercises, { mode: 'FLASHCARD', result: 'REMEMBERED', ...key() })
  assert.equal((await api(notebook + '/' + card.id)).status, 'REMEMBERED')
  const queue = await api(notebook + '/spaced')
  assert.equal(queue.items[0].card.id, card.id)
  const review = await post(exercises, {
    mode: 'SPACED_REVIEW', rating: 'GOOD', scheduleVersion: queue.items[0].scheduleVersion, ...key(),
  })
  assert.ok(review.nextReviewAt && review.intervalDays > 0)
  const after = await api(notebook + '/spaced')
  assert.equal(after.items.length, 0)
  assert.equal(Date.parse(after.nextDueAt), Date.parse(review.nextReviewAt))
  pass('E2E-03')

  const startDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())
  const { plan } = await post('learning/plans', { settings: { goal: 'Luyện nghe', focusSkill: 'LISTENING', days: 1, startDate } })
  const planPath = 'learning/plans/' + plan.id
  const detail = await post(planPath + '/items', { source: { type: 'LESSON', id: lesson.id },
    dueDate: startDate, position: 1, version: plan.version })
  const publish = 'admin/listening-exercises/201/publish'
  await api(publish, 'POST', undefined, 403)
  const editor = await switchAccount(admin)
  assert.equal((await post(publish)).status, 'ACTIVE')
  await switchAccount(learner)
  const attempt = await post('listening/exercises/201/attempts', key())
  const path = 'listening/attempts/' + attempt.id
  assert.ok(!(await api(path)).result)
  assert.ok(await api(path + '/audio') > 0)
  const answers = { q1: 'B', q2: ' Hue. ', q3: 'Incorrect' }
  const saved = await api(path + '/draft', 'PUT', { answers, draftVersion: 0 })
  assert.deepEqual((await api(path)).answers, answers)
  await post(path + '/submit', { answers, draftVersion: saved.draftVersion })
  assert.equal((await api(path)).result.score, 2)
  await go(path)
  await wait("document.querySelector('.listening-score strong')?.textContent === '2/3'", 'listening result')
  pass('E2E-04')

  await go('today')
  await wait("!!document.querySelector('.plan-item')", 'scheduled lesson')
  await js('document.querySelector(' + JSON.stringify('[aria-label="Hoàn thành: ' + detail.items[0].title + '"]') + ').click()')
  await wait("document.querySelector('.plan-completion progress')?.value === 1", 'plan progress')
  assert.equal((await api(planPath)).items[0].status, 'COMPLETED')
  const progress = await api('learning/progress')
  assert.equal(progress.tasks, 1)
  assert.equal(progress.lessons, 1)
  assert.equal(progress.points, 10)
  pass('E2E-08')

  const drill = (await api('pronunciation/drills')).drills.find(row => row.mode === 'READ_ALOUD')
  const practiceRoute = 'pronunciation?lesson=' + drill.lessonId + '&drill=' + drill.id
  async function sendRecording() {
    await go(practiceRoute)
    await record('Bắt đầu thu', 'Dừng thu')
    await click('Gửi chấm')
  }
  await sendRecording()
  await wait("document.querySelector('.pronunciation-result')?.innerText.includes('83')", 'score in UI', 20000)
  const history = await api('pronunciation/attempts')
  assert.equal(history.attempts[0].overall, 83)
  assert.equal(history.attempts[0].drillId, drill.id)
  pass('E2E-05')

  const start = mode => post('practice-sessions', { mode, scenarioId, level: 'A2', ...key() })
  async function finish(session) {
    await post(session + '/finish')
    await post(session + '/feedback')
    const feedback = await api(session + '/feedback')
    assert.equal(feedback.status, 'SUCCEEDED')
    assert.equal(feedback.result.summary, 'Bạn đã gọi món rõ ràng.')
  }
  const text = await start('TEXT')
  const textPath = 'practice-sessions/' + text.id
  const messageId = text.messages[0].id
  const hint = await post(textPath + '/hints', { messageId, ...key() })
  assert.ok(hint.hint)
  const explanation = await post(textPath + '/messages/' + messageId + '/explanation', {
    ...key(), retry: false, acknowledgeUnknown: false,
  })
  assert.ok(explanation.meaningVi && explanation.simpleEnglish)
  const answer = await post(textPath + '/turns', { content: 'A bowl of soup, please.', ...key() })
  assert.equal(answer.learnerTurns, 1)
  const sent = answer.messages.find(row => row.sender === 'LEARNER')
  const coachPath = textPath + '/messages/' + sent.id + '/coach'
  const coach = await post(coachPath)
  assert.equal(coach.messageId, sent.id)
  assert.deepEqual(await post(coachPath), coach)
  await finish(textPath)
  pass('E2E-06')

  const voice = await start('VOICE')
  const voicePath = 'practice-sessions/' + voice.id
  await go('practice/' + voice.id)
  await record('Bắt đầu nói', 'Dừng nói')
  await wait(visible('A bowl of soup.'), 'transcribed VOICE turn', 20000)
  const score = await wait("testApi('" + voicePath + "', 'GET').then(session => session.messages.find(" +
    "row => row.sender === 'LEARNER' && row.pronunciation?.status === 'SUCCEEDED'))", 'VOICE scoring', 20000)
  assert.equal(score.content, 'A bowl of soup.')
  assert.equal(score.pronunciation.overall, 83)
  await go('notebook')
  await finish(voicePath)
  pass('E2E-07')

  // The same user has now used the two daily slots in the test profile.
  await sendRecording()
  await wait(visible('đã dùng hết lượt chấm phát âm hôm nay'), 'quota reached')
  assert.equal((await api('pronunciation/attempts')).attempts.length, 1)
  const conditions = { latency: 0, downloadThroughput: -1, uploadThroughput: -1 }
  await run('Network.emulateNetworkConditions', { ...conditions, offline: true })
  try {
    await go('today')
    await wait("document.querySelector('.learning-plans [role=alert]')?.innerText.includes('Tải lại')", 'offline alert')
  } finally {
    await run('Network.emulateNetworkConditions', { ...conditions, offline: false })
  }
  await click('Tải lại')
  await wait("!!document.querySelector('.plan-item')", 'network recovered')
  await run('Network.clearBrowserCookies')
  await go('lessons/101')
  await wait("location.hash === '#/login'", 'session expiry')
  await form(false)
  await wait("location.hash === '#/lessons/101' && " + visible(word.expression), 'restored session')
  assert.equal((await api('auth/me')).id, user.id)
  pass('E2E-12')

  const tickets = 'support/tickets'
  const ticket = await post(tickets, { kind: 'TECHNICAL', title: 'Lỗi phát âm thanh', body: 'Nhờ kiểm tra bài nghe.', ...key() })
  const thread = tickets + '/' + ticket.id
  await switchAccount(admin)
  await api(textPath, 'GET', undefined, 404)
  await api('admin/' + thread + '/assignment', 'PATCH', {})
  const response = 'Đã kiểm tra bài nghe.'
  await post('admin/' + thread + '/messages', { body: response, ...key() })
  const access = 'admin/users/' + user.id + '/access'
  for (const status of ['LOCKED', 'ACTIVE']) {
    assert.equal((await api(access, 'PATCH', { status })).status, status)
  }
  const topic = await post('admin/topics', { code: 'TRAVEL_DEMO', name: 'Kỳ nghỉ', active: true, sortOrder: 99 })
  assert.equal(topic.code, 'TRAVEL_DEMO')
  const draft = { title: 'Học liệu mới', body: 'Đã có bài nghe mới.', audienceRole: 'LEARNER' }
  const notice = await post('admin/announcements', { draft, ...key() })
  await post('admin/announcements/' + notice.id + '/publish', { version: notice.version })
  assert.notEqual(editor.id, user.id)
  await switchAccount(learner)
  const messages = await api(thread + '/messages')
  assert.ok(messages.items.some(row => row.authorRole === 'ADMIN' && row.body === response))
  await go('support?ticket=' + ticket.id)
  await wait(visible(response), 'admin reply on learner screen')
  pass('E2E-09')
  assert.ok((await api('learning/progress/notifications')).some(row => row.title === draft.title))
  await api('admin/users', 'GET', undefined, 403)
  pass('E2E-10')

  assert.equal((await api('learning/history')).total, 2)
  await api('learning/history/' + text.id, 'DELETE')
  assert.deepEqual((await api('learning/history')).items.map(row => row.id), [voice.id])
  await go('data')
  await click('Xóa dữ liệu luyện tập')
  await click('Xác nhận xóa dữ liệu luyện tập')
  await wait(visible('Đã xóa dữ liệu luyện tập.'), 'data deletion')
  assert.equal((await api('learning/history')).total, 0)
  assert.equal((await api(notebook)).total, 0)
  assert.equal((await api('listening/attempts')).total, 0)
  assert.equal((await api('pronunciation/attempts')).attempts.length, 0)
  assert.equal((await api('learning/plans')).length, 0)
  assert.equal((await api('learning/progress')).tasks, 0)
  assert.equal((await api('profile/me')).displayName, 'Học viên thử')
  pass('E2E-11')

  assert.equal(new Set(passed).size, 12)
  await writeEvidence(directory, 'summary', { pass: true, environment, cases: passed.sort() })
}, proxy)
