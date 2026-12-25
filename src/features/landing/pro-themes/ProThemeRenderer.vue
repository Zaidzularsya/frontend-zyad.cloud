<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'

import {
  publicCatalogApi,
  type PublicListingCategory,
} from '@/features/public/api/public-catalog.api'
import { tenantCheckoutApi } from '@/features/public/api/tenant-checkout.api'
import { landingApi, SubmitFormError } from '../shared/api/landing.api'
import type { GrapesChrome } from '../renderer/grapes/chrome'
import {
  buildCards,
  checkoutTarget,
  defaultFrequency,
  frequenciesOf,
  frequencyLabel,
  type PricingCard,
} from '../renderer/sections/pricing/pricing-view'
import { useAuthStore } from '@/stores/auth.store'
import { normalizeWhatsAppDigits, type ProThemeConfig } from './pro-theme-config'

const props = withDefaults(
  defineProps<{
    config: ProThemeConfig
    chrome?: GrapesChrome
    orgType?: string
    /** True inside the configurator live preview so links/submits stay non-destructive. */
    previewMode?: boolean
  }>(),
  {
    chrome: () => ({}),
    orgType: 'customer',
    previewMode: false,
  },
)

const router = useRouter()
let auth: ReturnType<typeof useAuthStore> | null = null
try {
  auth = useAuthStore()
} catch {
  auth = null
}

const isNavyTheme = computed(() => props.config.theme_key === 'isp-pro-navy')
const displayBrand = computed(() => props.config.brand_name || props.chrome.brand?.name || 'ISP')
const logoUrl = computed(() => props.chrome.brand?.logoUrl || '')

// Mobile menu
const mobileMenuOpen = ref(false)
function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && mobileMenuOpen.value) mobileMenuOpen.value = false
}

// Interactive coverage area filter
const areaQuery = ref('')
const filteredAreas = computed(() => {
  const q = areaQuery.value.trim().toLowerCase()
  if (!q) return props.config.coverage_areas
  return props.config.coverage_areas.filter(
    (item) =>
      item.area.toLowerCase().includes(q) ||
      item.note.toLowerCase().includes(q) ||
      item.status.toLowerCase().includes(q),
  )
})

// Live catalog pricing (for pricing_source === 'catalog')
const categories = ref<PublicListingCategory[]>([])
const catalogLoading = ref(false)
const catalogError = ref('')
const activeCategoryId = ref('')
const chosenFrequency = ref<Record<string, string>>({})

async function loadCatalog() {
  if (props.config.pricing_source !== 'catalog') return
  if (props.chrome.catalogCategories) {
    applyCategories(props.chrome.catalogCategories)
    return
  }
  catalogLoading.value = true
  catalogError.value = ''
  try {
    const raw =
      props.orgType === 'platform'
        ? await publicCatalogApi.listListings()
        : await tenantCheckoutApi.listCatalog()
    applyCategories(raw)
  } catch (err) {
    const status = (err as { response?: { status?: number } })?.response?.status
    if (status === 404) {
      categories.value = []
      return
    }
    catalogError.value = 'Paket internet belum dapat dimuat dari katalog.'
  } finally {
    catalogLoading.value = false
  }
}

function applyCategories(raw: PublicListingCategory[]) {
  const filtered = raw.filter((c) => c.listings.length > 0).sort((a, b) => a.position - b.position)
  categories.value = filtered
  if (!filtered.some((c) => c.id === activeCategoryId.value)) {
    activeCategoryId.value = filtered[0]?.id ?? ''
  }
}

watch(
  () => [props.config.pricing_source, props.chrome.catalogCategories] as const,
  ([source, preloaded]) => {
    if (source !== 'catalog') return
    if (preloaded) applyCategories(preloaded)
    else void loadCatalog()
  },
  { immediate: true },
)

const activeCategory = computed(
  () => categories.value.find((c) => c.id === activeCategoryId.value) ?? categories.value[0],
)
const frequencies = computed(() =>
  activeCategory.value ? frequenciesOf(activeCategory.value) : [],
)
const activeFrequency = computed<string | null>(() => {
  const cat = activeCategory.value
  if (!cat) return null
  const chosen = chosenFrequency.value[cat.id]
  if (chosen && frequencies.value.includes(chosen)) return chosen
  return defaultFrequency(frequencies.value)
})

const catalogCards = computed<PricingCard[]>(() =>
  activeCategory.value ? buildCards(activeCategory.value, activeFrequency.value) : [],
)

const manualPlans = computed(() => props.chrome.pricingPlans ?? [])

// FAQ state
const openFaq = ref<number | null>(0)

// PSB Form (connected to landing_form ID or WhatsApp fallback)
const effectiveFormId = computed(() => props.config.form_id || props.chrome.forms?.[0]?.id || '')

const psb = reactive({
  name: '',
  phone: '',
  email: '',
  area: '',
  selectedPackage: '',
  address: '',
  consent: false,
  website: '',
})
const psbErrors = reactive<Record<string, string>>({})
const psbSubmitting = ref(false)
const psbSubmitted = ref(false)
const psbSubmitError = ref('')

