import type { VideoMetadata, VideoSettings } from '../types'

const QUALITY = {
  high: { mp4: 20, webm: 25 },
  balanced: { mp4: 24, webm: 32 },
  small: { mp4: 29, webm: 38 },
} as const

const MIME: Record<string, string> = {
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
  mkv: 'video/x-matroska',
  avi: 'video/x-msvideo',
  gif: 'image/gif',
  webp: 'image/webp',
}

export interface VideoStep {
  args: string[]
  weight: number
}

export interface VideoPlan {
  steps: VideoStep[]
  outputPath: string
  name: string
  mimeType: string
  expectedDuration: number
  cleanup: string[]
}

export function fitVideoDimensions(width: number, height: number, maxSide: number, even = false) {
  const ratio = maxSide > 0 ? Math.min(1, maxSide / Math.max(width, height)) : 1
  const resize = ratio < 1
  const round = (value: number) => even && resize ? Math.max(2, Math.floor(value / 2) * 2) : Math.max(1, Math.round(value))
  return { width: round(width * ratio), height: round(height * ratio) }
}

function mutedExtension(metadata: VideoMetadata, sourceName: string): string {
  const format = metadata.formatName.split(',')
  const extension = sourceName.split('.').pop()?.toLowerCase()
  if (format.includes('mov') || format.includes('mp4')) return extension === 'mov' ? 'mov' : 'mp4'
  if (format.includes('matroska') || format.includes('webm')) return extension === 'webm' ? 'webm' : 'mkv'
  if (format.includes('avi')) return 'avi'
  return 'mkv'
}

function createOutputName(sourceName: string, suffix: string, extension: string) {
  const stem = sourceName.replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]/g, '_').trim() || 'video'
  return `${stem}-${suffix}.${extension}`
}

function clamp(value: number, maximum: number) {
  return Number.isFinite(value) ? Math.max(0, Math.min(value, maximum)) : 0
}

export function createVideoPlan(inputPath: string, sourceName: string, metadata: VideoMetadata, settings: VideoSettings): VideoPlan {
  const start = clamp(settings.start, Math.max(0, metadata.duration - 1 / Math.max(1, metadata.fps || 25)))
  const duration = Math.min(metadata.duration - start, Math.max(0.1, Number.isFinite(settings.duration) ? settings.duration : 5))
  const input = ['-i', inputPath]
  const mapVideo = ['-map', `0:${metadata.videoIndex}`]
  const mapAudio = settings.mute ? ['-an'] : ['-map', '0:a:0?']
  const sanitize = ['-map_metadata', '-1', '-map_chapters', '-1', '-sn', '-dn']
  const dimensions = fitVideoDimensions(metadata.width, metadata.height, settings.maxSide, true)
  const resizeFilter = dimensions.width !== metadata.width || dimensions.height !== metadata.height
    ? `scale=${dimensions.width}:${dimensions.height}:flags=bicubic`
    : ''
  const fpsFilter = settings.maxFps > 0 && metadata.fps > settings.maxFps ? `fps=${settings.maxFps}` : ''
  const makePlan = (extension: string, suffix: string, expectedDuration: number, build: (path: string) => VideoStep[], cleanup: string[] = []): VideoPlan => {
    const outputPath = `/result.${extension}`
    return {
      steps: build(outputPath),
      name: createOutputName(sourceName, suffix, extension),
      outputPath,
      mimeType: MIME[extension]!,
      expectedDuration,
      cleanup: [...cleanup, outputPath],
    }
  }

  if (settings.preset === 'mute') {
    const extension = mutedExtension(metadata, sourceName)
    return makePlan(extension, 'no-audio', metadata.duration, path => [{
      args: [...input, ...mapVideo, '-an', '-c:v', 'copy', ...sanitize, ...(['mp4', 'mov'].includes(extension) ? ['-movflags', '+faststart'] : []), path],
      weight: 1,
    }])
  }

  if (settings.preset === 'gif') {
    const fps = Math.max(1, Math.min(30, Math.round(settings.gifFps || 10)))
    const palette = '/palette.png'
    const filters = [`fps=${fps}`, resizeFilter].filter(Boolean).join(',')
    const clip = ['-ss', String(start), '-t', String(duration), ...input]
    return makePlan('gif', 'animation', duration, path => [
      { args: [...clip, ...mapVideo, '-vf', `${filters},palettegen=max_colors=128`, '-frames:v', '1', '-an', '-update', '1', palette], weight: 0.35 },
      { args: [...clip, '-i', palette, '-t', String(duration), '-filter_complex', `[0:${metadata.videoIndex}]${filters}[v];[v][1:v:0]paletteuse=dither=sierra2_4a[out]`, '-map', '[out]', '-an', '-loop', '0', path], weight: 0.65 },
    ], [palette])
  }

  if (settings.preset === 'poster') {
    return makePlan('webp', 'poster', 1, path => [{
      args: ['-ss', String(start), ...input, ...mapVideo, ...(resizeFilter ? ['-vf', resizeFilter] : []), '-frames:v', '1', '-an', '-c:v', 'libwebp', '-quality', '85', '-update', '1', path],
      weight: 1,
    }])
  }

  const format = settings.format
  const filters = [resizeFilter, fpsFilter, 'pad=ceil(iw/2)*2:ceil(ih/2)*2'].filter(Boolean)
  const crf = QUALITY[settings.quality][format]
  const encoder = format === 'mp4'
    ? ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(crf), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', ...(!settings.mute ? ['-c:a', 'aac', '-b:a', '128k'] : [])]
    : ['-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '6', '-b:v', '0', '-crf', String(crf), '-pix_fmt', 'yuv420p', ...(!settings.mute ? ['-c:a', 'libopus', '-b:a', '96k'] : [])]

  return makePlan(format, 'optimized', metadata.duration, path => [{
    args: [...input, ...mapVideo, ...mapAudio, '-vf', filters.join(','), ...encoder, ...sanitize, path],
    weight: 1,
  }])
}
