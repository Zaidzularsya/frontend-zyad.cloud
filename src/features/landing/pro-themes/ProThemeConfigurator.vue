<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Eye, Loader2, Monitor, Plus, Rocket, Save, Smartphone, Trash2 } from 'lucide-vue-next'

import { useToast } from '@/components/ui/toast'
import {
  publicCatalogApi,
  type PublicListingCategory,
} from '@/features/public/api/public-catalog.api'
import { useLandingChromeStore } from '@/stores/landingChrome'
import { useLandingPricingStore } from '@/stores/landingPricing'
import { useTenantStore } from '@/stores/tenant.store'
import { landingApi } from '../shared/api/landing.api'
import { chromeFormFromAdmin, type GrapesChrome } from '../renderer/grapes/chrome'
import type { LandingFormWithFields, PageStatus } from '../shared/types/landing.types'
import {
  defaultProThemeConfig,
  parseProThemeConfig,
  PRO_THEME_CATALOG,
  type ProThemeConfig,
  type ProThemeKey,
} from './pro-theme-config'
import ProThemeRenderer from './ProThemeRenderer.vue'

const props = defineProps<{
  pageId: string
  pageStatus?: PageStatus | null
  pageName?: string
  pageSlug?: string
}>()

const route = useRoute()
const toast = useToast()
const chromeStore = useLandingChromeStore()
const pricingStore = useLandingPricingStore()
const tenantStore = useTenantStore()

type ConfigTab = 'theme' | 'hero' | 'pricing' | 'faq'

const activeTab = ref<ConfigTab>('theme')
const previewDevice = ref<'desktop' | 'mobile'>('desktop')
const loading = ref(true)
const saving = ref(false)
const publishing = ref(false)
const dirty = ref(false)
const savedAtLabel = ref('')
const errorMessage = ref('')

const catalogCategories = ref<PublicListingCategory[]>([])
const forms = ref<LandingFormWithFields[]>([])

const config = reactive<ProThemeConfig>(defaultProThemeConfig('isp-pro-sky'))

const orgType = computed(() => (tenantStore.isPlatformOrganization ? 'platform' : 'customer'))

const ACCENT_SWATCHES = ['#0058BE', '#0EA5E9', '#0D9488', '#0B1F3A', '#1D4ED8']

function applyConfig(next: ProThemeConfig) {
  Object.assign(config, next)
}

async function ensurePsbFormLinked(): Promise<string> {
  if (config.form_id && forms.value.some((f) => f.id === config.form_id)) {
    return config.form_id
  }
  const active = forms.value.find((f) => f.is_active) ?? forms.value[0]
  if (active) {
    config.form_id = active.id
    return active.id
  }
  try {
    const created = await landingApi.createForm(props.pageId, {
      name: 'Form Pasang Baru (PSB)',
      key: `psb-${Date.now().toString(36)}`,
      is_active: true,
      submit_button_text: config.hero_cta_label || 'Daftar Pasang Baru',
      success_message:
        'Pendaftaran pasang baru Anda sudah diterima. Tim kami akan segera menghubungi Anda.',
      after_submit: 'message',
    })
    const form: LandingFormWithFields = { ...created.data, fields: created.data.fields ?? [] }
    forms.value = [form, ...forms.value]
    config.form_id = form.id
    return form.id
  } catch {
    return ''
  }
}

async function loadInitialData() {
  loading.value = true
  errorMessage.value = ''
  try {
    await Promise.all([chromeStore.load(), pricingStore.load()])

    const [docRes, formsRes, catRes] = await Promise.allSettled([
      landingApi.getDocument(props.pageId),
      landingApi.getForms(props.pageId),
      orgType.value === 'platform'
        ? publicCatalogApi.listListings()
        : publicCatalogApi.listOwnListings(),
    ])

    if (formsRes.status === 'fulfilled') {
      forms.value = formsRes.value.data.map((f) => ({ ...f, fields: f.fields ?? [] }))
    }
    if (catRes.status === 'fulfilled') {
      catalogCategories.value = catRes.value
    }

    const brandFallback = chromeStore.canvasBranding.companyName || props.pageName || ''
    if (docRes.status === 'fulfilled') {
      const parsed = parseProThemeConfig(docRes.value.data.project, brandFallback)
      applyConfig(parsed)
    } else {
      applyConfig(defaultProThemeConfig('isp-pro-sky', brandFallback))
    }

    if (!config.form_id && forms.value.length > 0) {
      config.form_id = forms.value[0]!.id
    }
    dirty.value = false
  } catch (err) {
    console.error('ProThemeConfigurator: failed to load', err)
    errorMessage.value = 'Gagal memuat konfigurasi Tema Pro.'
  } finally {
    loading.value = false
  }
}

