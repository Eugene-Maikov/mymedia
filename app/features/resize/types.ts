export type ResizeMode = 'longest' | 'width' | 'height'
export type ImageMime = 'image/jpeg' | 'image/png' | 'image/webp'

export interface ResizeSettings {
  mode: ResizeMode
  pixels: number
}

export interface Dimensions {
  width: number
  height: number
}

export interface ResizeResult {
  blob: Blob
  mime: ImageMime
  before: Dimensions
  after: Dimensions
  unchanged: boolean
}

export interface ResizeItem {
  id: number
  name: string
  size: number
  status: 'pending' | 'processing' | 'done' | 'error'
  result?: Omit<ResizeResult, 'blob'> & { size: number }
  error?: string
}
