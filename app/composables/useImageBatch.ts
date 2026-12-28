import { convertToWebp } from '../utils/convert-to-webp'
import { createWebpArchive, getArchiveName } from '../utils/create-webp-archive'

type ImageStatus = 'pending' | 'processing' | 'done' | 'error'

interface BatchResult {
  blob: Blob | null
  outputSize: number
  savings: number
  width: number
  height: number
}

interface BatchItem {
  id: number
  sourceName: string
  outputName: string
  originalSize: number
  status: ImageStatus
  result: BatchResult | null
  error: string
}

function getUniqueWebpName(sourceName: string, usedNames: Set<string>): string {
  // Keep archive entries flat and reserve names case-insensitively.
  const stem = sourceName.replace(/\.[^.]+$/, '').replace(/[\\/\x00-\x1f\x7f]/g, '_') || 'image'
  let name = `${stem}.webp`
  let suffix = 2

  while (usedNames.has(name.toLowerCase())) {
    name = `${stem}-${suffix++}.webp`
  }

  usedNames.add(name.toLowerCase())
  return name
}

export function useImageBatch() {
  const items = ref<BatchItem[]>([])
  const processing = ref(false)
  const archiving = ref(false)
  const archive = ref<{ name: string, url: string, size: number } | null>(null)
  const archiveError = ref('')
  const durationMs = ref(0)
  const doneCount = computed(() => items.value.filter(item => item.status === 'done').length)
  const errorCount = computed(() => items.value.filter(item => item.status === 'error').length)
  const finishedCount = computed(() => doneCount.value + errorCount.value)
  let disposed = false

  function reset() {
    if (archive.value) URL.revokeObjectURL(archive.value.url)
    archive.value = null
    archiveError.value = ''
    items.value = []
    durationMs.value = 0
  }

  async function packSuccessfulFiles() {
    if (archiving.value || disposed || archive.value) return

    const entries = items.value.flatMap(item =>
      item.result?.blob ? [{ name: item.outputName, blob: item.result.blob }] : [],
    )
    if (!entries.length) return

    archiving.value = true
    archiveError.value = ''

    try {
      const blob = await createWebpArchive(entries)
      if (disposed) return

      archive.value = {
        name: getArchiveName(),
        url: URL.createObjectURL(blob),
        size: blob.size,
      }

      // The archive now contains the output bytes; keep only row statistics.
      for (const item of items.value) {
        if (item.result) item.result.blob = null
      }

      const link = document.createElement('a')
      link.href = archive.value.url
      link.download = archive.value.name
      document.body.appendChild(link)
      try {
        link.click()
      } finally {
        link.remove()
      }
    } catch (cause) {
      if (!disposed) {
        archiveError.value = cause instanceof Error ? cause.message : 'Не удалось создать ZIP.'
      }
    } finally {
      if (!disposed) archiving.value = false
    }
  }

  async function processFiles(files: File[]) {
    if (!files.length || processing.value || archiving.value || disposed) return

    reset()
    const usedNames = new Set<string>()
    items.value = files.map((file, id) => ({
      id,
      sourceName: file.name,
      outputName: getUniqueWebpName(file.name, usedNames),
      originalSize: file.size,
      status: 'pending',
      result: null,
      error: '',
    }))

    processing.value = true
    const startedAt = performance.now()

    try {
      // Start with a sequential queue: one decoded bitmap/canvas at a time.
      for (const [index, file] of files.entries()) {
        if (disposed) return
        const item = items.value[index]
        if (!item) continue
        item.status = 'processing'

        try {
          const converted = await convertToWebp(file)
          if (disposed) return

          item.result = {
            blob: converted.blob,
            outputSize: converted.blob.size,
            savings: (1 - converted.blob.size / file.size) * 100,
            width: converted.width,
            height: converted.height,
          }
          item.status = 'done'
        } catch (cause) {
          if (disposed) return
          item.error = cause instanceof Error ? cause.message : 'Ошибка обработки изображения.'
          item.status = 'error'
        }
      }
      await packSuccessfulFiles()
    } finally {
      if (!disposed) {
        durationMs.value = performance.now() - startedAt
        processing.value = false
      }
    }
  }

  onBeforeUnmount(() => {
    disposed = true
    reset()
  })

  return { items, processing, archiving, archive, archiveError, durationMs, doneCount, errorCount, finishedCount, processFiles, packSuccessfulFiles }
}