const waDigits = computed(() => normalizeWhatsAppDigits(props.config.whatsapp_number))

function buildWaHref(customText?: string): string {
  if (!waDigits.value) return '#pasang-baru'
  const lines = [
    customText || `Halo ${displayBrand.value}, saya ingin mendaftar pasang baru internet.`,
    psb.name.trim() ? `Nama: ${psb.name.trim()}` : '',
    psb.selectedPackage.trim() ? `Paket pilihan: ${psb.selectedPackage.trim()}` : '',
    psb.area.trim() ? `Area: ${psb.area.trim()}` : '',
    psb.address.trim() ? `Alamat: ${psb.address.trim()}` : '',
  ].filter(Boolean)
  return `https://wa.me/${waDigits.value}?text=${encodeURIComponent(lines.join('\n'))}`
}

function scrollToPsb(pkg?: string, area?: string) {
  if (pkg) psb.selectedPackage = pkg
  if (area) psb.area = area
  if (props.previewMode) return
  document.getElementById('pasang-baru')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function handleCatalogCardAction(card: PricingCard) {
  if (props.previewMode) return
  if (card.cta.kind === 'checkout') {
    const isTenant = props.orgType !== 'platform'
    void router.push(
      isTenant
        ? `/checkout/${card.cta.productId}`
        : checkoutTarget(card.cta.productId, auth?.isAuthenticated ?? false),
    )
    return
  }
  scrollToPsb(`${card.name} (${card.priceLabel})`)
}

function validatePsb(): boolean {
  Object.keys(psbErrors).forEach((k) => {
    psbErrors[k] = ''
  })
  let ok = true
  if (!psb.name.trim()) {
    psbErrors.name = 'Nama lengkap wajib diisi.'
    ok = false
  }
  if (!psb.phone.trim()) {
    psbErrors.phone = 'Nomor WhatsApp wajib diisi.'
    ok = false
  }
  if (!psb.consent) {
    psbErrors.consent = 'Centang persetujuan terlebih dahulu.'
    ok = false
  }
  return ok
}

let attemptKey: string | null = null

async function submitPsb() {
  if (props.previewMode || psbSubmitting.value) return
  psbSubmitError.value = ''
  if (!validatePsb()) return

  if (!effectiveFormId.value) {
    psbSubmitted.value = true
    if (waDigits.value) {
      window.open(buildWaHref(), '_blank', 'noopener,noreferrer')
    }
    return
  }

  psbSubmitting.value = true
  attemptKey ??= crypto.randomUUID()
  try {
    const fields: Record<string, unknown> = {
      name: psb.name.trim(),
      phone: psb.phone.trim(),
      consent: true,
      page_url: window.location.href,
    }
    if (psb.email.trim()) fields.email = psb.email.trim()
    if (psb.selectedPackage.trim()) fields.interest = psb.selectedPackage.trim()
    const details = [
      psb.area.trim() ? `Area: ${psb.area.trim()}` : '',
      psb.address.trim() ? `Alamat: ${psb.address.trim()}` : '',
    ].filter(Boolean)
    if (details.length) fields.message = details.join(' | ')

    await landingApi.submitPublicForm(
      effectiveFormId.value,
      {
        fields,
        consent: true,
        website: psb.website,
        context: document.referrer ? { referrer: document.referrer } : {},
      },
      attemptKey,
    )
    attemptKey = null
    psbSubmitted.value = true
  } catch (err) {
    if (err instanceof SubmitFormError && err.status === 429) {
      psbSubmitError.value = 'Terlalu banyak percobaan. Silakan coba beberapa menit lagi.'
    } else {
      psbSubmitError.value =
        'Pendaftaran belum terkirim ke sistem. Anda bisa mencoba lagi atau lanjut lewat WhatsApp.'
    }
  } finally {
    psbSubmitting.value = false
  }
}

const YEAR = new Date().getFullYear()

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div
    class="pt-root"
    :class="{ 'pt-root--navy': isNavyTheme }"
    :style="{ '--pt-accent': config.accent_color }"
  >
    <!-- NAVBAR -->
    <header class="pt-nav-wrap">
      <nav class="pt-nav" aria-label="Navigasi situs ISP">
        <a href="#beranda-isp" class="pt-brand" @click="previewMode && $event.preventDefault()">
          <img v-if="logoUrl" :src="logoUrl" :alt="displayBrand" class="pt-brand__logo" />
          <span>{{ displayBrand }}</span>
        </a>

        <div class="pt-nav__links">
          <a href="#cek-area" @click="previewMode && $event.preventDefault()">Cakupan Area</a>
          <a href="#paket-internet" @click="previewMode && $event.preventDefault()"
            >Paket Internet</a
          >
          <a href="#keunggulan" @click="previewMode && $event.preventDefault()">Keunggulan</a>
          <a
            v-if="config.faqs.length"
            href="#faq-isp"
            @click="previewMode && $event.preventDefault()"
            >FAQ</a
          >
          <a
            v-if="config.show_isolir_link"
            href="/isolir"
            class="pt-nav__isolir"
            @click="previewMode && $event.preventDefault()"
          >
            Cek Tagihan / Isolir
          </a>
        </div>

        <div class="pt-nav__actions">
          <a href="#pasang-baru" class="pt-nav__cta" @click.prevent="scrollToPsb()">
            {{ config.hero_cta_label }}
          </a>
        </div>

        <button
          type="button"
          class="pt-menu-btn"
          :aria-expanded="mobileMenuOpen"
          @click="mobileMenuOpen = !mobileMenuOpen"
        >
          {{ mobileMenuOpen ? 'Tutup' : 'Menu' }}
        </button>
      </nav>

      <div v-if="mobileMenuOpen" class="pt-mobile-drawer">
        <a href="#cek-area" @click="mobileMenuOpen = false">Cakupan Area</a>
        <a href="#paket-internet" @click="mobileMenuOpen = false">Paket Internet</a>
        <a href="#keunggulan" @click="mobileMenuOpen = false">Keunggulan</a>
        <a v-if="config.faqs.length" href="#faq-isp" @click="mobileMenuOpen = false">FAQ</a>
        <a v-if="config.show_isolir_link" href="/isolir" @click="mobileMenuOpen = false">
          Cek Tagihan / Isolir
        </a>
        <a
          href="#pasang-baru"
          class="pt-btn pt-btn--primary"
          @click.prevent="((mobileMenuOpen = false), scrollToPsb())"
        >
          {{ config.hero_cta_label }}
        </a>
      </div>
    </header>

    <!-- HERO + INTERACTIVE COVERAGE CHECKER -->
    <section id="beranda-isp" class="pt-hero">
      <div class="pt-container pt-hero__grid">
        <div class="pt-hero__copy">
          <div v-if="config.hero_badge" class="pt-eyebrow">
            <span class="pt-node" aria-hidden="true"></span>
            <span>{{ config.hero_badge }}</span>
          </div>
          <h1 class="pt-h1">{{ config.hero_headline }}</h1>
          <p v-if="config.hero_subheadline" class="pt-lead">{{ config.hero_subheadline }}</p>

          <div class="pt-hero__ctas">
            <a href="#pasang-baru" class="pt-btn pt-btn--primary" @click.prevent="scrollToPsb()">
              {{ config.hero_cta_label }}
            </a>
            <a
              v-if="config.hero_secondary_label"
              href="#paket-internet"
              class="pt-btn pt-btn--outline"
              @click="previewMode && $event.preventDefault()"
            >
              {{ config.hero_secondary_label }}
            </a>
          </div>

          <p v-if="config.support_hours" class="pt-support-line">
            Layanan pelanggan &amp; teknisi: {{ config.support_hours }}
          </p>
        </div>

        <aside id="cek-area" class="pt-coverage-card" aria-label="Cek jangkauan area layanan">
          <div class="pt-coverage-card__head">
            <span class="pt-node" aria-hidden="true"></span>
            <h2>{{ config.coverage_title }}</h2>
          </div>

          <label class="pt-search-box">
            <span class="pt-sr-only">Cari kelurahan, desa, atau perumahan</span>
            <input
              v-model="areaQuery"
              type="search"
              placeholder="Ketik nama desa, kelurahan, atau perumahan..."
            />
          </label>

          <ul v-if="filteredAreas.length" class="pt-area-list">
            <li v-for="item in filteredAreas" :key="item.area" class="pt-area-item">
              <div class="pt-area-item__info">
                <strong>{{ item.area }}</strong>
                <span v-if="item.note">{{ item.note }}</span>
              </div>
              <div class="pt-area-item__right">
                <span
                  class="pt-status"
                  :class="item.status === 'Tersedia' ? 'pt-status--ok' : 'pt-status--soon'"
                >
                  {{ item.status }}
                </span>
                <button
                  type="button"
                  class="pt-area-pick"
                  @click="scrollToPsb(undefined, item.area)"
                >
                  Pilih
                </button>
              </div>
            </li>
          </ul>
          <div v-else class="pt-area-empty">
            <p>Wilayah "{{ areaQuery }}" belum tercantum. Tanyakan ketersediaan ODP ke tim kami.</p>
            <button
              type="button"
              class="pt-btn pt-btn--outline"
              @click="scrollToPsb(undefined, areaQuery)"
            >
              Tanyakan Area Ini
            </button>
          </div>
        </aside>
      </div>
    </section>

    <!-- PRICING PACKAGES (LIVE CATALOG OR MANUAL) -->
    <section id="paket-internet" class="pt-section pt-section--white">
      <div class="pt-container">
        <div class="pt-head-center">
          <div class="pt-eyebrow">
            <span class="pt-node" aria-hidden="true"></span>
            <span>Paket Layanan</span>
          </div>
          <h2 class="pt-h2">{{ config.pricing_title }}</h2>
          <p v-if="config.pricing_subtitle" class="pt-sub">{{ config.pricing_subtitle }}</p>
        </div>

        <!-- Catalog mode -->
        <template v-if="config.pricing_source === 'catalog'">
          <div v-if="catalogLoading" class="pt-state" role="status">
            Memuat paket internet dari katalog produk...
          </div>
          <div v-else-if="catalogError" class="pt-state pt-state--error" role="alert">
            <p>{{ catalogError }}</p>
            <button type="button" class="pt-btn pt-btn--outline" @click="loadCatalog">
              Muat ulang
            </button>
          </div>
          <div v-else-if="catalogCards.length === 0" class="pt-state" role="status">
            <p>Belum ada paket internet publik di Sales → Produk.</p>
            <button type="button" class="pt-btn pt-btn--primary" @click="scrollToPsb()">
              Tanya Daftar Paket via Form
            </button>
          </div>
          <template v-else>
            <div v-if="categories.length > 1 || frequencies.length > 1" class="pt-pricing-controls">
              <div v-if="categories.length > 1" class="pt-pill-group" role="tablist">
                <button
                  v-for="cat in categories"
                  :key="cat.id"
                  type="button"
                  role="tab"
                  :aria-selected="cat.id === activeCategory?.id"
                  @click="activeCategoryId = cat.id"
                >
                  {{ cat.name }}
                </button>
              </div>
              <div v-if="frequencies.length > 1" class="pt-pill-group" role="group">
                <button
                  v-for="freq in frequencies"
                  :key="freq"
                  type="button"
                  :aria-pressed="freq === activeFrequency"
                  @click="activeCategory && (chosenFrequency[activeCategory.id] = freq)"
                >
                  {{ frequencyLabel(freq) }}
                </button>
              </div>
            </div>

            <div class="pt-pricing-grid">
              <article v-for="card in catalogCards" :key="card.code" class="pt-price-card">
                <h3>{{ card.name }}</h3>
                <p v-if="card.description" class="pt-price-card__desc">{{ card.description }}</p>
                <p class="pt-price-card__price">{{ card.priceLabel }}</p>
                <ul v-if="card.benefits.length" class="pt-price-card__list">
                  <li v-for="b in card.benefits.slice(0, 6)" :key="b">{{ b }}</li>
                </ul>
                <button
                  type="button"
                  class="pt-btn pt-btn--primary pt-btn--full"
                  @click="handleCatalogCardAction(card)"
                >
                  {{ card.ctaLabel }}
                </button>
              </article>
            </div>
          </template>
        </template>

        <!-- Manual pricing mode -->
        <template v-else>
          <div v-if="manualPlans.length === 0" class="pt-state" role="status">
            Belum ada paket harga manual yang diaktifkan. Tambahkan di pengaturan paket atau ubah
            sumber harga ke Katalog Produk.
          </div>
          <div v-else class="pt-pricing-grid">
            <article
              v-for="plan in manualPlans"
              :key="plan.id"
              class="pt-price-card"
              :class="{ 'pt-price-card--featured': plan.isFeatured }"
            >
              <span v-if="plan.isFeatured" class="pt-featured-tag">Paling Diminati</span>
              <h3>{{ plan.name }}</h3>
              <p v-if="plan.description" class="pt-price-card__desc">{{ plan.description }}</p>
              <p class="pt-price-card__price">
                {{ plan.priceLabel }}
                <span v-if="plan.intervalLabel" class="pt-price-card__interval">{{
                  plan.intervalLabel
                }}</span>
              </p>
              <ul v-if="plan.features.length" class="pt-price-card__list">
                <li v-for="f in plan.features" :key="f">{{ f }}</li>
              </ul>
              <button
                type="button"
                class="pt-btn pt-btn--primary pt-btn--full"
                @click="scrollToPsb(`${plan.name} (${plan.priceLabel})`)"
              >
                {{ plan.ctaLabel || 'Pilih Paket' }}
              </button>
            </article>
          </div>
        </template>
      </div>
    </section>

    <!-- HIGHLIGHTS & 4-STEP INSTALLATION FLOW -->
    <section id="keunggulan" class="pt-section pt-section--tint">
      <div class="pt-container">
        <div class="pt-head-split">
          <div>
            <div class="pt-eyebrow">
              <span class="pt-node" aria-hidden="true"></span>
              <span>Keunggulan Layanan</span>
            </div>
            <h2 class="pt-h2">Dirancang untuk koneksi harian yang tenang</h2>
          </div>
          <p class="pt-sub">
            Dari pemasangan cepat hingga penagihan otomatis yang jelas, seluruh layanan dikelola
            rapi oleh tim {{ displayBrand }}.
          </p>
        </div>

        <div class="pt-highlights">
          <article v-for="item in config.highlights" :key="item.title" class="pt-highlight-card">
            <h3>{{ item.title }}</h3>
            <p>{{ item.description }}</p>
          </article>
        </div>

        <div class="pt-install-bar">
          <div class="pt-install-step">
            <span>01</span>
            <div>
              <strong>Daftar Online</strong>
              <p>Pilih paket dan isi alamat pemasangan.</p>
            </div>
          </div>
          <div class="pt-install-step">
            <span>02</span>
            <div>
              <strong>Cek ODP &amp; Survei</strong>
              <p>Tim memverifikasi jarak titik ODP terdekat.</p>
            </div>
          </div>
          <div class="pt-install-step">
            <span>03</span>
            <div>
              <strong>Instalasi Teknisi</strong>
              <p>Penarikan kabel fiber dan aktivasi modem.</p>
            </div>
          </div>
          <div class="pt-install-step">
            <span>04</span>
            <div>
              <strong>Aktif &amp; Tagihan WA</strong>
              <p>Internet langsung aktif dan tagihan rutin lewat WA.</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- FAQ -->
    <section v-if="config.faqs.length" id="faq-isp" class="pt-section pt-section--white">
      <div class="pt-container pt-faq-grid">
        <div>
          <div class="pt-eyebrow">
            <span class="pt-node" aria-hidden="true"></span>
            <span>Pertanyaan Umum</span>
          </div>
          <h2 class="pt-h2">Informasi pemasangan dan penagihan</h2>
        </div>

        <div class="pt-faq-list">
          <div
            v-for="(faq, idx) in config.faqs"
            :key="faq.q"
            class="pt-faq-item"
            :class="{ 'is-open': openFaq === idx }"
          >
            <button
              type="button"
              class="pt-faq-btn"
              :aria-expanded="openFaq === idx"
              @click="openFaq = openFaq === idx ? null : idx"
            >
              <span>{{ faq.q }}</span>
              <span aria-hidden="true">{{ openFaq === idx ? '−' : '+' }}</span>
            </button>
            <div v-show="openFaq === idx" class="pt-faq-body">
              <p>{{ faq.a }}</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- PSB REGISTRATION FORM -->
    <section id="pasang-baru" class="pt-section pt-section--tint">
      <div class="pt-container pt-psb-grid">
        <div>
          <div class="pt-eyebrow">
            <span class="pt-node" aria-hidden="true"></span>
            <span>Pendaftaran Pasang Baru</span>
          </div>
          <h2 class="pt-h2">{{ config.psb_title }}</h2>
          <p class="pt-sub">{{ config.psb_subtitle }}</p>

          <div class="pt-psb-meta">
            <p v-if="config.office_address"><strong>Kantor:</strong> {{ config.office_address }}</p>
            <p v-if="config.support_hours">
              <strong>Jam Layanan:</strong> {{ config.support_hours }}
            </p>
          </div>

          <a
            v-if="waDigits"
            :href="buildWaHref()"
            target="_blank"
            rel="noopener noreferrer"
            class="pt-btn pt-btn--outline"
            @click="previewMode && $event.preventDefault()"
          >
            Chat WhatsApp Langsung
          </a>
        </div>

        <div class="pt-psb-card">
          <div v-if="psbSubmitted" class="pt-psb-done" role="status">
            <h3>Pendaftaran Anda sudah diterima</h3>
            <p>
              Tim {{ displayBrand }} akan segera menghubungi nomor WhatsApp Anda untuk konfirmasi
              ketersediaan ODP dan jadwal pemasangan.
            </p>
            <a
              v-if="waDigits"
              :href="buildWaHref()"
              target="_blank"
              rel="noopener noreferrer"
              class="pt-btn pt-btn--primary"
            >
              Konfirmasi Cepat via WhatsApp
            </a>
          </div>

          <form v-else class="pt-psb-form" novalidate @submit.prevent="submitPsb">
            <input
              v-model="psb.website"
              type="text"
              tabindex="-1"
              autocomplete="off"
              class="pt-honeypot"
              aria-hidden="true"
            />

            <div class="pt-form-row">
              <label class="pt-field">
                <span>Nama lengkap *</span>
                <input v-model="psb.name" type="text" placeholder="Nama pemohon" />
                <span v-if="psbErrors.name" class="pt-err">{{ psbErrors.name }}</span>
              </label>
              <label class="pt-field">
                <span>No. WhatsApp *</span>
                <input v-model="psb.phone" type="tel" placeholder="08xxxxxxxxxx" />
                <span v-if="psbErrors.phone" class="pt-err">{{ psbErrors.phone }}</span>
              </label>
            </div>

            <div class="pt-form-row">
              <label class="pt-field">
                <span>Area / Kelurahan</span>
                <input v-model="psb.area" type="text" placeholder="Contoh: Desa Sukamaju" />
              </label>
              <label class="pt-field">
                <span>Paket diminati</span>
                <input v-model="psb.selectedPackage" type="text" placeholder="Contoh: 20 Mbps" />
              </label>
            </div>

            <label class="pt-field">
              <span>Alamat lengkap pemasangan</span>
              <textarea
                v-model="psb.address"
                rows="3"
                placeholder="Nama jalan, RT/RW, patokan rumah"
              ></textarea>
            </label>

            <label class="pt-consent">
              <input v-model="psb.consent" type="checkbox" />
              <span
                >Saya menyetujui data di atas digunakan untuk proses survei dan pemasangan.</span
              >
            </label>
            <span v-if="psbErrors.consent" class="pt-err">{{ psbErrors.consent }}</span>

            <p v-if="psbSubmitError" class="pt-err" role="alert">{{ psbSubmitError }}</p>

            <button
              type="submit"
              class="pt-btn pt-btn--primary pt-btn--full"
              :disabled="psbSubmitting"
            >
              {{ psbSubmitting ? 'Mengirim pendaftaran...' : config.hero_cta_label }}
            </button>
          </form>
        </div>
      </div>
    </section>

    <!-- FOOTER -->
    <footer class="pt-footer">
      <div class="pt-container pt-footer__inner">
        <div>
          <strong class="pt-footer__brand">{{ displayBrand }}</strong>
          <p v-if="config.tagline" class="pt-footer__tagline">{{ config.tagline }}</p>
          <p class="pt-footer__copy">© {{ YEAR }} {{ displayBrand }}.</p>
        </div>
        <div class="pt-footer__links">
          <a href="#cek-area" @click="previewMode && $event.preventDefault()">Cakupan Area</a>
          <a href="#paket-internet" @click="previewMode && $event.preventDefault()">Paket</a>
          <a
            v-if="config.show_isolir_link"
            href="/isolir"
            @click="previewMode && $event.preventDefault()"
          >
            Cek Tagihan / Isolir
          </a>
          <a
            v-if="waDigits"
            :href="buildWaHref()"
            target="_blank"
            rel="noopener noreferrer"
            @click="previewMode && $event.preventDefault()"
          >
            WhatsApp
          </a>
        </div>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.pt-root {
  --pt-accent: #0058be;
  container-type: inline-size;
  container-name: pt-page;
  min-height: 100%;
  background: #f7f9fb;
  color: #191c1e;
  font-family:
    'Inter',
    system-ui,
    -apple-system,
    sans-serif;
  overflow-x: clip;
}

.pt-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
}

