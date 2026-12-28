const numberFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 })

export function formatFileSize(bytes: number): string {
  const units = ['Б', 'КБ', 'МБ', 'ГБ', 'ТБ']
  let value = bytes
  let unit = 0

  while (value >= 1000 && unit < units.length - 1) {
    value /= 1000
    unit++
  }

  return `${numberFormat.format(value)}\u00a0${units[unit]}`
}

export function formatSavings(savings: number): string {
  if (Math.abs(savings) < 0.05) return '0%'
  return `${savings > 0 ? '−' : '+'}${numberFormat.format(Math.abs(savings))}%`
}
