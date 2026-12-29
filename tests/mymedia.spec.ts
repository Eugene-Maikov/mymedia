import { expect, test } from '@playwright/test'
import type { Download, Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { Uint8ArrayReader, Uint8ArrayWriter, ZipReader } from '@zip.js/zip.js'

const svg = (inner: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${inner}</svg>`
const mark = svg('<path fill="#202020" d="M20 20H80V80H20Z"/>')
const svgFile = (name: string, content: string) => ({ name, mimeType: 'image/svg+xml', buffer: Buffer.from(content) })

async function generate(page: Page, content = mark, preview?: string, name = '') {
  await page.goto('/favicon')
  await expect(page.locator('.favicon-form input[type=file]').first()).toBeEnabled()
  await page.locator('.favicon-form input[type=file]').first().setInputFiles(svgFile('icon.svg', content))
  if (preview) {
    await page.getByLabel('Использовать фавикон для preview').uncheck()
    await page.locator('#preview-logo').setInputFiles(svgFile('preview.svg', preview))
  }
  if (name) await page.getByPlaceholder('Например, Авто Сфера').fill(name)
  await page.getByRole('button', { name: 'Сгенерировать комплект' }).click()
  await expect(page.getByRole('link', { name: 'Скачать ZIP' })).toBeVisible()
}

async function readDownload(download: Download): Promise<Map<string, Uint8Array>> {
  const path = await download.path()
  if (!path) throw new Error('No downloaded archive')
  const reader = new ZipReader(new Uint8ArrayReader(new Uint8Array(await readFile(path))))
  try {
    const files = new Map<string, Uint8Array>()
    for (const entry of await reader.getEntries()) {
      if (!entry.directory && entry.getData) {
        files.set(entry.filename, await entry.getData(new Uint8ArrayWriter(), { checkSignature: true }))
      }
    }
    return files
  }
  finally {
    await reader.close()
  }
}

async function getPixel(page: Page, filename: string, x: number, y: number) {
  return page.evaluate(async ({ filename, x, y }) => {
    const link = document.querySelector<HTMLAnchorElement>('a[download="' + filename + '"]')!
    const image = new Image()
    image.src = link.href
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = 100
    canvas.height = 100
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(image, 0, 0, 100, 100)
    return Array.from(ctx.getImageData(x, y, 1, 1).data)
  }, { filename, x, y })
}

const pngSizes: Record<string, [number, number]> = {
  'apple-touch-icon.png': [180, 180],
  'apple-touch-icon-120x120.png': [120, 120],
  'apple-touch-icon-120x120-precomposed.png': [120, 120],
  'apple-touch-icon-512x512.png': [512, 512],
  'google-touch-icon.png': [512, 512],
  'maskable_icon_192.png': [192, 192],
  'maskable_icon_512.png': [512, 512],
  'preview.png': [1200, 630],
}

test('favicon package: 12 files, transparent icon backgrounds, blank name, ICO frames, preview toggle', async ({ page }) => {
  await generate(page, svg('<path fill="#DEB16F" d="M20 20H80V80H20Z"/><circle fill="white" cx="50" cy="50" r="15"/>'))
  await expect(page.locator('.favicon-files li')).toHaveCount(11)
  const download = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Скачать ZIP' }).click()
  const entries = await readDownload(await download)
  expect([...entries.keys()].sort()).toEqual([...Object.keys(pngSizes), 'favicon.ico', 'favicon.svg', 'mask-icon.svg', 'manifest.json'].sort())
  for (const [filename, size] of Object.entries(pngSizes)) {
    const bytes = entries.get(filename)!
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    expect([view.getUint32(16), view.getUint32(20)]).toEqual(size)
    if (filename !== 'preview.png') expect((await getPixel(page, filename, 0, 0))[3]).toBe(0)
  }
  const ico = entries.get('favicon.ico')!
  const icoView = new DataView(ico.buffer, ico.byteOffset, ico.byteLength)
  expect(icoView.getUint16(4, true)).toBe(4)
  expect([0, 1, 2, 3].map(i => icoView.getUint8(6 + i * 16))).toEqual([16, 32, 48, 64])
  expect(entries.get('apple-touch-icon-120x120.png')).toEqual(entries.get('apple-touch-icon-120x120-precomposed.png'))
  const manifest = JSON.parse(new TextDecoder().decode(entries.get('manifest.json')))
  expect(manifest.name).toBe('')
  expect(manifest.start_url).toBe('/')
  expect(manifest.icons).toHaveLength(3)
  expect(manifest.icons.every((icon: { src: string }) => entries.has(icon.src))).toBeTruthy()
  const before = await getPixel(page, 'preview.png', 0, 0)
  await page.getByRole('button', { name: 'Сменить фон' }).click()
  await expect.poll(() => getPixel(page, 'preview.png', 0, 0)).not.toEqual(before)
})

test('separate preview, opaque source, name and navigation', async ({ page }) => {
  await generate(page, svg('<rect width="100" height="100" fill="#224466"/><circle cx="50" cy="50" r="30" fill="white"/>'), svg('<path fill="white" d="M10 10H90V90H10Z"/>'), 'Авто Сфера')
  expect(await getPixel(page, 'preview.png', 0, 0)).toEqual([0, 0, 0, 255])
  expect(await getPixel(page, 'mask-icon.svg', 1, 1)).toEqual([0, 0, 0, 0])
  expect(await getPixel(page, 'mask-icon.svg', 50, 50)).toEqual([0, 0, 0, 255])
  expect(await getPixel(page, 'favicon.svg', 1, 1)).toEqual([34, 68, 102, 255])
  expect(await getPixel(page, 'apple-touch-icon.png', 0, 0)).toEqual([34, 68, 102, 255])
  await expect(page.locator('.favicon-manifest pre')).toContainText('"name": "Авто Сфера"')
  await page.getByRole('link', { name: 'Конвертер' }).click()
  await expect(page).toHaveURL(/\/$/)
  await page.getByRole('link', { name: 'Favicon' }).click()
  await expect(page.getByRole('link', { name: 'Скачать ZIP' })).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy()
})

test('opaque single shape never blocks generation', async ({ page }) => {
  await generate(page, svg('<rect width="100" height="100" fill="#224466"/>'))
  await expect(page.getByText('У исходника сплошной фон', { exact: false })).toBeVisible()
})

test('active SVG is rejected', async ({ page }) => {
  await page.goto('/favicon')
  await expect(page.locator('.favicon-form input[type=file]').first()).toBeEnabled()
  await page.locator('.favicon-form input[type=file]').first().setInputFiles(svgFile('bad.svg', svg('<script>alert(1)</script><path d="M10 10H90V90H10Z"/>')))
  await page.getByRole('button', { name: 'Сгенерировать комплект' }).click()
  await expect(page.getByRole('alert')).toContainText('script')
  await expect(page.getByRole('link', { name: 'Скачать ZIP' })).toHaveCount(0)
})

test('dark favicon overrides inline important without destroying alpha', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await generate(page, svg('<path style="fill:#202020!important" d="M20 20H80V80H20Z"/>'))
  await page.evaluate(() => {
    document.documentElement.style.colorScheme = 'dark'
  })
  expect(await getPixel(page, 'favicon.svg', 50, 50)).toEqual([255, 255, 255, 255])
  expect(await getPixel(page, 'favicon.svg', 1, 1)).toEqual([0, 0, 0, 0])
})

test('mask preserves child selectors, outline and transparent interior', async ({ page }) => {
  await generate(page, svg('<style>svg > path{fill:none;stroke:#202020;stroke-width:5}</style><path d="M20 20H80V80H20Z"/>'))
  expect(await getPixel(page, 'mask-icon.svg', 50, 50)).toEqual([0, 0, 0, 0])
  expect(await getPixel(page, 'mask-icon.svg', 20, 50)).toEqual([0, 0, 0, 255])
})

test('mixed WebP batch auto downloads one valid archive despite invalid file', async ({ page, browserName }) => {
  const wasmRequests: string[] = []
  let workers = 0
  page.on('worker', () => workers++)
  page.context().on('request', (request) => {
    if (/\.wasm(?:\?|$)/.test(request.url())) wasmRequests.push(request.url())
  })
  await page.goto('/')
  const fixtures = await page.evaluate(async () => {
    const canvas = document.createElement('canvas')
    canvas.width = 300
    canvas.height = 180
    const context = canvas.getContext('2d')!
    context.fillStyle = '#284c8e'
    context.fillRect(0, 0, 300, 180)
    const make = async (type: string) => {
      const blob = await new Promise<Blob>(resolve => canvas.toBlob(result => resolve(result!), type))
      return Array.from(new Uint8Array(await blob.arrayBuffer()))
    }
    const jpg = await make('image/jpeg')
    context.clearRect(0, 0, 300, 180)
    context.fillStyle = 'rgba(0, 100, 200, .5)'
    context.fillRect(100, 0, 100, 180)
    return { jpg, png: await make('image/png') }
  })
  const download = page.waitForEvent('download')
  await expect(page.locator('.dropzone input')).toBeEnabled()
  await page.locator('.dropzone input').setInputFiles([
    { name: 'same.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(fixtures.jpg) },
    { name: 'same.png', mimeType: 'image/png', buffer: Buffer.from(fixtures.png) },
    { name: 'broken.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('bad') },
  ])
  const entries = await readDownload(await download)
  expect([...entries.keys()]).toEqual(['same.webp', 'same-2.webp'])
  await expect(page.locator('.results__progress-label')).toContainText('2 готово')
  await expect(page.locator('.results__progress-label')).toContainText('1 с ошибками')
  for (const bytes of entries.values()) {
    expect(Buffer.from(bytes.slice(0, 4)).toString()).toBe('RIFF')
    expect(Buffer.from(bytes.slice(8, 12)).toString()).toBe('WEBP')
  }
  const decoded = await page.evaluate(async (bytes) => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: 'image/webp' }))
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(bitmap, 0, 0)
    return { width: bitmap.width, height: bitmap.height, alpha: [0, 150].map(x => ctx.getImageData(x, 40, 1, 1).data[3]) }
  }, Array.from(entries.get('same-2.webp')!))
  expect(decoded).toEqual({ width: 300, height: 180, alpha: [0, 128] })
  expect(workers).toBeGreaterThan(0)
  if (browserName === 'chromium') expect(wasmRequests).toEqual([])
})

test('local gradients, use and clipPath survive the SVG security policy', async ({ page }) => {
  await generate(page, svg('<defs><linearGradient id="g"><stop offset="0" stop-color="#202020"/><stop offset="1" stop-color="#ff8800"/></linearGradient><clipPath id="clip"><rect x="20" y="20" width="60" height="60"/></clipPath><path id="shape" d="M10 10H90V90H10Z"/></defs><use href="#shape" fill="url(#g)" clip-path="url(#clip)"/>'))
  expect((await getPixel(page, 'favicon.svg', 50, 50))[3]).toBe(255)
  expect((await getPixel(page, 'favicon.svg', 1, 1))[3]).toBe(0)
  expect(await getPixel(page, 'mask-icon.svg', 50, 50)).toEqual(await getPixel(page, 'favicon.svg', 50, 50))
  expect(await getPixel(page, 'mask-icon.svg', 1, 1)).toEqual([0, 0, 0, 0])
})

test('existing root filter keeps opacity in a mask', async ({ page }) => {
  await generate(page, svg('<style>svg{filter:opacity(.5)}</style><rect x="20" y="20" width="60" height="60" fill="#202020"/>'))
  const original = await getPixel(page, 'favicon.svg', 50, 50)
  const mask = await getPixel(page, 'mask-icon.svg', 50, 50)
  expect(original[3]).toBeGreaterThanOrEqual(126)
  expect(original[3]).toBeLessThanOrEqual(129)
  expect(mask.slice(0, 3)).toEqual([0, 0, 0])
  expect(Math.abs(mask[3]! - original[3]!)).toBeLessThanOrEqual(1)
})

test('generated favicon can be reused as source', async ({ page }) => {
  await generate(page)
  const source = await page.evaluate(async () => {
    const link = document.querySelector<HTMLAnchorElement>('a[download="favicon.svg"]')!
    return (await fetch(link.href)).text()
  })
  await page.locator('.favicon-form input[type=file]').first().setInputFiles(svgFile('generated.svg', source))
  await page.getByRole('button', { name: 'Сгенерировать комплект' }).click()
  await expect(page.getByRole('link', { name: 'Скачать ZIP' })).toBeVisible()
})

test('external SVG references cannot be loaded', async ({ page }) => {
  const attempted: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('example.invalid')) attempted.push(request.url())
  })
  await page.goto('/favicon')
  await expect(page.locator('.favicon-form input[type=file]').first()).toBeEnabled()
  await page.locator('.favicon-form input[type=file]').first().setInputFiles(svgFile('external.svg', svg('<use href="https://example.invalid/icon.svg#mark"/>')))
  await page.getByRole('button', { name: 'Сгенерировать комплект' }).click()
  await expect(page.getByRole('alert')).toContainText('внешним')
  expect(attempted).toEqual([])
})

test('all invalid input reports errors without downloading an empty archive', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.dropzone input')).toBeEnabled()
  await page.locator('.dropzone input').setInputFiles({
    name: 'bad.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not an image'),
  })
  await expect(page.getByText('Нет готовых файлов для ZIP.')).toBeVisible()
  await expect(page.locator('.archive__link')).toHaveCount(0)
})

test('shared md breakpoint switches layout at 768px', async ({ page }) => {
  for (const route of ['/', '/favicon']) {
    await page.goto(route)
    const workspace = page.locator('.workspace')
    const nav = page.locator('.site-nav')

    await page.setViewportSize({ width: 768, height: 900 })
    await expect(workspace).toHaveCSS('padding-left', '28px')
    await expect(nav).toHaveCSS('grid-row-start', 'auto')

    await page.setViewportSize({ width: 767, height: 900 })
    await expect(workspace).toHaveCSS('padding-left', '16px')
    await expect(nav).toHaveCSS('grid-row-start', '2')

    for (const width of [320, 390, 640, 767, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy()
    }
  }
})

test('multicolor mark preserves details and fills the transparent PNG canvas', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await generate(page, svg('<circle cx="50" cy="50" r="50" fill="#e52420"/><path fill="white" d="M35 22H66V33H46V45H62V55H46V67H66V78H35Z"/>'))
  const download = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Скачать ZIP' }).click()
  const entries = await readDownload(await download)
  expect(entries.size).toBe(12)

  await page.evaluate(() => {
    document.documentElement.style.colorScheme = 'dark'
  })

  for (const filename of ['favicon.svg', 'mask-icon.svg', ...Object.keys(pngSizes).filter(name => name !== 'preview.png')]) {
    expect((await getPixel(page, filename, 0, 0))[3]).toBe(0)
    expect(await getPixel(page, filename, 50, 50)).toEqual([255, 255, 255, 255])
    const edge = await getPixel(page, filename, 50, 1)
    expect(edge[0]).toBeGreaterThan(215)
    expect(edge[1]).toBeLessThan(50)
    expect(edge[2]).toBeLessThan(50)
    expect(edge[3]).toBe(255)
  }
})

test('simple path gets the standard dark media rule only in favicon.svg', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await generate(page, svg('<g fill="#121212"><path d="M20 20H80V80H20Z"/></g>'))

  const download = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Скачать ZIP' }).click()
  const entries = await readDownload(await download)
  const favicon = new TextDecoder().decode(entries.get('favicon.svg'))
  const mask = new TextDecoder().decode(entries.get('mask-icon.svg'))
  expect(favicon).toContain('<style>@media (prefers-color-scheme:dark){path{fill:#fff}}</style>')
  expect(mask).not.toContain('prefers-color-scheme')
  expect(await getPixel(page, 'favicon.svg', 50, 50)).toEqual([18, 18, 18, 255])

  await page.emulateMedia({ colorScheme: 'dark' })
  await page.evaluate(() => {
    document.documentElement.style.colorScheme = 'dark'
  })
  expect(await getPixel(page, 'favicon.svg', 50, 50)).toEqual([255, 255, 255, 255])
  expect(await getPixel(page, 'favicon.svg', 1, 1)).toEqual([0, 0, 0, 0])
  expect(await getPixel(page, 'apple-touch-icon.png', 50, 50)).toEqual([18, 18, 18, 255])
})

test('outline favicon stays an outline in dark mode', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await generate(page, svg('<path fill="none" stroke="#202020" stroke-width="5" d="M20 20H80V80H20Z"/>'))
  await page.evaluate(() => {
    document.documentElement.style.colorScheme = 'dark'
  })
  expect(await getPixel(page, 'favicon.svg', 50, 50)).toEqual([0, 0, 0, 0])
  expect(await getPixel(page, 'favicon.svg', 20, 50)).toEqual([255, 255, 255, 255])
})

test('page scroll indicator preserves layout between short and long routes', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const indicator = page.locator('.page-scroll-progress')
  await expect(indicator).toHaveClass(/page-scroll-progress--ready/)
  await expect(page.locator('html')).toHaveCSS('scrollbar-width', 'none')
  const layout = () => page.evaluate(() => {
    const header = document.querySelector('.site-header__inner')!.getBoundingClientRect()
    const content = document.querySelector('.workspace')!.getBoundingClientRect()
    return [document.documentElement.clientWidth, header.x, header.width, content.x, content.width]
  })
  const short = await layout()
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBeTruthy()

  await page.getByRole('link', { name: 'Resize', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Resize', exact: true })).toBeVisible()
  const input = page.locator('.dropzone input')
  await expect(input).toBeEnabled()
  await input.setInputFiles(Array.from({ length: 28 }, (_, index) => ({
    name: `photo-${index}.jpg`, mimeType: 'image/jpeg', buffer: Buffer.from('test'),
  })))
  await expect(page.locator('.resize-list__row')).toHaveCount(28)
  expect(await page.evaluate(() => document.documentElement.scrollHeight > innerHeight)).toBeTruthy()
  expect(await layout()).toEqual(short)
  await expect(indicator).toHaveCSS('transform', 'matrix(1, 0, 0, 0, 0, 0)')
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect(indicator).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)')
  await page.getByRole('link', { name: 'Конвертер', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'JPG и PNG в WebP' })).toBeVisible()
  expect(await layout()).toEqual(short)
  await expect(indicator).toHaveCSS('transform', 'matrix(1, 0, 0, 0, 0, 0)')

  await page.setViewportSize({ width: 390, height: 700 })
  await expect(indicator).toHaveCSS('display', 'none')
  await expect(page.locator('html')).toHaveCSS('scrollbar-width', 'auto')
})
