import type { WorkerRequest, WorkerReply } from './webp.worker'

type Conversion = Extract<WorkerReply, { result: unknown }>['result']

interface Task {
  id: number
  resolve: (result: Conversion | null) => void
  reject: (cause: Error) => void
}

interface Slot {
  worker: Worker
  task: Task | null
}

export class WorkerUnavailable extends Error {}

/** One reusable worker per active conversion. runQueue bounds the number of slots. */
export function createWebpWorkerPool() {
  const slots = new Set<Slot>()
  let nextId = 0

  function terminate(slot: Slot, cause: Error) {
    slot.worker.terminate()
    slot.task?.reject(cause)
    slot.task = null
    slots.delete(slot)
  }

  function getSlot(): Slot {
    for (const slot of slots) {
      if (!slot.task) return slot
    }

    let worker: Worker
    try {
      worker = new Worker(new URL('./webp.worker.ts', import.meta.url), { type: 'module' })
    }
    catch {
      throw new WorkerUnavailable('Не удалось запустить WebP Worker.')
    }

    const slot: Slot = { worker, task: null }
    worker.onmessage = ({ data }: MessageEvent<WorkerReply>) => {
      const task = slot.task
      if (!task || task.id !== data.id) return
      slot.task = null
      if ('error' in data) task.reject(new Error(data.error))
      else task.resolve('unsupported' in data ? null : data.result)
    }
    worker.onerror = () => terminate(slot, new WorkerUnavailable('WebP Worker недоступен.'))
    worker.onmessageerror = () => terminate(slot, new Error('Ошибка обмена данными с WebP Worker.'))
    slots.add(slot)
    return slot
  }

  async function run(job: WorkerRequest, transfer: Transferable[] = []): Promise<Conversion | null> {
    const slot = getSlot()
    const id = ++nextId
    return new Promise((resolve, reject) => {
      slot.task = { id, resolve, reject }
      try {
        slot.worker.postMessage({ ...job, id }, transfer)
      }
      catch (cause) {
        terminate(slot, cause instanceof Error ? cause : new Error('Ошибка передачи изображения.'))
      }
    })
  }

  function dispose(reason = new Error('Обработка отменена.')) {
    for (const slot of slots) terminate(slot, reason)
  }

  return { run, dispose }
}
