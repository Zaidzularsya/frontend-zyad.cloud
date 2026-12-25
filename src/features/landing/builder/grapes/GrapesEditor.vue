<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { onBeforeRouteLeave, useRoute } from 'vue-router'
import grapesjs, { type Editor } from 'grapesjs'
import {
  Eye,
  LayoutTemplate,
  Loader2,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Monitor,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Redo2,
  Rocket,
  Search,
  Smartphone,
  Tablet,
  Undo2,
  X,
} from 'lucide-vue-next'
import 'grapesjs/dist/css/grapes.min.css'

import { landingApi } from '@/features/landing/shared/api/landing.api'
import { useLandingDocumentStore } from '@/stores/landingDocument'
import { useLandingChromeStore } from '@/stores/landingChrome'
import { useLandingPricingStore } from '@/stores/landingPricing'
import { useTenantStore } from '@/stores/tenant.store'
import { useAuthStore } from '@/stores/auth.store'
import { useToast } from '@/components/ui/toast'
import { pageTemplatesApi } from '@/features/landing/shared/api/page-templates.api'
import type { PageTemplateAdminSummary } from '@/features/landing/shared/types/page-template.types'
import {
  publicCatalogApi,
  type PublicListingCategory,
} from '@/features/public/api/public-catalog.api'
import { buildGrapesConfig } from './grapes.config'
import { GRAPES_DEVICES } from './grapes.devices'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import TemplateGalleryDialog from '../templates/TemplateGalleryDialog.vue'
import SaveAsTemplateDialog from '../templates/SaveAsTemplateDialog.vue'
import { sourceTemplateForPage } from '../templates/template-admin-logic'
import {
  readBannerDismissed,
  shouldShowTemplateBanner,
  writeBannerDismissed,
} from '../templates/gallery-logic'
import { isCanvasEmpty } from './canvas-empty'
import { ensureAllCanvasSlotStyles } from './canvas-slot-mount'
import { registerTenantHeader, TENANT_HEADER_TYPE } from './grapes.header-component'
import { registerTenantFooter, TENANT_FOOTER_TYPE } from './grapes.footer-component'
import { registerTenantPricing, TENANT_PRICING_TYPE } from './grapes.pricing-component'
import GrapesHeaderPanel from './GrapesHeaderPanel.vue'
import GrapesFooterPanel from './GrapesFooterPanel.vue'
import {
  CATALOG_PRICING_BLOCK_ID,
  CATALOG_PRICING_TYPE,
  registerCatalogPricing,
} from './grapes.catalog-pricing-component'
import {
  LEAD_FORM_BLOCK_ID,
  LEAD_FORM_TYPE,
  parseLeadFormId,
  registerLeadForm,
} from './grapes.lead-form-component'
import { withFormId } from '../../renderer/lead-form/lead-form-presentation'
import { LEAD_FORM_BASE, nextFormKey, presetFields } from './lead-form-presets'
import { icon } from './blocks/tokens'
import type { LandingFormWithFields } from '../../shared/types/landing.types'
import GrapesPricingPanel from './GrapesPricingPanel.vue'
import GrapesCatalogPricingPanel from './GrapesCatalogPricingPanel.vue'
import GrapesLeadFormPanel from './GrapesLeadFormPanel.vue'
import GrapesAnimationPanel from './GrapesAnimationPanel.vue'
import GrapesThemePanel from './GrapesThemePanel.vue'
import GrapesQuickStylePanel, { type QuickStyleComponent } from './GrapesQuickStylePanel.vue'
import { attachCanvasMotion, type CanvasMotion } from './grapes.motion'
import { buildThemeCss, extraGoogleFontsUrl } from '@/features/landing/shared/theme/branding-theme'

const props = defineProps<{
  pageId: string
  pageStatus?: string | null
  pageName?: string
  pageSlug?: string
}>()

const route = useRoute()
const store = useLandingDocumentStore()
const chrome = useLandingChromeStore()
const pricing = useLandingPricingStore()
const tenantStore = useTenantStore()
const authStore = useAuthStore()
const toast = useToast()

// The selected `zyad-tenant-header` / `zyad-tenant-footer` / `zyad-pricing-plans`
// component (if any) → swaps the right pane for GrapesHeaderPanel /
// GrapesFooterPanel / GrapesPricingPanel. Typed loosely: it's a GrapesJS
// component model.
type TenantComponent = {
  getAttributes: () => Record<string, string>
  addAttributes: (attrs: Record<string, string>) => void
}
const headerComponent = shallowRef<TenantComponent | null>(null)
const footerComponent = shallowRef<TenantComponent | null>(null)
const pricingComponent = shallowRef<TenantComponent | null>(null)
const catalogPricingComponent = shallowRef<TenantComponent | null>(null)
const leadFormComponent = shallowRef<TenantComponent | null>(null)
// Komponen terpilih apa pun → tab "Animasi" (atur kelas zy-*).
type AnimatableComponent = {
  getClasses: () => string[] | string
  addClass: (c: string | string[]) => unknown
  removeClass: (c: string | string[]) => unknown
}
const animationComponent = shallowRef<AnimatableComponent | null>(null)
const selectedComponent = shallowRef<QuickStyleComponent | null>(null)
// Diisi oleh attachCanvasMotion setelah editor init; sebelum itu, refresh/replay adalah no-op.
const motion = shallowRef<CanvasMotion | null>(null)
const prefersReducedMotion =
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches
// Form halaman (dengan field) untuk pratinjau kanvas blok Form Konsultasi.
const leadForms = shallowRef<LandingFormWithFields[]>([])
// Listing publik (Sales → Produk) org yang sedang login, untuk pratinjau kanvas + panel.
const catalogCategories = shallowRef<PublicListingCategory[]>([])
const duplicateNotice = ref('')

const canvasRef = ref<HTMLElement | null>(null)
const blocksRef = ref<HTMLElement | null>(null)
const layersRef = ref<HTMLElement | null>(null)
const stylesRef = ref<HTMLElement | null>(null)
const traitsRef = ref<HTMLElement | null>(null)

const editor = shallowRef<Editor | null>(null)
const leftTab = ref<'blocks' | 'layers' | 'theme'>('blocks')
const rightTab = ref<'content' | 'styles' | 'traits' | 'animation'>('styles')
const styleMode = ref<'easy' | 'advanced'>('easy')
const blockQuery = ref('')
const blockMatchCount = ref<number | null>(null)
const leftCollapsed = ref(false)
const rightCollapsed = ref(false)
const activeDevice = ref('Desktop')
const zoomMode = ref<'auto' | '50' | '75' | '100'>('auto')
const appliedZoom = ref(100)
const canUndo = ref(false)
const canRedo = ref(false)
const previewing = ref(false)
const publishing = ref(false)
const publishNotice = ref('')
const assetError = ref('')
let canvasResizeObserver: ResizeObserver | null = null
// Galeri template: terbuka otomatis bila kanvas kosong, atau lewat tombol/banner.
const galleryOpen = ref(false)
const canvasEmpty = ref(true)
const editorReady = ref(false)
const bannerDismissed = ref(readBannerDismissed(props.pageId))
const pendingTemplate = ref<TemplatePayload | null>(null)
const templateNotice = ref('')
let previousProject: Record<string, unknown> | null = null
let noticeTimer: ReturnType<typeof setTimeout> | null = null
let emptyCheckTimer: ReturnType<typeof setTimeout> | null = null
const TEMPLATE_NOTICE_MS = 30_000
let ready = false
let saveDebounce: ReturnType<typeof setTimeout> | null = null

interface TemplatePayload {
  name: string
  html: string
  css: string
}

const DEVICE_ICONS = { Desktop: Monitor, Tablet, Mobile: Smartphone } as const

const savedLabel = computed(() => {
  if (store.saving) return 'Menyimpan…'
  if (store.saveError) return store.saveError
  if (store.dirty) return 'Belum tersimpan'
  if (store.lastSavedAt) {
    return `Tersimpan ${new Date(store.lastSavedAt).toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    })}`
  }
  return 'Tersimpan'
})

