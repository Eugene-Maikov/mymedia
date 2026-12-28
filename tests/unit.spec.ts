import { expect, test } from '@playwright/test'
import { runQueue } from '../app/shared/lib/run-queue'
import { createWebpNames, getWebpArchiveName } from '../app/features/converter/lib/webp-names'
import { WEBP_QUALITY } from '../app/features/converter/lib/convert-to-webp'
import { createManifest, ICON_SPECS } from '../app/features/favicon/lib/favicon-specs'
import { formatFileSize, formatSavings } from '../app/shared/lib/format-file-size'

test('output names are flat and unique, including numeric and Unicode collisions', () => {
  expect(createWebpNames(['photo.jpg', 'PHOTO.png', 'photo-2.jpg', 'a/b.jpg', 'e\u0301.jpg', 'é.png'])).toEqual([
    'photo.webp', 'PHOTO-2.webp', 'photo-2-2.webp', 'a_b.webp', 'e\u0301.webp', 'é-2.webp',
  ])
  expect(getWebpArchiveName(new Date(2026, 11, 28, 12, 34, 56))).toBe('mymedia-2026-12-28_12-34-56.zip')
  expect(WEBP_QUALITY).toBe(0.75)
})

test('manifest derives icon names from the same specifications; empty name stays empty', () => {
  const manifest = createManifest('')
  expect(manifest.name).toBe('')
  expect(manifest.icons).toEqual([
    { src: 'google-touch-icon.png', sizes: '512x512', type: 'image/png' },
    { src: 'maskable_icon_192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
    { src: 'maskable_icon_512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ])
  expect(ICON_SPECS).toHaveLength(7)
  expect(formatFileSize(1000)).toBe('1\u00a0КБ')
  expect(formatSavings(-10)).toBe('+10%')
})

test('queue honors the concurrency bound and preserves each original index', async () => {
  let active = 0
  let peak = 0
  const values: number[] = []
  await runQueue([1, 2, 3, 4, 5], 2, async (value, index) => {
    peak = Math.max(peak, ++active)
    await new Promise(resolve => setTimeout(resolve, 10))
    values[index] = value * 2
    active--
  })
  expect(peak).toBe(2)
  expect(values).toEqual([2, 4, 6, 8, 10])
})

test('aborted queue stops before launching subsequent files', async () => {
  const controller = new AbortController()
  const started: number[] = []
  await runQueue([1, 2, 3, 4], 1, async (value) => {
    started.push(value)
    controller.abort()
  }, controller.signal)
  expect(started).toEqual([1])
})
