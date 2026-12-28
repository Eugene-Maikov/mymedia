const SVG_NS = 'http://www.w3.org/2000/svg'
const XLINK_NS = 'http://www.w3.org/1999/xlink'
const XML_NS = 'http://www.w3.org/XML/1998/namespace'
const XMLNS_NS = 'http://www.w3.org/2000/xmlns/'

const allowedTags = new Set(`svg g defs path rect circle ellipse line polygon polyline
  linearGradient radialGradient stop clipPath mask pattern use symbol title desc style
  marker filter feBlend feColorMatrix feComponentTransfer feFuncR feFuncG feFuncB feFuncA
  feComposite feConvolveMatrix feDiffuseLighting feDisplacementMap feDistantLight
  feDropShadow feFlood feGaussianBlur feMerge feMergeNode feMorphology feOffset
  fePointLight feSpecularLighting feSpotLight feTile feTurbulence`.split(/\s+/))

const graphics = 'path,rect,circle,ellipse,line,polygon,polyline,use'
const presentation = new Set(`fill fill-opacity fill-rule stroke stroke-width stroke-opacity
  stroke-linecap stroke-linejoin stroke-miterlimit stroke-dasharray stroke-dashoffset
  opacity color display visibility clip-path clip-rule mask filter stop-color stop-opacity
  flood-color flood-opacity lighting-color color-interpolation color-interpolation-filters
  shape-rendering image-rendering paint-order vector-effect transform transform-origin
  transform-box overflow mix-blend-mode isolation color-rendering enable-background marker-start marker-mid marker-end`.split(/\s+/))

const allowedAttrs = new Set(`id class style role viewBox width height x y x1 x2 y1 y2 cx cy r rx ry
  d points preserveAspectRatio gradientUnits gradientTransform spreadMethod fx fy fr offset
  clipPathUnits maskUnits maskContentUnits patternUnits patternContentUnits patternTransform
  filterUnits primitiveUnits in in2 result type values mode operator k1 k2 k3 k4
  order kernelMatrix divisor bias targetX targetY edgeMode kernelUnitLength preserveAlpha
  scale xChannelSelector yChannelSelector stdDeviation dx dy radius surfaceScale
  diffuseConstant specularConstant specularExponent limitingConeAngle azimuth elevation
  z pointsAtX pointsAtY pointsAtZ baseFrequency numOctaves seed stitchTiles
  slope intercept amplitude exponent tableValues href version baseProfile focusable markerWidth markerHeight refX refY orient markerUnits`.split(/\s+/))

export interface StaticSvg {
  root: SVGSVGElement
  width: number
  height: number
}

function invalid(message: string): never {
  throw new Error(message)
}

