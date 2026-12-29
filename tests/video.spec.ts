import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { FFmpeg } from '@ffmpeg/ffmpeg'
import { readFile } from 'node:fs/promises'
import { parseVideoMetadata } from '../app/features/video/lib/video-metadata'

const fixture = new URL('./fixtures/video-test.mp4', import.meta.url)
const coreURL = new URL('../node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.js', import.meta.url).href
const wasmURL = new URL('../node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.wasm', import.meta.url).href

async function selectFixture(page: Page) {
  await page.goto('/video')
  const input = page.locator('input[type=file]')
  await expect(input).toBeEnabled()
  await input.setInputFiles(fixture.pathname)
  await expect(page.getByRole('button', { name: 'Обработать видео' })).toBeEnabled({ timeout: 60_000 })
  await expect(page.locator('.video-source__metrics')).toContainText('640 × 360')
}

async function processAndDownload(page: Page, preset: string, customize?: () => Promise<unknown>) {
  await page.getByRole('button', { name: preset, exact: false }).first().click()
  if (customize) await customize()
  await page.getByRole('button', { name: 'Обработать видео' }).click()
  const link = page.getByRole('link', { name: 'Скачать файл' })
  await expect(link).toBeVisible({ timeout: 60_000 })
  const download = page.waitForEvent('download')
  await link.click()
  const result = await download
  const path = await result.path()
  if (!path) throw new Error('Missing downloaded video')
  return { name: result.suggestedFilename(), bytes: await readFile(path) }
}

async function probe(ffmpeg: FFmpeg, name: string, bytes: Uint8Array) {
  const path = `/${name}`
  await ffmpeg.writeFile(path, new Uint8Array(bytes))
  const code = await ffmpeg.ffprobe(['-v', 'error', '-show_streams', '-show_format', '-of', 'json', path, '-o', '/probe.json'])
  expect(code).toBe(0)
  const result = await ffmpeg.readFile('/probe.json', 'utf8')
  return parseVideoMetadata(String(result), false)
}

async function packetHashes(ffmpeg: FFmpeg, name: string) {
  const code = await ffmpeg.ffprobe(['-v', 'error', '-select_streams', 'v:0', '-show_packets', '-show_data_hash', 'sha256', '-show_entries', 'packet=data_hash', '-of', 'json', `/${name}`, '-o', '/hashes.json'])
  expect(code).toBe(0)
  const result = JSON.parse(String(await ffmpeg.readFile('/hashes.json', 'utf8'))) as { packets: { data_hash: string }[] }
  return result.packets.map(packet => packet.data_hash)
}

