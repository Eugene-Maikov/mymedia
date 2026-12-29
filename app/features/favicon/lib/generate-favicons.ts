import type { ArchiveEntry } from '../../../shared/lib/archive'
import type { StaticSvg } from './svg-validation'
import { parseStaticSvg, serializeSvg } from './svg-validation'
import { themedFavicon, maskSvg } from './svg-variants'
import { renderPng, sampleSvg } from './render-svg'
import type { Background } from './render-svg'
import { ICON_SPECS, createManifest } from './favicon-specs'
import { makeIco } from './ico'

export interface FaviconPackage {
  entries: ArchiveEntry[]
  cover: StaticSvg
  previewBackground: Background
  maskWarning: string
}

function coverage(pixels: Uint8ClampedArray): number {
  let covered = 0
  for (let i = 3; i < pixels.length; i += 4) if (pixels[i]! > 32) covered++
  return covered / (pixels.length / 4)
}

// A solid silhouette is safe only when the original mark is single-colored.
// Two contrasting painted colors may carry essential details inside the same outline.
function hasMultipleColors(pixels: Uint8ClampedArray): boolean {
  let first: [number, number, number] | undefined
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3]! < 64) continue
    const color: [number, number, number] = [pixels[i]!, pixels[i + 1]!, pixels[i + 2]!]
    first ??= color
    if (color.some((channel, index) => Math.abs(channel - first![index]!) > 32)) return true
  }
  return false
}

function paintShapes(root: SVGSVGElement) {
  return Array.from(root.querySelectorAll('path,rect,circle,ellipse,line,polygon,polyline,use'))
    .filter(shape => !shape.closest('defs,clipPath,mask,pattern,filter,symbol'))
}

async function prepareMask(original: StaticSvg, opaque: boolean, multicolor: boolean): Promise<{ mask: StaticSvg, warning: string }> {
  // Match the Expert template for multicolor marks with transparent surroundings.
  // Preserve the original contrast instead of merging all shapes into one silhouette.
  if (!opaque) return { mask: multicolor ? original : await maskSvg(original), warning: '' }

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
      // Hide shapes rather than removing siblings: CSS child selectors stay valid.
      for (const shape of isolatedShapes.slice(1)) (shape as SVGElement).style.setProperty('opacity', '0', 'important')
      if (coverage(await sampleSvg({ ...original, root: isolated })) > 0.95) {
        (first as SVGElement).style.setProperty('opacity', '0', 'important')
        const remaining = { ...original, root }
        const remainingCoverage = coverage(await sampleSvg(remaining))
        if (remainingCoverage > 0 && remainingCoverage <= 0.95) {
          return { mask: await maskSvg(remaining), warning: '' }
        }
      }
    }
  }
  catch {
    // Mask inference is optional; it must never stop the rest of the package.
  }

  return {
    mask: await maskSvg(original),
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

export function renderPreview(cover: StaticSvg, background: Background): Promise<Blob> {
  return renderPng(cover, 1200, 630, 0.7, background)
}

export async function generateFavicons(favicon: File, preview: File | null, name: string): Promise<FaviconPackage> {
  const original = parseStaticSvg(await favicon.text())
  const cover = preview ? parseStaticSvg(await preview.text()) : original
  const pixels = await sampleSvg(original)
  const sourceCoverage = coverage(pixels)
  if (!sourceCoverage) throw new Error('Фавикон пустой. Выберите видимый SVG-знак.')
  const opaque = sourceCoverage > 0.95
  const multicolor = hasMultipleColors(pixels)
  const coverPixels = preview ? await sampleSvg(cover) : pixels
  if (!coverPixels.some((v, i) => i % 4 === 3 && v > 32)) throw new Error('Логотип для preview пустой.')
  const previewBackground = chooseBackground(coverPixels)
  const { mask, warning: maskWarning } = await prepareMask(original, opaque, multicolor)
  // Preserve contrast for opaque and multicolor logos in both themes.
  const faviconSvg = opaque || multicolor ? new Blob([serializeSvg(original.root)], { type: 'image/svg+xml' }) : await themedFavicon(original)
  const entries: ArchiveEntry[] = [
    { name: 'favicon.svg', blob: faviconSvg },
    { name: 'favicon.ico', blob: await makeIco(original) },
    { name: 'mask-icon.svg', blob: new Blob([serializeSvg(mask.root)], { type: 'image/svg+xml' }) },
  ]

  // Match the Expert assets: render at full size, keep the SVG alpha and reuse identical sizes.
  const rendered = new Map<number, Blob>()
  for (const spec of ICON_SPECS) {
    let blob = rendered.get(spec.size)
    if (!blob) {
      blob = await renderPng(original, spec.size, spec.size)
      rendered.set(spec.size, blob)
    }
    entries.push({ name: spec.name, blob })
  }
  entries.push({ name: 'preview.png', blob: await renderPreview(cover, previewBackground) })

  const manifest = createManifest(name)
  entries.push({ name: 'manifest.json', blob: new Blob([JSON.stringify(manifest, null, 2) + '\n'], { type: 'application/json' }) })
  return { entries, cover, previewBackground, maskWarning }
}
