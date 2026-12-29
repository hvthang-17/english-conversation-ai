import assert from 'node:assert/strict'
import { parseArgs } from 'node:util'
import { until, withChrome, writeEvidence } from './chrome.mjs'

const newReply = 'Here is your tea. Would you like anything else?'
const explanation = 'The server asks what you want to order.'
const mutationReply = 'Certainly. I will bring another cup.'
const { values } = parseArgs({ options: { baseline: { type: 'boolean' }, case: { type: 'string' } } })

// Executed before the application's first script in each fresh document.
function installFixture(scenario, newReply, explanation, mutationReply) {
  const fixture = window.fixture = {
    coachPosts: 0, deletes: 0, micStarts: 0, activeTracks: 0, peakTracks: 0, tracksStopped: 0, turnKeys: [],
    explanationPosts: 0, explanationErrors: 0, explanationReadsAfterPost: 0,
    statusReads: 0, pendingStatusReads: 0, peakStatusReads: 0,
  }
  const sessionPath = '/api/v1/practice-sessions/1'
  const session = {
    id: '1', status: 'ACTIVE', mode: scenario === 'lost-turn' ? 'TEXT' : 'VOICE', title: 'Practice fixture', selectedLevel: 'A2',
    learnerRole: 'Guest', aiRole: 'Server', communicationGoal: 'Order tea',
    contextDescription: 'At a cafe', learnerTurns: 1, maxLearnerTurns: 20, pronunciationAvailable: false,
    messages: [
      { id: '1', sender: 'ASSISTANT', content: 'What would you like?' },
      { id: '2', sender: 'LEARNER', content: 'I would like tea.',
        pronunciation: scenario === 'polling-order' ? { status: 'PENDING' } : null },
      { id: '3', sender: 'ASSISTANT', content: 'Would you like milk?' },
    ],
    turns: [{ clientRequestId: 'opening', requestId: '1', turnNo: 0, status: 'SUCCEEDED' }],
    operation: null, hint: null,
  }
  // Keep the mock server's accepted turn across a full browser reload.
  const savedTurn = scenario === 'lost-turn' && sessionStorage.getItem('fixture-saved-turn')
  if (savedTurn) Object.assign(session, JSON.parse(savedTurn))
  if (scenario === 'coach-vocabulary') {
    session.learnerTurns = 2
    session.messages.push({ id: '4', sender: 'LEARNER', content: 'Yes, please.' },
      { id: '5', sender: 'ASSISTANT', content: 'Here you are.' })
  }
  const json = (value, status = 200) => new Response(JSON.stringify(value), {
    status, headers: { 'Content-Type': 'application/json' },
  })
  const explanationStatus = (status, simpleEnglish = null) =>
    json({ status, simpleEnglish, meaningVi: null, retryable: false, errorCode: null, retryNotBefore: null })
  let acceptedMessage
  function latestSnapshot() {
    const messages = [...session.messages, { id: '4', sender: 'ASSISTANT', content: newReply }]
    if (acceptedMessage) messages.push(acceptedMessage, { id: '6', sender: 'ASSISTANT', content: mutationReply })
    return { ...session, messages, learnerTurns: acceptedMessage ? 2 : 1 }
  }

  function holdOlderSnapshot(signal) {
    return new Promise((resolve, reject) => {
      const abort = () => reject(new DOMException('Fixture request aborted', 'AbortError'))
      if (signal?.aborted) return abort()
      signal?.addEventListener('abort', abort, { once: true })
      fixture.releaseOlderSnapshot = () => {
        signal?.removeEventListener('abort', abort)
        resolve(json(session))
      }
    })
  }

  window.fetch = async (input, options = {}) => {
    const url = new URL(input, location.href)
    if (url.origin !== location.origin) throw Error('The fixture allows only same-origin requests.')
    const route = url.pathname
    if (route === '/api/v1/system/features') {
      if (scenario === 'unknown-scope') return json({}, 503)
      return json({ learningWorkspaceAvailable: true, lessonCatalogAvailable: true,
        lessonMaterialsAvailable: true, listeningAvailable: true, pronunciationAvailable: true })
    }
    if (route.endsWith('/coach-practice')) {
      fixture.coachPosts++
      return json({ overall: 80, words: [] })
    }
    if (route.endsWith('/audio') && options.method === 'POST') {
      fixture.uploadKey = options.body.get('clientRequestId')
      throw new TypeError('Fixture lost response')
    }
    if (route.endsWith('/audio/by-request') && options.method === 'DELETE')
      fixture.cancelKey = url.searchParams.get('clientRequestId')
    if (route.endsWith('/learning/data') && options.method === 'DELETE') fixture.deletes++
    if (route === '/api/v1/auth/me') return json({ id: '7', email: 'fixture@example.invalid', role: 'LEARNER', status: 'ACTIVE' })
    if (route === '/api/v1/auth/csrf') return json({ token: 'fixture', headerName: 'X-CSRF-TOKEN' })
    if (route === sessionPath) {
      fixture.statusReads++
      fixture.pendingStatusReads++
      fixture.peakStatusReads = Math.max(fixture.peakStatusReads, fixture.pendingStatusReads)
      try {
        if (scenario !== 'polling-order' || fixture.statusReads === 1) return json(session)
        if (fixture.statusReads === 2 || fixture.holdNextStatus) {
          fixture.holdNextStatus = false
          return await holdOlderSnapshot(options.signal)
        }
        return json(latestSnapshot())
      } finally {
        fixture.pendingStatusReads--
      }
    }
    if (route === '/api/v1/practice-sessions/2') {
      return json({ ...session, id: '2', title: 'Second practice fixture', messages: session.messages.slice(0, 1) })
    }
    if (route === `${sessionPath}/turns` && options.method === 'POST') {
      if (scenario === 'lost-turn') {
        const { clientRequestId, content } = JSON.parse(options.body)
        fixture.turnKeys.push(clientRequestId)
        if (fixture.turnKeys.length === 1) {
          session.turns.push({ clientRequestId, turnNo: 2, status: 'SUCCEEDED' })
          session.messages.push({ id: '4', sender: 'LEARNER', content },
            { id: '5', sender: 'ASSISTANT', content: mutationReply })
          session.learnerTurns++
          sessionStorage.setItem('fixture-saved-turn', JSON.stringify(session))
          throw new TypeError('Fixture lost turn response')
        }
        if (fixture.turnKeys[0] !== clientRequestId) return json({}, 409)
        return json(session)
      }
      acceptedMessage = { id: '5', sender: 'LEARNER', content: JSON.parse(options.body).content }
      return json(latestSnapshot())
    }
    if (/\/messages\/\d+\/explanation$/.test(route)) {
      if (!['explanation-503', 'explanation-timeout'].includes(scenario)) return explanationStatus('NOT_STARTED')
      if (options.method === 'POST') {
        fixture.explanationPosts++
        return explanationStatus('RUNNING')
      }
      if (fixture.explanationPosts === 0) return explanationStatus('NOT_STARTED')
      fixture.explanationReadsAfterPost++
      if (fixture.explanationReadsAfterPost === 1) {
        if (scenario === 'explanation-timeout') {
          return new Promise((_, reject) => options.signal.addEventListener('abort', () => {
            fixture.abortReason = options.signal.reason.name
            reject(options.signal.reason)
          }, { once: true }))
        }
        fixture.explanationErrors++
        return json({ code: 'FIXTURE_UNAVAILABLE' }, 503)
      }
      return explanationStatus('SUCCEEDED', explanation)
    }
    if (scenario === 'coach-vocabulary' && options.method === 'POST') {
      const message = session.messages.find(line => route === `${sessionPath}/messages/${line.id}/coach`)
      if (message) return json({
        messageId: message.id, answeredQuestion: true, grammarOk: true, correctedSentence: message.content,
        vocabularySuggestions: [message.id === '2'
          ? { expression: 'a pot of tea', meaningVi: 'một ấm trà', ipa: '' }
          : { expression: 'a splash of milk', meaningVi: 'một chút sữa', ipa: '' }],
      })
      if (route === '/api/v1/learning/notebook/phrases') {
        const { expression } = JSON.parse(options.body)
        return json({ id: { 'a pot of tea': '101', 'a splash of milk': '102' }[expression] })
      }
    }
    if (route === `${sessionPath}/messages/2/coach` && options.method === 'POST') {
      if (scenario === 'coach-retry') {
        fixture.coachCalls ??= []
        fixture.coachCalls.push(url.searchParams.get('retry'))
        if (fixture.coachCalls.length === 1) {
          const response = json({ code: 'COACH_PROVIDER_503', message: 'Gemini tạm thời không khả dụng (503).' }, 503)
          response.headers.set('Retry-After', '2')
          return response
        }
        return json({ code: 'COACH_PROVIDER_500', message: 'Gemini gặp lỗi nội bộ (500). Đã hết lượt phân tích cho câu này.' }, 502)
      }
      return json({ messageId: '2', answeredQuestion: true, relevanceFeedbackVi: 'Đúng trọng tâm.',
        grammarOk: true, grammarFeedbackVi: 'Ngữ pháp phù hợp.', correctedSentence: 'I would like tea.',
        vocabularyLevel: 'A2', levelMatchVi: 'Phù hợp.', vocabularyTipVi: 'Dùng would like.' })
    }
    return new Response(null, { status: 204 })
  }

  Object.defineProperty(window, 'speechSynthesis', { value: {
    getVoices: () => [{ lang: 'en-US', localService: true }], speak() {}, cancel() {},
  } })
  window.SpeechSynthesisUtterance = class {
    constructor(text) { this.text = text }
  }
  Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: async () => {
    fixture.micStarts++
    if (fixture.holdPermission) {
      await new Promise(resolve => { fixture.grantPermission = resolve })
    }
    fixture.activeTracks++
    fixture.peakTracks = Math.max(fixture.peakTracks, fixture.activeTracks)
    let active = true
    return { getTracks: () => [{ stop() {
      if (!active) return
      active = false
      fixture.tracksStopped++
      fixture.activeTracks--
    } }] }
  } })
  window.OfflineAudioContext = class {
    async decodeAudioData() {
      return { length: 16000, numberOfChannels: 1, getChannelData: () => new Float32Array(16000).fill(0.1) }
    }
  }
  window.MediaRecorder = class {
    static isTypeSupported() { return true }
    mimeType = 'audio/webm'
    state = 'inactive'
    start() { this.state = 'recording' }
    stop() {
      this.state = 'inactive'
      this.ondataavailable?.({ data: new Blob(['fixture']) })
      queueMicrotask(() => this.onstop?.())
    }
  }
}