.pt-container {
  max-width: 1160px;
  margin: 0 auto;
  padding: 0 24px;
}

/* Navbar */
.pt-nav-wrap {
  position: sticky;
  top: 0;
  z-index: 30;
  padding: 12px 16px 0;
}

.pt-nav {
  max-width: 1140px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 10px 14px 10px 20px;
  border-radius: 999px;
  border: 1px solid rgba(203, 213, 225, 0.85);
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(10px);
  box-shadow: 0 10px 24px -16px rgba(11, 31, 58, 0.2);
}

.pt-brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 15.5px;
  font-weight: 700;
  color: #0b1f3a;
  text-decoration: none;
  white-space: nowrap;
  flex-shrink: 0;
}

.pt-brand__logo {
  height: 28px;
  width: auto;
  object-fit: contain;
}

.pt-nav__links {
  display: flex;
  align-items: center;
  gap: 6px;
}

.pt-nav__links a {
  display: inline-flex;
  align-items: center;
  min-height: 38px;
  padding: 6px 11px;
  border-radius: 999px;
  font-size: 13.5px;
  font-weight: 500;
  color: #475569;
  text-decoration: none;
  white-space: nowrap;
}

.pt-nav__links a:hover {
  background: #f1f5f9;
  color: #0b1f3a;
}

