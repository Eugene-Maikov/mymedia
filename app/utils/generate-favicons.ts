import type { ArchiveEntry } from './create-archive'
import type { StaticSvg } from './static-svg'
import { parseStaticSvg, serializeSvg, themedFavicon, maskSvg } from './static-svg'

export type Background = '#ffffff' | '#000000'
export interface FaviconPackage {
  entries: ArchiveEntry[]
  cover: StaticSvg
  previewBackground: Background
  iconBackground: Background
  maskWarning: string
}

async function drawSvg(svg: StaticSvg, width: number, height: number, scale = 1, background?: Background): Promise<HTMLCanvasElement> {
  const ratio = Math.min(width * scale / svg.width, height * scale / svg.height)
  const w = Math.max(1, Math.round(svg.width * ratio))
  const h = Math.max(1, Math.round(svg.height * ratio))
  const root = svg.root.cloneNode(true) as SVGSVGElement
  root.setAttribute('width', String(w))
  root.setAttribute('height', String(h))
  const url = URL.createObjectURL(new Blob([serializeSvg(root)], { type: 'image/svg+xml' }))
  const image = new Image()

  try {
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Не удалось создать изображение.')
    if (background) {
      ctx.fillStyle = background
      ctx.fillRect(0, 0, width, height)
    }
    ctx.drawImage(image, Math.round((width - w) / 2), Math.round((height - h) / 2), w, h)
    return canvas
  } finally {
    URL.revokeObjectURL(url)
  }
}

async function renderPng(svg: StaticSvg, w: number, h: number, scale = 1, bg?: Background): Promise<Blob> {
  const canvas = await drawSvg(svg, w, h, scale, bg)
  try {
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Не удалось создать PNG.')), 'image/png'))
  } finally {
    canvas.width = 0
    canvas.height = 0
  }
}

async function sample(svg: StaticSvg) {
  const canvas = await drawSvg(svg, 128, 128)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const data = ctx.getImageData(0, 0, 128, 128).data
  canvas.width = 0
  canvas.height = 0
  return data
}

function coverage(pixels: Uint8ClampedArray): number {
  let covered = 0
  for (let i = 3; i < pixels.length; i += 4) if (pixels[i]! > 32) covered++
  return covered / (pixels.length / 4)
}

function paintShapes(root: SVGSVGElement) {
  return Array.from(root.querySelectorAll('path,rect,circle,ellipse,line,polygon,polyline,use'))
    .filter(shape => !shape.closest('defs,clipPath,mask,pattern,filter,symbol'))
}

async function prepareMask(original: StaticSvg, opaque: boolean): Promise<{ mask: StaticSvg, warning: string }> {
  if (!opaque) return { mask: maskSvg(original), warning: '' }

  // A lone full-canvas first shape is often a background rectangle/path.
  // Only remove it in the mask copy if rendering proves it covers the canvas
  // and the remaining mark is both visible and not full-canvas.
  try {
    const root = original.root.cloneNode(true) as SVGSVGElement
    const shapes = paintShapes(root)
    const first = shapes[0]
    if (first && shapes.length > 1 && ['rect', 'path'].includes(first.localName)) {
      const isolated = root.cloneNode(true) as SVGSVGElement
      const isolatedShapes = paintShapes(isolated)
      for (const shape of isolatedShapes.slice(1)) shape.remove()
      if (coverage(await sample({ ...original, root: isolated })) > 0.95) {
        first.remove()
        const remaining = { ...original, root }
        const remainingCoverage = coverage(await sample(remaining))
        if (remainingCoverage > 0 && remainingCoverage <= 0.95) {
          return { mask: maskSvg(remaining), warning: '' }
        }
      }
    }
  } catch {
    // Mask inference is optional; it must never stop the rest of the package.
  }

  return {
    mask: maskSvg(original),
    warning: 'У исходника сплошной фон: mask-icon.svg будет силуэтом всего знака.',
  }
}