// Only historical builds used these labels. Current tests must match the actual controls.
const legacy = { 'Bắt đầu nói': 'Ghi câu trả lời', 'Dừng nói': 'Dừng ghi âm' }
const button = label => `[...document.querySelectorAll('button')].find(button =>
  ${JSON.stringify(values.baseline && legacy[label] ? [label, legacy[label]] : [label])}.includes(button.getAttribute('aria-label') ?? button.innerText.trim()))`
const hasReadyButton = label => `Boolean(${button(label)} && !${button(label)}.disabled)`
const hasText = text => `Boolean(document.body?.innerText.includes(${JSON.stringify(text)}))`
const transcriptHasNewReply = `Boolean(document.querySelector('.practice-transcript')?.textContent.includes(${JSON.stringify(newReply)}))`
const settle = chrome => chrome.js('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))')

async function click(chrome, label) {
  await chrome.wait(hasReadyButton(label), `enabled button ${label}`)
  await chrome.js(`${button(label)}.click()`)
}

async function explanation503(chrome) {
  await click(chrome, 'Giải thích câu này')
  await chrome.wait('window.fixture.explanationErrors === 1', 'injected explanation GET 503')
  await settle(chrome)
  const controls = () => chrome.js(`({
    recordingEnabled: ${hasReadyButton('Bắt đầu nói')},
    finishEnabled: ${hasReadyButton('Kết thúc buổi')},
  })`)
  const after503 = await controls()
  const recoveredAutomatically = Boolean(await until(() => chrome.js(hasText(explanation)), 5_000))
  const afterRecoveryWindow = await controls()
  const readsBeforeManualReload = await chrome.js('window.fixture.explanationReadsAfterPost')
  let recoveredManually = false
  if (!recoveredAutomatically && await chrome.js(hasReadyButton('Tải lại trạng thái giải thích'))) {
    await click(chrome, 'Tải lại trạng thái giải thích')
    await chrome.wait(hasText(explanation), 'saved explanation after manual reload')
    const afterReload = await controls()
    recoveredManually = afterReload.recordingEnabled && afterReload.finishEnabled
  }
  assert.equal(await chrome.js('window.fixture.explanationPosts'), 1, 'Recovery must use status reads')
  return {
    pass: after503.recordingEnabled && after503.finishEnabled && recoveredAutomatically &&
      afterRecoveryWindow.recordingEnabled && afterRecoveryWindow.finishEnabled &&
      readsBeforeManualReload === 2 && !await chrome.js(hasText('Chưa tải được trạng thái giải thích.')),
    reproduced: !afterRecoveryWindow.recordingEnabled && !afterRecoveryWindow.finishEnabled &&
      readsBeforeManualReload === 1 && recoveredManually,
    after503, afterRecoveryWindow, recoveredAutomatically, recoveredManually, readsBeforeManualReload,
  }
}