.pt-nav__isolir {
  color: var(--pt-accent) !important;
  font-weight: 600 !important;
}

.pt-nav__cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 40px;
  padding: 8px 16px;
  border-radius: 999px;
  background: var(--pt-accent);
  color: #ffffff;
  font-size: 13.5px;
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
  flex-shrink: 0;
}

.pt-menu-btn {
  display: none;
  min-width: 68px;
  min-height: 42px;
  padding: 6px 14px;
  border-radius: 999px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0b1f3a;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
}

.pt-mobile-drawer {
  max-width: 1140px;
  margin: 8px auto 0;
  padding: 14px;
  border-radius: 16px;
  border: 1px solid #d5dde5;
  background: #ffffff;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.pt-mobile-drawer a {
  padding: 10px 12px;
  border-radius: 10px;
  font-size: 14.5px;
  font-weight: 600;
  color: #0b1f3a;
  text-decoration: none;
}

/* Hero */
.pt-hero {
  padding: 52px 0 72px;
  background:
    radial-gradient(60% 70% at 15% 15%, rgba(14, 165, 233, 0.13) 0%, transparent 65%),
    radial-gradient(50% 60% at 85% 20%, rgba(45, 212, 191, 0.12) 0%, transparent 65%), #f7f9fb;
}

.pt-root--navy .pt-hero {
  background:
    radial-gradient(55% 65% at 15% 15%, rgba(14, 165, 233, 0.24) 0%, transparent 65%),
    radial-gradient(45% 60% at 85% 20%, rgba(45, 212, 191, 0.18) 0%, transparent 65%), #0b1f3a;
  color: #ffffff;
}

