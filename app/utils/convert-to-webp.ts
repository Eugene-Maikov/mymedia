export interface WebpResult {
  blob: Blob
  width: number
  height: number
}

async function isSupportedImage(source: Blob): Promise<boolean> {
  const bytes = new Uint8Array(await source.slice(0, 8).arrayBuffer())
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  const isPng = pngSignature.every((byte, index) => bytes[index] === byte)

  return isJpeg || isPng
}

// Temporary baseline for comparing quality and size with other encoders.
export async function convertToWebp(source: Blob, quality = 0.85): Promise<WebpResult> {
  if (!(await isSupportedImage(source))) {
    throw new Error('Поддерживаются только JPG и PNG.')
  }

  const bitmap = await createImageBitmap(source)
  const { width, height } = bitmap
  const canvas = document.createElement('canvas')

  try {
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')

    if (!context) throw new Error('Не удалось создать Canvas.')

    // No background fill: the alpha channel stays transparent.
    context.drawImage(bitmap, 0, 0)

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => {
        // Some browsers fall back to PNG when the requested format is unsupported.
        if (result?.type !== 'image/webp') {
          reject(new Error('Не удалось закодировать изображение в WebP.'))
          return
        }

        resolve(result)
      }, 'image/webp', quality)
    })

    return { blob, width, height }
  } finally {
    bitmap.close()
    canvas.width = 0
    canvas.height = 0
  }
}
