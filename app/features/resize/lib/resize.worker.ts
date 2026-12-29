import type { ResizeResult, ResizeSettings } from '../types'
import { resizeImage } from './resize-image'

export type ResizeReply = { result: ResizeResult } | { error: string } | { unsupported: true }

const scope = globalThis as unknown as {
  onmessage: (event: MessageEvent<{ source: Blob, settings: ResizeSettings }>) => void
  postMessage: (message: ResizeReply) => void
}

scope.onmessage = async ({ data }) => {
  if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') {
    scope.postMessage({ unsupported: true })
    return
  }

  try {
    scope.postMessage({ result: await resizeImage(data.source, data.settings, true) })
  }
  catch (cause) {
    scope.postMessage({ error: cause instanceof Error ? cause.message : 'Не удалось уменьшить изображение.' })
  }
}
