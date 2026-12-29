import { expect, test } from '@playwright/test'
import type { Download, Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { Uint8ArrayReader, Uint8ArrayWriter, ZipReader } from '@zip.js/zip.js'

async function fixture(page: Page, name: string, width: number, height: number, mimeType: string) {
  const bytes = await page.evaluate(async ({ width, height, mimeType }) => {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#168b4c'
    ctx.fillRect(width / 4, height / 4, width / 2, height / 2)
    const blob = await new Promise<Blob>(resolve => canvas.toBlob(value => resolve(value!), mimeType))
    return Array.from(new Uint8Array(await blob.arrayBuffer()))
  }, { width, height, mimeType })
  return { name, mimeType, buffer: Buffer.from(bytes) }
}

async function unzip(download: Download) {
  const reader = new ZipReader(new Uint8ArrayReader(new Uint8Array(await readFile(await download.path()))))
  try {
    const files = new Map<string, Uint8Array>()
    for (const entry of await reader.getEntries()) {
      if (!entry.directory && entry.getData) files.set(entry.filename, await entry.getData(new Uint8ArrayWriter(), { checkSignature: true }))
    }
    return files
  }
  finally {
    await reader.close()
  }
}

async function inspect(page: Page, bytes: Uint8Array, mime: string) {
  return page.evaluate(async ({ bytes, mime }) => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: mime }))
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(bitmap, 0, 0)
    const alpha = ctx.getImageData(0, 0, 1, 1).data[3]
    bitmap.close()
    return { width: canvas.width, height: canvas.height, alpha }
  }, { bytes: Array.from(bytes), mime })
}

test('Resize adjusts mixed formats, preserves proportions and alpha, copies small photos and skips errors', async ({ page }) => {
  await page.goto('/resize')
  await expect(page.locator('input[type=file]')).toBeEnabled()
  const jpeg = await fixture(page, 'large.jpg', 4000, 3000, 'image/jpeg')
  const png = await fixture(page, 'portrait.png', 900, 1800, 'image/png')
  const small = await fixture(page, 'small.png', 80, 40, 'image/png')
  await page.locator('input[type=file]').setInputFiles([jpeg, png, small, { ...png, name: 'PORTRAIT.png' }, { name: 'bad.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('broken') }])
  await page.getByLabel('Максимальный размер, px').fill('1280')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Уменьшить и скачать ZIP' }).click()
  const files = await unzip(await download)
  expect([...files.keys()]).toEqual(['large.jpg', 'portrait.png', 'small.png', 'PORTRAIT-2.png'])
  expect(await inspect(page, files.get('large.jpg')!, 'image/jpeg')).toEqual({ width: 1280, height: 960, alpha: 255 })
  expect(await inspect(page, files.get('portrait.png')!, 'image/png')).toEqual({ width: 640, height: 1280, alpha: 0 })
  expect(Buffer.from(files.get('small.png')!)).toEqual(small.buffer)
  expect(Array.from(files.get('large.jpg')!.slice(0, 3))).toEqual([255, 216, 255])
  await expect(page.getByText('Готово: 4 · ошибок: 1')).toBeVisible()
  await expect(page.getByText('Без изменений', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Конвертер' }).click()
  await page.getByRole('link', { name: 'Resize' }).click()
  await expect(page.getByText('Готово: 4 · ошибок: 1')).toBeVisible()
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
})

test('Resize retains actual WebP with transparency and width/height options', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('input[type=file]')).toBeEnabled()
  const png = await fixture(page, 'sample.png', 1200, 800, 'image/png')
  const firstDownload = page.waitForEvent('download')
  await page.locator('input[type=file]').setInputFiles(png)
  const converted = await unzip(await firstDownload)
  await page.getByRole('link', { name: 'Resize' }).click()
  await expect(page).toHaveURL(/\/resize$/)
  await expect(page.getByRole('heading', { name: 'Resize', exact: true })).toBeVisible()
  await expect(page.locator('input[type=file]')).toBeEnabled()
  await page.locator('input[type=file]').setInputFiles({ name: 'sample.webp', mimeType: 'image/webp', buffer: Buffer.from(converted.get('sample.webp')!) })
  await page.getByLabel('Уменьшить по').selectOption('width')
  await page.getByLabel('Максимальный размер, px').fill('600')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Уменьшить и скачать ZIP' }).click()
  const files = await unzip(await download)
  const result = files.get('sample.webp')!
  expect(Buffer.from(result.subarray(8, 12)).toString()).toBe('WEBP')
  expect(await inspect(page, result, 'image/webp')).toEqual({ width: 600, height: 400, alpha: 0 })
  await page.getByLabel('Уменьшить по').selectOption('height')
  await page.getByLabel('Максимальный размер, px').fill('200')
  await expect(page.getByRole('link', { name: 'Скачать ZIP повторно' })).toHaveCount(0)
  const second = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Уменьшить и скачать ZIP' }).click()
  const next = await unzip(await second)
  expect(await inspect(page, next.get('sample.webp')!, 'image/webp')).toEqual({ width: 300, height: 200, alpha: 0 })
})
