import type { Dimensions, ImageMime, ResizeSettings } from '../types'

export const DEFAULT_RESIZE_SETTINGS: ResizeSettings = { mode: 'longest', pixels: 1920 }

export function fitImageDimensions(width: number, height: number, settings: ResizeSettings): Dimensions {
  if (!Number.isSafeInteger(settings.pixels) || settings.pixels < 1) {
    throw new Error('Укажите положительный целый размер в пикселях.')
  }

  const side = settings.mode === 'width' ? width : settings.mode === 'height' ? height : Math.max(width, height)
  const scale = Math.min(1, settings.pixels / side)
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

export async function detectImageMime(source: Blob): Promise<ImageMime> {
  const bytes = new Uint8Array(await source.slice(0, 30).arrayBuffer())
  if (bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) return 'image/jpeg'

  if ([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A].every((byte, index) => bytes[index] === byte)) {
    let offset = 8
    while (offset + 8 <= source.size) {
      const chunk = new DataView(await source.slice(offset, offset + 8).arrayBuffer())
      const type = chunk.getUint32(4)
      if (type === 0x6163544C) throw new Error('Анимированные PNG не поддерживаются.')
      if (type === 0x49444154 || type === 0x49454E44) break
      offset += chunk.getUint32(0) + 12
    }
    return 'image/png'
  }

  const text = String.fromCharCode(...bytes)
  if (text.startsWith('RIFF') && text.slice(8, 12) === 'WEBP') {
    if (text.slice(12, 16) === 'VP8X' && ((bytes[20] ?? 0) & 2)) {
      throw new Error('Анимированные WebP не поддерживаются.')
    }
    return 'image/webp'
  }

  throw new Error('Поддерживаются только JPG, PNG и WebP.')
}

export function resizeName(name: string, mime: ImageMime): string {
  const extension = mime === 'image/jpeg' ? (/\.jpeg$/i.test(name) ? 'jpeg' : 'jpg') : mime === 'image/png' ? 'png' : 'webp'
  return `${name.replace(/\.[^.]+$/, '') || 'image'}.${extension}`
}
