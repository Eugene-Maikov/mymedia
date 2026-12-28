export type WorkerRequest = { quality: number } & (
  | { kind: 'file', source: Blob }
  | { kind: 'pixels', pixels: ArrayBuffer, width: number, height: number }
)

export type WorkerJob = WorkerRequest & { id: number }

export type WorkerReply = { id: number } & (
  | { result: { blob: Blob, width: number, height: number, backend: 'worker-native' | 'worker-wasm' } }
  | { unsupported: true }
  | { error: string }
)

const scope = globalThis as unknown as {
  onmessage: (event: MessageEvent<WorkerJob>) => void
  postMessage: (response: WorkerReply) => void
}

let nativeSupport: Promise<boolean> | undefined
let wasmCodec: Promise<typeof import('@jsquash/webp/encode.js')> | undefined

async function encodePixels(image: ImageData, quality: number): Promise<Blob> {
  wasmCodec ??= import('@jsquash/webp/encode.js')
  const { default: encode } = await wasmCodec
  const result = await encode(image, { quality: quality * 100, alpha_quality: 100 })
  return new Blob([result], { type: 'image/webp' })
}

function supportsNativeWebp(): Promise<boolean> {
  nativeSupport ??= (async () => {
    const canvas = new OffscreenCanvas(1, 1)
    try {
      const context = canvas.getContext('2d')
      if (!context) return false
      context.fillRect(0, 0, 1, 1)
      return (await canvas.convertToBlob({ type: 'image/webp' })).type === 'image/webp'
    }
    catch {
      return false
    }
  })()
  return nativeSupport
}

async function convertFile(source: Blob, quality: number) {
  const bitmap = await createImageBitmap(source)
  const { width, height } = bitmap
  const canvas = new OffscreenCanvas(width, height)

  try {
    const context = canvas.getContext('2d')
    if (!context) throw new Error('OffscreenCanvas unavailable.')
    context.drawImage(bitmap, 0, 0)
    bitmap.close()

    if (await supportsNativeWebp()) {
      const blob = await canvas.convertToBlob({ type: 'image/webp', quality })
      if (blob.type !== 'image/webp') throw new Error('WebP encoding failed.')
      return { blob, width, height, backend: 'worker-native' as const }
    }

    const pixels = context.getImageData(0, 0, width, height)
    canvas.width = 0
    canvas.height = 0
    return { blob: await encodePixels(pixels, quality), width, height, backend: 'worker-wasm' as const }
  }
  finally {
    bitmap.close()
    canvas.width = 0
    canvas.height = 0
  }
}

scope.onmessage = async ({ data }) => {
  try {
    if (data.kind === 'file') {
      if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') {
        scope.postMessage({ id: data.id, unsupported: true })
        return
      }
      const result = await convertFile(data.source, data.quality)
      scope.postMessage({ id: data.id, result })
    }
    else {
      const { width, height } = data
      const pixels = new ImageData(new Uint8ClampedArray(data.pixels), width, height)
      const blob = await encodePixels(pixels, data.quality)
      scope.postMessage({ id: data.id, result: { blob, width, height, backend: 'worker-wasm' } })
    }
  }
  catch {
    scope.postMessage({ id: data.id, error: 'Не удалось закодировать изображение в WebP.' })
  }
}