async function pollingOrder(chrome) {
  await chrome.wait(`typeof window.fixture.releaseOlderSnapshot === 'function'`, 'held older status GET')
  const newerReplyWhileOlderHeld = Boolean(await until(() => chrome.js(transcriptHasNewReply), 2_500))
  await chrome.js('window.fixture.releaseOlderSnapshot()')
  if (!newerReplyWhileOlderHeld) await chrome.wait(transcriptHasNewReply, 'new reply after releasing older GET')
  await settle(chrome)
  const olderResponseRemovedReply = newerReplyWhileOlderHeld && !await chrome.js(transcriptHasNewReply)
  const peakConcurrentStatusGets = await chrome.js('window.fixture.peakStatusReads')
  const result = {
    pass: await chrome.js(transcriptHasNewReply) && peakConcurrentStatusGets === 1 && !olderResponseRemovedReply,
    reproduced: olderResponseRemovedReply && peakConcurrentStatusGets >= 2,
    peakConcurrentStatusGets, newerReplyWhileOlderHeld, olderResponseRemovedReply,
  }
  if (result.pass) {
    await chrome.js('window.fixture.holdNextStatus = true')
    await chrome.wait('window.fixture.pendingStatusReads === 1', 'held GET before sending')
    await click(chrome, 'Nhập câu trả lời bằng bàn phím')
    await chrome.js(`(() => {
      const input = document.querySelector('#practice-message');
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(input, 'Another cup, please.');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    })()`)
    await click(chrome, 'Gửi tin nhắn')
    await chrome.wait(`${hasText(mutationReply)} && window.fixture.pendingStatusReads === 0`, 'send cancels held GET and renders mutation reply')
    await chrome.js('window.fixture.holdNextStatus = true')
    await chrome.wait('window.fixture.pendingStatusReads === 1', 'next held status GET')
    await click(chrome, 'Tải lại trạng thái')
    await chrome.wait(`window.fixture.pendingStatusReads === 0 && ${transcriptHasNewReply}`, 'reload cancels held status GET')
    await chrome.js('window.fixture.holdNextStatus = true')
    await chrome.wait('window.fixture.pendingStatusReads === 1', 'held status GET before switching practice')
    await chrome.js('location.hash = "/practice/2"')
    await chrome.wait(`${hasText('Second practice fixture')} && window.fixture.pendingStatusReads === 0`, 'switch cancels held status GET')
    assert.equal(await chrome.js(transcriptHasNewReply), false)
    assert.equal(await chrome.js('window.fixture.peakStatusReads'), 1)
    result.sendReloadAndSwitchCancelledStaleReads = true
  }
  return result
}