function chooseBackground(pixels: Uint8ClampedArray): Background {
  let white = 0
  let black = 0
  const linear = (n: number) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)
  for (let i = 0; i < pixels.length; i += 4) {
    const a = pixels[i + 3]! / 255
    if (a < 0.12) continue
    const luma = 0.2126 * linear(pixels[i]! / 255) + 0.7152 * linear(pixels[i + 1]! / 255) + 0.0722 * linear(pixels[i + 2]! / 255)
    white += a * Math.log(1.05 / (luma + 0.05))
    black += a * Math.log((luma + 0.05) / 0.05)
  }
  return white >= black ? '#ffffff' : '#000000'
}

async function makeIco(svg: StaticSvg): Promise<Blob> {
  const sizes = [16, 32, 48, 64]
  const frames: Blob[] = []
  for (const size of sizes) frames.push(await renderPng(svg, size, size))
  const table = new DataView(new ArrayBuffer(6 + frames.length * 16))
  table.setUint16(2, 1, true)
  table.setUint16(4, frames.length, true)
  let offset = table.byteLength
  frames.forEach((frame, i) => {
    const p = 6 + i * 16
    table.setUint8(p, sizes[i]!)
    table.setUint8(p + 1, sizes[i]!)
    table.setUint16(p + 4, 1, true)
    table.setUint16(p + 6, 32, true)
    table.setUint32(p + 8, frame.size, true)
    table.setUint32(p + 12, offset, true)
    offset += frame.size
  })
  return new Blob([table.buffer, ...frames], { type: 'image/x-icon' })
}

export function renderPreview(cover: StaticSvg, background: Background): Promise<Blob> {
  return renderPng(cover, 1200, 630, 0.7, background)
}

export async function generateFavicons(favicon: File, preview: File | null, name: string): Promise<FaviconPackage> {
  const original = parseStaticSvg(await favicon.text())
  const cover = preview ? parseStaticSvg(await preview.text()) : original
  const pixels = await sample(original)
  const sourceCoverage = coverage(pixels)
  if (!sourceCoverage) throw new Error('Фавикон пустой. Выберите видимый SVG-знак.')
  const opaque = sourceCoverage > 0.95
  // Match svg-favicons defaults: padded icon PNGs always use opaque white.
  const iconBackground: Background = '#ffffff'
  const coverPixels = preview ? await sample(cover) : pixels
  if (!coverPixels.some((v, i) => i % 4 === 3 && v > 32)) throw new Error('Логотип для preview пустой.')
  const previewBackground = chooseBackground(coverPixels)
  const { mask, warning: maskWarning } = await prepareMask(original, opaque)
  // For an opaque logo, preserve its own foreground/background contrast in both themes.
  const faviconSvg = opaque ? new Blob([serializeSvg(original.root)], { type: 'image/svg+xml' }) : themedFavicon(original)
  const entries: ArchiveEntry[] = [
    { name: 'favicon.svg', blob: faviconSvg },
    { name: 'favicon.ico', blob: await makeIco(original) },
    { name: 'mask-icon.svg', blob: new Blob([serializeSvg(mask.root)], { type: 'image/svg+xml' }) },
  ]

  const pngs = [
    ['apple-touch-icon.png', 180, 0.84],
    ['apple-touch-icon-120x120.png', 120, 0.84],
    ['apple-touch-icon-120x120-precomposed.png', 120, 0.84],
    ['apple-touch-icon-512x512.png', 512, 0.84],
    ['google-touch-icon.png', 512, 0.9],
    ['maskable_icon_192.png', 192, 0.55],
    ['maskable_icon_512.png', 512, 0.55],
  ] as const

  for (const [filename, size, scale] of pngs) {
    entries.push({ name: filename, blob: await renderPng(original, size, size, scale, iconBackground) })
  }
  entries.push({ name: 'preview.png', blob: await renderPreview(cover, previewBackground) })

  const manifest = {
    icons: [
      { src: 'google-touch-icon.png', sizes: '512x512', type: 'image/png' },
      { src: 'maskable_icon_192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: 'maskable_icon_512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    name: name.trim(),
    start_url: '/',
  }
  entries.push({ name: 'manifest.json', blob: new Blob([JSON.stringify(manifest, null, 2) + '\n'], { type: 'application/json' }) })
  return { entries, cover, previewBackground, iconBackground, maskWarning }
}
