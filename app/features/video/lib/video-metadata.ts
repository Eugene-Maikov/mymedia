import type { VideoMetadata } from '../types'

interface ProbeStream {
  index: number
  codec_type?: string
  codec_name?: string
  width?: number
  height?: number
  duration?: string
  avg_frame_rate?: string
  r_frame_rate?: string
  disposition?: { attached_pic?: number }
  tags?: { rotate?: string }
  side_data_list?: { rotation?: number }[]
}

interface ProbeResult {
  streams?: ProbeStream[]
  format?: { format_name?: string, duration?: string }
}

function parseRate(value?: string): number {
  const [numerator, denominator] = (value ?? '').split('/').map(Number)
  const fps = denominator ? (numerator ?? 0) / denominator : 0
  return Number.isFinite(fps) && fps > 0 ? fps : 0
}

export function parseVideoMetadata(json: string, requireDuration = true): VideoMetadata {
  const data = JSON.parse(json) as ProbeResult
  const video = data.streams?.find(stream => stream.codec_type === 'video' && !stream.disposition?.attached_pic)
  if (!video || !video.width || !video.height) throw new Error('В файле нет доступной видеодорожки.')

  const duration = [data.format?.duration, video.duration].map(Number).find(value => Number.isFinite(value) && value > 0) ?? 0
  if (requireDuration && !duration) throw new Error('Не удалось определить длительность видео.')

  const rotation = video.side_data_list?.find(side => Number.isFinite(side.rotation))?.rotation ?? Number(video.tags?.rotate ?? 0)
  const rotated = Math.abs(rotation % 180) === 90
  const audio = data.streams?.find(stream => stream.codec_type === 'audio')
  return {
    width: rotated ? video.height : video.width,
    height: rotated ? video.width : video.height,
    duration,
    fps: parseRate(video.avg_frame_rate) || parseRate(video.r_frame_rate),
    videoCodec: video.codec_name ?? 'unknown',
    audioCodec: audio ? audio.codec_name ?? 'unknown' : null,
    videoIndex: video.index,
    formatName: data.format?.format_name ?? '',
  }
}

export function formatVideoTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '—'
  const whole = Math.floor(seconds)
  const hours = Math.floor(whole / 3600)
  const minutes = Math.floor((whole % 3600) / 60)
  const rest = whole % 60
  const pad = (value: number) => String(value).padStart(2, '0')
  return hours ? `${hours}:${pad(minutes)}:${pad(rest)}` : `${minutes}:${pad(rest)}`
}