async function microphoneOwnership(chrome) {
  await click(chrome, 'Phân tích câu này')
  await chrome.wait(`Boolean(${button('Bấm đọc lại')})`, 'Coach recorder')
  await click(chrome, 'Bắt đầu nói')
  await chrome.wait('window.fixture.activeTracks === 1', 'first microphone track')
  await chrome.wait(hasReadyButton('Dừng nói'), 'VOICE recorder running')
  if (await chrome.js(hasReadyButton('Bấm đọc lại'))) await click(chrome, 'Bấm đọc lại')
  await settle(chrome)
  const { micStarts, peakTracks, tracksStopped } = await chrome.js(`(() => {
    const { micStarts, peakTracks, tracksStopped } = window.fixture
    return { micStarts, peakTracks, tracksStopped }
  })()`)
  const bothStopButtonsVisible = await chrome.js(`Boolean(${button('Dừng nói')} && ${button('Dừng thu')})`)
  const result = {
    pass: micStarts === 1 && peakTracks === 1 && !bothStopButtonsVisible,
    reproduced: micStarts === 2 && peakTracks === 2 && tracksStopped === 0 && bothStopButtonsVisible,
    micStarts, peakTracks, tracksStopped, bothStopButtonsVisible,
  }
  if (result.pass) {
    await click(chrome, 'Hủy ghi âm')
    await chrome.wait('window.fixture.activeTracks === 0 && window.fixture.tracksStopped === 1', 'VOICE released its track')
    await chrome.js('window.fixture.holdPermission = true')
    await click(chrome, 'Bấm đọc lại')
    await chrome.wait('typeof window.fixture.grantPermission === "function"', 'Coach permission is pending')
    await chrome.wait(`${button('Bắt đầu nói')}?.disabled`, 'VOICE is blocked while Coach waits for permission')
    await chrome.js(`${button('Bắt đầu nói')}.click()`)
    assert.equal(await chrome.js('window.fixture.micStarts'), 2)
    await chrome.js('window.fixture.grantPermission()')
    await click(chrome, 'Dừng thu')
    await chrome.wait(`window.fixture.activeTracks === 0 && ${hasReadyButton('Bắt đầu nói')}`, 'Coach released the microphone')
    assert.equal(await chrome.js('window.fixture.peakTracks'), 1)
    await chrome.wait(hasReadyButton('Gửi chấm'), 'manual confirmation')
    assert.equal(await chrome.js('window.fixture.coachPosts'), 0)
    await click(chrome, 'Hủy bản đọc')
    await chrome.js(`window.fixture.holdPermission = false
      const originalTimeout = window.setTimeout
      window.setTimeout = (fn, ms, ...args) => originalTimeout(fn, ms === 30000 ? 50 : ms, ...args)`)
    await click(chrome, 'Bấm đọc lại')
    await chrome.wait(hasReadyButton('Gửi chấm'), 'automatic stop')
    assert.equal(await chrome.js('window.fixture.coachPosts'), 0)
    await click(chrome, 'Gửi chấm')
    await chrome.wait('window.fixture.coachPosts === 1', 'explicit upload')
    assert.equal(await chrome.js('window.fixture.tracksStopped'), 3)
    assert.equal(await chrome.js('window.fixture.activeTracks'), 0)
    result.reverseOrderAndPermissionPassed = true
  }
  return result
}