.pt-root--navy .pt-h1 {
  color: #ffffff;
}

.pt-root--navy .pt-lead,
.pt-root--navy .pt-support-line {
  color: #cbd5e1;
}

.pt-root--navy .pt-hero .pt-eyebrow {
  color: #7dd3fc;
}

.pt-root--navy .pt-hero .pt-btn--outline {
  border-color: rgba(255, 255, 255, 0.35);
  background: transparent;
  color: #ffffff;
}

.pt-hero__grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 0.96fr);
  gap: 36px;
  align-items: center;
}

.pt-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  font-size: 13px;
  font-weight: 700;
  color: var(--pt-accent);
}

.pt-node {
  width: 9px;
  height: 9px;
  border-radius: 999px;
  background: #22d3ee;
  flex-shrink: 0;
}

.pt-h1 {
  margin: 0 0 16px;
  font-size: clamp(30px, 4vw, 48px);
  line-height: 1.12;
  font-weight: 800;
  letter-spacing: -0.025em;
  color: #0b1f3a;
}

.pt-lead {
  margin: 0 0 24px;
  font-size: 16px;
  line-height: 1.65;
  color: #475569;
  max-width: 52ch;
}

.pt-hero__ctas {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;
}

.pt-support-line {
  margin: 0;
  font-size: 13px;
  color: #475569;
}

