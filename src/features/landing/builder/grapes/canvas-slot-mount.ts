import { createApp, type App, type Component } from 'vue'

import catalogPricingSlotCss from '../../renderer/shadow/slots/catalog-pricing.slot.css?inline'
import footerSlotCss from '../../renderer/shadow/slots/footer.slot.css?inline'
import headerSlotCss from '../../renderer/shadow/slots/header.slot.css?inline'
import leadFormSlotCss from '../../renderer/shadow/slots/lead-form.slot.css?inline'
import tenantPricingSlotCss from '../../renderer/shadow/slots/tenant-pricing.slot.css?inline'

const INTERACTION_CSS_ID = 'zy-canvas-slot-safe-css'
const INTERACTION_CSS = `
[data-zyad-canvas-slot] a,
[data-zyad-canvas-slot] button,
[data-zyad-canvas-slot] input,
[data-zyad-canvas-slot] select,
[data-zyad-canvas-slot] textarea {
  pointer-events: none;
}
`

const ALL_SLOT_STYLES: ReadonlyArray<readonly [string, string]> = [
  [INTERACTION_CSS_ID, INTERACTION_CSS],
  ['zy-header-slot-css', headerSlotCss],
  ['zy-footer-slot-css', footerSlotCss],
  ['zy-tenant-pricing-slot-css', tenantPricingSlotCss],
  ['zy-catalog-pricing-slot-css', catalogPricingSlotCss],
  ['zy-lead-form-css', leadFormSlotCss],
]

export function ensureCanvasStyle(doc: Document | null | undefined, id: string, css: string): void {
  if (!doc?.head) return
  if (doc.getElementById(id)) return
  const style = doc.createElement('style')
  style.id = id
  style.textContent = css
  doc.head.appendChild(style)
}

/**
 * Injects every dynamic slot stylesheet into the GrapesJS canvas iframe
 * document. Called both when the iframe loads and whenever a slot mounts so
 * components created before GrapesJS adopts them into the iframe never lose
 * their styling.
 */
export function ensureAllCanvasSlotStyles(doc: Document | null | undefined): void {
  if (!doc?.head) return
  for (const [id, css] of ALL_SLOT_STYLES) {
    ensureCanvasStyle(doc, id, css)
  }
}

export interface CanvasSlotView {
  el: HTMLElement
  slotApp?: App<Element> | null
}

export function unmountCanvasSlot(view: CanvasSlotView): void {
  view.slotApp?.unmount()
  view.slotApp = null
}

export function mountCanvasSlot(
  view: CanvasSlotView,
  cssId: string,
  css: string,
  component: Component,
  props: Record<string, unknown>,
  configure?: (app: App<Element>) => void,
  targetDoc?: Document | null,
): void {
  unmountCanvasSlot(view)
  const doc = targetDoc ?? view.el.ownerDocument
  ensureCanvasStyle(doc, INTERACTION_CSS_ID, INTERACTION_CSS)
  ensureCanvasStyle(doc, cssId, css)
  const elDoc = view.el.ownerDocument
  view.el.style.display = 'block'
  view.el.innerHTML = ''
  const mountPoint = elDoc.createElement('div')
  mountPoint.setAttribute('data-zyad-canvas-slot', '')
  view.el.appendChild(mountPoint)
  const app = createApp(component, props)
  configure?.(app)
  app.mount(mountPoint)
  view.slotApp = app
}
