const SVG_NS = 'http://www.w3.org/2000/svg'
export const FILTER_ID = 'colorlens-cvd-filter'
const SVG_ID = 'colorlens-svg-host'
const STYLE_ID = 'colorlens-style'
const CSS = `html{filter:url(#${FILTER_ID}) !important;}`

let svg: SVGSVGElement | null = null
let matrixEl: SVGFEColorMatrixElement | null = null
let sheet: CSSStyleSheet | null = null
let styleEl: HTMLStyleElement | null = null
let observer: MutationObserver | null = null
let lastValues = ''

function build(): void {
  svg = document.createElementNS(SVG_NS, 'svg') as SVGSVGElement
  svg.setAttribute('id', SVG_ID)
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('focusable', 'false')
  svg.setAttribute('width', '0')
  svg.setAttribute('height', '0')
  svg.style.cssText = 'position:absolute!important;width:0!important;height:0!important;overflow:hidden!important;pointer-events:none!important;'
  const filter = document.createElementNS(SVG_NS, 'filter')
  filter.setAttribute('id', FILTER_ID)
  filter.setAttribute('color-interpolation-filters', 'linearRGB')
  filter.setAttribute('x', '0')
  filter.setAttribute('y', '0')
  filter.setAttribute('width', '100%')
  filter.setAttribute('height', '100%')
  matrixEl = document.createElementNS(SVG_NS, 'feColorMatrix') as SVGFEColorMatrixElement
  matrixEl.setAttribute('type', 'matrix')
  filter.appendChild(matrixEl)
  svg.appendChild(filter)
}

function attachStyle(): void {
  if (sheet || styleEl) return
  try {
    sheet = new CSSStyleSheet()
    sheet.replaceSync(CSS)
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
  } catch {
    sheet = null
    styleEl = document.createElement('style')
    styleEl.id = STYLE_ID
    styleEl.textContent = CSS
    document.documentElement.appendChild(styleEl)
  }
}

function watch(): void {
  if (observer || !svg) return
  // Only direct children of <html>: cheap, no subtree scanning.
  observer = new MutationObserver(() => {
    const root = document.documentElement
    if (svg && root && !svg.isConnected) root.appendChild(svg)
    if (styleEl && root && !styleEl.isConnected) root.appendChild(styleEl)
  })
  observer.observe(document.documentElement, { childList: true })
}

/** Idempotent: creates the single filter instance once, then only updates its values. */
export function applyFilter(values: string): boolean {
  const root = document.documentElement
  if (!root) return false
  if (!svg || !matrixEl) build()
  if (svg && !svg.isConnected) root.appendChild(svg)
  attachStyle()
  watch()
  if (matrixEl && values !== lastValues) {
    matrixEl.setAttribute('values', values)
    lastValues = values
  }
  return true
}

/** Restores the original page: removes the style rule, the filter and the observer. */
export function removeFilter(): void {
  observer?.disconnect()
  observer = null
  if (sheet) {
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter(s => s !== sheet)
    sheet = null
  }
  styleEl?.remove()
  styleEl = null
  svg?.remove()
  svg = null
  matrixEl = null
  lastValues = ''
}

export function isFilterApplied(): boolean {
  return !!svg && svg.isConnected
}
