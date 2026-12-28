import { canvasToBlob, createCanvas, releaseCanvas } from '../../../shared/lib/canvas'
import { createWebpWorkerPool, WorkerUnavailable } from './webp-worker'

export const WEBP_QUALITY = 0.75

export interface WebpResult {
  blob: Blob
  width: number
  height: number
  backend: 'canvas-native' | 'worker-native' | 'worker-wasm'
}

async function isSupportedImage(source: Blob): Promise<boolean> {
  const bytes = new Uint8Array(await source.slice(0, 8).arrayBuffer())
  const isJpeg = bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF
  const pngSignature = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]
  return isJpeg || pngSignature.every((byte, index) => bytes[index] === byte)
}

let nativeSupport: Promise<boolean> | undefined

function supportsNativeWebp(): Promise<boolean> {
  nativeSupport ??= (async () => {
    const { canvas } = createCanvas(1, 1)
    try {
      await canvasToBlob(canvas, 'image/webp', WEBP_QUALITY)
      return true
    }
    catch {
      return false
    }
    finally {
      releaseCanvas(canvas)
    }
  })()

  return nativeSupport
}

export function createWebpConverter(mode: 'worker' | 'main' = 'worker') {
  const pool = createWebpWorkerPool()
  let workerAvailable = mode === 'worker' && typeof Worker !== 'undefined'

  async function convert(source: Blob, quality = WEBP_QUALITY): Promise<WebpResult> {
    if (!await isSupportedImage(source)) throw new Error('Поддерживаются только JPG и PNG.')

    if (workerAvailable) {
      try {
        const result = await pool.run({ kind: 'file', source, quality })
        if (result) return result
        workerAvailable = false
      }
      catch (error) {
        if (!(error instanceof WorkerUnavailable)) throw error
        workerAvailable = false
      }
    }

    let bitmap: ImageBitmap
    try {
      bitmap = await createImageBitmap(source)
    }
    catch {
      throw new Error('Не удалось прочитать изображение.')
    }

    try {
      const { width, height } = bitmap
      const { canvas, context } = createCanvas(width, height)
      try {
        context.drawImage(bitmap, 0, 0)
        bitmap.close()

        if (await supportsNativeWebp()) {
          return { blob: await canvasToBlob(canvas, 'image/webp', quality), width, height, backend: 'canvas-native' }
        }

        const pixels = context.getImageData(0, 0, width, height)
        // The worker receives the transferred pixels; the canvas need not stay alive.
        releaseCanvas(canvas)
        const data = pixels.data.buffer as ArrayBuffer
        const fallback = await pool.run({ kind: 'pixels', pixels: data, width, height, quality }, [data])
        if (!fallback) throw new Error('Резервный WebP-кодировщик недоступен.')
        return fallback
      }
      finally {
        releaseCanvas(canvas)
      }
    }
    finally {
      bitmap.close()
    }
  }

  return { convert, dispose: pool.dispose }
}