function checkCssValue(value: string) {
  // Disallow escapes, external URLs, and CSS custom functions that could fetch a resource.
  if (/\\|@|expression\s*\(|(?:image-set|image|src|var|attr)\s*\(/i.test(value)) {
    invalid('SVG должен содержать только автономную статическую графику.')
  }
  const stripped = value.replace(/url\(\s*(['"]?)#[\w.:-]+\1\s*\)/gi, '')
  if (/url\s*\(|javascript\s*:|https?\s*:|data\s*:/i.test(stripped)) {
    invalid('В SVG разрешены только ссылки на элементы внутри этого файла.')
  }
}

function cleanDeclarations(style: CSSStyleDeclaration): string {
  const parts: string[] = []
  for (const name of Array.from(style)) {
    if (!presentation.has(name)) invalid(`Неподдерживаемое SVG-свойство: ${name}.`)
    const value = style.getPropertyValue(name)
    checkCssValue(value)
    parts.push(`${name}:${value}${style.getPropertyPriority(name) ? '!important' : ''}`)
  }
  return parts.join(';')
}

function cleanStyleSheet(source: string): string {
  if (/\\|@import|@font-face|<\s*\/\s*style/i.test(source)) invalid('В SVG не должно быть внешних стилей или шрифтов.')
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(source)
  function rules(list: CSSRuleList): string {
    return Array.from(list).map(rule => {
      if (rule instanceof CSSStyleRule) return `${rule.selectorText}{${cleanDeclarations(rule.style)}}`
      if (rule instanceof CSSMediaRule) {
        const condition = rule.conditionText.replace(/\s+/g, '').toLowerCase()
        // Keep the light source for raster output; synthesize the dark favicon separately.
        if (condition === '(prefers-color-scheme:dark)') return ''
        if (condition === '(prefers-color-scheme:light)') return rules(rule.cssRules)
      }
      return invalid('В SVG допустимы только статические стили.')
    }).join('')
  }
  return rules(sheet.cssRules)
}

function positiveLength(value: string | null): number | null {
  if (!value || !/^\s*(?:\d+(?:\.\d*)?|\.\d+)\s*(?:px)?\s*$/i.test(value)) return null
  const n = Number.parseFloat(value)
  return Number.isFinite(n) && n > 0 ? n : null
}

export function parseStaticSvg(source: string): StaticSvg {
  if (/<!DOCTYPE|<!ENTITY|<\?(?!xml\s)/i.test(source)) invalid('SVG не должен содержать DTD, сущности или внешние инструкции.')
  const parser = new DOMParser()
  let doc = parser.parseFromString(source, 'image/svg+xml')
  let root = doc.documentElement
  if (root.localName !== 'svg' || doc.querySelector('parsererror')) invalid('Выберите корректный SVG-файл.')
  if (!root.namespaceURI) {
    root.setAttribute('xmlns', SVG_NS)
    doc = parser.parseFromString(new XMLSerializer().serializeToString(root), 'image/svg+xml')
    root = doc.documentElement
  }
  if (root.namespaceURI !== SVG_NS || doc.querySelector('parsererror')) invalid('Некорректное пространство имён SVG.')

  // Metadata is not used in assets and may contain arbitrary editor XML.
  for (const el of Array.from(root.querySelectorAll('metadata'))) el.remove()

  for (const el of [root, ...Array.from(root.querySelectorAll('*'))]) {
    if (el.namespaceURI !== SVG_NS || !allowedTags.has(el.localName)) {
      invalid(`Неподдерживаемый элемент SVG: ${el.localName}. Сохраните статический вектор, текст переведите в кривые.`)
    }
    for (const attr of Array.from(el.attributes)) {
      const name = attr.localName
      if (attr.namespaceURI === XMLNS_NS) {
        if (attr.value !== SVG_NS && attr.value !== XLINK_NS) el.removeAttributeNode(attr)
        continue
      }
      if (attr.namespaceURI === XML_NS && name === 'space') continue
      if (attr.namespaceURI && !(attr.namespaceURI === XLINK_NS && name === 'href')) invalid('Неподдерживаемый атрибут SVG.')
      if (name === 'data-name' || name === 'data-mymedia-dark-fill' || name === 'data-mymedia-dark-stroke') {
        el.removeAttributeNode(attr)
        continue
      }
      if (name === 'href') {
        if (!/^#[\w.:-]+$/.test(attr.value)) invalid('SVG не должен обращаться к внешним файлам.')
        continue
      }
      if (name === 'style') {
        checkCssValue(attr.value)
        const temp = document.createElement('span').style
        temp.cssText = attr.value
        el.setAttribute('style', cleanDeclarations(temp))
        continue
      }
      if (!allowedAttrs.has(name) && !presentation.has(name) && !/^aria-[a-z-]+$/.test(name)) invalid(`Неподдерживаемый атрибут SVG: ${name}.`)
      if (presentation.has(name)) checkCssValue(attr.value)
    }
    if (el.localName === 'style') el.textContent = cleanStyleSheet(el.textContent ?? '')
    // Text in SVG must be outlines; nested instructions cannot become active.
    for (const child of Array.from(el.childNodes)) {
      if (child.nodeType === Node.PROCESSING_INSTRUCTION_NODE) child.remove()
    }
  }

  const box = root.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number)
  if (box && (box.length !== 4 || !box.every(Number.isFinite) || box[2]! <= 0 || box[3]! <= 0)) invalid('Некорректный viewBox SVG.')
  const width = positiveLength(root.getAttribute('width')) ?? box?.[2]
  const height = positiveLength(root.getAttribute('height')) ?? box?.[3]
  if (!width || !height) invalid('SVG должен иметь viewBox или числовые width и height.')
  if (!box) root.setAttribute('viewBox', `0 0 ${width} ${height}`)
  root.setAttribute('width', String(width))
  root.setAttribute('height', String(height))
  return { root: root as unknown as SVGSVGElement, width, height }
}

export function serializeSvg(root: Element): string {
  return new XMLSerializer().serializeToString(root)
}

function visiblePaint(value: string): boolean {
  return !!value && value !== 'none' && value !== 'transparent' && !/^rgba\([^)]*,\s*0\)$/.test(value)
}

export function themedFavicon(svg: StaticSvg): Blob {
  const host = document.createElement('div')
  host.style.cssText = 'position:fixed;left:-100000px;top:0;visibility:hidden;pointer-events:none;'
  const shadow = host.attachShadow({ mode: 'closed' })
  const live = document.importNode(svg.root, true)
  shadow.append(live)
  document.body.append(host)
  const output = svg.root.cloneNode(true) as SVGSVGElement

  try {
    const liveShapes = Array.from(live.querySelectorAll(graphics))
    const outputShapes = Array.from(output.querySelectorAll(graphics))
    liveShapes.forEach((shape, index) => {
      if (shape.closest('clipPath,mask,pattern,filter')) return
      const target = outputShapes[index]
      if (!target) return
      const style = getComputedStyle(shape)
      if (visiblePaint(style.fill)) target.setAttribute('data-mymedia-dark-fill', '')
      if (visiblePaint(style.stroke)) target.setAttribute('data-mymedia-dark-stroke', '')
    })
  } finally {
    host.remove()
  }

  const style = output.ownerDocument.createElementNS(SVG_NS, 'style')
  style.textContent = '@media (prefers-color-scheme:dark){[data-mymedia-dark-fill]{fill:#fff!important}[data-mymedia-dark-stroke]{stroke:#fff!important}}'
  output.prepend(style)
  return new Blob([serializeSvg(output)], { type: 'image/svg+xml' })
}

export function maskSvg(svg: StaticSvg): StaticSvg {
  const root = svg.root.cloneNode(true) as SVGSVGElement
  const doc = root.ownerDocument
  let id = 'faviconBlack'
  while (root.id === id || Array.from(root.querySelectorAll('[id]')).some(el => el.id === id)) id += '_'
  const defs = doc.createElementNS(SVG_NS, 'defs')
  const filter = doc.createElementNS(SVG_NS, 'filter')
  filter.setAttribute('id', id)
  filter.setAttribute('color-interpolation-filters', 'sRGB')
  const matrix = doc.createElementNS(SVG_NS, 'feColorMatrix')
  matrix.setAttribute('values', '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0')
  filter.append(matrix)
  defs.append(filter)
  const group = doc.createElementNS(SVG_NS, 'g')
  group.setAttribute('filter', `url(#${id})`)
  while (root.firstChild) group.append(root.firstChild)
  root.append(defs, group)
  return { ...svg, root }
}
