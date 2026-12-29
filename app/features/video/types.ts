export type VideoPreset = 'compress' | 'resize' | 'webm' | 'background' | 'mute' | 'gif' | 'poster'
export type VideoFormat = 'mp4' | 'webm'
export type VideoQuality = 'high' | 'balanced' | 'small'
export type VideoPhase = 'idle' | 'loading' | 'analyzing' | 'ready' | 'processing' | 'done' | 'error'

export interface VideoMetadata {
  width: number
  height: number
  duration: number
  fps: number
  videoCodec: string
  audioCodec: string | null
  videoIndex: number
  formatName: string
}

export interface VideoSettings {
  preset: VideoPreset
  format: VideoFormat
  quality: VideoQuality
  maxSide: number
  maxFps: number
  mute: boolean
  start: number
  duration: number
  gifFps: number
}

export interface VideoResult {
  name: string
  blob: Blob
  metadata: VideoMetadata
  durationMs: number
}

export interface VideoOutput {
  name: string
  url: string
  size: number
  mimeType: string
  metadata: VideoMetadata
  durationMs: number
}
