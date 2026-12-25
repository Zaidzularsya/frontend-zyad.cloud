<script lang="ts">
// Counter modul: tiap instance renderer punya id unik untuk <style data-zy-fonts>.
let instanceCounter = 0
// Key teleport harus unik lintas render, supaya teleport lama pasti di-unmount.
let targetCounter = 0
</script>

<script setup lang="ts">
import DOMPurify from 'dompurify'
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  provide,
  ref,
  shallowRef,
  useTemplateRef,
  watch,
} from 'vue'
import { useRouter } from 'vue-router'

import {
  DEFAULT_SITE_THEME,
  buildThemeCss,
  extraGoogleFontsUrl,
} from '../../shared/theme/branding-theme'
import type { GrapesChrome } from '../grapes/chrome'
import { rewritePageCss } from '../grapes/page-css'
import { LANDING_PAGE_CONTEXT, LEAD_FORM_ANCHOR } from './page-context'
import { classifyLinkClick, hasAppRoute } from './link-handling'
import { SLOT_REGISTRY, slotStyles } from './slot-registry'
import baseCss from './base.css?inline'
import { createPageRuntime, defaultRuntimeEnv, type PageRuntime } from '../motion/page-runtime'
import motionCss from '../motion/zy-motion.css?inline'

/**
 * Renderer halaman GrapesJS di shadow root (pengganti <iframe srcdoc>).
 * HTML disanitasi DOMPurify dengan konfigurasi yang sama persis dengan
 * GrapesPageFrame; slot tenant (nav/footer/pricing) di-mount sebagai komponen
 * Vue lewat <Teleport> ke sentinel [data-zyad-slot].
 */

interface SlotTarget {
  key: number
  name: string
  host: HTMLElement
  dataset: Record<string, string>
}

const props = defineProps<{
  html: string
  css: string
  chrome?: GrapesChrome
  title?: string
  /** true → tanpa runtime motion; elemen langsung di state akhir (thumbnail galeri). */
  static?: boolean
}>()

const router = useRouter()
const hostRef = useTemplateRef<HTMLElement>('hostEl')
const slotTargets = shallowRef<SlotTarget[]>([])

const instanceId = String(++instanceCounter)
let root: ShadowRoot | null = null
let generation = 0
let rendered = false
let unmounted = false

// Runtime animasi (R5-S2): hidup dari selesai render sampai render ulang / unmount.
let runtime: PageRuntime | null = null
let slotObserver: MutationObserver | null = null

function stopRuntime() {
  slotObserver?.disconnect()
  slotObserver = null
  runtime?.stop()
  runtime = null
}

function startRuntime(page: HTMLElement) {
  const env = defaultRuntimeEnv()
  // Reduced motion: tidak ada observer/listener sama sekali; konten tetap di state akhir
  // karena state tersembunyi hanya berlaku di bawah `.zy-js`.
  if (env.reducedMotion) return
  runtime = createPageRuntime(page, env)
  runtime.start()
  // Slot Vue (mis. katalog yang dimuat async) menambah elemen setelah mount: amati hanya
  // penambahan elemen baru supaya animasi/counter di dalamnya ikut terpasang.
  if (typeof MutationObserver === 'function') {
    const rt = runtime
    slotObserver = new MutationObserver((records) => {
      if (records.some((r) => Array.from(r.addedNodes).some((n) => n.nodeType === 1))) {
        rt.refresh()
      }
    })
    slotObserver.observe(page, { childList: true, subtree: true })
  }
}

function removeFonts() {
  document.head.querySelectorAll(`style[data-zy-fonts="${instanceId}"]`).forEach((n) => n.remove())
}

function makeStyle(css: string): HTMLStyleElement {
  const style = document.createElement('style')
  style.textContent = css
  return style
}

const SAFE_VIDEO_IFRAME_RE =
  /^https:\/\/(?:www\.youtube\.com\/embed\/|www\.youtube-nocookie\.com\/embed\/|player\.vimeo\.com\/video\/)[A-Za-z0-9_-]+(?:\?[A-Za-z0-9_=&%-]+)?$/

function extractBodyAttrs(html: string): { id: string; classes: string[]; style: string } {
  const match = /<body\b([^>]*)>/i.exec(html || '')
  if (!match) return { id: '', classes: [], style: '' }
  const raw = match[1] ?? ''
  const attr = (name: string) => {
    const m = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(raw)
    return (m?.[1] ?? m?.[2] ?? '').trim()
  }
  const id = attr('id')
  const classes = attr('class')
    .split(/\s+/)
    .filter((c) => /^[A-Za-z0-9_-]+$/.test(c))
  const style = attr('style')
  return { id, classes, style }
}