onMounted(() => void loadInitialData())

watch(
  config,
  () => {
    if (!loading.value) dirty.value = true
  },
  { deep: true },
)

const liveChrome = computed<GrapesChrome>(() => ({
  orgType: orgType.value,
  brand: {
    name: config.brand_name || chromeStore.canvasBranding.companyName || 'ISP',
    logoUrl: chromeStore.canvasBranding.logoUrl || undefined,
    tagline: config.tagline || chromeStore.canvasBranding.tagline || undefined,
  },
  pricingPlans: pricingStore.orderedPlans
    .filter((p) => p.is_enabled)
    .map((p) => ({
      id: p.id,
      name: p.name,
      priceLabel: p.price_label,
      intervalLabel: p.interval_label || undefined,
      description: p.description || undefined,
      features: p.features,
      ctaLabel: p.cta_label,
      ctaUrl: p.cta_url || undefined,
      isFeatured: p.is_featured,
    })),
  catalogCategories: catalogCategories.value,
  forms: forms.value.map(chromeFormFromAdmin),
}))

function selectTheme(key: ProThemeKey) {
  config.theme_key = key
  if (key === 'isp-pro-navy' && config.accent_color === '#0058BE') {
    config.accent_color = '#0EA5E9'
  } else if (key === 'isp-pro-sky' && config.accent_color === '#0EA5E9') {
    config.accent_color = '#0058BE'
  }
}

function addCoverageArea() {
  config.coverage_areas.push({
    area: '',
    status: 'Tersedia',
    note: 'Jalur fiber aktif',
  })
}

function removeCoverageArea(idx: number) {
  config.coverage_areas.splice(idx, 1)
}

function addHighlight() {
  config.highlights.push({ title: '', description: '' })
}

function removeHighlight(idx: number) {
  config.highlights.splice(idx, 1)
}

function addFaq() {
  config.faqs.push({ q: '', a: '' })
}

function removeFaq(idx: number) {
  config.faqs.splice(idx, 1)
}

async function saveDraft(silent = false): Promise<boolean> {
  saving.value = true
  errorMessage.value = ''
  try {
    await ensurePsbFormLinked()
    const payload = JSON.parse(JSON.stringify(config)) as Record<string, unknown>
    await landingApi.saveDocument(props.pageId, {
      project: payload,
      html: '',
      css: '',
    })
    dirty.value = false
    const now = new Date()
    savedAtLabel.value = `${String(now.getHours()).padStart(2, '0')}.${String(now.getMinutes()).padStart(2, '0')}`
    if (!silent) toast.success('Konfigurasi Tema Pro tersimpan.')
    return true
  } catch (err) {
    console.error('ProThemeConfigurator: save failed', err)
    errorMessage.value = 'Gagal menyimpan konfigurasi Tema Pro.'
    if (!silent) toast.error('Gagal menyimpan konfigurasi.')
    return false
  } finally {
    saving.value = false
  }
}

async function openPreview() {
  if (dirty.value) {
    const ok = await saveDraft(true)
    if (!ok) return
  }
  const slug = encodeURIComponent(props.pageSlug || props.pageId)
  const params = new URLSearchParams({
    pageId: props.pageId,
    mode: 'draft',
    returnTo: route?.fullPath || '/app/landing-pages/content',
  })
  window.open(`/landing-preview/${slug}?${params.toString()}`, '_blank', 'noopener')
}

async function publishPage() {
  publishing.value = true
  try {
    const ok = await saveDraft(true)
    if (!ok) return
    await landingApi.publishPage(props.pageId)
    toast.success('Halaman Tema Pro berhasil dipublikasikan.')
  } catch (err) {
    console.error('ProThemeConfigurator: publish failed', err)
    toast.error('Gagal mempublikasikan halaman.')
  } finally {
    publishing.value = false
  }
}
</script>

