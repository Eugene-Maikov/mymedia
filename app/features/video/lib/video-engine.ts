import type { FFmpeg } from '@ffmpeg/ffmpeg'
import type { VideoMetadata, VideoResult, VideoSettings } from '../types'
import coreAsset from '@ffmpeg/core?url'
import wasmAsset from '@ffmpeg/core/wasm?url'
import workerAsset from '@ffmpeg/ffmpeg/worker?worker&url'
import { parseVideoMetadata } from './video-metadata'
import { createVideoPlan } from './video-plan'

const INPUT_DIR = '/input'
const PROBE_FILE = '/probe.json'

function localUrl(asset: string): string {
  return new URL(asset, window.location.href).href
}

function inputExtension(file: File): string {
  const extension = file.name.split('.').pop()?.toLowerCase()
  return extension && /^[a-z0-9]{1,8}$/.test(extension) ? extension : 'video'
}

async function deleteIfPresent(ffmpeg: FFmpeg, path: string) {
  try {
    if (ffmpeg.loaded) await ffmpeg.deleteFile(path)
  }
  catch {
    // Файл мог не создаться при ошибке кодирования.
  }
}

async function readMetadata(ffmpeg: FFmpeg, path: string, requireDuration = true) {
  try {
    const code = await ffmpeg.ffprobe(['-v', 'error', '-show_streams', '-show_format', '-of', 'json', path, '-o', PROBE_FILE])
    if (code !== 0) throw new Error('Не удалось прочитать видео. Проверьте формат и целостность файла.')
    const data = await ffmpeg.readFile(PROBE_FILE, 'utf8')
    if (typeof data !== 'string') throw new Error('Не удалось прочитать метаданные.')
    return parseVideoMetadata(data, requireDuration)
  }
  finally {
    await deleteIfPresent(ffmpeg, PROBE_FILE)
  }
}

export function createVideoEngine() {
  let core: FFmpeg | null = null
  let stopped = false

  async function load(onLoading: () => void): Promise<FFmpeg> {
    if (stopped) throw new DOMException('Отменено', 'AbortError')
    if (core?.loaded) return core

    onLoading()
    const { FFmpeg } = await import('@ffmpeg/ffmpeg')
    if (stopped) throw new DOMException('Отменено', 'AbortError')
    const ffmpeg = new FFmpeg()
    core = ffmpeg
    try {
      await ffmpeg.load({
        coreURL: localUrl(coreAsset),
        wasmURL: localUrl(wasmAsset),
        classWorkerURL: localUrl(workerAsset),
        threads: 1,
      })
      await ffmpeg.createDir(INPUT_DIR)
      return ffmpeg
    }
    catch (error) {
      ffmpeg.terminate()
      core = null
      throw error
    }
  }

  async function withInput<T>(file: File, onLoading: () => void, run: (ffmpeg: FFmpeg, path: string) => Promise<T>): Promise<T> {
    const ffmpeg = await load(onLoading)
    const basename = `source.${inputExtension(file)}`
    const path = `${INPUT_DIR}/${basename}`
    const { FFFSType } = await import('@ffmpeg/ffmpeg')
    let mounted = false
    try {
      mounted = await ffmpeg.mount(FFFSType.WORKERFS, { blobs: [{ name: basename, data: file }] }, INPUT_DIR)
      if (!mounted) await ffmpeg.writeFile(path, new Uint8Array(await file.arrayBuffer()))
      return await run(ffmpeg, path)
    }
    finally {
      if (ffmpeg.loaded) {
        if (mounted) await ffmpeg.unmount(INPUT_DIR)
        else await deleteIfPresent(ffmpeg, path)
      }
    }
  }

  async function analyze(file: File, onLoading: () => void, onAnalyze: () => void) {
    return withInput(file, onLoading, (ffmpeg, path) => {
      onAnalyze()
      return readMetadata(ffmpeg, path)
    })
  }

  async function process(file: File, metadata: VideoMetadata, settings: VideoSettings, onLoading: () => void, onProgress: (value: number) => void): Promise<VideoResult> {
    const started = performance.now()
    return withInput(file, onLoading, async (ffmpeg, inputPath) => {
      const plan = createVideoPlan(inputPath, file.name, metadata, settings)
      let completed = 0
      let weight = 0
      let previous = 0
      const log: string[] = []
      const handleLog = ({ message }: { message: string }) => {
        if (/error|invalid|failed|unsupported|not found|unknown encoder|cannot/i.test(message)) {
          log.push(message.trim())
          if (log.length > 4) log.shift()
        }
      }
      const handleProgress = ({ time, progress }: { time: number, progress: number }) => {
        const byTime = plan.expectedDuration > 0 ? time / 1_000_000 / plan.expectedDuration : progress
        const ratio = Math.max(0, Math.min(1, Number.isFinite(byTime) ? byTime : 0))
        const next = Math.min(0.98, completed + weight * ratio)
        previous = Math.max(previous, next)
        onProgress(previous)
      }
      ffmpeg.on('log', handleLog)
      ffmpeg.on('progress', handleProgress)
      try {
        onProgress(0)
        for (const step of plan.steps) {
          weight = step.weight
          const code = await ffmpeg.exec(step.args)
          if (code !== 0) throw new Error(`Не удалось обработать видео.${log.length ? ' ' + log.at(-1) : ''}`)
          completed += weight
          onProgress(Math.min(0.98, completed))
        }
        ffmpeg.off('progress', handleProgress)
        const resultMetadata = await readMetadata(ffmpeg, plan.outputPath, false)
        const bytes = await ffmpeg.readFile(plan.outputPath)
        if (typeof bytes === 'string' || !bytes.byteLength) throw new Error('Результирующий файл пуст.')
        const data = bytes.buffer instanceof ArrayBuffer ? new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength) : new Uint8Array(bytes)
        const blob = new Blob([data], { type: plan.mimeType })
        onProgress(1)
        return {
          name: plan.name,
          blob,
          metadata: resultMetadata,
          durationMs: Math.round(performance.now() - started),
        }
      }
      finally {
        ffmpeg.off('log', handleLog)
        ffmpeg.off('progress', handleProgress)
        for (const path of plan.cleanup) await deleteIfPresent(ffmpeg, path)
      }
    })
  }

  function dispose() {
    stopped = true
    core?.terminate()
    core = null
  }

  return { analyze, process, dispose }
}