/* Coverage card */
.pt-coverage-card {
  padding: 22px;
  border-radius: 16px;
  border: 1px solid #d5dde5;
  background: #ffffff;
  color: #191c1e;
  box-shadow: 0 20px 40px -20px rgba(11, 31, 58, 0.22);
}

.pt-coverage-card__head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}

.pt-coverage-card__head h2 {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  color: #0b1f3a;
}

.pt-search-box {
  display: block;
  margin-bottom: 12px;
}

.pt-search-box input {
  width: 100%;
  box-sizing: border-box;
  min-height: 44px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  font: inherit;
  font-size: 14px;
  color: #191c1e;
}

.pt-area-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 280px;
  overflow-y: auto;
}

.pt-area-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 11px 12px;
  border-radius: 12px;
  border: 1px solid #e6ebf0;
  background: #f8fafc;
}

.pt-area-item__info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.pt-area-item__info strong {
  font-size: 13.5px;
  color: #0b1f3a;
}

.pt-area-item__info span {
  font-size: 12px;
  color: #475569;
}

.pt-area-item__right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.pt-status {
  padding: 3px 8px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
}

.pt-status--ok {
  background: #ccfbf1;
  color: #0f5132;
}

.pt-status--soon {
  background: #fef3c7;
  color: #92400e;
}