const tenantPanelActive = computed(
  () =>
    !!headerComponent.value ||
    !!footerComponent.value ||
    !!pricingComponent.value ||
    !!catalogPricingComponent.value ||
    !!leadFormComponent.value,
)

const showBanner = computed(
  () =>
    editorReady.value &&
    shouldShowTemplateBanner({
      pageStatus: props.pageStatus ?? null,
      canvasEmpty: canvasEmpty.value,
      dismissed: bannerDismissed.value,
    }),
)

function onAnimationChanged() {
  motion.value?.refresh()
}

function replayAnimations() {
  motion.value?.replay()
}

const DEVICE_TARGET_WIDTH: Record<string, number> = {
  Desktop: 1280,
  Tablet: 768,
  Mobile: 375,
}

const isFocusMode = computed(() => leftCollapsed.value && rightCollapsed.value)

function applyCanvasZoom() {
  const ed = editor.value
  const canvasEl = canvasRef.value
  if (!ed?.Canvas?.setZoom) return
  if (zoomMode.value !== 'auto') {
    const manual = Number(zoomMode.value)
    appliedZoom.value = manual
    ed.Canvas.setZoom(manual)
    canvasEl?.style.setProperty('--zy-zoom-scale', String(manual / 100))
    return
  }
  const targetWidth = DEVICE_TARGET_WIDTH[activeDevice.value] ?? 1280
  const available = Math.max(240, (canvasEl?.clientWidth ?? 0) - 40)
  const fit = Math.max(30, Math.min(100, Math.floor((available / targetWidth) * 100)))
  appliedZoom.value = fit
  ed.Canvas.setZoom(fit)
  canvasEl?.style.setProperty('--zy-zoom-scale', String(fit / 100))
}

function toggleFocusMode() {
  const next = !isFocusMode.value
  leftCollapsed.value = next
  rightCollapsed.value = next
  void nextTick(applyCanvasZoom)
}

function toggleLeftPanel() {
  leftCollapsed.value = !leftCollapsed.value
  void nextTick(applyCanvasZoom)
}

function toggleRightPanel() {
  rightCollapsed.value = !rightCollapsed.value
  void nextTick(applyCanvasZoom)
}

function syncHistoryFlags() {
  const um = editor.value?.UndoManager as
    | { hasUndo?: () => boolean; hasRedo?: () => boolean }
    | undefined
  canUndo.value = Boolean(um?.hasUndo?.())
  canRedo.value = Boolean(um?.hasRedo?.())
}

function setDevice(name: string) {
  activeDevice.value = name
  editor.value?.setDevice(name)
  void nextTick(applyCanvasZoom)
}
function undo() {
  editor.value?.runCommand('core:undo')
  syncHistoryFlags()
}
function redo() {
  editor.value?.runCommand('core:redo')
  syncHistoryFlags()
}

async function openDraftPreview() {
  previewing.value = true
  try {
    pushSnapshot()
    if (store.dirty) {
      await store.save()
    }
    const slug = encodeURIComponent(props.pageSlug || props.pageId)
    const params = new URLSearchParams({
      pageId: props.pageId,
      mode: 'draft',
      returnTo: route?.fullPath || '/app/landing-pages/content',
    })
    window.open(`/landing-preview/${slug}?${params.toString()}`, '_blank', 'noopener')
  } finally {
    previewing.value = false
  }
}

function pushSnapshot() {
  const ed = editor.value
  if (!ready || !ed) return
  // getProjectData() memaksa RTE yang sedang aktif menyinkronkan isinya ke model
  // (resetFromString), sehingga teks dirender ulang dan cursor lompat ke awal.
  // Tunda sampai editing selesai; GrapesJS menyinkronkan sendiri saat blur dan
  // event-nya memicu snapshot lagi lewat onChange.
  if (ed.getEditing()) return
  store.applyEditorSnapshot({
    project: ed.getProjectData() as Record<string, unknown>,
    html: ed.getHtml(),
    css: ed.getCss() ?? '',
  })
}

// ── Asset manager ↔ media API ──────────────────────────────────────────────
// No new endpoints: reuse GET/POST/DELETE /admin/landing/media. GrapesJS' own
// modal renders the library; we just feed and drain it.

async function handleAssetUpload(e: {
  dataTransfer?: DataTransfer | null
  target?: HTMLInputElement | null
}) {
  const list = e?.dataTransfer?.files ?? e?.target?.files ?? null
  const files = list ? Array.from(list).filter((f) => f.type.startsWith('image/')) : []
  if (e?.target) e.target.value = ''
  if (!files.length) return

  assetError.value = ''
  for (const file of files) {
    try {
      const form = new FormData()
      form.append('file', file)
      const { data } = await landingApi.uploadMedia(form)
      if (data.public_url) {
        editor.value?.AssetManager.add({
          type: 'image',
          src: data.public_url,
          name: data.filename,
          mediaId: data.id,
        })
      }
    } catch (err) {
      assetError.value =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        'Gagal mengunggah gambar.'
    }
  }
}

async function wireAssetManager(ed: Editor) {
  const am = ed.AssetManager
  ;(am.getConfig() as { uploadFile?: (e: unknown) => void }).uploadFile = (e) =>
    void handleAssetUpload(e as { dataTransfer?: DataTransfer | null; target?: HTMLInputElement })

  ed.on('asset:remove', (asset: { get?: (k: string) => unknown }) => {
    const mediaId = asset?.get?.('mediaId')
    if (typeof mediaId === 'string' && mediaId) void landingApi.deleteMedia(mediaId).catch(() => {})
  })

  try {
    const media = await landingApi.getMedia({ per_page: 100 })
    const images = media.data
      .filter((m) => m.public_url && (m.mime_type ?? '').startsWith('image/'))
      .map((m) => ({ type: 'image', src: m.public_url as string, name: m.filename, mediaId: m.id }))
    if (images.length) am.add(images)
  } catch {
    // The asset library is best-effort — an empty list is a fine fallback.
  }
}

// ── Template (platform) ─────────────────────────────────────────────────────

// Hanya org platform dengan permission kelola; owner tenant juga punya permission itu
// (diberikan ke peran organization_owner), jadi org platform wajib dicek.
const canManageTemplates = computed(
  () => tenantStore.isPlatformOrganization && authStore.can('landing.page_template.manage'),
)
const sourceTemplate = ref<PageTemplateAdminSummary | null>(null)
const moreMenuOpen = ref(false)
const saveTemplateOpen = ref(false)

async function flushSave() {
  await store.save()
  // save() tidak melempar; jangan membuat template dari isi yang gagal tersimpan.
  if (store.saveError) throw new Error('Halaman belum tersimpan. Coba lagi.')
}