async function coachVocabulary(chrome) {
  const savedLink = `document.querySelector('#practice-coach a[href^="#/notebook?card="]')?.hash`
  await click(chrome, 'Phân tích câu này')
  await chrome.wait(hasText('a splash of milk'), 'second turn suggestion')
  await click(chrome, 'Xem góp ý')
  await click(chrome, 'Phân tích câu này')
  await chrome.wait(hasText('a pot of tea'), 'first turn suggestion')
  await click(chrome, 'Lưu từ để ôn')
  await chrome.wait(`${savedLink} === '#/notebook?card=101'`, 'first saved card')
  await click(chrome, 'Xem góp ý')
  await chrome.wait(hasText('a splash of milk'), 'cached second turn suggestion')
  const reproduced = await chrome.js(`${savedLink} === '#/notebook?card=101'`)
  if (reproduced) return { pass: false, reproduced }
  await click(chrome, 'Lưu từ để ôn')
  await chrome.wait(`${savedLink} === '#/notebook?card=102'`, 'second saved card')
  return { pass: true, reproduced }
}

async function coachRetry(chrome) {
  await click(chrome, 'Phân tích câu này')
  await chrome.wait(hasText('không khả dụng (503)'), 'specific provider error')
  assert.equal(await chrome.js("document.querySelector('.coach-error button')?.disabled"), true)
  await chrome.wait(hasReadyButton('Thử phân tích lại'), 'cooldown ended')
  assert.deepEqual(await chrome.js('window.fixture.coachCalls'), [null])
  await chrome.js("document.querySelector('.coach-error button').focus()")
  for (const type of ['keyDown', 'keyUp']) {
    await chrome.run('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter',
      windowsVirtualKeyCode: 13, text: type === 'keyDown' ? '\r' : '' })
  }
  await chrome.wait(hasText('Đã hết lượt phân tích'), 'retry exhausted')
  assert.deepEqual(await chrome.js('window.fixture.coachCalls'), [null, 'true'])
  assert.equal(await chrome.js("document.querySelector('.coach-error button') === null"), true)
  return { pass: true, reproduced: false }
}

