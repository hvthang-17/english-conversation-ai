import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { withChrome, writeEvidence } from './chrome.mjs'

const viewport = { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }
const conditions = {
  loopback: { cpuSlowdown: 1, latencyMs: 0, downloadBytesPerSecond: -1, uploadBytesPerSecond: -1 },
  mobile: { cpuSlowdown: 4, latencyMs: 150, downloadBytesPerSecond: 200_000, uploadBytesPerSecond: 200_000 },
}
const warmups = 1
const sampleCount = 5
const featuresDelay = process.argv.includes('--slow-features') ? 2_000 : 0
const loadProbe = `
  const observer = new MutationObserver(() => {
    if (!document.querySelector('form.auth-form input[type=password]')) return;
    window.loginInputReadyMs = performance.now();
    observer.disconnect();
  });
  observer.observe(document, {subtree: true, childList: true});
`

await withChrome('login', async chrome => {
  await chrome.run('Emulation.setDeviceMetricsOverride', viewport)
  await chrome.run('Page.addScriptToEvaluateOnNewDocument', { source: loadProbe })
  const results = {}
  for (const [label, condition] of Object.entries(conditions)) {
    await chrome.run('Emulation.setCPUThrottlingRate', { rate: condition.cpuSlowdown })
    await chrome.run('Network.emulateNetworkConditions', {
      offline: false, latency: condition.latencyMs,
      downloadThroughput: condition.downloadBytesPerSecond, uploadThroughput: condition.uploadBytesPerSecond,
    })
    const samples = []
    for (let i = 0; i < warmups + sampleCount; i++) {
      const search = `?sample=${label}-${i}`
      await chrome.run('Page.navigate', { url: `${chrome.app}/${search}#/login` })
      await chrome.wait(`location.search === ${JSON.stringify(search)} && typeof window.loginInputReadyMs === 'number'`, 'login password input')
      const sample = await chrome.js(`({
        inputReadyMs: Math.round(window.loginInputReadyMs),
        assets: performance.getEntriesByType('resource')
          .filter(entry => /\\.(css|js)$/.test(new URL(entry.name).pathname))
          .map(entry => ({ path: new URL(entry.name).pathname,
            gzipBytes: entry.encodedBodySize, decodedBytes: entry.decodedBodySize })),
      })`)
      assert.ok(sample.assets.some(asset => asset.path.endsWith('.js') && asset.gzipBytes > 0), 'missing JS transfer')
      assert.ok(sample.assets.some(asset => asset.path.endsWith('.css') && asset.gzipBytes > 0), 'missing CSS transfer')
      if (i >= warmups) samples.push(sample)
    }
    const times = samples.map(sample => sample.inputReadyMs).sort((a, b) => a - b)
    if (featuresDelay && label === 'loopback') assert.ok(times.at(-1) < featuresDelay, 'login waited for capabilities')
    const gzipBytes = samples[0].assets.reduce((sum, asset) => sum + asset.gzipBytes, 0)
    assert.ok(samples.every(sample => sample.assets.reduce((sum, asset) => sum + asset.gzipBytes, 0) === gzipBytes),
      'varying JS/CSS transfer across samples')
    results[label] = { condition, samples, gzipBytes, medianMs: times[2], minMs: times[0], maxMs: times.at(-1),
      p95Ms: times[Math.ceil(times.length * 0.95) - 1] }
    console.log(`${label}: median ${times[2]} ms, range ${times[0]}–${times.at(-1)} ms, ${gzipBytes} gzip bytes`)
  }
  await writeEvidence(chrome.directory, 'login', {
    environment: chrome.environment,
    workload: { viewport, cache: 'disabled', serviceWorker: 'bypassed', compression: 'gzip',
      warmupsPerCondition: warmups, samplesPerCondition: sampleCount,
      featuresDelayMs: featuresDelay,
      metric: 'navigation start to password input in DOM',
      percentile: 'nearest-rank: sorted sample at index ceil(0.95 * n) - 1' },
    results,
  })
}, async route => {
  if (route === '/api/v1/auth/me') return 401
  if (route === '/api/v1/system/features') {
    if (featuresDelay) await delay(featuresDelay)
    return 200
  }
  return 404
})