<template>
  <div class="ptc-shell">
    <!-- Topbar -->
    <header class="ptc-topbar">
      <div class="ptc-topbar__left">
        <slot name="topbar-left" />
        <span class="ptc-badge">Tema Pro Non-Editor</span>
      </div>

      <div class="ptc-topbar__center" role="group" aria-label="Ukuran layar pratinjau">
        <button
          type="button"
          class="ptc-dev-btn"
          :class="{ 'is-active': previewDevice === 'desktop' }"
          title="Pratinjau Desktop"
          @click="previewDevice = 'desktop'"
        >
          <Monitor class="size-4" />
          <span>Desktop</span>
        </button>
        <button
          type="button"
          class="ptc-dev-btn"
          :class="{ 'is-active': previewDevice === 'mobile' }"
          title="Pratinjau Mobile"
          @click="previewDevice = 'mobile'"
        >
          <Smartphone class="size-4" />
          <span>Mobile</span>
        </button>
      </div>

      <div class="ptc-topbar__right">
        <span class="ptc-status-text">
          {{
            saving
              ? 'Menyimpan...'
              : dirty
                ? 'Belum tersimpan'
                : savedAtLabel
                  ? `Tersimpan ${savedAtLabel}`
                  : 'Siap diedit'
          }}
        </span>
        <button
          type="button"
          class="ptc-btn ptc-btn--ghost"
          :disabled="saving"
          @click="saveDraft()"
        >
          <Save class="size-4" />
          <span>Simpan</span>
        </button>
        <button type="button" class="ptc-btn ptc-btn--ghost" @click="openPreview">
          <Eye class="size-4" />
          <span>Preview</span>
        </button>
        <button
          type="button"
          class="ptc-btn ptc-btn--primary"
          :disabled="publishing || saving"
          @click="publishPage"
        >
          <Loader2 v-if="publishing" class="size-4 animate-spin" />
          <Rocket v-else class="size-4" />
          <span>Publish</span>
        </button>
      </div>
    </header>

    <p v-if="errorMessage" class="ptc-error" role="alert">{{ errorMessage }}</p>

    <div v-if="loading" class="ptc-loading" role="status">
      Memuat konfigurasi Tema Pro &amp; data katalog...
    </div>

    <!-- Split Configurator -->
    <div v-else class="ptc-body">
      <!-- Left: Structured Form -->
      <aside class="ptc-form-pane">
        <div class="ptc-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            :aria-selected="activeTab === 'theme'"
            @click="activeTab = 'theme'"
          >
            Tema
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="activeTab === 'hero'"
            @click="activeTab = 'hero'"
          >
            Hero &amp; Area
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="activeTab === 'pricing'"
            @click="activeTab = 'pricing'"
          >
            Paket &amp; PSB
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="activeTab === 'faq'"
            @click="activeTab = 'faq'"
          >
            Keunggulan &amp; FAQ
          </button>
        </div>

        <div class="ptc-form-scroll">
          <!-- TAB 1: TEMA & IDENTITAS -->
          <div v-if="activeTab === 'theme'" class="ptc-stack">
            <p class="ptc-section-label">Pilih Tema Pro (Tanpa Drag-and-Drop)</p>
            <div class="ptc-theme-cards">
              <button
                v-for="theme in PRO_THEME_CATALOG"
                :key="theme.key"
                type="button"
                class="ptc-theme-card"
                :class="{ 'is-selected': config.theme_key === theme.key }"
                @click="selectTheme(theme.key)"
              >
                <div class="ptc-theme-card__top">
                  <strong>{{ theme.name }}</strong>
                  <span class="ptc-theme-badge">{{ theme.badge }}</span>
                </div>
                <p>{{ theme.tagline }}</p>
                <div class="ptc-swatches">
                  <span
                    v-for="c in theme.previewSwatches"
                    :key="c"
                    class="ptc-swatch"
                    :style="{ backgroundColor: c }"
                  ></span>
                </div>
              </button>
            </div>

            <label class="ptc-field">
              <span>Nama ISP / Brand</span>
              <input v-model="config.brand_name" type="text" placeholder="Contoh: NusaFiber Net" />
            </label>

            <label class="ptc-field">
              <span>Tagline Singkat</span>
              <input
                v-model="config.tagline"
                type="text"
                placeholder="Internet Fiber Cepat & Stabil"
              />
            </label>

            <div class="ptc-field">
              <span>Warna Aksen Utama</span>
              <div class="ptc-color-row">
                <button
                  v-for="hex in ACCENT_SWATCHES"
                  :key="hex"
                  type="button"
                  class="ptc-color-dot"
                  :class="{ 'is-active': config.accent_color.toUpperCase() === hex }"
                  :style="{ backgroundColor: hex }"
                  :aria-label="`Pilih warna ${hex}`"
                  @click="config.accent_color = hex"
                ></button>
                <input v-model="config.accent_color" type="text" class="ptc-hex-input" />
              </div>
            </div>

            <label class="ptc-check">
              <input v-model="config.show_isolir_link" type="checkbox" />
              <span>Tampilkan tombol "Cek Tagihan / Isolir" (/isolir) di navigasi</span>
            </label>
          </div>

          <!-- TAB 2: HERO & CAKUPAN AREA -->
          <div v-else-if="activeTab === 'hero'" class="ptc-stack">
            <label class="ptc-field">
              <span>Label Atas Hero</span>
              <input v-model="config.hero_badge" type="text" />
            </label>

            <label class="ptc-field">
              <span>Headline Utama</span>
              <textarea v-model="config.hero_headline" rows="2"></textarea>
            </label>

            <label class="ptc-field">
              <span>Subheadline</span>
              <textarea v-model="config.hero_subheadline" rows="3"></textarea>
            </label>

            <div class="ptc-row">
              <label class="ptc-field">
                <span>Tombol Utama</span>
                <input v-model="config.hero_cta_label" type="text" />
              </label>
              <label class="ptc-field">
                <span>Tombol Kedua</span>
                <input v-model="config.hero_secondary_label" type="text" />
              </label>
            </div>

            <div class="ptc-divider"></div>

            <div class="ptc-row-between">
              <p class="ptc-section-label">Daftar Cakupan Area (Cek Jangkauan)</p>
              <button type="button" class="ptc-mini-btn" @click="addCoverageArea">
                <Plus class="size-3.5" /> Tambah Area
              </button>
            </div>

            <label class="ptc-field">
              <span>Judul Kotak Cek Area</span>
              <input v-model="config.coverage_title" type="text" />
            </label>

            <div v-for="(item, idx) in config.coverage_areas" :key="idx" class="ptc-repeat-card">
              <div class="ptc-row-between">
                <span class="ptc-repeat-idx">Area #{{ idx + 1 }}</span>
                <button
                  type="button"
                  class="ptc-icon-del"
                  title="Hapus area"
                  @click="removeCoverageArea(idx)"
                >
                  <Trash2 class="size-3.5" />
                </button>
              </div>
              <input
                v-model="item.area"
                type="text"
                placeholder="Nama desa / kecamatan / komplek"
              />
              <div class="ptc-row">
                <select v-model="item.status">
                  <option value="Tersedia">Tersedia</option>
                  <option value="Segera Hadir">Segera Hadir</option>
                </select>
                <input v-model="item.note" type="text" placeholder="Catatan ODP / instalasi" />
              </div>
            </div>
          </div>

          <!-- TAB 3: PAKET & FORM PSB -->
          <div v-else-if="activeTab === 'pricing'" class="ptc-stack">
            <div class="ptc-field">
              <span>Sumber Daftar Paket Internet</span>
              <div class="ptc-radio-stack">
                <label class="ptc-check">
                  <input v-model="config.pricing_source" type="radio" value="catalog" />
                  <span>Katalog Produk (Sales → Produk, mendukung checkout otomatis)</span>
                </label>
                <label class="ptc-check">
                  <input v-model="config.pricing_source" type="radio" value="manual" />
                  <span>Pricing Manual (Paket Harga Landing Page)</span>
                </label>
              </div>
            </div>

            <label class="ptc-field">
              <span>Judul Bagian Paket</span>
              <input v-model="config.pricing_title" type="text" />
            </label>

            <label class="ptc-field">
              <span>Subjudul Bagian Paket</span>
              <input v-model="config.pricing_subtitle" type="text" />
            </label>

            <div class="ptc-divider"></div>
            <p class="ptc-section-label">Formulir Pasang Baru (PSB) &amp; Kontak</p>

            <label class="ptc-field">
              <span>Judul Form PSB</span>
              <input v-model="config.psb_title" type="text" />
            </label>

            <label class="ptc-field">
              <span>Subjudul Form PSB</span>
              <textarea v-model="config.psb_subtitle" rows="2"></textarea>
            </label>

            <label class="ptc-field">
              <span>Nomor WhatsApp CS / Pendaftaran</span>
              <input v-model="config.whatsapp_number" type="text" placeholder="081234567890" />
            </label>

            <label class="ptc-field">
              <span>Jam Layanan</span>
              <input v-model="config.support_hours" type="text" />
            </label>

            <label class="ptc-field">
              <span>Alamat Kantor / Basecamp</span>
              <textarea v-model="config.office_address" rows="2"></textarea>
            </label>

            <p class="ptc-hint">
              Form PSB otomatis ditautkan ke Kiriman Formulir &amp; CRM Leads saat Anda klik Simpan
              atau Publish.
            </p>
          </div>

          <!-- TAB 4: KEUNGGULAN & FAQ -->
          <div v-else class="ptc-stack">
            <div class="ptc-row-between">
              <p class="ptc-section-label">Keunggulan Layanan</p>
              <button type="button" class="ptc-mini-btn" @click="addHighlight">
                <Plus class="size-3.5" /> Tambah
              </button>
            </div>

            <div v-for="(h, idx) in config.highlights" :key="idx" class="ptc-repeat-card">
              <div class="ptc-row-between">
                <span class="ptc-repeat-idx">Poin #{{ idx + 1 }}</span>
                <button
                  type="button"
                  class="ptc-icon-del"
                  title="Hapus poin"
                  @click="removeHighlight(idx)"
                >
                  <Trash2 class="size-3.5" />
                </button>
              </div>
              <input v-model="h.title" type="text" placeholder="Judul keunggulan" />
              <textarea
                v-model="h.description"
                rows="2"
                placeholder="Penjelasan singkat"
              ></textarea>
            </div>

            <div class="ptc-divider"></div>

            <div class="ptc-row-between">
              <p class="ptc-section-label">FAQ Calon Pelanggan</p>
              <button type="button" class="ptc-mini-btn" @click="addFaq">
                <Plus class="size-3.5" /> Tambah FAQ
              </button>
            </div>

            <div v-for="(faq, idx) in config.faqs" :key="idx" class="ptc-repeat-card">
              <div class="ptc-row-between">
                <span class="ptc-repeat-idx">FAQ #{{ idx + 1 }}</span>
                <button
                  type="button"
                  class="ptc-icon-del"
                  title="Hapus FAQ"
                  @click="removeFaq(idx)"
                >
                  <Trash2 class="size-3.5" />
                </button>
              </div>
              <input v-model="faq.q" type="text" placeholder="Pertanyaan" />
              <textarea v-model="faq.a" rows="2" placeholder="Jawaban"></textarea>
            </div>
          </div>
        </div>
      </aside>

      <!-- Right: Real-Time Live Preview -->
      <section class="ptc-preview-pane" aria-label="Pratinjau langsung Tema Pro">
        <div
          class="ptc-preview-viewport"
          :class="previewDevice === 'mobile' ? 'ptc-preview-viewport--mobile' : ''"
        >
          <ProThemeRenderer
            :config="config"
            :chrome="liveChrome"
            :org-type="orgType"
            preview-mode
          />
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.ptc-shell {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #f8fafc;
  color: #0f172a;
}