function sanitize(html: string): string {
  const clean = DOMPurify.sanitize(html || '', {
    ADD_TAGS: ['iframe'],
    ADD_ATTR: ['target', 'allow', 'allowfullscreen', 'frameborder', 'referrerpolicy'],
    FORBID_TAGS: ['script', 'style', 'object', 'embed', 'base', 'meta', 'link'],
    FORBID_ATTR: ['srcdoc'],
    ALLOW_DATA_ATTR: true,
  })
  // Hanya izinkan iframe embed video YouTube/Vimeo yang lolos allowlist ketat;
  // iframe lain (termasuk src kosong / domain asing) dibuang total.
  if (!/<iframe\b/i.test(clean)) return clean
  const doc = new DOMParser().parseFromString(clean, 'text/html')
  doc.querySelectorAll('iframe').forEach((frame) => {
    const src = (frame.getAttribute('src') ?? '').trim()
    if (!SAFE_VIDEO_IFRAME_RE.test(src)) {
      frame.remove()
      return
    }
    frame.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin')
    frame.setAttribute('loading', 'lazy')
  })
  return doc.body.innerHTML
}

function hashId(hash: string): string {
  const raw = hash.slice(1)
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

function scrollToHash(smooth: boolean) {
  if (!root || location.hash.length < 2) return
  root
    .getElementById(hashId(location.hash))
    ?.scrollIntoView(smooth ? { behavior: 'smooth', block: 'start' } : undefined)
}

// Popup Form Konsultasi (maks. satu per halaman: blok lead-form singleton).
const leadPopupOpeners = new Set<() => void>()
const overlayTarget = ref<HTMLElement | null>(null)

function registerLeadPopup(open: () => void): () => void {
  leadPopupOpeners.add(open)
  return () => {
    leadPopupOpeners.delete(open)
  }
}

function openLeadPopup(): boolean {
  const open = leadPopupOpeners.values().next().value
  if (!open) return false
  open()
  return true
}

// Scroll anchor bersama untuk klik hash dan konteks halaman (slot).
function scrollToId(id: string) {
  // Halaman dengan popup: #konsultasi membuka dialog, bukan scroll (hash URL tidak diubah).
  if (id === LEAD_FORM_ANCHOR && openLeadPopup()) return
  const el = root?.getElementById(id)
  if (!el) return
  el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  // Pertahankan history.state milik vue-router (back/position/scroll).
  history.replaceState(history.state, '', `#${id}`)
}

provide(LANDING_PAGE_CONTEXT, {
  orgType: computed(() => props.chrome?.orgType ?? ''),
  interest: ref(''),
  scrollToId,
  registerLeadPopup,
  openLeadPopup,
  overlayTarget,
})

function collectSlotTargets(page: Element): SlotTarget[] {
  const targets: SlotTarget[] = []
  for (const name of Object.keys(SLOT_REGISTRY)) {
    const sentinels = Array.from(page.querySelectorAll(`[data-zyad-slot="${name}"]`))
    const first = sentinels.shift()
    sentinels.forEach((s) => s.remove())
    if (!first) continue
    const dataset: Record<string, string> = { ...(first as HTMLElement).dataset } as Record<
      string,
      string
    >
    first.replaceChildren()
    targets.push({ key: ++targetCounter, name, host: first as HTMLElement, dataset })
  }
  return targets
}

async function render() {
  const token = ++generation
  const first = !rendered
  // 0. Hentikan runtime sebelum DOM lama diganti (listener/observer harus lepas dari node lama).
  stopRuntime()
  // 1. Lepas teleport lama, tunggu ter-unmount, baru bersihkan font.
  slotTargets.value = []
  overlayTarget.value = null
  removeFonts()
  if (!first) {
    await nextTick()
    // Render yang lebih baru atau unmount sudah mengambil alih.
    if (token !== generation || unmounted) return
    removeFonts()
  }
  const host = hostRef.value
  if (!host || unmounted) return

  // 2. Shadow root hanya dibuat sekali.
  root ??= host.attachShadow({ mode: 'open' })
  const { css, fontFaces } = rewritePageCss(props.css || '')
  const bodyAttrs = extractBodyAttrs(props.html)
  const page = document.createElement('div')
  page.className = 'zy-page'
  // Pertahankan id/class/style milik <body> dari GrapesJS supaya style pada Body
  // (mis. warna latar halaman di Style Manager) tetap tampil saat dipublish.
  if (bodyAttrs.id && /^[A-Za-z0-9_-]+$/.test(bodyAttrs.id)) {
    page.id = bodyAttrs.id
  }
  if (bodyAttrs.classes.length) {
    page.classList.add(...bodyAttrs.classes)
  }
  if (bodyAttrs.style) {
    const safeBodyStyle = DOMPurify.sanitize(
      `<div style="${bodyAttrs.style.replace(/"/g, '&quot;')}"></div>`,
    )
    const m = /style="([^"]*)"/i.exec(safeBodyStyle)
    if (m?.[1]) page.setAttribute('style', m[1])
  }
  page.innerHTML = sanitize(props.html)
  // Overlay di tingkat shadow root: launcher/dialog popup memakai position:fixed dan tidak boleh
  // berada di dalam section beranimasi (transform membuat containing block baru).
  const overlay = document.createElement('div')
  overlay.className = 'zy-overlay-root'
  const themeTokens = props.chrome?.theme ?? DEFAULT_SITE_THEME
  const themeCss = buildThemeCss(themeTokens)
  root.replaceChildren(
    makeStyle(`${baseCss}\n${themeCss}\n${motionCss}\n${slotStyles()}`),
    makeStyle(css),
    page,
    overlay,
  )
  overlayTarget.value = overlay
  rendered = true

  // 3. Font tidak jalan di dalam shadow root: hoist ke head.
  const googleFontHref = extraGoogleFontsUrl(themeTokens)
  if (googleFontHref && !document.head.querySelector(`link[href="${googleFontHref}"]`)) {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = googleFontHref
    link.setAttribute('data-zy-fonts', instanceId)
    document.head.appendChild(link)
  }
  if (fontFaces.trim()) {
    const style = makeStyle(fontFaces)
    style.setAttribute('data-zy-fonts', instanceId)
    document.head.appendChild(style)
  }

  // 4. Sentinel slot -> target teleport.
  slotTargets.value = collectSlotTargets(page)

  // 7. Hash di URL (mis. dibuka langsung di /#harga).
  scrollToHash(false)

  // 8. Nyalakan animasi setelah teleport slot ter-mount. Render yang tersela
  //    (token berubah / unmount) tidak boleh menyalakan runtime.
  await nextTick()
  if (token !== generation || unmounted) return
  if (!props.static) startRuntime(page)
}

