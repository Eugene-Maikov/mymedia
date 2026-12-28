import type { BatchItem, BatchPhase, BatchView } from '../types'
import type { ArchiveEntry } from '../../../shared/lib/archive'
import { createArchive } from '../../../shared/lib/archive'
import { triggerDownload } from '../../../shared/lib/download'
import { runQueue } from '../../../shared/lib/run-queue'
import { useObjectUrls } from '../../../shared/composables/useObjectUrls'
import { createWebpConverter } from '../lib/convert-to-webp'
import { createWebpNames, getWebpArchiveName } from '../lib/webp-names'

// Tune only from the reproducible benchmark; keep peak memory bounded.
export const WEBP_CONCURRENCY = 2

function getConcurrency(): number {
  const device = navigator as Navigator & { deviceMemory?: number }
  // Prefer a single active image on devices reporting limited CPU or memory.
  return (device.hardwareConcurrency > 0 && device.hardwareConcurrency <= 2)
    || (device.deviceMemory !== undefined && device.deviceMemory <= 4)
    ? 1
    : WEBP_CONCURRENCY
}

export function useWebpBatch() {
  const items = ref<BatchItem[]>([])
  const phase = ref<BatchPhase>('idle')
  const archive = ref<BatchView['archive']>(null)
  const archiveError = ref('')
  const durationMs = ref(0)
  const urls = useObjectUrls()
  const outputs = new Map<number, ArchiveEntry>()
  const controller = new AbortController()
  const converter = createWebpConverter()
  const busy = computed(() => phase.value === 'converting' || phase.value === 'archiving')
  const stats = computed(() => {
    let done = 0
    let errors = 0
    let before = 0
    let after = 0

    for (const item of items.value) {
      if (item.status === 'error') errors++
      if (item.status === 'done') {
        done++
        before += item.originalSize
        after += item.result.outputSize
      }
    }

    return { done, errors, finished: done + errors, before, after, savings: before ? (1 - after / before) * 100 : 0 }
  })

  const view = computed<BatchView>(() => ({
    items: items.value, phase: phase.value, busy: busy.value,
    archive: archive.value, archiveError: archiveError.value, durationMs: durationMs.value,
    stats: stats.value,
  }))

  function reset() {
    urls.clear()
    outputs.clear()
    items.value = []
    phase.value = 'idle'
    archive.value = null
    archiveError.value = ''
    durationMs.value = 0
  }

  async function packSuccessfulFiles() {
    if (phase.value === 'archiving' || controller.signal.aborted || archive.value) return
    if (!outputs.size) {
      phase.value = 'complete'
      return
    }

    phase.value = 'archiving'
    archiveError.value = ''
    try {
      // Completion order may differ from input order under parallel processing.
      const entries = [...outputs.entries()].sort(([a], [b]) => a - b).map(([, entry]) => entry)
      const blob = await createArchive(entries)
      if (controller.signal.aborted) return
      const value = { name: getWebpArchiveName(), url: urls.create(blob), size: blob.size }
      archive.value = value
      outputs.clear()
      phase.value = 'complete'
      try {
        triggerDownload(value.url, value.name)
      }
      catch {
        // A manually downloadable archive is already ready.
      }
    }
    catch (cause) {
      if (controller.signal.aborted) return
      archiveError.value = cause instanceof Error ? cause.message : 'Не удалось создать ZIP.'
      phase.value = 'archive-error'
    }
  }

  async function processFiles(files: File[]) {
    if (!files.length || busy.value || controller.signal.aborted) return
    reset()
    const names = createWebpNames(files.map(file => file.name))
    items.value = files.map((file, id) => ({
      id, sourceName: file.name, outputName: names[id]!, originalSize: file.size, status: 'pending',
    }))

    phase.value = 'converting'
    const start = performance.now()
    try {
      await runQueue(files, getConcurrency(), async (file, index) => {
        const item = items.value[index]!
        items.value[index] = { ...item, status: 'processing' }

        try {
          const converted = await converter.convert(file)
          if (controller.signal.aborted) return
          outputs.set(index, { name: item.outputName, blob: converted.blob })
          items.value[index] = {
            ...item, status: 'done',
            result: {
              outputSize: converted.blob.size,
              savings: (1 - converted.blob.size / file.size) * 100,
              width: converted.width,
              height: converted.height,
            },
          }
        }
        catch (cause) {
          if (controller.signal.aborted) return
          items.value[index] = {
            ...item, status: 'error', error: cause instanceof Error ? cause.message : 'Ошибка обработки изображения.',
          }
        }
      }, controller.signal)
      if (!controller.signal.aborted) await packSuccessfulFiles()
    }
    finally {
      converter.dispose()
      if (!controller.signal.aborted) durationMs.value = performance.now() - start
    }
  }

  onBeforeUnmount(() => {
    controller.abort()
    converter.dispose()
    reset()
  })

  return { view, processFiles, packSuccessfulFiles }
}