function errorMessage(error: unknown, fallback: string): string {
  return (
    (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
    (error instanceof Error ? error.message : '') ||
    fallback
  )
}

async function loadSourceTemplate() {
  if (!canManageTemplates.value) return
  try {
    sourceTemplate.value = sourceTemplateForPage(await pageTemplatesApi.listAll(), props.pageId)
  } catch {
    // Menu tetap menawarkan "Simpan sebagai template".
  }
}

function openSaveTemplate() {
  moreMenuOpen.value = false
  saveTemplateOpen.value = true
}

async function submitSaveTemplate(values: {
  name: string
  slug: string
  category: PageTemplateAdminSummary['category']
  description: string
  sort_order: number
}) {
  await flushSave()
  const {
    html: _html,
    css: _css,
    ...created
  } = await pageTemplatesApi.create({
    page_id: props.pageId,
    ...values,
  })
  void _html
  void _css
  sourceTemplate.value = {
    ...created,
    status: 'draft',
    source: 'admin',
    seed_modified: false,
    source_page_id: props.pageId,
  }
  toast.success(
    `Template "${created.name}" disimpan sebagai draft. Kelola di menu Galeri Template.`,
  )
}

async function updateSourceTemplate() {
  const target = sourceTemplate.value
  moreMenuOpen.value = false
  if (!target) return
  try {
    await flushSave()
    await pageTemplatesApi.refreshFromPage(target.id)
    toast.success(`Template "${target.name}" diperbarui.`)
  } catch (error) {
    toast.error(errorMessage(error, 'Gagal memperbarui template.'))
  }
}

// ── Galeri template ─────────────────────────────────────────────────────────

// Slot tenant hanya boleh satu per halaman; dipakai saat load dan setelah template diterapkan.
const SINGLETON_SLOTS = [
  'tenant-nav',
  'tenant-footer',
  'pricing-plans',
  'catalog-pricing',
  'lead-form',
] as const

function dedupeTenantSlots(ed: Editor): boolean {
  let removed = false
  for (const slotName of SINGLETON_SLOTS) {
    const matches = ed.getWrapper()?.find(`[data-zyad-slot="${slotName}"]`) ?? []
    const extras = matches.slice(1)
    extras.forEach((c) => (c as { remove?: () => void }).remove?.())
    if (extras.length > 0) removed = true
  }
  return removed
}

function hasMarkup(html: string): boolean {
  const compact = html.replace(/\s+/g, '')
  return compact !== '' && compact !== '<body></body>'
}

function refreshCanvasEmpty() {
  canvasEmpty.value = isCanvasEmpty(editor.value?.getWrapper())
}

function scheduleCanvasEmptyCheck() {
  if (emptyCheckTimer) clearTimeout(emptyCheckTimer)
  emptyCheckTimer = setTimeout(refreshCanvasEmpty, 300)
}

function dismissBanner() {
  bannerDismissed.value = true
  writeBannerDismissed(props.pageId)
}

function onGalleryApply(template: TemplatePayload) {
  const ed = editor.value
  if (!ed || !editorReady.value) return
  if (isCanvasEmpty(ed.getWrapper())) applyTemplate(template)
  else pendingTemplate.value = template
}

function confirmReplace() {
  const template = pendingTemplate.value
  pendingTemplate.value = null
  if (template) applyTemplate(template)
}

let provisioningLeadForm = false

/**
 * Pastikan blok Form Konsultasi yang datang dari template (atau baru ditarik ke kanvas)
 * selalu terhubung ke `form_id` nyata agar tidak hilang saat dipublish. Bila halaman sudah
 * punya form aktif, langsung ditautkan; bila belum ada, buatkan form Ringkas otomatis.
 */
async function ensureLeadFormLinked(ed: Editor) {
  const matches = ed.getWrapper()?.find('[data-zyad-slot="lead-form"]') ?? []
  const target = matches[0] as
    | {
        getAttributes?: () => Record<string, string>
        addAttributes?: (attrs: Record<string, string>) => void
        view?: { render?: () => void }
      }
    | undefined
  if (!target?.getAttributes || !target?.addAttributes) return

  const rawConfig = target.getAttributes()['data-zyad-config']
  const currentId = parseLeadFormId(rawConfig)
  if (currentId && leadForms.value.some((f) => f.id === currentId)) return

  const existing = leadForms.value.find((f) => f.is_active) ?? leadForms.value[0]
  if (existing) {
    target.addAttributes({ 'data-zyad-config': withFormId(rawConfig, existing.id) })
    target.view?.render?.()
    pushSnapshot()
    return
  }

  if (
    provisioningLeadForm ||
    typeof landingApi.createForm !== 'function' ||
    typeof landingApi.replaceFormFields !== 'function'
  ) {
    return
  }

  provisioningLeadForm = true
  let createdId = ''
  try {
    const key = nextFormKey(leadForms.value.map((f) => f.key))
    const created = await landingApi.createForm(props.pageId, { ...LEAD_FORM_BASE, key })
    createdId = created?.data?.id ?? ''
    if (!createdId) return
    const fieldsRes = await landingApi.replaceFormFields(props.pageId, createdId, {
      fields: presetFields('ringkas'),
    })
    const createdForm: LandingFormWithFields = {
      ...created.data,
      fields: fieldsRes?.data ?? presetFields('ringkas'),
    }
    leadForms.value = [...leadForms.value, createdForm]
    target.addAttributes({ 'data-zyad-config': withFormId(rawConfig, createdId) })
    target.view?.render?.()
    pushSnapshot()
  } catch (err) {
    console.error('GrapesEditor: failed to auto-provision lead form', err)
    if (createdId && typeof landingApi.deleteForm === 'function') {
      await landingApi.deleteForm(props.pageId, createdId).catch(() => undefined)
    }
  } finally {
    provisioningLeadForm = false
  }
}

/**
 * GrapesJS expands CSS shorthands (`background`, `border-radius`) via browser CSSOM, which
 * clears longhand values whenever a shorthand contains `var(...)` — silently dropping colors
 * and radii on save. Convert shorthand `var(...)` declarations into safe longhands first.
 */
function expandVarShorthands(css: string): string {
  return css
    .replace(
      /(^|[;{\s])background\s*:\s*([^;{}]*\bvar\([^;{}]*)/gi,
      (_m, prefix: string, value: string) => {
        const prop = /gradient\s*\(/i.test(value) ? 'background-image' : 'background-color'
        return `${prefix}${prop}: ${value.trim()}`
      },
    )
    .replace(
      /(^|[;{\s])border-radius\s*:\s*([^;{}]*\bvar\([^;{}]*)/gi,
      (_m, prefix: string, value: string) => {
        const v = value.trim()
        return `${prefix}border-top-left-radius: ${v}; border-top-right-radius: ${v}; border-bottom-right-radius: ${v}; border-bottom-left-radius: ${v}`
      },
    )
}

function applyTemplate(template: TemplatePayload) {
  const ed = editor.value
  if (!ed) return
  // Dijamin bisa dibatalkan lewat ProjectData lama; Undo GrapesJS tidak selalu mencatat setStyle.
  previousProject = JSON.parse(JSON.stringify(ed.getProjectData())) as Record<string, unknown>
  ed.setComponents(template.html)
  ed.setStyle(expandVarShorthands(template.css))
  dedupeTenantSlots(ed)
  ready = true
  pushSnapshot()
  motion.value?.refresh()
  refreshCanvasEmpty()
  galleryOpen.value = false
  void ensureLeadFormLinked(ed)

  if (noticeTimer) clearTimeout(noticeTimer)
  templateNotice.value = `Template "${template.name}" dipakai.`
  noticeTimer = setTimeout(clearTemplateNotice, TEMPLATE_NOTICE_MS)
}

function clearTemplateNotice() {
  if (noticeTimer) clearTimeout(noticeTimer)
  noticeTimer = null
  templateNotice.value = ''
  previousProject = null
}

function revertTemplate() {
  const ed = editor.value
  const previous = previousProject
  if (!ed || !previous) return
  ed.loadProjectData(previous)
  ready = true
  pushSnapshot()
  motion.value?.refresh()
  refreshCanvasEmpty()
  clearTemplateNotice()
}

async function onPublish() {
  publishing.value = true
  publishNotice.value = ''
  try {
    await store.publish()
    publishNotice.value = 'Halaman dipublish.'
  } catch (error) {
    publishNotice.value =
      (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
      (error instanceof Error ? error.message : '') ||
      'Gagal publish.'
  } finally {
    publishing.value = false
    window.setTimeout(() => (publishNotice.value = ''), 4000)
  }
}

onMounted(async () => {
  if (
    !canvasRef.value ||
    !blocksRef.value ||
    !layersRef.value ||
    !stylesRef.value ||
    !traitsRef.value
  ) {
    return
  }

  const ed = grapesjs.init(
    buildGrapesConfig({
      container: canvasRef.value,
      blocks: blocksRef.value,
      layers: layersRef.value,
      styles: stylesRef.value,
      traits: traitsRef.value,
    }),
  )
  editor.value = ed
  syncHistoryFlags()

  // Live tenant header/footer: the canvas preview reads menu + branding
  // straight from the chrome store (kept fresh below via a watch).
  registerTenantHeader(ed, () => ({
    nav: chrome.canvasNav,
    brandName: chrome.canvasBranding.companyName,
    logoUrl: chrome.canvasBranding.logoUrl,
  }))
  registerTenantFooter(ed, () => ({
    nav: chrome.canvasFooterNav,
    columns: chrome.canvasFooterColumns,
    brandName: chrome.canvasBranding.companyName,
    tagline: chrome.canvasBranding.tagline,
    logoUrl: chrome.canvasBranding.logoUrl,
  }))
  registerTenantPricing(ed, () => ({
    plans: pricing.canvasPlans.map((p) => ({
      id: p.id,
      name: p.name,
      priceLabel: p.price_label,
      intervalLabel: p.interval_label,
      description: p.description,
      features: p.features,
      ctaLabel: p.cta_label,
      ctaUrl: p.cta_url,
      isFeatured: p.is_featured,
    })),
  }))
  void chrome.load()
  void pricing.load()
  void loadSourceTemplate()

  // "Pricing Katalog" tersedia untuk platform dan tenant. Datanya selalu milik org yang sedang
  // login: platform memakai listing publik, tenant memakai listing produknya sendiri (tenant
  // tidak bisa memakai /public/tenant-catalog karena editor berjalan di host platform).
  registerCatalogPricing(
    ed,
    () => catalogCategories.value,
    () => (tenantStore.isPlatformOrganization ? 'platform' : 'customer'),
  )
  ed.Blocks.add(CATALOG_PRICING_BLOCK_ID, {
    label:
      'Pricing Katalog<br><span style="font-weight:400;font-size:10px;color:#94a3b8">Harga &amp; checkout otomatis dari produk</span>',
    category: 'Konversi & Harga',
    media: icon('sell'),
    content: { type: CATALOG_PRICING_TYPE },
  })
  void (
    tenantStore.isPlatformOrganization
      ? publicCatalogApi.listListings()
      : publicCatalogApi.listOwnListings()
  )
    .then((categories) => {
      catalogCategories.value = categories
      rerenderTenantSlot('catalog-pricing')
    })
    .catch((err) => console.error('GrapesEditor: failed to load catalog listings', err))

  // "Form Konsultasi" tersedia untuk semua organisasi (platform dan tenant).
  registerLeadForm(ed, () => leadForms.value)
  ed.Blocks.add(LEAD_FORM_BLOCK_ID, {
    label:
      'Form Konsultasi<br><span style="font-weight:400;font-size:10px;color:#94a3b8">Kontak &amp; prospek masuk otomatis ke CRM</span>',
    category: 'Konversi & Harga',
    media: icon('contact_mail'),
    content: { type: LEAD_FORM_TYPE },
  })
  landingApi
    .getForms(props.pageId)
    .then((response) => {
      leadForms.value = response.data.map((f) => ({ ...f, fields: f.fields ?? [] }))
      rerenderTenantSlot('lead-form')
    })
    .catch((err) => console.error('GrapesEditor: failed to load page forms', err))

  ed.on('component:selected', (component: unknown) => {
    const model = component as { get?: (k: string) => unknown } | undefined
    const type = model?.get?.('type')
    const isTenant =
      type === TENANT_HEADER_TYPE ||
      type === TENANT_FOOTER_TYPE ||
      type === TENANT_PRICING_TYPE ||
      type === CATALOG_PRICING_TYPE ||
      type === LEAD_FORM_TYPE
    headerComponent.value = type === TENANT_HEADER_TYPE ? (component as never) : null
    footerComponent.value = type === TENANT_FOOTER_TYPE ? (component as never) : null
    pricingComponent.value = type === TENANT_PRICING_TYPE ? (component as never) : null
    catalogPricingComponent.value = type === CATALOG_PRICING_TYPE ? (component as never) : null
    leadFormComponent.value = type === LEAD_FORM_TYPE ? (component as never) : null
    selectedComponent.value = component ? (component as QuickStyleComponent) : null
    animationComponent.value =
      typeof (component as Partial<AnimatableComponent> | undefined)?.getClasses === 'function'
        ? (component as AnimatableComponent)
        : null
    // Default to the custom content panel on selection, but leave Style/Setelan
    // reachable via the tab bar — GrapesJS's Style Manager already has the
    // sectors (Dekorasi: background/opacity, Posisi: position/z-index) needed
    // to make the header/footer actually customizable (a transparent header
    // pinned over a hero section is just those two, no bespoke UI needed).
    if (isTenant) rightTab.value = 'content'
    else if (rightTab.value === 'content') rightTab.value = 'styles'
  })
  ed.on('component:deselected', () => {
    headerComponent.value = null
    footerComponent.value = null
    pricingComponent.value = null
    catalogPricingComponent.value = null
    leadFormComponent.value = null
    selectedComponent.value = null
    animationComponent.value = null
    if (rightTab.value === 'content' || rightTab.value === 'animation') rightTab.value = 'styles'
  })

  // "Header tenant" / "Footer tenant" / "Pricing tenant" are meant to appear
  // at most once per page — dropping a second one from the palette (or a
  // starter template that ships one already) would otherwise render two on
  // the live page (both the SSR and client fill loops fill every sentinel
  // they find). Remove the newly-added duplicate immediately and tell the
  // author why.
  const TENANT_SLOT_BY_TYPE: Record<string, string> = {
    [TENANT_HEADER_TYPE]: 'tenant-nav',
    [TENANT_FOOTER_TYPE]: 'tenant-footer',
    [TENANT_PRICING_TYPE]: 'pricing-plans',
    [CATALOG_PRICING_TYPE]: 'catalog-pricing',
    [LEAD_FORM_TYPE]: 'lead-form',
  }
  const TENANT_LABEL_BY_TYPE: Record<string, string> = {
    [TENANT_HEADER_TYPE]: 'Header tenant',
    [TENANT_FOOTER_TYPE]: 'Footer tenant',
    [TENANT_PRICING_TYPE]: 'Pricing tenant',
    [CATALOG_PRICING_TYPE]: 'Pricing Katalog',
    [LEAD_FORM_TYPE]: 'Form Konsultasi',
  }
  ed.on('component:add', (component: unknown) => {
    const model = component as { get?: (k: string) => unknown; remove?: () => void } | undefined
    const type = (model?.get?.('type') as string) ?? ''
    const slotName = TENANT_SLOT_BY_TYPE[type]
    if (!slotName) return
    const existing = ed.getWrapper()?.find(`[data-zyad-slot="${slotName}"]`) ?? []
    if (existing.length > 1) {
      model?.remove?.()
      duplicateNotice.value = `${TENANT_LABEL_BY_TYPE[type]} sudah ada di halaman ini — hanya boleh satu.`
      window.setTimeout(() => (duplicateNotice.value = ''), 4000)
      return
    }
    if (type === LEAD_FORM_TYPE && ready) {
      void ensureLeadFormLinked(ed)
    }
  })

  // Setelah guard duplikat (guard bisa menghapus komponen sebelum refresh animasi), dan
  // sebelum `await` agar event `canvas:frame:load` tidak terlewat.
  motion.value = attachCanvasMotion(ed)

  await store.load(props.pageId)
  const project = store.project
  if (
    project &&
    typeof project === 'object' &&
    Array.isArray((project as { pages?: unknown }).pages)
  ) {
    ed.loadProjectData(project)
  } else if (hasMarkup(store.html)) {
    // Halaman tanpa ProjectData tapi berisi HTML (mis. hasil "salin template ke halaman").
    ed.setComponents(store.html)
    ed.setStyle(expandVarShorthands(store.css))
  }

  // A page saved before the component:add guard above existed (or from a
  // template/import) may already carry more than one tenant-nav/tenant-footer
  // sentinel — self-heal it the moment the page is opened, not just at
  // render time, so the extra copy is actually gone from the document (and
  // autosaved) instead of lurking and re-appearing once the visible one is
  // deleted.
  if (dedupeTenantSlots(ed)) {
    store.applyEditorSnapshot({
      project: ed.getProjectData() as Record<string, unknown>,
      html: ed.getHtml(),
      css: ed.getCss() ?? '',
    })
  }

  void wireAssetManager(ed)
  refreshCanvasEmpty()
  galleryOpen.value = canvasEmpty.value
  editorReady.value = true

  // Let the initial load settle before autosave starts tracking edits.
  window.setTimeout(() => {
    ready = true
  }, 400)

  const onChange = () => {
    syncHistoryFlags()
    if (saveDebounce) clearTimeout(saveDebounce)
    saveDebounce = setTimeout(pushSnapshot, 600)
  }
  ed.on('update', scheduleCanvasEmptyCheck)
  ed.on('update', onChange)
  ed.on('component:update', onChange)
  ed.on('component:add', onChange)
  ed.on('component:remove', onChange)
  ed.on('style:update', onChange)
  ed.on('canvas:frame:load', () => {
    applyCanvasZoom()
    syncCanvasTheme()
  })
  if (typeof ResizeObserver === 'function' && canvasRef.value) {
    canvasResizeObserver = new ResizeObserver(() => applyCanvasZoom())
    canvasResizeObserver.observe(canvasRef.value)
  }
  syncHistoryFlags()
  applyCanvasZoom()
  syncCanvasTheme()
})

watch(zoomMode, applyCanvasZoom)

function syncCanvasTheme() {
  const ed = editor.value as unknown as {
    Canvas?: { getDocument?: () => Document | null }
  } | null
  const doc = ed?.Canvas?.getDocument?.()
  if (!doc?.head) return
  ensureAllCanvasSlotStyles(doc)
  let styleEl = doc.getElementById('zy-site-theme-css') as HTMLStyleElement | null
  if (!styleEl) {
    styleEl = doc.createElement('style')
    styleEl.id = 'zy-site-theme-css'
    doc.head.prepend(styleEl)
  }
  styleEl.textContent = buildThemeCss(chrome.canvasTheme)

  const fontUrl = extraGoogleFontsUrl(chrome.canvasTheme)
  const existingLink = doc.getElementById('zy-site-theme-font') as HTMLLinkElement | null
  if (fontUrl) {
    if (existingLink) {
      if (existingLink.href !== fontUrl) existingLink.href = fontUrl
    } else {
      const link = doc.createElement('link')
      link.id = 'zy-site-theme-font'
      link.rel = 'stylesheet'
      link.href = fontUrl
      doc.head.appendChild(link)
    }
  } else if (existingLink) {
    existingLink.remove()
  }
}

function applyBlockSearch() {
  const container = blocksRef.value
  if (!container) return
  const q = blockQuery.value.trim().toLowerCase()
  const categories = Array.from(container.querySelectorAll<HTMLElement>('.gjs-block-category'))
  if (!categories.length) {
    blockMatchCount.value = null
    return
  }
  let matchedTotal = 0
  for (const cat of categories) {
    const blocks = Array.from(cat.querySelectorAll<HTMLElement>('.gjs-block'))
    let visibleInCat = 0
    for (const block of blocks) {
      const label = (block.textContent ?? '').toLowerCase()
      const matches = !q || label.includes(q)
      block.style.display = matches ? '' : 'none'
      if (matches) visibleInCat++
    }
    cat.style.display = !q || visibleInCat > 0 ? '' : 'none'
    if (q && visibleInCat > 0) {
      cat.classList.add('gjs-open')
      const itemsEl = cat.querySelector<HTMLElement>('.gjs-blocks-c')
      if (itemsEl) itemsEl.style.display = ''
    }
    matchedTotal += visibleInCat
  }
  blockMatchCount.value = q ? matchedTotal : null
}

watch(blockQuery, applyBlockSearch)
watch(
  () => chrome.canvasTheme,
  () => syncCanvasTheme(),
  { deep: true },
)

function onLeadFormsChange(forms: LandingFormWithFields[]) {
  leadForms.value = forms
  rerenderTenantSlot('lead-form')
}

function rerenderTenantSlot(slotName: string) {
  editor.value
    ?.getWrapper()
    ?.find(`[data-zyad-slot="${slotName}"]`)
    .forEach((component) => {
      ;(component as unknown as { view?: { render: () => void } }).view?.render()
    })
}

/** Re-render every tenant-header preview when the tenant menu / branding changes. */
watch(
  () => [chrome.canvasNav, chrome.canvasBranding],
  () => rerenderTenantSlot('tenant-nav'),
  { deep: true },
)

/** Re-render every tenant-footer preview when the tenant footer menu / branding changes. */
watch(
  () => [chrome.canvasFooterNav, chrome.canvasFooterColumns, chrome.canvasBranding],
  () => rerenderTenantSlot('tenant-footer'),
  { deep: true },
)

/** Re-render every pricing-plans preview when the tenant's plan list changes. */
watch(
  () => pricing.canvasPlans,
  () => rerenderTenantSlot('pricing-plans'),
  { deep: true },
)

onBeforeUnmount(() => {
  if (saveDebounce) clearTimeout(saveDebounce)
  if (emptyCheckTimer) clearTimeout(emptyCheckTimer)
  if (noticeTimer) clearTimeout(noticeTimer)
  canvasResizeObserver?.disconnect()
  canvasResizeObserver = null
  motion.value?.detach()
  motion.value = null
  editor.value?.destroy()
  editor.value = null
  ready = false
})

onBeforeRouteLeave(() => {
  if (store.dirty && !window.confirm('Ada perubahan yang belum tersimpan. Tinggalkan halaman?')) {
    return false
  }
  return true
})

defineExpose({ editor })
</script>

<template>
  <div class="grapes-shell">
    <div class="grapes-topbar">
      <div class="grapes-topbar-left">
        <slot name="topbar-left" />
        <div class="grapes-devices">
          <button
            v-for="d in GRAPES_DEVICES"
            :key="d.id"
            type="button"
            class="grapes-dev-btn"
            :class="{ 'is-active': activeDevice === d.name }"
            :title="d.name"
            @click="setDevice(d.name)"
          >
            <component :is="DEVICE_ICONS[d.name as keyof typeof DEVICE_ICONS]" class="size-4" />
          </button>
        </div>
        <select
          v-model="zoomMode"
          class="grapes-zoom-select"
          aria-label="Zoom kanvas"
          title="Zoom kanvas"
        >
          <option value="auto">Pas ({{ appliedZoom }}%)</option>
          <option value="50">50%</option>
          <option value="75">75%</option>
          <option value="100">100%</option>
        </select>
        <div class="grapes-panel-toggles">
          <button
            type="button"
            class="grapes-icon-btn"
            :title="leftCollapsed ? 'Tampilkan panel blok' : 'Sembunyikan panel blok'"
            :aria-pressed="!leftCollapsed"
            @click="toggleLeftPanel"
          >
            <PanelLeftOpen v-if="leftCollapsed" class="size-4" />
            <PanelLeftClose v-else class="size-4" />
          </button>
          <button
            type="button"
            class="grapes-icon-btn"
            :title="isFocusMode ? 'Keluar mode fokus' : 'Mode fokus (kanvas lebar)'"
            :aria-pressed="isFocusMode"
            @click="toggleFocusMode"
          >
            <Minimize2 v-if="isFocusMode" class="size-4" />
            <Maximize2 v-else class="size-4" />
          </button>
          <button
            type="button"
            class="grapes-icon-btn"
            :title="rightCollapsed ? 'Tampilkan panel style' : 'Sembunyikan panel style'"
            :aria-pressed="!rightCollapsed"
            @click="toggleRightPanel"
          >
            <PanelRightOpen v-if="rightCollapsed" class="size-4" />
            <PanelRightClose v-else class="size-4" />
          </button>
        </div>
      </div>
      <div class="grapes-actions">
        <button
          type="button"
          class="grapes-icon-btn"
          title="Urungkan"
          :disabled="!canUndo"
          @click="undo"
        >
          <Undo2 class="size-4" />
        </button>
        <button
          type="button"
          class="grapes-icon-btn"
          title="Ulangi"
          :disabled="!canRedo"
          @click="redo"
        >
          <Redo2 class="size-4" />
        </button>
        <button
          type="button"
          class="grapes-motion-btn"
          :disabled="prefersReducedMotion"
          :title="
            prefersReducedMotion
              ? 'Animasi dimatikan karena pengaturan sistem Anda (kurangi gerakan)'
              : 'Putar ulang semua animasi di kanvas'
          "
          @click="replayAnimations"
        >
          ▶ Putar animasi
        </button>
        <button
          type="button"
          class="grapes-preview-btn"
          :disabled="previewing"
          title="Buka pratinjau draft di tab baru"
          @click="openDraftPreview"
        >
          <Loader2 v-if="previewing" class="size-4 animate-spin" />
          <Eye v-else class="size-4" />
          Preview
        </button>
        <div v-if="canManageTemplates" class="grapes-more">
          <button
            type="button"
            class="grapes-icon-btn"
            title="Opsi template"
            aria-haspopup="menu"
            :aria-expanded="moreMenuOpen"
            @click="moreMenuOpen = !moreMenuOpen"
          >
            <MoreHorizontal class="size-4" />
          </button>
          <template v-if="moreMenuOpen">
            <div class="grapes-more-backdrop" @click="moreMenuOpen = false"></div>
            <div class="grapes-more-menu" role="menu">
              <button
                v-if="sourceTemplate"
                type="button"
                role="menuitem"
                @click="updateSourceTemplate"
              >
                Perbarui template "{{ sourceTemplate.name }}"
              </button>
              <button v-else type="button" role="menuitem" @click="openSaveTemplate">
                Simpan sebagai template
              </button>
            </div>
          </template>
        </div>
        <button
          type="button"
          class="grapes-template-btn"
          title="Buka galeri template"
          @click="galleryOpen = true"
        >
          <LayoutTemplate class="size-4" />
          Template
        </button>
        <span
          class="grapes-saved"
          :class="{ 'is-error': !!store.saveError }"
          :title="store.saveError || undefined"
        >
          {{ savedLabel }}
        </span>
        <button
          type="button"
          class="grapes-publish"
          :disabled="publishing || store.saving"
          @click="onPublish"
        >
          <Loader2 v-if="publishing" class="size-4 animate-spin" />
          <Rocket v-else class="size-4" />
          Publish
        </button>
      </div>
    </div>
    <p v-if="publishNotice" class="grapes-notice">{{ publishNotice }}</p>
    <p v-if="duplicateNotice" class="grapes-notice is-error">{{ duplicateNotice }}</p>
    <p v-if="store.loadError" class="grapes-notice is-error">{{ store.loadError }}</p>
    <p v-if="assetError" class="grapes-notice is-error">{{ assetError }}</p>
    <div v-if="templateNotice" class="grapes-notice grapes-template-notice" role="status">
      <span>{{ templateNotice }}</span>
      <button type="button" class="grapes-notice-action" @click="revertTemplate">Batalkan</button>
    </div>
    <div v-if="showBanner" class="grapes-banner" role="note">
      <span>Ingin mulai dari template?</span>
      <button type="button" class="grapes-banner-link" @click="galleryOpen = true">
        Lihat galeri
      </button>
      <button
        type="button"
        class="grapes-banner-close"
        aria-label="Tutup"
        title="Tutup"
        @click="dismissBanner"
      >
        <X class="size-4" />
      </button>
    </div>

    <div class="grapes-body">
      <aside v-show="!leftCollapsed" class="grapes-left">
        <div class="grapes-tabs">
          <button
            type="button"
            :class="{ 'is-active': leftTab === 'blocks' }"
            @click="leftTab = 'blocks'"
          >
            Blok
          </button>
          <button
            type="button"
            :class="{ 'is-active': leftTab === 'layers' }"
            @click="leftTab = 'layers'"
          >
            Layer
          </button>
          <button
            type="button"
            :class="{ 'is-active': leftTab === 'theme' }"
            @click="leftTab = 'theme'"
          >
            Tema
          </button>
        </div>
        <div v-show="leftTab === 'blocks'" class="grapes-block-search">
          <Search class="grapes-block-search__icon size-3.5" />
          <input
            v-model="blockQuery"
            type="text"
            class="grapes-block-search__input"
            placeholder="Cari blok (hero, harga, kontak...)"
            aria-label="Cari blok"
          />
          <button
            v-if="blockQuery"
            type="button"
            class="grapes-block-search__clear"
            title="Hapus pencarian"
            @click="blockQuery = ''"
          >
            <X class="size-3.5" />
          </button>
        </div>
        <p v-if="leftTab === 'blocks' && blockMatchCount === 0" class="grapes-block-empty">
          Tidak ada blok cocok dengan "{{ blockQuery }}".
        </p>
        <div v-show="leftTab === 'blocks'" ref="blocksRef" class="grapes-pane"></div>
        <div v-show="leftTab === 'layers'" ref="layersRef" class="grapes-pane"></div>
        <GrapesThemePanel v-show="leftTab === 'theme'" class="grapes-pane" />
      </aside>

      <div ref="canvasRef" class="grapes-canvas"></div>

      <aside v-show="!rightCollapsed" class="grapes-right">
        <!-- Tenant header/footer get a 3rd "Konten" tab for their custom panel
             (nav items / brand / action), alongside the normal Style/Setelan
             tabs — GrapesJS's Style Manager still works on them, so background/
             opacity/position (a transparent header over a hero section, say)
             are just a tab away instead of being walled off. -->
        <div class="grapes-tabs">
          <button
            v-if="tenantPanelActive"
            type="button"
            :class="{ 'is-active': rightTab === 'content' }"
            @click="rightTab = 'content'"
          >
            Konten
          </button>
          <button
            type="button"
            :class="{ 'is-active': rightTab === 'styles' }"
            @click="rightTab = 'styles'"
          >
            Style
          </button>
          <button
            type="button"
            :class="{ 'is-active': rightTab === 'traits' }"
            @click="rightTab = 'traits'"
          >
            Setelan
          </button>
          <button
            v-if="animationComponent"
            type="button"
            :class="{ 'is-active': rightTab === 'animation' }"
            @click="rightTab = 'animation'"
          >
            Animasi
          </button>
        </div>

        <GrapesHeaderPanel
          v-if="headerComponent"
          v-show="rightTab === 'content'"
          :component="headerComponent"
          class="grapes-pane"
        />
        <GrapesFooterPanel
          v-if="footerComponent"
          v-show="rightTab === 'content'"
          class="grapes-pane"
        />
        <GrapesPricingPanel
          v-if="pricingComponent"
          v-show="rightTab === 'content'"
          class="grapes-pane"
        />

        <GrapesCatalogPricingPanel
          v-if="catalogPricingComponent"
          v-show="rightTab === 'content'"
          :component="catalogPricingComponent"
          :categories="catalogCategories"
          class="grapes-pane"
        />

        <GrapesLeadFormPanel
          v-if="leadFormComponent"
          v-show="rightTab === 'content'"
          :component="leadFormComponent"
          :page-id="pageId"
          class="grapes-pane"
          @forms-change="onLeadFormsChange"
        />

        <GrapesAnimationPanel
          v-if="animationComponent"
          v-show="rightTab === 'animation'"
          :component="animationComponent"
          class="grapes-pane"
          @changed="onAnimationChanged"
        />

        <div v-show="rightTab === 'styles'" class="grapes-style-mode">
          <button
            type="button"
            :class="{ 'is-active': styleMode === 'easy' }"
            @click="styleMode = 'easy'"
          >
            Mudah
          </button>
          <button
            type="button"
            :class="{ 'is-active': styleMode === 'advanced' }"
            @click="styleMode = 'advanced'"
          >
            Lanjutan (CSS)
          </button>
        </div>
        <GrapesQuickStylePanel
          v-show="rightTab === 'styles' && styleMode === 'easy'"
          :component="selectedComponent"
          :theme="chrome.canvasTheme"
          class="grapes-pane"
          @switch-advanced="styleMode = 'advanced'"
        />
        <div
          v-show="rightTab === 'styles' && styleMode === 'advanced'"
          ref="stylesRef"
          class="grapes-pane"
        ></div>
        <div v-show="rightTab === 'traits'" ref="traitsRef" class="grapes-pane"></div>
      </aside>
    </div>

    <TemplateGalleryDialog
      :open="galleryOpen"
      :busy="!editorReady"
      @close="galleryOpen = false"
      @apply="onGalleryApply"
    />
    <SaveAsTemplateDialog
      v-if="canManageTemplates"
      :open="saveTemplateOpen"
      mode="create"
      :initial="{ name: pageName }"
      :submit="submitSaveTemplate"
      @close="saveTemplateOpen = false"
    />
    <ConfirmDialog
      :open="!!pendingTemplate"
      title="Ganti isi halaman?"
      :message="`Seluruh isi halaman ini akan diganti dengan template &quot;${pendingTemplate?.name ?? ''}&quot;. Anda bisa membatalkannya setelah ini. Halaman live tidak berubah sampai Anda menekan Publish.`"
      confirm-label="Ganti isi"
      cancel-label="Batal"
      @confirm="confirmReplace"
      @cancel="pendingTemplate = null"
    />
  </div>
</template>

<style scoped>
.grapes-shell {
  /* ── GrapesJS light theme, aligned to the zyad.cloud admin palette ──────────
     GrapesJS reads these on its own root; we scope them here so only the editor
     chrome (panels/toolbars/handles) is re-themed — the canvas <iframe> content
     stays untouched. */
  --gjs-primary-color: #ffffff;
  --gjs-secondary-color: #475569;
  --gjs-tertiary-color: #0369a1;
  --gjs-quaternary-color: #075985;
  --gjs-font-color: #475569;
  --gjs-font-color-active: #0f172a;
  --gjs-main-dark-color: #e2e8f0;
  --gjs-secondary-dark-color: #f1f5f9;
  --gjs-main-light-color: #f8fafc;
  --gjs-secondary-light-color: #64748b;
  --gjs-color-highlight: #0369a1;
  --gjs-light-border: #e2e8f0;
  --gjs-arrow-color: #94a3b8;
  --gjs-placeholder-background-color: #0369a1;
  --gjs-main-font: 'Inter', 'Segoe UI', sans-serif;
  --gjs-font-size: 12px;
  /* We host our own panels/top-bar outside the GrapesJS container, so it must
     not reserve room for its default left panel / top bar — this is what makes
     the canvas sit flush and centred. */
  --gjs-left-width: 0px;
  --gjs-canvas-top: 0px;

  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  background: #f8fafc;
  color: #0f172a;
  font-family: 'Inter', 'Segoe UI', sans-serif;
  /* GrapesJS ships a dark UI; force light so native <select> popups (e.g. the
     unit picker px/%/em) don't render on a dark ground. */
  color-scheme: light;
}

.grapes-topbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  padding: 8px 12px;
  background: #ffffff;
  border-bottom: 1px solid #e2e8f0;
}
.grapes-topbar-left {
  display: flex;
  flex-wrap: wrap;
  min-width: 0;
  flex: 1 1 auto;
  align-items: center;
  gap: 8px;
}
.grapes-devices,
.grapes-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.grapes-dev-btn,
.grapes-motion-btn {
  display: inline-flex;
  align-items: center;
  height: 30px;
  padding: 0 9px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: #64748b;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background 0.12s ease,
    color 0.12s ease;
}
.grapes-motion-btn:hover:not(:disabled) {
  background: #f1f5f9;
  color: #0f172a;
}
.grapes-motion-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.grapes-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: #64748b;
  cursor: pointer;
  transition:
    background 0.12s ease,
    color 0.12s ease;
}
.grapes-dev-btn :deep(svg),
.grapes-icon-btn :deep(svg) {
  width: 15px;
  height: 15px;
}
.grapes-dev-btn:hover,
.grapes-icon-btn:hover {
  background: #f1f5f9;
  color: #0f172a;
}
.grapes-dev-btn.is-active {
  background: #f0f9ff;
  color: #0369a1;
}
.grapes-actions {
  align-items: center;
}
.grapes-saved {
  font-size: 11px;
  font-weight: 500;
  color: #94a3b8;
  padding: 0 6px;
  white-space: nowrap;
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
}
.grapes-saved.is-error {
  color: #dc2626;
}
.grapes-publish {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 14px;
  border: 0;
  border-radius: 8px;
  background: #0369a1;
  color: #ffffff;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition:
    background 0.12s ease,
    opacity 0.12s ease;
}
.grapes-publish:hover:not(:disabled) {
  background: #075985;
}
.grapes-publish:disabled {
  opacity: 0.6;
  cursor: default;
}
.grapes-publish :deep(svg) {
  width: 14px;
  height: 14px;
}
.grapes-notice {
  margin: 0;
  padding: 8px 14px;
  background: #f0f9ff;
  color: #075985;
  font-size: 12px;
  border-bottom: 1px solid #dbe4ff;
}
.grapes-notice.is-error {
  background: #fef2f2;
  color: #dc2626;
  border-bottom-color: #fecaca;
}

.grapes-body {
  flex: 1;
  display: flex;
  min-height: 0;
  position: relative;
}

.grapes-more {
  position: relative;
}
.grapes-more-backdrop {
  position: fixed;
  inset: 0;
  z-index: 30;
}
.grapes-more-menu {
  position: absolute;
  top: calc(100% + 4px);
  right: 0;
  z-index: 31;
  min-width: 220px;
  padding: 4px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #ffffff;
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.12);
}
.grapes-more-menu button {
  display: block;
  width: 100%;
  padding: 8px 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #0f172a;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.grapes-more-menu button:hover {
  background: #f1f5f9;
}

/* ── Galeri template: tombol toolbar, banner, notifikasi ─────────────────── */
.grapes-template-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 12px;
  border: 1px solid #0369a1;
  border-radius: 7px;
  background: #f0f9ff;
  color: #075985;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background 0.12s ease,
    color 0.12s ease;
}
.grapes-template-btn:hover {
  background: #e0f2fe;
  color: #0c4a6e;
}
.grapes-preview-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  background: #ffffff;
  color: #0f172a;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}
.grapes-block-search {
  position: relative;
  display: flex;
  align-items: center;
  padding: 8px;
  border-bottom: 1px solid #e2e8f0;
  background: #f8fafc;
}
.grapes-block-search__icon {
  position: absolute;
  left: 16px;
  color: #94a3b8;
  pointer-events: none;
}
.grapes-block-search__input {
  width: 100%;
  padding: 6px 26px 6px 28px;
  border: 1px solid #cbd5e1;
  border-radius: 7px;
  background: #ffffff;
  color: #0f172a;
  font-size: 12px;
}
.grapes-block-search__input:focus {
  outline: none;
  border-color: #0058be;
}
.grapes-block-search__clear {
  position: absolute;
  right: 14px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  background: transparent;
  color: #64748b;
  cursor: pointer;
}
.grapes-block-empty {
  margin: 0;
  padding: 12px;
  font-size: 12px;
  color: #64748b;
  text-align: center;
}
.grapes-style-mode {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px;
  padding: 6px 8px;
  border-bottom: 1px solid #e2e8f0;
  background: #f8fafc;
}
.grapes-style-mode button {
  padding: 5px 8px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: #475569;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}
.grapes-style-mode button.is-active {
  background: #ffffff;
  border-color: #cbd5e1;
  color: #0058be;
}
.grapes-preview-btn:hover:not(:disabled) {
  background: #f8fafc;
  border-color: #94a3b8;
}
.grapes-preview-btn:disabled,
.grapes-icon-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.grapes-zoom-select {
  padding: 5px 8px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #ffffff;
  color: #334155;
  font-size: 12px;
  font-weight: 600;
}
.grapes-panel-toggles {
  display: flex;
  align-items: center;
  gap: 2px;
}
.grapes-banner,
.grapes-template-notice {
  display: flex;
  align-items: center;
  gap: 12px;
}
.grapes-banner {
  padding: 8px 14px;
  background: #f0f9ff;
  color: #075985;
  font-size: 12px;
  border-bottom: 1px solid #bae6fd;
}
.grapes-banner-link,
.grapes-notice-action {
  border: 0;
  background: transparent;
  padding: 0;
  font-size: 12px;
  font-weight: 600;
  color: #0369a1;
  text-decoration: underline;
  cursor: pointer;
}
.grapes-banner-close {
  margin-left: auto;
  display: inline-flex;
  border: 0;
  background: transparent;
  padding: 2px;
  color: #64748b;
  border-radius: 4px;
  cursor: pointer;
}
.grapes-banner-close:hover {
  background: #e0f2fe;
  color: #0f172a;
}
.grapes-left,
.grapes-right {
  display: flex;
  flex-direction: column;
  width: 240px;
  flex-shrink: 0;
  background: #ffffff;
  border-right: 1px solid #e2e8f0;
}
.grapes-right {
  border-right: 0;
  border-left: 1px solid #e2e8f0;
}
.grapes-tabs {
  display: flex;
  gap: 2px;
  padding: 6px 6px 0;
  border-bottom: 1px solid #e2e8f0;
}
.grapes-tabs button {
  flex: 1;
  padding: 8px 4px;
  border: 0;
  border-radius: 8px 8px 0 0;
  background: transparent;
  font-size: 12px;
  font-weight: 600;
  color: #64748b;
  cursor: pointer;
  transition: color 0.12s ease;
}
.grapes-tabs button:hover {
  color: #0f172a;
}
.grapes-tabs button.is-active {
  color: #0369a1;
  box-shadow: inset 0 -2px 0 #0369a1;
}
.grapes-pane {
  flex: 1;
  overflow: auto;
  min-height: 0;
}
.grapes-canvas {
  flex: 1;
  min-width: 0;
  background: #eef2f7;
}

/* ── GrapesJS chrome: canvas view ─────────────────────────────────────────── */
.grapes-shell :deep(.gjs-cv-canvas) {
  background: #eef2f7;
}
/* .gjs-cv-canvas__frames is `position:absolute;top:0;left:0;width:100%;height:100%`
   (grapesjs' own stylesheet) — a percentage-sized absolute child is sized
   against the padding BOX (border edge to border edge), so padding on the
   .gjs-cv-canvas parent above has no visual effect here. Inset the frames
   container itself instead, with width/height reset to auto so the explicit
   top/right/bottom/left actually govern its size (otherwise the still-active
   width:100%/height:100% from the library wins the over-constrained case). */
.grapes-shell :deep(.gjs-cv-canvas__frames) {
  top: 12px;
  left: 12px;
  right: auto;
  bottom: auto;
  width: calc((100% - 24px) / var(--zy-zoom-scale, 1));
  height: calc((100% - 24px) / var(--zy-zoom-scale, 1));
  transform-origin: top left !important;
}
.grapes-shell :deep(.gjs-frame-wrapper) {
  padding: 0;
  left: 0 !important;
  top: 0 !important;
  height: 100% !important;
  margin: 0 auto;
}
.grapes-shell :deep(.gjs-frame) {
  border-radius: 10px;
  box-shadow:
    0 0 0 1px #e2e8f0,
    0 14px 40px rgba(15, 23, 42, 0.1);
  background: #ffffff;
}

/* ── GrapesJS chrome: block palette ──────────────────────────────────────── */
.grapes-shell :deep(.gjs-blocks-c) {
  padding: 8px 10px 14px;
  justify-content: space-between;
}
.grapes-shell :deep(.gjs-block) {
  width: calc(50% - 5px);
  min-width: 0;
  min-height: 60px;
  margin: 5px 0;
  padding: 10px 8px;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  background: #ffffff;
  color: #64748b;
  font-size: 11px;
  font-weight: 500;
  box-shadow: none;
  transition:
    border-color 0.12s ease,
    background 0.12s ease,
    box-shadow 0.12s ease,
    color 0.12s ease;
}
.grapes-shell :deep(.gjs-block:hover) {
  border-color: #0369a1;
  background: #f5f7ff;
  color: #1e293b;
  box-shadow: 0 2px 8px rgba(3, 105, 161, 0.12);
}
.grapes-shell :deep(.gjs-block__media) {
  margin-bottom: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #94a3b8;
}
.grapes-shell :deep(.gjs-block__media > *) {
  max-width: 24px;
  max-height: 24px;
  font-size: 22px;
}
.grapes-shell :deep(.gjs-block:hover .gjs-block__media) {
  color: #0369a1;
}
.grapes-shell :deep(.gjs-block-label) {
  font-size: 11px;
}

/* ── GrapesJS chrome: section / category headers ─────────────────────────── */
.grapes-shell :deep(.gjs-block-category .gjs-title),
.grapes-shell :deep(.gjs-category-title),
.grapes-shell :deep(.gjs-sm-sector-title),
.grapes-shell :deep(.gjs-layer-title-c),
.grapes-shell :deep(.gjs-clm-tags .gjs-clm-header) {
  background: transparent;
  border: 0;
  border-bottom: 1px solid #f1f5f9;
  padding: 12px 12px 8px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: #94a3b8;
}
.grapes-shell :deep(.gjs-sm-sector.gjs-sm-open .gjs-sm-sector-title) {
  color: #475569;
}

/* ── GrapesJS chrome: fields, style manager, layers ──────────────────────── */
.grapes-shell :deep(.gjs-field),
.grapes-shell :deep(.gjs-sm-field input),
.grapes-shell :deep(.gjs-sm-field select),
.grapes-shell :deep(.gjs-clm-select),
.grapes-shell :deep(.gjs-select) {
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #ffffff;
}
.grapes-shell :deep(.gjs-field:focus-within) {
  border-color: #0369a1;
  box-shadow: 0 0 0 3px rgba(3, 105, 161, 0.12);
}
/* Unit picker + every native <select> / <option> inside the panels: GrapesJS
   leaves these on its dark theme, so pin them to the light palette. */
.grapes-shell :deep(.gjs-field-units),
.grapes-shell :deep(.gjs-field-unit),
.grapes-shell :deep(.gjs-input-unit),
.grapes-shell :deep(.gjs-field select),
.grapes-shell :deep(.gjs-sm-field select),
.grapes-shell :deep(.gjs-clm-select),
.grapes-shell :deep(.gjs-select select) {
  background-color: #ffffff;
  color: #475569;
}
.grapes-shell :deep(.gjs-field option),
.grapes-shell :deep(.gjs-sm-field option),
.grapes-shell :deep(.gjs-clm-select option),
.grapes-shell :deep(.gjs-select option) {
  background-color: #ffffff;
  color: #475569;
}
.grapes-shell :deep(.gjs-sm-properties) {
  padding: 8px 10px;
}
.grapes-shell :deep(.gjs-sm-property) {
  padding: 6px 0;
}
.grapes-shell :deep(.gjs-sm-label),
.grapes-shell :deep(.gjs-trt-trait__label) {
  font-size: 10px;
  letter-spacing: 0.03em;
  color: #64748b;
}
.grapes-shell :deep(.gjs-trt-traits) {
  padding: 10px;
}
.grapes-shell :deep(.gjs-trt-trait) {
  padding: 6px 0;
}
.grapes-shell :deep(.gjs-layer.gjs-selected),
.grapes-shell :deep(.gjs-layer:hover) {
  background: #f5f7ff;
}
.grapes-shell :deep(.gjs-layer-title) {
  border-radius: 6px;
}

/* ── GrapesJS chrome: canvas overlays ────────────────────────────────────── */
.grapes-shell :deep(.gjs-toolbar) {
  background: #0369a1;
  border-radius: 8px;
}
.grapes-shell :deep(.gjs-badge) {
  background: #0369a1;
  border-radius: 4px;
  font-weight: 600;
}
.grapes-shell :deep(.gjs-placeholder) {
  border-radius: 4px;
}
.grapes-shell :deep(.gjs-resizer-h) {
  border-color: #0369a1;
  background: #ffffff;
}
</style>
