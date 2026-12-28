import { mkdir, writeFile } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { createServer } from 'vite'
import { chromium } from '@playwright/test'

const exec = promisify(execFile)
const count = Number(process.env.BENCH_FILES || 20)
const width = Number(process.env.BENCH_WIDTH || 4000)
const height = Number(process.env.BENCH_HEIGHT || 3000)
const rounds = Number(process.env.BENCH_ROUNDS || 2)
const mode = process.env.BENCH_MODE === 'main' ? 'main' : 'worker'
const levels = (process.env.BENCH_LEVELS || '1,2,4').split(',').map(Number)
const label = process.env.BENCH_LABEL ? '-' + process.env.BENCH_LABEL.replace(/[^a-z0-9-]/gi, '') : ''
if (![count, width, height, rounds, ...levels].every(n => Number.isSafeInteger(n) && n > 0)) throw new Error('Invalid benchmark settings')

const server = await createServer({
  configFile: false,
  logLevel: 'error',
  appType: 'custom',
  worker: { format: 'es' },
  server: { host: '127.0.0.1', port: 0 },
  optimizeDeps: { include: ['@zip.js/zip.js'] },
  plugins: [{
    name: 'benchmark-page',
    configureServer(vite) {
      vite.middlewares.use('/bench', (_req, res) => {
        res.setHeader('Content-Type', 'text/html')
        res.end('<!doctype html><html><head><meta charset="utf-8"></head><body>MyMedia benchmark</body></html>')
      })
    },
  }],
})
await server.listen()
const address = server.httpServer.address()
if (!address || typeof address === 'string') throw new Error('Benchmark server could not start')

/** Browser process RSS is a coarse proxy: includes shared pages, not exact canvas memory. */
async function browserRssMiB() {
  try {
    const { stdout } = await exec('ps', ['-axo', 'pid=,ppid=,rss=,comm='])
    const processes = stdout.split('\n').flatMap((line) => {
      const match = line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(.+)$/)
      return match ? [{ pid: Number(match[1]), parent: Number(match[2]), rss: Number(match[3]), command: match[4] }] : []
    })
    const descendants = new Set([process.pid])
    for (let previous = -1; previous !== descendants.size;) {
      previous = descendants.size
      for (const child of processes) {
        if (descendants.has(child.parent)) descendants.add(child.pid)
      }
    }
    const chrome = new Set(processes.filter(p => descendants.has(p.pid) && /chrome|chromium/i.test(p.command)).map(p => p.pid))
    for (let previous = -1; previous !== chrome.size;) {
      previous = chrome.size
      for (const child of processes) {
        if (chrome.has(child.parent)) chrome.add(child.pid)
      }
    }
    if (!chrome.size) return null
    return processes.filter(p => chrome.has(p.pid)).reduce((sum, p) => sum + p.rss, 0) / 1024
  }
  catch {
    return null
  }
}

