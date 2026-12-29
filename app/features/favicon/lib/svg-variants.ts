import type { StaticSvg } from './svg-validation'
import { serializeSvg, SVG_NS } from './svg-validation'

const VARIANT_FILTER = '--mymedia-variant-filter'
const DARK_PATH_RULE = '@media (prefers-color-scheme:dark){path{fill:#fff}}'

// Use the conventional rule for simple filled paths. A CSS fill override is
// unsafe for outlines, transparency encoded in the fill, or complex CSS.
function canUsePathRule(root: SVGSVGElement): boolean {
  const paths = [...root.querySelectorAll('path')]
  if (!paths.length || root.querySelector(':not(path, g, title, desc)')) return false
  const elements = [root, ...root.querySelectorAll('g, path')]
  if (elements.some(el => el.hasAttribute('style') || el.hasAttribute('filter') || el.hasAttribute('class')
    || (el.hasAttribute('stroke') && el.getAttribute('stroke') !== 'none'))) return false

  return paths.every((path) => {
    let element: Element | null = path
    while (element && !element.hasAttribute('fill')) element = element.parentElement
    const fill = element?.getAttribute('fill')?.trim() ?? 'black'
    return /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(fill)
      || (/^[a-z]+$/i.test(fill) && !/^(?:transparent|currentcolor|inherit|initial|unset|revert)$/i.test(fill) && CSS.supports('color', fill))
  })
}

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
  const style = root.ownerDocument.createElementNS(SVG_NS, 'style')
  if (canUsePathRule(root)) {
    style.textContent = DARK_PATH_RULE
    root.prepend(style)
    return new Blob([serializeSvg(root)], { type: 'image/svg+xml' })
  }

  const base = await originalRootFilter(svg)
  const dark = [base, 'brightness(0) invert(1)'].filter(Boolean).join(' ')

  // Transform the complete rendered picture, not its paths. Alpha, gradients,
  // CSS selector structure and inline important fills remain intact.
  root.setAttribute('data-mymedia-theme-root', '')
  root.style.setProperty('filter', `var(${VARIANT_FILTER}, ${base || 'none'})`, 'important')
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
