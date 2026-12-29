import type { ResizeResult, ResizeSettings } from '../types'
import { canvasToBlob, createCanvas, releaseCanvas } from '../../../shared/lib/canvas'
import { detectImageMime, fitImageDimensions } from './resize-plan'

const QUALITY = 0.92

export async function resizeImage(source: Blob, settings: ResizeSettings, offscreen: boolean): Promise<ResizeResult> {
  const mime = await detectImageMime(source)
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(source, { imageOrientation: 'from-image' })
  }
  catch {
    throw new Error('Не удалось прочитать изображение.')
  }

  try {
    const before = { width: bitmap.width, height: bitmap.height }
    const after = fitImageDimensions(before.width, before.height, settings)
    if (before.width === after.width && before.height === after.height) {
      return { blob: source.slice(0, source.size, mime), mime, before, after, unchanged: true }
    }

    const target = offscreen ? new OffscreenCanvas(after.width, after.height) : createCanvas(after.width, after.height).canvas
    try {
      const context = target.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null
      if (!context) throw new Error('Не удалось создать Canvas.')
      context.imageSmoothingEnabled = true
      context.imageSmoothingQuality = 'high'
      context.drawImage(bitmap, 0, 0, after.width, after.height)
      bitmap.close()

      let blob: Blob
      try {
        blob = offscreen
          ? await (target as OffscreenCanvas).convertToBlob({ type: mime, quality: QUALITY })
          : await canvasToBlob(target as HTMLCanvasElement, mime, QUALITY)
        if (blob.type !== mime) throw new Error('Формат не поддерживается браузером.')
      }
      catch (cause) {
        if (mime !== 'image/webp') throw cause
        const { default: encode } = await import('@jsquash/webp/encode.js')
        const pixels = context.getImageData(0, 0, after.width, after.height)
        blob = new Blob([await encode(pixels, { quality: QUALITY * 100, alpha_quality: 100 })], { type: mime })
      }

      return { blob, mime, before, after, unchanged: false }
    }
    finally {
      if (offscreen) {
        target.width = 0
        target.height = 0
      }
      else {
        releaseCanvas(target as HTMLCanvasElement)
      }
    }
  }
  finally {
    bitmap.close()
  }
}
