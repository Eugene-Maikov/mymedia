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
