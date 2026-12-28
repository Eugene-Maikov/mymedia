export const ICON_BACKGROUND = '#ffffff' as const

interface IconSpec {
  name: string
  size: number
  scale: number
  manifest?: 'any' | 'maskable'
}

/** Single source of truth for PNG rendering and manifest paths. */
export const ICON_SPECS: readonly IconSpec[] = [
  { name: 'apple-touch-icon.png', size: 180, scale: 0.84 },
  { name: 'apple-touch-icon-120x120.png', size: 120, scale: 0.84 },
  { name: 'apple-touch-icon-120x120-precomposed.png', size: 120, scale: 0.84 },
  { name: 'apple-touch-icon-512x512.png', size: 512, scale: 0.84 },
  { name: 'google-touch-icon.png', size: 512, scale: 0.9, manifest: 'any' },
  { name: 'maskable_icon_192.png', size: 192, scale: 0.55, manifest: 'maskable' },
  { name: 'maskable_icon_512.png', size: 512, scale: 0.55, manifest: 'maskable' },
]

export function createManifest(name: string) {
  return {
    icons: ICON_SPECS.filter(icon => icon.manifest).map(icon => ({
      src: icon.name,
      sizes: `${icon.size}x${icon.size}`,
      type: 'image/png',
      ...(icon.manifest === 'maskable' ? { purpose: 'maskable' } : {}),
    })),
    name: name.trim(),
    start_url: '/',
  }
}
