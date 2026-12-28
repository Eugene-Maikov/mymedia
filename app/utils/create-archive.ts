export interface ArchiveEntry {
  name: string
  blob: Blob
}

export async function createArchive(entries: ArchiveEntry[]): Promise<Blob> {
  const { BlobReader, BlobWriter, ZipWriter } = await import('@zip.js/zip.js')

  // Image assets are already compressed; ZIP just stores the bytes.
  const writer = new ZipWriter(new BlobWriter('application/zip'), {
    level: 0,
    useWebWorkers: false,
  })

  for (const entry of entries) {
    await writer.add(entry.name, new BlobReader(entry.blob))
  }

  return writer.close()
}

export function getArchiveName(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  const day = [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-')
  const time = [pad(date.getHours()), pad(date.getMinutes()), pad(date.getSeconds())].join('-')
  return `mymedia-${day}_${time}.zip`
}
