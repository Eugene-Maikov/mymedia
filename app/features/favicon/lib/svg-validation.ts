import DOMPurify from 'dompurify'

export const SVG_NS = 'http://www.w3.org/2000/svg'
const XLINK_NS = 'http://www.w3.org/1999/xlink'
const XML_NS = 'http://www.w3.org/XML/1998/namespace'
const XMLNS_NS = 'http://www.w3.org/2000/xmlns/'

const allowedTags = new Set(`svg g defs path rect circle ellipse line polygon polyline
  linearGradient radialGradient stop clipPath mask pattern use symbol title desc style
  marker filter feBlend feColorMatrix feComponentTransfer feFuncR feFuncG feFuncB feFuncA
  feComposite feConvolveMatrix feDiffuseLighting feDisplacementMap feDistantLight
  feDropShadow feFlood feGaussianBlur feMerge feMergeNode feMorphology feOffset
  fePointLight feSpecularLighting feSpotLight feTile feTurbulence`.split(/\s+/))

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
    return Array.from(list).map((rule) => {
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
      if (name === 'data-name' || name === 'data-mymedia-dark-fill' || name === 'data-mymedia-dark-stroke' || name === 'data-mymedia-theme-root') {
        el.removeAttributeNode(attr)
        continue
      }
      if (name === 'href') {
        if (!/^#[\w.:-]+$/.test(attr.value)) invalid('SVG не должен обращаться к внешним файлам.')
        continue
      }
      if (name === 'style') {
        const temp = document.createElement('span').style
        temp.cssText = attr.value
        const generatedFilter = temp.getPropertyValue('filter').match(/^var\(--mymedia-variant-filter,\s*(.+)\)$/)
        // The generated variant uses one reserved variable; restore its safe light fallback.
        if (el === root && generatedFilter?.[1]) {
          checkCssValue(generatedFilter[1])
          if (generatedFilter[1] === 'none') temp.removeProperty('filter')
          else temp.setProperty('filter', generatedFilter[1], temp.getPropertyPriority('filter'))
        }
        else {
          checkCssValue(attr.value)
        }
        const cleanStyle = cleanDeclarations(temp)
        if (cleanStyle) el.setAttribute('style', cleanStyle)
        else el.removeAttribute('style')
        continue
      }
      if (!allowedAttrs.has(name) && !presentation.has(name) && !/^aria-[a-z-]+$/.test(name)) invalid(`Неподдерживаемый атрибут SVG: ${name}.`)
      if (presentation.has(name)) checkCssValue(attr.value)
    }
    if (el.localName === 'style') {
      const css = cleanStyleSheet(el.textContent ?? '')
      if (css) el.textContent = css
      else el.remove()
    }
    // Text in SVG must be outlines; nested instructions cannot become active.
    for (const child of Array.from(el.childNodes)) {
      if (child.nodeType === Node.PROCESSING_INSTRUCTION_NODE) child.remove()
    }
  }

  const box = root.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number)
  if (box && (box.length !== 4 || !box.every(Number.isFinite) || box[2]! <= 0 || box[3]! <= 0)) invalid('Некорректный viewBox SVG.')
  const explicitWidth = positiveLength(root.getAttribute('width'))
  const explicitHeight = positiveLength(root.getAttribute('height'))
  const width = explicitWidth ?? (explicitHeight && box ? explicitHeight * box[2]! / box[3]! : box?.[2])
  const height = explicitHeight ?? (explicitWidth && box ? explicitWidth * box[3]! / box[2]! : box?.[3])
  if (!width || !height) invalid('SVG должен иметь viewBox или числовые width и height.')
  if (!box) root.setAttribute('viewBox', `0 0 ${width} ${height}`)
  root.setAttribute('width', String(width))
  root.setAttribute('height', String(height))
  // A maintained sanitizer is a second line of defense, not a substitute for
  // the explicit static SVG / local-only resource policy above.
  const purifier = DOMPurify(window)
  purifier.sanitize(root, {
    IN_PLACE: true,
    USE_PROFILES: { svg: true, svgFilters: true },
    ADD_TAGS: Array.from(allowedTags),
    ADD_ATTR: [...allowedAttrs, ...presentation, 'xmlns', 'xmlns:xlink', 'xml:space', 'xlink:href'],
    ALLOW_DATA_ATTR: false,
    FORBID_TAGS: ['script', 'foreignObject', 'image', 'animate', 'set'],
    KEEP_CONTENT: false,
  })
  return { root: root as unknown as SVGSVGElement, width, height }
}

export function serializeSvg(root: Element): string {
  return new XMLSerializer().serializeToString(root)
}
