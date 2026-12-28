import type { StaticSvg } from './svg-validation'
import { serializeSvg, SVG_NS } from './svg-validation'

const VARIANT_FILTER = '--mymedia-variant-filter'

// Resolve an existing root filter in an isolated SVG document only when needed.
// The sanitizer and local-only SVG policy run before this function. No script
// can execute in the sandboxed frame, and no SVG is inserted into the app DOM.
async function originalRootFilter(svg: StaticSvg): Promise<string> {
  const root = svg.root
  const inline = root.style.getPropertyValue('filter') || root.getAttribute('filter') || ''
  const hasFilter = inline || [...root.querySelectorAll('style')].some(style => /\bfilter\s*:/i.test(style.textContent ?? ''))
  if (!hasFilter) return ''

  const frame = document.createElement('iframe')
  const url = URL.createObjectURL(new Blob([serializeSvg(root)], { type: 'image/svg+xml' }))
  frame.sandbox.add('allow-same-origin')
  frame.referrerPolicy = 'no-referrer'
  frame.style.cssText = 'position:fixed;left:-100000px;top:0;width:100px;height:100px;visibility:hidden;pointer-events:none;'
  frame.title = 'Изолированная проверка SVG'

  try {
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error('SVG filter lookup timed out')), 2000)
      frame.onload = () => {
        window.clearTimeout(timeout)
        resolve()
      }
      frame.onerror = () => {
        window.clearTimeout(timeout)
        reject(new Error('SVG filter lookup failed'))
      }
      frame.src = url
      document.body.append(frame)
    })

    const documentRoot = frame.contentDocument?.documentElement
    const value = documentRoot && frame.contentWindow?.getComputedStyle(documentRoot).filter
    const local = value?.replaceAll(url + '#', '#')
    return local && local !== 'none' ? local : ''
  }
  catch {
    return inline === 'none' ? '' : inline
  }
  finally {
    frame.remove()
    URL.revokeObjectURL(url)
  }
}

export async function themedFavicon(svg: StaticSvg): Promise<Blob> {
  const root = svg.root.cloneNode(true) as SVGSVGElement
  const base = await originalRootFilter(svg)
  const dark = [base, 'brightness(0) invert(1)'].filter(Boolean).join(' ')

  // Transform the complete rendered picture, not its paths. Alpha, gradients,
  // CSS selector structure and inline important fills remain intact.
  root.setAttribute('data-mymedia-theme-root', '')
  root.style.setProperty('filter', `var(${VARIANT_FILTER}, ${base || 'none'})`, 'important')
  const style = root.ownerDocument.createElementNS(SVG_NS, 'style')
  style.textContent = `@media (prefers-color-scheme:dark){:root{${VARIANT_FILTER}:${dark}!important}}`
  root.prepend(style)

  return new Blob([serializeSvg(root)], { type: 'image/svg+xml' })
}

export async function maskSvg(svg: StaticSvg): Promise<StaticSvg> {
  const root = svg.root.cloneNode(true) as SVGSVGElement
  const base = await originalRootFilter(svg)
  // Root filter preserves direct-child / inherited CSS. No wrapper changes the tree.
  root.style.setProperty('filter', [base, 'brightness(0)'].filter(Boolean).join(' '), 'important')
  return { ...svg, root }
}
