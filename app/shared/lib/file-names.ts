export function uniqueFileNames(names: readonly string[]): string[] {
  const used = new Set<string>()
  const key = (value: string) => value.normalize('NFC').toLowerCase()

  return names.map((raw) => {
    // eslint-disable-next-line no-control-regex -- Имена в архиве не должны содержать управляющие символы.
    const safe = raw.replace(/[\\/\x00-\x1f\x7f<>:"|?*]/g, '_').replace(/[. ]+$/, '') || 'image'
    const extension = safe.match(/\.[^.]+$/)?.[0] ?? ''
    const stem = safe.slice(0, safe.length - extension.length).replace(/[. ]+$/, '') || 'image'
    let name = stem + extension
    let suffix = 1
    while (used.has(key(name))) name = `${stem}-${++suffix}${extension}`
    used.add(key(name))
    return name
  })
}

export function datedArchiveName(prefix: string, date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  const day = [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-')
  const time = [pad(date.getHours()), pad(date.getMinutes()), pad(date.getSeconds())].join('-')
  return `${prefix}-${day}_${time}.zip`
}
