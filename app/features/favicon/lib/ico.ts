import type { StaticSvg } from './svg-validation'
import { renderPng } from './render-svg'

export async function makeIco(svg: StaticSvg): Promise<Blob> {
  const sizes = [16, 32, 48, 64]
  const frames: Blob[] = []
  for (const size of sizes) frames.push(await renderPng(svg, size, size))
  const table = new DataView(new ArrayBuffer(6 + frames.length * 16))
  table.setUint16(2, 1, true)
  table.setUint16(4, frames.length, true)
  let offset = table.byteLength
  frames.forEach((frame, i) => {
    const p = 6 + i * 16
    table.setUint8(p, sizes[i]!)
    table.setUint8(p + 1, sizes[i]!)
    table.setUint16(p + 4, 1, true)
    table.setUint16(p + 6, 32, true)
    table.setUint32(p + 8, frame.size, true)
    table.setUint32(p + 12, offset, true)
    offset += frame.size
  })
  return new Blob([table.buffer, ...frames], { type: 'image/x-icon' })
}