.ptc-topbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 14px;
  background: #ffffff;
  border-bottom: 1px solid #e2e8f0;
}

.ptc-topbar__left,
.ptc-topbar__center,
.ptc-topbar__right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ptc-badge {
  padding: 4px 10px;
  border-radius: 999px;
  background: #e0f2fe;
  color: #0058be;
  font-size: 11.5px;
  font-weight: 700;
  white-space: nowrap;
}

.ptc-dev-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #475569;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}

.ptc-dev-btn.is-active {
  border-color: #0058be;
  background: #eff6ff;
  color: #0058be;
}

.ptc-status-text {
  font-size: 12px;
  color: #64748b;
}

.ptc-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 13px;
  border-radius: 8px;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}

.ptc-btn--ghost {
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0f172a;
}

.ptc-btn--primary {
  border: 1px solid #0058be;
  background: #0058be;
  color: #ffffff;
}

.ptc-btn:disabled {
  opacity: 0.55;
  cursor: wait;
}

.ptc-error {
  margin: 0;
  padding: 10px 14px;
  background: #fef2f2;
  color: #b91c1c;
  font-size: 13px;
  border-bottom: 1px solid #fecaca;
}

.ptc-loading {
  padding: 48px;
  text-align: center;
  font-size: 14px;
  color: #475569;
}

