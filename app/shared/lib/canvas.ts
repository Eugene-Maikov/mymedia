export function createCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) {
    releaseCanvas(canvas)
    throw new Error('Не удалось создать Canvas.')
  }

  return { canvas, context }
}

export function releaseCanvas(canvas: HTMLCanvasElement): void {
  canvas.width = 0
  canvas.height = 0
}

export function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob?.type === mimeType) {
        resolve(blob)
      }
      else {
        reject(new Error(`Браузер не смог закодировать изображение в ${mimeType}.`))
      }
    }, mimeType, quality)
  })
}