.pt-area-pick {
  min-height: 34px;
  padding: 4px 10px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0b1f3a;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}

.pt-area-pick:hover {
  border-color: var(--pt-accent);
  color: var(--pt-accent);
}

.pt-area-empty {
  padding: 14px;
  border-radius: 12px;
  background: #f8fafc;
  text-align: center;
  font-size: 13.5px;
  color: #475569;
}

/* Sections */
.pt-section {
  padding: 72px 0;
  scroll-margin-top: 88px;
}

.pt-section--white {
  background: #ffffff;
  border-top: 1px solid #e6ebf0;
  border-bottom: 1px solid #e6ebf0;
}

.pt-section--tint {
  background: #f7f9fb;
}

.pt-h2 {
  margin: 0 0 12px;
  font-size: clamp(24px, 3vw, 36px);
  line-height: 1.2;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: #0b1f3a;
}

.pt-sub {
  margin: 0;
  font-size: 15.5px;
  line-height: 1.6;
  color: #475569;
  max-width: 58ch;
}

.pt-head-center {
  text-align: center;
  margin-bottom: 32px;
}

.pt-head-center .pt-sub {
  margin: 0 auto;
}

.pt-head-split {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 0.9fr);
  gap: 24px;
  align-items: end;
  margin-bottom: 28px;
}

/* Pricing */
.pt-pricing-controls {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  margin-bottom: 24px;
}

.pt-pill-group {
  display: inline-flex;
  gap: 4px;
  padding: 4px;
  border-radius: 999px;
  background: #edf2f7;
}

.pt-pill-group button {
  min-height: 40px;
  padding: 6px 16px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: #475569;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
}

.pt-pill-group button[aria-selected='true'],
.pt-pill-group button[aria-pressed='true'] {
  background: #0b1f3a;
  color: #ffffff;
}

.pt-pricing-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 20px;
}

.pt-price-card {
  display: flex;
  flex-direction: column;
  padding: 26px 22px;
  border-radius: 16px;
  border: 1px solid #d5dde5;
  background: #ffffff;
}

.pt-price-card--featured {
  border: 2px solid var(--pt-accent);
  box-shadow: 0 18px 34px -20px rgba(0, 88, 190, 0.28);
}

.pt-featured-tag {
  align-self: flex-start;
  margin-bottom: 8px;
  padding: 3px 10px;
  border-radius: 999px;
  background: #e0f2fe;
  color: #0058be;
  font-size: 12px;
  font-weight: 600;
}

.pt-price-card h3 {
  margin: 0 0 6px;
  font-size: 19px;
  font-weight: 700;
  color: #0b1f3a;
}

.pt-price-card__desc {
  margin: 0 0 14px;
  font-size: 14px;
  color: #475569;
}

.pt-price-card__price {
  margin: 0 0 18px;
  font-size: 26px;
  font-weight: 800;
  color: #0b1f3a;
  font-variant-numeric: tabular-nums;
}

.pt-price-card__interval {
  font-size: 14px;
  font-weight: 500;
  color: #475569;
}

.pt-price-card__list {
  flex: 1;
  margin: 0 0 20px;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 14px;
  color: #191c1e;
}

.pt-price-card__list li {
  position: relative;
  padding-left: 20px;
}