.ptc-body {
  display: grid;
  grid-template-columns: 390px minmax(0, 1fr);
  flex: 1;
  min-height: 0;
}

.ptc-form-pane {
  display: flex;
  flex-direction: column;
  border-right: 1px solid #e2e8f0;
  background: #ffffff;
  min-height: 0;
}

.ptc-tabs {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  border-bottom: 1px solid #e2e8f0;
  background: #f8fafc;
}

.ptc-tabs button {
  padding: 11px 6px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  font-size: 12px;
  font-weight: 600;
  color: #64748b;
  cursor: pointer;
}

.ptc-tabs button[aria-selected='true'] {
  color: #0058be;
  border-bottom-color: #0058be;
  background: #ffffff;
}

.ptc-form-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 16px;
}

.ptc-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.ptc-section-label {
  margin: 0;
  font-size: 12px;
  font-weight: 700;
  color: #0b1f3a;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.ptc-theme-cards {
  display: grid;
  gap: 10px;
}

.ptc-theme-card {
  padding: 12px;
  border-radius: 12px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  text-align: left;
  cursor: pointer;
}

.ptc-theme-card.is-selected {
  border: 2px solid #0058be;
  background: #f0f9ff;
}

.ptc-theme-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
  font-size: 13.5px;
  color: #0b1f3a;
}

