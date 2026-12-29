import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { arch, platform, release } from 'node:os'
import path from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const dist = fileURLToPath(new URL('../../../frontend/dist/', import.meta.url))
const runtime = fileURLToPath(new URL('../../../.runtime/system-audit-t01/', import.meta.url))
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }

export async function until(check, timeoutMs = 10_000) {
  const deadline = Date.now() + timeoutMs
  do {
    const value = await check()
    if (value) return value
    await delay(50)
  } while (Date.now() < deadline)
  return false
}

export function writeEvidence(directory, name, result) {
  return writeFile(path.join(directory, `${name}.json`), `${JSON.stringify(result, null, 2)}\n`, { flag: 'wx' })
}

// The only server is loopback. API routes either use the fixture or return 404.
async function serve(api) {
  await access(path.join(dist, 'index.html')).catch(() => { throw Error('Missing frontend/dist. Run npm run build in frontend.') })
  const server = createServer(async (request, response) => {
    try {
      const route = new URL(request.url, 'http://127.0.0.1').pathname
      response.setHeader('Content-Security-Policy', "connect-src 'self'")
      response.setHeader('Cache-Control', 'no-store')
      if (route.startsWith('/api/')) {
        const status = await api?.(route, request, response) ?? 404
        if (response.writableEnded) return
        response.writeHead(status, { 'Content-Type': 'application/json' }).end('{}')
        return
      }
      const file = path.resolve(dist, `.${route === '/' ? '/index.html' : route}`)
      const relative = path.relative(dist, file)
      if (relative.startsWith('..') || path.isAbsolute(relative)) {
        response.writeHead(404).end()
        return
      }
      const bytes = gzipSync(await readFile(file))
      response.writeHead(200, {
        'Content-Type': mime[path.extname(file)] ?? 'application/octet-stream',
        'Content-Encoding': 'gzip',
        'Content-Length': bytes.length,
      }).end(bytes)
    } catch {
      if (response.headersSent) response.destroy()
      else response.writeHead(404).end()
    }
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  return server
}

export async function withChrome(name, check, api) {
  await mkdir(runtime, { recursive: true })
  const directory = await mkdtemp(path.join(runtime, `${name}-`))
  const profile = path.join(directory, 'chrome-profile')
  const executable = process.env.CHROME_PATH || (process.platform === 'win32'
    ? path.join(process.env.ProgramFiles || 'C:/Program Files', 'Google/Chrome/Application/chrome.exe')
    : 'google-chrome')
  const server = await serve(api)
  const app = `http://127.0.0.1:${server.address().port}`
  const child = spawn(executable, [
    '--headless=new', '--no-first-run', '--disable-background-networking', '--disable-component-update',
    '--use-fake-device-for-media-stream', '--disable-sync', '--disable-gpu', '--remote-debugging-port=0',
    `--user-data-dir=${profile}`, 'about:blank',
  ], { windowsHide: true, stdio: 'ignore' })
  let launchError
  child.on('error', error => { launchError = error })
  let socket
  let run
  try {
    const port = await until(async () => {
      if (launchError) throw Error(`Cannot launch Chrome. Set CHROME_PATH. ${launchError.message}`)
      return (await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '')).split(/\r?\n/)[0]
    })
    if (!port) throw Error('Chrome did not create a DevTools port.')
    const tabs = await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(5_000) }).then(result => result.json())
    socket = new WebSocket(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl)
    await once(socket, 'open', { signal: AbortSignal.timeout(5_000) })
    let id = 0
    const pending = new Map()
    socket.addEventListener('message', event => {
      const reply = JSON.parse(event.data)
      pending.get(reply.id)?.(reply)
    })
    run = (method, params = {}) => new Promise((resolve, reject) => {
      const command = ++id
      const timer = setTimeout(() => {
        pending.delete(command)
        reject(Error(`Chrome command timed out: ${method}`))
      }, 5_000)
      pending.set(command, reply => {
        pending.delete(command)
        clearTimeout(timer)
        if (reply.error) reject(Error(`${method}: ${reply.error.message}`))
        else resolve(reply.result)
      })
      socket.send(JSON.stringify({ id: command, method, params }))
    })
    async function js(expression) {
      const reply = await run('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true })
      if (reply.exceptionDetails) throw Error(reply.exceptionDetails.exception?.description ?? reply.exceptionDetails.text)
      return reply.result.value
    }
    async function wait(expression, label, timeoutMs) {
      const result = await until(() => js(expression), timeoutMs)
      if (!result) throw Error(`Timed out waiting for ${label}`)
      return result
    }
    await run('Page.enable')
    await run('Network.enable')
    await run('Network.setCacheDisabled', { cacheDisabled: true })
    await run('Network.setBypassServiceWorker', { bypass: true })
    const browser = await run('Browser.getVersion')
    const environment = { chrome: browser.product, node: process.version, zlib: process.versions.zlib, os: `${platform()} ${release()} ${arch()}` }
    console.log(`Evidence: ${directory}`)
    return await check({ run, js, wait, directory, app, environment })
  } finally {
    if (socket?.readyState === WebSocket.OPEN) {
      // Browser.close may drop the socket before acknowledging the command.
      socket.send(JSON.stringify({ id: 0, method: 'Browser.close' }))
      socket.close()
    }
    if (child.pid && !await until(() => child.exitCode !== null || child.signalCode !== null, 2_000)) child.kill()
    await new Promise(resolve => server.close(resolve))
    if (path.dirname(profile) === directory && path.dirname(directory) === path.resolve(runtime)) {
      await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
        .catch(error => console.warn(`Could not remove temporary Chrome profile: ${error.code}`))
    }
  }
}