test('all seven video presets export real files; core is lazy and mute preserves video packets', async ({ page }) => {
  test.setTimeout(180_000)
  const wasm: string[] = []
  page.context().on('request', (request) => {
    if (/ffmpeg-core.*\.wasm(?:\?|$)/.test(request.url())) wasm.push(request.url())
  })
  await page.goto('/')
  await page.getByRole('link', { name: 'Видео', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Video Optimizer' })).toBeVisible()
  expect(wasm).toEqual([])
  await selectFixture(page)
  expect(wasm.length).toBeGreaterThan(0)
  expect(wasm.every(url => url.startsWith('http://127.0.0.1:4173/'))).toBeTruthy()

  const verifier = new FFmpeg()
  await verifier.load({ coreURL, wasmURL, threads: 1 })
  try {
    const original = await readFile(fixture)
    await probe(verifier, 'original.mp4', original)

    const compressed = await processAndDownload(page, 'Сжать видео')
    expect(compressed.name).toBe('video-test-optimized.mp4')
    expect(compressed.bytes.length).toBeLessThan(original.length)
    expect(compressed.bytes.subarray(4, 8).toString()).toBe('ftyp')
    expect(await probe(verifier, 'compressed.mp4', compressed.bytes)).toMatchObject({ width: 640, height: 360, videoCodec: 'h264', audioCodec: 'aac' })

    const resized = await processAndDownload(page, 'Сжать и уменьшить', () => page.getByLabel('Размер по длинной стороне').selectOption('320'))
    expect(await probe(verifier, 'resized.mp4', resized.bytes)).toMatchObject({ width: 320, height: 180, videoCodec: 'h264', audioCodec: 'aac' })

    const webm = await processAndDownload(page, 'WebM для веба')
    expect(webm.name.endsWith('.webm')).toBeTruthy()
    expect([...webm.bytes.subarray(0, 4)]).toEqual([0x1A, 0x45, 0xDF, 0xA3])
    expect(await probe(verifier, 'converted.webm', webm.bytes)).toMatchObject({ videoCodec: 'vp9', audioCodec: 'opus' })

    const background = await processAndDownload(page, 'Видео для фона')
    expect(await probe(verifier, 'background.mp4', background.bytes)).toMatchObject({ width: 640, height: 360, videoCodec: 'h264', audioCodec: null })

    const mute = await processAndDownload(page, 'Убрать звук')
    expect(mute.name).toBe('video-test-no-audio.mp4')
    expect(await probe(verifier, 'muted.mp4', mute.bytes)).toMatchObject({ width: 640, height: 360, videoCodec: 'h264', audioCodec: null })
    const originalHashes = await packetHashes(verifier, 'original.mp4')
    expect(originalHashes.length).toBeGreaterThan(0)
    expect(await packetHashes(verifier, 'muted.mp4')).toEqual(originalHashes)

    const gif = await processAndDownload(page, 'Создать GIF', async () => {
      await page.getByLabel('Размер по длинной стороне').selectOption('320')
      await page.getByLabel('Начало, сек').fill('0.5')
      await page.getByLabel('Длительность, сек').fill('1')
    })
    expect(gif.bytes.subarray(0, 6).toString()).toMatch(/^GIF8[79]a$/)
    const gifMeta = await probe(verifier, 'animated.gif', gif.bytes)
    expect(gifMeta).toMatchObject({ width: 320, height: 180, videoCodec: 'gif', audioCodec: null })
    expect(gifMeta.duration).toBeCloseTo(1, 1)

    const poster = await processAndDownload(page, 'Кадр для постера', async () => {
      await page.getByLabel('Размер по длинной стороне').selectOption('320')
      await page.getByLabel('Кадр на секунде').fill('0.7')
    })
    expect(poster.bytes.subarray(0, 4).toString()).toBe('RIFF')
    expect(poster.bytes.subarray(8, 12).toString()).toBe('WEBP')
    expect(await probe(verifier, 'poster.webp', poster.bytes)).toMatchObject({ width: 320, height: 180, videoCodec: 'webp' })
    await page.getByRole('link', { name: 'Favicon', exact: true }).click()
    await page.getByRole('link', { name: 'Видео', exact: true }).click()
    await expect(page.getByRole('link', { name: 'Скачать файл' })).toBeVisible()
    for (const width of [320, 390, 767, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy()
    }
  }
  finally {
    verifier.terminate()
  }
})

test('video cancel stops the worker and allows another conversion', async ({ page }) => {
  test.setTimeout(120_000)
  await selectFixture(page)
  await page.getByRole('button', { name: 'WebM для веба' }).click()
  await page.getByRole('button', { name: 'Обработать видео' }).click()
  await page.getByRole('button', { name: 'Отменить' }).click()
  await expect(page.getByRole('alert')).toContainText('Обработка отменена')
  await expect(page.getByRole('link', { name: 'Скачать файл' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Обработать видео' })).toBeEnabled()
  const result = await processAndDownload(page, 'Убрать звук')
  expect(result.name).toBe('video-test-no-audio.mp4')
})

test('corrupted video is rejected without an output file', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto('/video')
  const input = page.locator('input[type=file]')
  await expect(input).toBeEnabled()
  await input.setInputFiles({ name: 'broken.mp4', mimeType: 'video/mp4', buffer: Buffer.from('not a video') })
  await expect(page.getByRole('alert')).toContainText('Не удалось прочитать видео', { timeout: 60_000 })
  await expect(page.getByRole('link', { name: 'Скачать файл' })).toHaveCount(0)
})