.ptc-theme-badge {
  padding: 2px 8px;
  border-radius: 999px;
  background: #e2e8f0;
  color: #0b1f3a;
  font-size: 11px;
  font-weight: 600;
}

.ptc-theme-card p {
  margin: 0 0 8px;
  font-size: 12px;
  line-height: 1.45;
  color: #475569;
}

.ptc-swatches {
  display: flex;
  gap: 6px;
}

.ptc-swatch {
  width: 18px;
  height: 18px;
  border-radius: 999px;
  border: 1px solid rgba(15, 23, 42, 0.15);
}

.ptc-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12px;
  font-weight: 600;
  color: #334155;
}

.ptc-field input,
.ptc-field select,
.ptc-field textarea,
.ptc-repeat-card input,
.ptc-repeat-card select,
.ptc-repeat-card textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0f172a;
  font: inherit;
  font-size: 12.5px;
  font-weight: 400;
}

.ptc-color-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ptc-color-dot {
  width: 26px;
  height: 26px;
  border-radius: 999px;
  border: 2px solid transparent;
  cursor: pointer;
  flex-shrink: 0;
}

.ptc-color-dot.is-active {
  border-color: #0b1f3a;
  box-shadow: 0 0 0 2px #ffffff inset;
}

.ptc-hex-input {
  max-width: 110px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace !important;
}

.ptc-check {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 12.5px;
  line-height: 1.45;
  color: #334155;
  cursor: pointer;
}

.ptc-radio-stack {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border-radius: 10px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
}

.ptc-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.ptc-row-between {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.ptc-divider {
  height: 1px;
  background: #e2e8f0;
  margin: 4px 0;
}

.ptc-mini-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 9px;
  border-radius: 7px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0058be;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
}

.ptc-repeat-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
}

.ptc-repeat-idx {
  font-size: 11px;
  font-weight: 700;
  color: #64748b;
}

.ptc-icon-del {
  padding: 4px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #94a3b8;
  cursor: pointer;
}

.ptc-icon-del:hover {
  background: #fee2e2;
  color: #b91c1c;
}

.ptc-hint {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: #64748b;
}

/* Preview pane */
.ptc-preview-pane {
  overflow-y: auto;
  padding: 16px;
  background: #e2e8f0;
  display: flex;
  justify-content: center;
}

.ptc-preview-viewport {
  width: 100%;
  min-height: 100%;
  height: fit-content;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  box-shadow: 0 16px 32px -18px rgba(11, 31, 58, 0.25);
}

.ptc-preview-viewport--mobile {
  max-width: 390px;
}

@media (max-width: 1024px) {
  .ptc-body {
    grid-template-columns: 1fr;
  }

  .ptc-preview-pane {
    min-height: 520px;
  }
}
</style>
