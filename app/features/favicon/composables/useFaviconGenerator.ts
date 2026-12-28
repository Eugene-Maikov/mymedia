import type { FaviconPackage } from '../lib/generate-favicons'
import { generateFavicons, renderPreview } from '../lib/generate-favicons'
import { createArchive } from '../../../shared/lib/archive'
import { useObjectUrls } from '../../../shared/composables/useObjectUrls'

export interface FaviconAsset {
  name: string
  url: string
  size: number
}

export interface FaviconOutput {
  package: FaviconPackage
  archive: { size: number, url: string }
  assets: FaviconAsset[]
  manifest: string
}

export function useFaviconGenerator() {
  const iconFile = shallowRef<File | null>(null)
  const previewFile = shallowRef<File | null>(null)
  const useIconForPreview = ref(true)
  const dealerName = ref('')
  const busy = ref(false)
  const mounted = ref(false)
  const error = ref('')
  const output = shallowRef<FaviconOutput | null>(null)
  const urls = useObjectUrls()
  let disposed = false

  const disabled = computed(() => !mounted.value || busy.value)
  const canGenerate = computed(() => !!iconFile.value && (useIconForPreview.value || !!previewFile.value) && !disabled.value)
  onMounted(() => {
    mounted.value = true
  })

  function clearOutput() {
    urls.clear()
    output.value = null
  }

  watch([iconFile, previewFile, useIconForPreview, dealerName], () => {
    clearOutput()
    error.value = ''
  })

  async function publish(value: FaviconPackage) {
    const blob = await createArchive(value.entries)
    const text = await value.entries.find(entry => entry.name === 'manifest.json')?.blob.text() ?? ''
    if (disposed) return
    clearOutput()

    output.value = {
      package: value,
      archive: { size: blob.size, url: urls.create(blob) },
      assets: value.entries.map(entry => ({
        name: entry.name, size: entry.blob.size, url: urls.create(entry.blob),
      })),
      manifest: text,
    }
  }

  async function execute(action: () => Promise<FaviconPackage>, fallback: string) {
    if (disabled.value || disposed) return
    busy.value = true
    error.value = ''
    try {
      await publish(await action())
    }
    catch (cause) {
      if (!disposed) error.value = cause instanceof Error ? cause.message : fallback
    }
    finally {
      if (!disposed) busy.value = false
    }
  }

  async function generate() {
    if (!canGenerate.value || !iconFile.value) return
    const icon = iconFile.value
    const preview = useIconForPreview.value ? null : previewFile.value
    const name = dealerName.value
    clearOutput()
    await execute(() => generateFavicons(icon, preview, name), 'Не удалось создать комплект.')
  }

  async function switchPreviewBackground() {
    if (!output.value || disabled.value) return
    const current = output.value.package
    await execute(async () => {
      const previewBackground = current.previewBackground === '#ffffff' ? '#000000' : '#ffffff'
      const blob = await renderPreview(current.cover, previewBackground)
      const entries = current.entries.map(entry => entry.name === 'preview.png' ? { ...entry, blob } : entry)
      return { ...current, entries, previewBackground }
    }, 'Не удалось изменить фон.')
  }

  onBeforeUnmount(() => {
    disposed = true
    clearOutput()
  })

  return {
    iconFile, previewFile, useIconForPreview, dealerName,
    busy, disabled, canGenerate, error, output, generate, switchPreviewBackground,
  }
}