function onClick(event: Event) {
  const e = event as MouseEvent
  const anchor = e
    .composedPath()
    .find((n): n is HTMLAnchorElement => n instanceof Element && n.matches('a[href]'))
  if (!anchor) return
  const action = classifyLinkClick(
    e,
    anchor.getAttribute('href'),
    anchor.getAttribute('target'),
    anchor.hasAttribute('download'),
    location.href,
  )
  if (action.kind === 'hash') {
    e.preventDefault()
    scrollToId(action.id)
  } else if (action.kind === 'route' && hasAppRoute(router.resolve(action.path).matched)) {
    e.preventDefault()
    void router.push(action.path)
  }
}

onMounted(() => {
  void render()
  root?.addEventListener('click', onClick)
})

// Chrome tidak memicu render ulang: ia mengalir reaktif ke komponen slot lewat prop.
watch(
  () => [props.html, props.css, props.chrome?.theme],
  () => {
    void render()
  },
)

onBeforeUnmount(() => {
  unmounted = true
  generation++
  stopRuntime()
  root?.removeEventListener('click', onClick)
  removeFonts()
  slotTargets.value = []
  overlayTarget.value = null
  leadPopupOpeners.clear()
})

defineExpose({ shadowRoot: (): ShadowRoot | null => root })
</script>

<template>
  <div ref="hostEl" class="zy-page-host" role="document" :aria-label="title || 'Landing page'">
    <Teleport v-for="t in slotTargets" :key="t.key" :to="t.host">
      <component
        :is="SLOT_REGISTRY[t.name]!.component"
        :host="t.host"
        :chrome="chrome ?? {}"
        :dataset="t.dataset"
      />
    </Teleport>
  </div>
</template>