async function lostUpload(chrome) {
  await click(chrome, 'Bắt đầu nói')
  await click(chrome, 'Dừng nói')
  await click(chrome, 'Bỏ bản ghi')
  await chrome.wait('Boolean(window.fixture.uploadKey && window.fixture.cancelKey === window.fixture.uploadKey)', 'matching cancellation')
  await chrome.wait(hasReadyButton('Bắt đầu nói'), 'ready after discard')
  return { pass: true }
}

async function deletionScope(chrome) {
  await chrome.run('Emulation.setDeviceMetricsOverride', { width: 360, height: 760, deviceScaleFactor: 1, mobile: true })
  await chrome.js("location.hash = '/data'")
  await click(chrome, 'Xóa dữ liệu luyện tập')
  await chrome.wait(hasText('huy hiệu và thông báo kết quả'), 'full deletion scope')
  await chrome.wait(`document.activeElement === ${button('Hủy')}`, 'safe cancel focus')
  await chrome.run('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', text: '\r', windowsVirtualKeyCode: 13 })
  await chrome.run('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
  await chrome.wait(hasReadyButton('Xóa dữ liệu luyện tập'), 'cancelled by keyboard')
  assert.equal(await chrome.js('window.fixture.deletes'), 0)
  await click(chrome, 'Xóa dữ liệu luyện tập')
  await click(chrome, 'Xác nhận xóa dữ liệu luyện tập')
  await chrome.wait(hasText('Đã xóa dữ liệu luyện tập.'), 'fixture deletion complete')
  assert.equal(await chrome.js('window.fixture.deletes'), 1)
  await chrome.run('Emulation.clearDeviceMetricsOverride')
  return { pass: true }
}

async function unknownScope(chrome) {
  await chrome.wait(hasText('Chưa xác định được phạm vi xóa'), 'missing scope warning')
  assert.equal(await chrome.js(`${button('Xóa dữ liệu luyện tập')}.disabled`), true)
  return { pass: true }
}

async function latePermission(chrome) {
  await chrome.js('fixture.holdPermission = true')
  await click(chrome, 'Bắt đầu nói')
  await chrome.wait('typeof fixture.grantPermission === "function"', 'permission prompt')
  await chrome.js("location.hash = '/practice/2'")
  await chrome.wait(hasText('Second practice fixture'), 'new conversation')
  await chrome.js('fixture.grantPermission()')
  await chrome.wait('fixture.tracksStopped === 1 && fixture.activeTracks === 0', 'late stream released')
  assert.equal(await chrome.js('Boolean(fixture.uploadKey)'), false)
  await chrome.wait(hasReadyButton('Bắt đầu nói'), 'new conversation can record')
  return { pass: true }
}

async function explanationTimeout(chrome) {
  await click(chrome, 'Giải thích câu này')
  await chrome.wait("fixture.abortReason === 'TimeoutError'", 'status GET deadline', 12_000)
  await chrome.wait(hasText('Chưa tải được trạng thái giải thích.'), 'temporary status error')
  assert.equal(await chrome.js(hasReadyButton('Bắt đầu nói')), true)
  await chrome.wait(hasText(explanation), 'automatic recovery after timeout')
  assert.deepEqual(await chrome.js('[fixture.explanationPosts, fixture.explanationReadsAfterPost]'), [1, 2])
  return { pass: true }
}

