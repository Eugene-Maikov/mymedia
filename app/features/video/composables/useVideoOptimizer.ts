import type { VideoMetadata, VideoOutput, VideoPhase, VideoPreset, VideoSettings } from '../types'
import type { createVideoEngine } from '../lib/video-engine'
import { createVideoSettings } from '../lib/presets'
import { useObjectUrls } from '../../../shared/composables/useObjectUrls'

type Engine = ReturnType<typeof createVideoEngine>

export function useVideoOptimizer() {
  const file = shallowRef<File | null>(null)
  const metadata = shallowRef<VideoMetadata | null>(null)
  const output = shallowRef<VideoOutput | null>(null)
  const settings = ref<VideoSettings>(createVideoSettings())
  const phase = ref<VideoPhase>('idle')
  const error = ref('')
  const progress = ref(0)
  const mounted = ref(false)
  const urls = useObjectUrls()
  const busy = computed(() => ['loading', 'analyzing', 'processing'].includes(phase.value))
  const canProcess = computed(() => !!file.value && !!metadata.value && !busy.value && mounted.value)
  let engine: Engine | null = null
  let operation = 0
  let disposed = false

  onMounted(() => {
    mounted.value = true
  })

  function releaseEngine() {
    engine?.dispose()
    engine = null
  }

  function clearOutput() {
    urls.clear()
    output.value = null
    progress.value = 0
  }

  function alive(id: number) {
    return !disposed && id === operation
  }

  async function getEngine(id: number): Promise<Engine> {
    if (engine) return engine
    const { createVideoEngine } = await import('../lib/video-engine')
    if (!alive(id)) throw new DOMException('Отменено', 'AbortError')
    engine = createVideoEngine()
    return engine
  }

  function reportError(cause: unknown) {
    const message = cause instanceof Error ? cause.message : String(cause)
    if (/memory|out of bounds|allocation|worker failed|terminated|crashed/i.test(message)) {
      error.value = 'Не удалось завершить обработку. Возможно, устройству не хватает памяти. Попробуйте видео меньшего размера.'
    }
    else if (/failed to fetch|network|import failure|compileerror/i.test(message)) {
      error.value = 'Не удалось загрузить видеодвижок. Проверьте подключение и повторите попытку.'
    }
    else {
      error.value = message || 'Не удалось обработать видео.'
    }
    phase.value = 'error'
  }

  async function selectFile(selected: File) {
    if (busy.value || disposed || !mounted.value) return
    const id = ++operation
    releaseEngine()
    clearOutput()
    error.value = ''
    file.value = selected
    metadata.value = null
    settings.value = createVideoSettings(settings.value.preset)
    phase.value = 'loading'
    try {
      if (!selected.size) throw new Error('Файл пуст.')
      const instance = await getEngine(id)
      const value = await instance.analyze(selected, () => {
        if (alive(id)) phase.value = 'loading'
      }, () => {
        if (alive(id)) phase.value = 'analyzing'
      })
      if (!alive(id)) return
      metadata.value = value
      settings.value.duration = Math.min(settings.value.duration, value.duration)
      phase.value = 'ready'
    }
    catch (cause) {
      if (!alive(id)) return
      releaseEngine()
      reportError(cause)
    }
  }

  function selectPreset(preset: VideoPreset) {
    if (busy.value) return
    settings.value = createVideoSettings(preset)
    if (metadata.value) settings.value.duration = Math.min(settings.value.duration, metadata.value.duration)
    error.value = ''
  }

  async function process() {
    if (!canProcess.value || !file.value || !metadata.value) return
    const id = ++operation
    const source = file.value
    const info = metadata.value
    const options = { ...settings.value }
    clearOutput()
    error.value = ''
    phase.value = 'loading'
    try {
      const instance = await getEngine(id)
      const result = await instance.process(source, info, options, () => {
        if (alive(id)) phase.value = 'loading'
      }, (value) => {
        if (!alive(id)) return
        phase.value = 'processing'
        progress.value = Math.round(value * 100)
      })
      if (!alive(id)) return
      output.value = {
        name: result.name,
        url: urls.create(result.blob),
        size: result.blob.size,
        mimeType: result.blob.type,
        metadata: result.metadata,
        durationMs: result.durationMs,
      }
      phase.value = 'done'
    }
    catch (cause) {
      if (!alive(id)) return
      reportError(cause)
    }
    finally {
      if (alive(id)) releaseEngine()
    }
  }

  function cancel() {
    if (!busy.value) return
    operation++
    releaseEngine()
    clearOutput()
    error.value = 'Обработка отменена.'
    phase.value = metadata.value ? 'ready' : 'idle'
    if (!metadata.value) file.value = null
  }

  watch(settings, () => {
    if (busy.value || !metadata.value) return
    clearOutput()
    error.value = ''
    phase.value = 'ready'
  }, { deep: true })

  onBeforeUnmount(() => {
    disposed = true
    operation++
    releaseEngine()
    clearOutput()
  })

  return { file, metadata, output, settings, phase, error, progress, busy, mounted, canProcess, selectFile, selectPreset, process, cancel }
}
