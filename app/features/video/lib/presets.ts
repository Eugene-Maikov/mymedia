import type { VideoPreset, VideoSettings } from '../types'

export const VIDEO_PRESETS = [
  { id: 'compress', title: 'Сжать видео', description: 'Исходное разрешение, меньше вес' },
  { id: 'resize', title: 'Сжать и уменьшить', description: 'Ограничение размера кадра' },
  { id: 'webm', title: 'WebM для веба', description: 'VP9 + Opus' },
  { id: 'background', title: 'Видео для фона', description: 'Лёгкое MP4 без звука' },
  { id: 'mute', title: 'Убрать звук', description: 'Без перекодирования видео' },
  { id: 'gif', title: 'Создать GIF', description: 'Анимированный фрагмент' },
  { id: 'poster', title: 'Кадр для постера', description: 'Изображение WebP' },
] as const satisfies readonly { id: VideoPreset, title: string, description: string }[]

export function createVideoSettings(preset: VideoPreset = 'compress'): VideoSettings {
  const defaults: VideoSettings = {
    preset,
    format: 'mp4',
    quality: 'balanced',
    maxSide: 0,
    maxFps: 0,
    mute: false,
    start: 0,
    duration: 5,
    gifFps: 10,
  }

  switch (preset) {
    case 'resize': return { ...defaults, maxSide: 1280 }
    case 'webm': return { ...defaults, format: 'webm' }
    case 'background': return { ...defaults, maxSide: 1280, maxFps: 30, mute: true, quality: 'small' }
    case 'mute': return { ...defaults, mute: true }
    case 'gif': return { ...defaults, maxSide: 480, mute: true }
    case 'poster': return { ...defaults, maxSide: 1920, mute: true }
    default: return defaults
  }
}

export function isVideoTranscode(preset: VideoPreset): boolean {
  return !['mute', 'gif', 'poster'].includes(preset)
}
