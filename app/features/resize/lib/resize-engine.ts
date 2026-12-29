import type { ResizeReply } from './resize.worker'
import type { ResizeResult, ResizeSettings } from '../types'
import { resizeImage } from './resize-image'

export function createResizeEngine() {
  let worker: Worker | null = null
  let rejectPending: ((error: Error) => void) | null = null
  let disposed = false
  let useWorker = typeof Worker !== 'undefined'

  async function resize(source: Blob, settings: ResizeSettings): Promise<ResizeResult> {
    if (disposed) throw new Error('Обработка отменена.')
    if (useWorker) {
      try {
        worker ??= new Worker(new URL('./resize.worker.ts', import.meta.url), { type: 'module' })
      }
      catch {
        useWorker = false
      }
    }

    if (worker) {
      const active = worker
      const reply = await new Promise<ResizeReply>((resolve, reject) => {
        rejectPending = reject
        active.onmessage = ({ data }: MessageEvent<ResizeReply>) => resolve(data)
        active.onerror = () => resolve({ unsupported: true })
        active.onmessageerror = () => resolve({ unsupported: true })
        try {
          active.postMessage({ source, settings })
        }
        catch {
          resolve({ unsupported: true })
        }
      })
      rejectPending = null
      if ('result' in reply) return reply.result
      if ('error' in reply) throw new Error(reply.error)
      active.terminate()
      worker = null
      useWorker = false
    }

    if (disposed) throw new Error('Обработка отменена.')
    return resizeImage(source, settings, false)
  }

  function dispose() {
    disposed = true
    worker?.terminate()
    worker = null
    rejectPending?.(new Error('Обработка отменена.'))
    rejectPending = null
  }

  return { resize, dispose }
}