async function lostTurn(chrome) {
  await chrome.wait('document.querySelector("#practice-message") !== null', 'text input')
  await chrome.js(`document.querySelector('#practice-message').focus()`)
  await chrome.run('Input.insertText', { text: 'Another cup, please.' })
  await click(chrome, 'Gửi tin nhắn')
  await chrome.wait(hasText('Fixture lost turn response'), 'lost POST response')
  assert.equal(await chrome.js("document.querySelector('#practice-message').value"), 'Another cup, please.')
  await click(chrome, 'Gửi tin nhắn')
  await chrome.wait("document.querySelector('#practice-message').value === ''", 'replayed send')
  const keys = await chrome.js('fixture.turnKeys')
  assert.ok(keys[0])
  assert.deepEqual(keys, [keys[0], keys[0]])
  await chrome.js('fixture.oldDocument = true')
  await chrome.run('Page.reload', { ignoreCache: true })
  await chrome.wait(`window.fixture && !fixture.oldDocument && ${hasText(mutationReply)}`, 'persisted reply')
  assert.equal(await chrome.js("document.querySelectorAll('.practice-learner').length"), 2)
  assert.deepEqual(await chrome.js('fixture.turnKeys'), [])
  return { pass: true }
}

const scenarios = {
  'lost-turn': lostTurn,
  'late-permission': latePermission,
  'explanation-timeout': explanationTimeout,
  'lost-upload': lostUpload,
  'deletion-scope': deletionScope,
  'unknown-scope': unknownScope,
  'coach-retry': coachRetry,
  'coach-vocabulary': coachVocabulary,
  'explanation-503': explanation503,
  'polling-order': pollingOrder,
  'microphone-ownership': microphoneOwnership,
}
const baselineCases = ['explanation-503', 'polling-order', 'microphone-ownership']
const names = values.case ? [values.case] : values.baseline ? baselineCases : Object.keys(scenarios)
for (const name of names) {
  if (!Object.hasOwn(scenarios, name)) throw Error(`Unknown case: ${name}. Choose ${Object.keys(scenarios).join(', ')}.`)
}

await withChrome('practice', async chrome => {
  const results = []
  for (const name of names) {
    let script
    let result
    try {
      if (name === 'coach-retry') {
        await chrome.run('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true })
      }
      script = await chrome.run('Page.addScriptToEvaluateOnNewDocument', {
        source: `(${installFixture})(${[name, newReply, explanation, mutationReply].map(value => JSON.stringify(value)).join(',')})`,
      })
      await chrome.run('Page.navigate', { url: `${chrome.app}/?case=${name}#/${name === 'unknown-scope' ? 'data' : 'practice/1'}` })
      await chrome.wait(`location.search === '?case=${name}' && ${hasText(name === 'unknown-scope' ? 'Dữ liệu học tập của tôi' : 'Practice fixture')}`, 'fixture practice screen')
      result = await scenarios[name](chrome)
    } catch (error) {
      result = { pass: false, reproduced: false, fixtureError: error.message }
    } finally {
      if (name === 'coach-retry') await chrome.run('Emulation.clearDeviceMetricsOverride')
      if (script) await chrome.run('Page.removeScriptToEvaluateOnNewDocument', { identifier: script.identifier })
    }
    const evidence = { name, environment: chrome.environment, cache: 'disabled', ...result }
    await writeEvidence(chrome.directory, name, evidence)
    results.push(evidence)
    console.log(JSON.stringify(evidence))
  }
  const mode = values.baseline ? 'expect reproduction' : 'expect corrected behavior'
  await writeEvidence(chrome.directory, 'summary', { mode, cases: results.map(({ name, pass, reproduced }) => ({ name, pass, reproduced })) })
  if (!results.every(result => values.baseline ? result.reproduced : result.pass)) process.exitCode = 1
})
