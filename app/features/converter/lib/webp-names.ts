/** Produce flat archive paths, unique ignoring case and Unicode normalization. */
export function createWebpNames(sourceNames: readonly string[]): string[] {
  const used = new Set<string>()
  const counters = new Map<string, number>()
  const key = (value: string) => value.normalize('NFC').toLowerCase()

  return sourceNames.map((sourceName) => {
    // eslint-disable-next-line no-control-regex -- invalid control characters must not enter ZIP paths.
    const stem = sourceName.replace(/\.[^.]+$/, '').replace(/[\\/\x00-\x1f\x7f<>:"|?*]/g, '_').replace(/[. ]+$/, '') || 'image'
    const stemKey = key(stem)
    let suffix = counters.get(stemKey) ?? 1
    let name = suffix === 1 ? `${stem}.webp` : `${stem}-${suffix}.webp`

    while (used.has(key(name))) {
      suffix++
      name = `${stem}-${suffix}.webp`
    }

    counters.set(stemKey, suffix + 1)
    used.add(key(name))
    return name
  })
}

export function getWebpArchiveName(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  const day = [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-')
  const time = [pad(date.getHours()), pad(date.getMinutes()), pad(date.getSeconds())].join('-')
  return `mymedia-${day}_${time}.zip`
}