.pt-price-card__list li::before {
  content: '\2713';
  position: absolute;
  left: 0;
  color: var(--pt-accent);
  font-weight: 700;
}

.pt-state {
  padding: 24px;
  border-radius: 14px;
  border: 1px solid #d5dde5;
  background: #f8fafc;
  text-align: center;
  font-size: 14.5px;
  color: #475569;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.pt-state--error {
  border-color: #fecaca;
  background: #fef2f2;
  color: #b91c1c;
}

/* Highlights & Install Bar */
.pt-highlights {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 28px;
}

.pt-highlight-card {
  padding: 22px;
  border-radius: 14px;
  border: 1px solid #d5dde5;
  background: #ffffff;
}

.pt-highlight-card h3 {
  margin: 0 0 8px;
  font-size: 17px;
  font-weight: 700;
  color: #0b1f3a;
}

.pt-highlight-card p {
  margin: 0;
  font-size: 14.5px;
  line-height: 1.6;
  color: #475569;
}

.pt-install-bar {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  padding: 22px;
  border-radius: 16px;
  background: #0b1f3a;
  color: #ffffff;
}

.pt-install-step {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.pt-install-step span {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: rgba(34, 211, 238, 0.16);
  color: #22d3ee;
  font-size: 12px;
  font-weight: 700;
  flex-shrink: 0;
}

.pt-install-step strong {
  display: block;
  font-size: 14px;
  margin-bottom: 2px;
}

.pt-install-step p {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.45;
  color: #cbd5e1;
}

/* FAQ */
.pt-faq-grid {
  display: grid;
  grid-template-columns: minmax(0, 0.75fr) minmax(0, 1.25fr);
  gap: 28px;
  align-items: start;
}

.pt-faq-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.pt-faq-item {
  border-radius: 12px;
  border: 1px solid #d5dde5;
  background: #ffffff;
}

.pt-faq-item.is-open {
  border-color: var(--pt-accent);
}

.pt-faq-btn {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  min-height: 52px;
  padding: 14px 18px;
  border: 0;
  background: transparent;
  color: #0b1f3a;
  font-size: 15px;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
}

.pt-faq-body {
  padding: 0 18px 16px;
}

.pt-faq-body p {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  color: #475569;
}

/* PSB Form */
.pt-psb-grid {
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
  gap: 32px;
  align-items: start;
}

.pt-psb-meta {
  margin: 20px 0 22px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 14px;
  color: #475569;
}

.pt-psb-meta p {
  margin: 0;
}

.pt-psb-card {
  padding: 26px;
  border-radius: 16px;
  border: 1px solid #d5dde5;
  background: #ffffff;
}

.pt-psb-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.pt-honeypot {
  position: absolute;
  left: -9999px;
}

.pt-form-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.pt-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 13px;
  font-weight: 600;
  color: #0b1f3a;
}

.pt-field input,
.pt-field textarea {
  width: 100%;
  box-sizing: border-box;
  min-height: 44px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  font: inherit;
  font-size: 14px;
  font-weight: 400;
  color: #191c1e;
}

.pt-consent {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 13px;
  color: #475569;
}

.pt-err {
  font-size: 12.5px;
  color: #b91c1c;
}

.pt-psb-done h3 {
  margin: 0 0 8px;
  font-size: 19px;
  color: #0b1f3a;
}

.pt-psb-done p {
  margin: 0 0 16px;
  font-size: 14.5px;
  line-height: 1.6;
  color: #475569;
}

/* Buttons */
.pt-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 46px;
  padding: 11px 20px;
  border-radius: 10px;
  font-size: 14.5px;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
}

.pt-btn--full {
  width: 100%;
}

.pt-btn--primary {
  border: 1px solid var(--pt-accent);
  background: var(--pt-accent);
  color: #ffffff;
}

.pt-btn--outline {
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0b1f3a;
}

/* Footer */
.pt-footer {
  background: #071529;
  color: #cbd5e1;
  padding: 40px 0;
}

.pt-footer__inner {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
}

.pt-footer__brand {
  font-size: 16px;
  color: #ffffff;
}

.pt-footer__tagline {
  margin: 6px 0 8px;
  font-size: 13.5px;
  color: #cbd5e1;
}

.pt-footer__copy {
  margin: 0;
  font-size: 12.5px;
  color: #94a3b8;
}

.pt-footer__links {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}

.pt-footer__links a {
  font-size: 13.5px;
  color: #cbd5e1;
  text-decoration: none;
}

.pt-footer__links a:hover {
  color: #ffffff;
  text-decoration: underline;
}

@container pt-page (max-width: 960px) {
  .pt-hero__grid,
  .pt-head-split,
  .pt-faq-grid,
  .pt-psb-grid {
    grid-template-columns: 1fr;
  }

  .pt-install-bar {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@container pt-page (max-width: 820px) {
  .pt-nav__links,
  .pt-nav__actions {
    display: none;
  }

  .pt-menu-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
}

@container pt-page (max-width: 600px) {
  .pt-highlights,
  .pt-install-bar,
  .pt-form-row {
    grid-template-columns: 1fr;
  }
}
</style>
