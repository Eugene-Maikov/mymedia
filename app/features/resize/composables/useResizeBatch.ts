import type { ResizeItem, ResizeSettings } from '../types'
import type { ArchiveEntry } from '../../../shared/lib/archive'
import { createArchive } from '../../../shared/lib/archive'
import { useObjectUrls } from '../../../shared/composables/useObjectUrls'
import { triggerDownload } from '../../../shared/lib/download'
import { datedArchiveName, uniqueFileNames } from '../../../shared/lib/file-names'
import { createResizeEngine } from '../lib/resize-engine'
import { resizeName } from '../lib/resize-plan'

export function useResizeBatch() {
  const files = shallowRef<File[]>([])
  const items = ref<ResizeItem[]>([])
  const busy = ref(false)
  const archiving = ref(false)
  const attempted = ref(false)
  const archive = ref<{ name: string, url: string } | null>(null)
  const archiveError = ref('')
  const urls = useObjectUrls()
  let engine: ReturnType<typeof createResizeEngine> | null = null
  let disposed = false
  let outputs: ArchiveEntry[] = []
  const finished = computed(() => items.value.filter(item => item.status === 'done' || item.status === 'error').length)

  function resetResults() {
    urls.clear()
    outputs = []
    archive.value = null
    archiveError.value = ''
    attempted.value = false
    items.value = files.value.map((file, id) => ({ id, name: file.name, size: file.size, status: 'pending' }))
  }

  function selectFiles(selected: File[]) {
    if (busy.value) return
    files.value = selected
    resetResults()
  }

  async function pack() {
    if (!outputs.length || disposed || archiving.value || archive.value) return
    busy.value = true
    archiving.value = true
    archiveError.value = ''
    try {
      const names = uniqueFileNames(outputs.map(entry => entry.name))
      const blob = await createArchive(outputs.map((entry, index) => ({ ...entry, name: names[index]! })))
      if (disposed) return
      archive.value = { name: datedArchiveName('mymedia-resize'), url: urls.create(blob) }
      outputs = []
      try {
        triggerDownload(archive.value.url, archive.value.name)
      }
      catch {
        // ZIP доступен по ссылке для повторного скачивания.
      }
    }
    catch (cause) {
      if (!disposed) archiveError.value = cause instanceof Error ? cause.message : 'Не удалось создать ZIP.'
    }
    finally {
      archiving.value = false
      busy.value = false
    }
  }

  async function process(settings: ResizeSettings) {
    if (busy.value || !files.value.length || disposed) return
    resetResults()
    attempted.value = true
    busy.value = true
    const active = createResizeEngine()
    engine = active
    try {
      for (const [index, file] of files.value.entries()) {
        if (disposed) break
        const item = items.value[index]!
        item.status = 'processing'
        try {
          const { blob, ...result } = await active.resize(file, settings)
          if (disposed) break
          outputs.push({ name: resizeName(file.name, result.mime), blob })
          item.result = { ...result, size: blob.size }
          item.status = 'done'
        }
        catch (cause) {
          if (disposed) break
          item.status = 'error'
          item.error = cause instanceof Error ? cause.message : 'Ошибка обработки изображения.'
        }
      }
    }
    finally {
      active.dispose()
      engine = null
      busy.value = false
    }

    if (!disposed) await pack()
  }

  onBeforeUnmount(() => {
    disposed = true
    engine?.dispose()
    outputs = []
  })

  return { files, items, busy, archiving, attempted, archive, archiveError, finished, selectFiles, resetResults, process, pack }
}
