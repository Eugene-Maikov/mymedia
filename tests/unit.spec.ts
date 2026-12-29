import { expect, test } from '@playwright/test'
import { runQueue } from '../app/shared/lib/run-queue'
import { createWebpNames, getWebpArchiveName } from '../app/features/converter/lib/webp-names'
import { WEBP_QUALITY } from '../app/features/converter/lib/convert-to-webp'
import { createManifest, ICON_SPECS } from '../app/features/favicon/lib/favicon-specs'
import { formatFileSize, formatSavings } from '../app/shared/lib/format-file-size'
import { fitVideoDimensions, createVideoPlan } from '../app/features/video/lib/video-plan'
import { createVideoSettings } from '../app/features/video/lib/presets'
import { fitImageDimensions, detectImageMime } from '../app/features/resize/lib/resize-plan'
import { uniqueFileNames } from '../app/shared/lib/file-names'
import { parseVideoMetadata } from '../app/features/video/lib/video-metadata'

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

test('video presets preserve original dimensions and fit proportional size without upscaling', () => {
  expect(fitVideoDimensions(1920, 1080, 0, true)).toEqual({ width: 1920, height: 1080 })
  expect(fitVideoDimensions(1080, 1920, 1280, true)).toEqual({ width: 720, height: 1280 })
  expect(fitVideoDimensions(640, 360, 1280, true)).toEqual({ width: 640, height: 360 })
  expect(createVideoSettings('background')).toMatchObject({ maxSide: 1280, maxFps: 30, mute: true })
  expect(createVideoSettings('gif')).toMatchObject({ maxSide: 480, duration: 5, gifFps: 10 })
})

test('video metadata respects display rotation and duration fallback', () => {
  const meta = parseVideoMetadata(JSON.stringify({
    streams: [
      { index: 0, codec_type: 'video', codec_name: 'h264', width: 1920, height: 1080, avg_frame_rate: '0/0', r_frame_rate: '30000/1001', duration: '5', side_data_list: [{ rotation: -90 }] },
      { index: 1, codec_type: 'audio', codec_name: 'aac' },
    ],
    format: { format_name: 'mov,mp4', duration: 'N/A' },
  }))
  expect(meta).toMatchObject({ width: 1080, height: 1920, duration: 5, videoCodec: 'h264', audioCodec: 'aac' })
  expect(meta.fps).toBeCloseTo(29.97, 2)
  const mute = createVideoPlan('/input/source.mp4', 'portrait.mp4', meta, createVideoSettings('mute'))
  expect(mute.name).toBe('portrait-no-audio.mp4')
  expect(mute.steps[0]?.args).toContain('copy')
  expect(mute.steps[0]?.args).not.toContain('-vf')
  const gif = createVideoPlan('/input/source.mp4', 'portrait.mp4', meta, { ...createVideoSettings('gif'), start: 1, duration: 2 })
  expect(gif.steps).toHaveLength(2)
  expect(gif.expectedDuration).toBe(2)
  expect(gif.steps[0]?.args.slice(0, 5)).toEqual(['-ss', '1', '-t', '2', '-i'])
})

test('resize respects chosen edge, proportions, no upscaling and validates dimensions', () => {
  expect(fitImageDimensions(4000, 3000, { mode: 'longest', pixels: 1920 })).toEqual({ width: 1920, height: 1440 })
  expect(fitImageDimensions(3000, 4000, { mode: 'width', pixels: 1920 })).toEqual({ width: 1920, height: 2560 })
  expect(fitImageDimensions(3000, 4000, { mode: 'height', pixels: 1920 })).toEqual({ width: 1440, height: 1920 })
  expect(fitImageDimensions(80, 40, { mode: 'longest', pixels: 1920 })).toEqual({ width: 80, height: 40 })
  expect(fitImageDimensions(10000, 1, { mode: 'width', pixels: 1 })).toEqual({ width: 1, height: 1 })
  expect(() => fitImageDimensions(10, 10, { mode: 'longest', pixels: 0 })).toThrow()
  expect(uniqueFileNames(['a.jpg', 'A.jpg', 'a-2.jpg', 'a.png', 'a/b.png'])).toEqual(['a.jpg', 'A-2.jpg', 'a-2-2.jpg', 'a.png', 'a_b.png'])
})

test('resize rejects animated or unsupported inputs', async () => {
  const webp = new Uint8Array(30)
  webp.set(new TextEncoder().encode('RIFF'), 0)
  webp.set(new TextEncoder().encode('WEBPVP8X'), 8)
  webp[20] = 2
  await expect(detectImageMime(new Blob([webp]))).rejects.toThrow('WebP')
  const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 8, 97, 99, 84, 76])
  await expect(detectImageMime(new Blob([png]))).rejects.toThrow('PNG')
  await expect(detectImageMime(new Blob(['bad']))).rejects.toThrow()
})