async function measure(concurrency, round) {
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.BENCH_CHANNEL === 'chrome' ? { channel: 'chrome' } : {}),
  })
  let sampleTimer
  let peak = null
  try {
    const page = await browser.newPage()
    await page.goto(`http://127.0.0.1:${address.port}/bench`)
    await page.evaluate(async ({ count, width, height, mode }) => {
      const [{ createWebpConverter }, { runQueue }, { createArchive }] = await Promise.all([
        import('/app/features/converter/lib/convert-to-webp.ts'),
        import('/app/shared/lib/run-queue.ts'),
        import('/app/shared/lib/archive.ts'),
      ])
      // Warm the exact encoder and ZIP implementation before the measured portion.
      const canvas = document.createElement('canvas')
      canvas.width = 8
      canvas.height = 8
      const tiny = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
      const converter = createWebpConverter(mode)
      const warmup = await converter.convert(tiny)
      await createArchive([{ name: 'warmup.webp', blob: warmup.blob }])

      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      const sources = []
      // Identical deterministic source pixels for every concurrency level.
      for (let b = 0; b < 2; b++) {
        const image = ctx.createImageData(width, height)
        const data = image.data
        let seed = 0x12345 + b
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            seed = (1664525 * seed + 1013904223) | 0
            const n = ((seed >>> 24) & 31) - 15
            const i = (y * width + x) * 4
            data[i] = 90 + 120 * x / width + n
            data[i + 1] = 60 + 130 * y / height + n
            data[i + 2] = 110 + 70 * Math.sin((x + y) / 150) + n
            data[i + 3] = 255
          }
        }
        ctx.putImageData(image, 0, 0)
        sources.push(await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.94)))
      }
      canvas.width = 0
      canvas.height = 0
      const files = Array.from({ length: count }, (_, i) => sources[i % sources.length])
      window.runMyMedia = async (concurrency) => {
        const longTasks = []
        const supported = PerformanceObserver.supportedEntryTypes.includes('longtask')
        const observer = supported ? new PerformanceObserver(list => longTasks.push(...list.getEntries().map(e => e.duration))) : null
        observer?.observe({ entryTypes: ['longtask'] })
        let previous = performance.now()
        let maxTimerLag = 0
        const timer = setInterval(() => {
          const now = performance.now()
          maxTimerLag = Math.max(maxTimerLag, now - previous - 50)
          previous = now
        }, 50)
        const entries = new Array(files.length)
        const backends = {}
        const start = performance.now()
        await runQueue(files, concurrency, async (blob, index) => {
          const converted = await converter.convert(blob)
          backends[converted.backend] = (backends[converted.backend] || 0) + 1
          entries[index] = { name: `image-${index}.webp`, blob: converted.blob }
        })
        const convertedMs = performance.now() - start
        const archive = await createArchive(entries)
        const totalMs = performance.now() - start
        await new Promise(resolve => setTimeout(resolve, 100))
        clearInterval(timer)
        observer?.disconnect()
        return {
          convertedMs: Math.round(convertedMs),
          totalMs: Math.round(totalMs),
          inputBytes: files.reduce((sum, blob) => sum + blob.size, 0),
          archiveBytes: archive.size,
          count: entries.length,
          backends,
          longTasks: supported ? longTasks.length : null,
          maxLongTaskMs: supported ? Math.round(Math.max(0, ...longTasks)) : null,
          maxTimerLagMs: Math.round(maxTimerLag),
        }
      }
    }, { count, width, height, mode })

    await new Promise(resolve => setTimeout(resolve, 250))
    const baseline = await browserRssMiB()
    peak = baseline
    let sampling = false
    sampleTimer = setInterval(async () => {
      if (sampling) return
      sampling = true
      try {
        const rss = await browserRssMiB()
        if (rss !== null) peak = Math.max(peak ?? 0, rss)
      }
      finally {
        sampling = false
      }
    }, 250)
    const measured = await page.evaluate(concurrency => window.runMyMedia(concurrency), concurrency)
    const result = {
      round,
      concurrency,
      browser: browser.version(),
      ...measured,
      baselineRssMiB: baseline === null ? null : Math.round(baseline),
      peakRssMiB: peak === null ? null : Math.round(peak),
      deltaRssMiB: peak === null || baseline === null ? null : Math.round(peak - baseline),
    }
    console.log(JSON.stringify(result))
    return result
  }
  finally {
    clearInterval(sampleTimer)
    await browser.close()
  }
}

try {
  const results = []
  for (let round = 1; round <= rounds; round++) {
    const order = round % 2 ? levels : [...levels].reverse()
    for (const concurrency of order) results.push(await measure(concurrency, round))
  }
  await mkdir('.benchmark', { recursive: true })
  await writeFile(`.benchmark/webp-${mode}${label}-results.json`, JSON.stringify({ mode, count, width, height, rounds, levels, results }, null, 2))
  const median = (values) => {
    const sorted = [...values].sort((a, b) => a - b)
    const mid = Math.floor(sorted.length / 2)
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
  }
  console.table(levels.map((concurrency) => {
    const rows = results.filter(r => r.concurrency === concurrency)
    return { concurrency, medianTotalMs: median(rows.map(r => r.totalMs)), medianEncodeMs: median(rows.map(r => r.convertedMs)), peakRssMiB: Math.max(...rows.map(r => r.peakRssMiB ?? 0)), worstTimerLagMs: Math.max(...rows.map(r => r.maxTimerLagMs)), worstLongTaskMs: Math.max(...rows.map(r => r.maxLongTaskMs ?? 0)) }
  }))
}
finally {
  await server.close()
}
