import type { StaticSvg } from './svg-validation'
import { serializeSvg } from './svg-validation'
import { canvasToBlob, createCanvas, releaseCanvas } from '../../../shared/lib/canvas'

export type Background = '#ffffff' | '#000000'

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

    const { canvas, context } = createCanvas(width, height)
    try {
      if (background) {
        context.fillStyle = background
        context.fillRect(0, 0, width, height)
      }
      context.drawImage(image, Math.round((width - w) / 2), Math.round((height - h) / 2), w, h)
      return canvas
    }
    catch (error) {
      releaseCanvas(canvas)
      throw error
    }
  }
  finally {
    URL.revokeObjectURL(url)
  }
}

export async function renderPng(svg: StaticSvg, w: number, h: number, scale = 1, background?: Background): Promise<Blob> {
  const canvas = await drawSvg(svg, w, h, scale, background)
  try {
    return await canvasToBlob(canvas, 'image/png')
  }
  finally {
    releaseCanvas(canvas)
  }
}

export async function sampleSvg(svg: StaticSvg): Promise<Uint8ClampedArray<ArrayBuffer>> {
  const canvas = await drawSvg(svg, 128, 128)
  try {
    const context = canvas.getContext('2d')!
    return new Uint8ClampedArray(context.getImageData(0, 0, 128, 128).data)
  }
  finally {
    releaseCanvas(canvas)
  }
}
