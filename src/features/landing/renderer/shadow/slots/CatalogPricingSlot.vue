<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { useRouter } from 'vue-router'

import {
  publicCatalogApi,
  type PublicListing,
  type PublicListingCategory,
} from '@/features/public/api/public-catalog.api'
import { tenantCheckoutApi } from '@/features/public/api/tenant-checkout.api'
import { useAuthStore } from '@/stores/auth.store'
import {
  parseCatalogPricingConfig,
  type CatalogPricingConfig,
} from '../../catalog-pricing/catalog-pricing-config'
import { safeHref } from '../../grapes/chrome'
import {
  buildCards,
  checkoutTarget,
  defaultFrequency,
  frequenciesOf,
  frequencyLabel,
  maxYearlySavings,
  yearlySavings,
  type PricingCard,
} from '../../sections/pricing/pricing-view'
import { LEAD_FORM_ANCHOR, useLandingPageContext } from '../page-context'
import type { GrapesChrome } from '../../grapes/chrome'

const props = defineProps<{
  host: HTMLElement
  chrome: GrapesChrome
  dataset: Record<string, string>
}>()

const ctx = useLandingPageContext()
const router = useRouter()
let auth: ReturnType<typeof useAuthStore> | null = null
try {
  auth = useAuthStore()
} catch {
  auth = null
}

const config = computed<CatalogPricingConfig>(() =>
  parseCatalogPricingConfig(props.dataset.zyadConfig),
)

const ANNUAL = 'annual'

const isPlatform = computed(() => ctx.orgType.value === 'platform')
// Tenant = tipe org terketahui selain platform. Tipe '' (belum diketahui) tidak memuat apa pun,
// supaya halaman platform tidak sempat memanggil endpoint tenant dan sebaliknya.
const isTenant = computed(() => ctx.orgType.value !== '' && !isPlatform.value)
const canShow = computed(() => isPlatform.value || isTenant.value)
const categories = ref<PublicListingCategory[]>([])
const loading = ref(false)
let loaded = false
const failed = ref(false)
const activeCategoryId = ref('')

// Daftar fitur katalog bisa puluhan baris (kuota per modul). Kartu menampilkan beberapa baris
// pertama (urut `position`) supaya tinggi kartu sebanding; sisanya dibuka lewat tombol.
const BENEFIT_PREVIEW = 6
const listId = useId()
const expandedBenefits = ref<Record<string, boolean>>({})

function benefitsFor(card: PricingCard): string[] {
  return expandedBenefits.value[card.code] ? card.benefits : card.benefits.slice(0, BENEFIT_PREVIEW)
}

function toggleBenefits(code: string) {
  expandedBenefits.value = { ...expandedBenefits.value, [code]: !expandedBenefits.value[code] }
}
const chosenFrequency = ref<Record<string, string>>({})

function applyCategories(raw: PublicListingCategory[]) {
  const all = raw.filter((c) => c.listings.length > 0).sort((a, b) => a.position - b.position)
  const wanted = config.value.categoryIds
  const picked = wanted.length ? all.filter((c) => wanted.includes(c.id)) : all
  categories.value = picked.length ? picked : all
  if (!categories.value.some((c) => c.id === activeCategoryId.value)) {
    activeCategoryId.value = categories.value[0]?.id ?? ''
  }
}

async function loadCatalog() {
  if (props.chrome.catalogCategories) {
    loaded = true
    applyCategories(props.chrome.catalogCategories)
    return
  }
  loaded = true
  loading.value = true
  try {
    const raw = isTenant.value
      ? await tenantCheckoutApi.listCatalog()
      : await publicCatalogApi.listListings()
    applyCategories(raw)
  } catch (err) {
    // Host tanpa katalog tenant (mis. pratinjau admin/galeri template di host platform yang
    // memberi orgType 'customer') menjawab 404: katalog kosong, blok disembunyikan.
    if (isTenant.value && (err as { response?: { status?: number } })?.response?.status === 404) {
      categories.value = []
      return
    }
    console.error('CatalogPricingSlot: failed to load public catalog listings', err)
    failed.value = true
  } finally {
    loading.value = false
  }
}

// Re-apply when preloaded categories or categoryIds filter change (editor / draft preview).
watch(
  () => [props.chrome.catalogCategories, config.value.categoryIds] as const,
  ([preloaded]) => {
    if (preloaded) {
      loaded = true
      failed.value = false
      loading.value = false
      applyCategories(preloaded)
    }
  },
  { immediate: true },
)

// orgType can resolve after mount (admin preview before the tenant store hydrates).
watch(
  canShow,
  (show) => {
    if (show && !loaded && !props.chrome.catalogCategories) void loadCatalog()
  },
  { immediate: true },
)

const visible = computed(
  () => canShow.value && (loading.value || failed.value || categories.value.length > 0),
)

const activeCategory = computed(
  () => categories.value.find((c) => c.id === activeCategoryId.value) ?? categories.value[0],
)
const frequencies = computed(() =>
  activeCategory.value ? frequenciesOf(activeCategory.value) : [],
)
const activeFrequency = computed<string | null>(() => {
  const category = activeCategory.value
  if (!category) return null
  const chosen = chosenFrequency.value[category.id]
  if (chosen && frequencies.value.includes(chosen)) return chosen
  const preferred = config.value.defaultFrequency === 'annual' ? ANNUAL : 'monthly'
  if (frequencies.value.includes(preferred)) return preferred
  return defaultFrequency(frequencies.value)
})
const isYearly = computed(() => activeFrequency.value === ANNUAL)
const showSavings = computed(() => config.value.showYearlySavings)
const toggleSavings = computed(() => {
  const category = activeCategory.value
  return showSavings.value && category ? maxYearlySavings(category) : null
})

interface CardView {
  card: PricingCard
  listing: PublicListing
  featured: boolean
  savings: number | null
}
const cards = computed<CardView[]>(() => {
  const category = activeCategory.value
  if (!category) return []
  const sorted = [...category.listings].sort((a, b) => a.order - b.order)
  return buildCards(category, activeFrequency.value).map((card, i) => ({
    card,
    listing: sorted[i]!,
    featured: card.code === config.value.featuredCode,
    savings: isYearly.value && showSavings.value ? yearlySavings(sorted[i]!) : null,
  }))
})

function goContact(interest: string) {
  ctx.interest.value = interest
  const href = safeHref(config.value.contactHref)
  if (href.startsWith('#')) {
    const id = href.slice(1)
    // Halaman dengan form popup: CTA ke #konsultasi membuka dialog (interest sudah terisi di atas).
    if (id === LEAD_FORM_ANCHOR && ctx.openLeadPopup()) return
    ctx.scrollToId(id)
    return
  }
  if (href.startsWith('/')) {
    void router?.push(href)
    return
  }
  // https:, mailto:, tel: — the router cannot navigate to these.
  window.location.assign(href)
}

function onCta(view: CardView) {
  const cta = view.card.cta
  switch (cta.kind) {
    case 'checkout':
      // Tenant: checkout publik di domain sendiri (login Google ada di halaman checkout).
      void router?.push(
        isTenant.value
          ? `/checkout/${cta.productId}`
          : checkoutTarget(cta.productId, auth?.isAuthenticated ?? false),
      )
      return
    case 'free':
      // Paket gratis hanya ada di platform; produk tenant tanpa harga ditangani penjual.
      if (isTenant.value) {
        goContact(view.card.name)
        return
      }
      void router?.push(auth?.isAuthenticated ? '/app/dashboard' : '/auth/register')
      return
    case 'contact': {
      const label = frequencyLabel(activeFrequency.value)
      goContact(label ? `${view.card.name} · ${label}` : view.card.name)
      return
    }
    default:
      return
  }
}

function setFrequency(frequency: string) {
  const category = activeCategory.value
  if (!category) return
  chosenFrequency.value = { ...chosenFrequency.value, [category.id]: frequency }
}
</script>

<template>
  <section v-if="visible" class="zy-slot-catalog-pricing">
    <header v-if="config.title || config.subtitle" class="zy-slot-catalog-pricing__head">
      <h2 v-if="config.title" class="zy-slot-catalog-pricing__title">{{ config.title }}</h2>
      <p v-if="config.subtitle" class="zy-slot-catalog-pricing__subtitle">{{ config.subtitle }}</p>
    </header>

    <div v-if="loading" class="zy-slot-catalog-pricing__grid zy-stagger" aria-busy="true">
      <div
        v-for="n in 3"
        :key="n"
        class="zy-slot-catalog-pricing__card zy-slot-catalog-pricing__skeleton"
      ></div>
    </div>

    <div v-else-if="failed" class="zy-slot-catalog-pricing__error" role="alert">
      <p>Harga belum dapat dimuat.</p>
      <button type="button" class="zy-slot-catalog-pricing__cta" @click="goContact('')">
        Hubungi sales
      </button>
    </div>

    <template v-else>
      <div
        v-if="categories.length > 1"
        class="zy-slot-catalog-pricing__tabs"
        role="tablist"
        aria-label="Kategori paket"
      >
        <button
          v-for="category in categories"
          :key="category.id"
          type="button"
          role="tab"
          class="zy-slot-catalog-pricing__tab"
          :aria-selected="category.id === activeCategory?.id"
          @click="activeCategoryId = category.id"
        >
          {{ category.name }}
        </button>
      </div>

      <div
        v-if="frequencies.length > 1"
        class="zy-slot-catalog-pricing__freq"
        role="group"
        aria-label="Frekuensi penagihan"
      >
        <button
          v-for="frequency in frequencies"
          :key="frequency"
          type="button"
          class="zy-slot-catalog-pricing__freq-btn"
          :aria-pressed="frequency === activeFrequency"
          @click="setFrequency(frequency)"
        >
          {{ frequencyLabel(frequency) }}
          <span
            v-if="frequency === ANNUAL && toggleSavings"
            class="zy-slot-catalog-pricing__savings"
            >Hemat s.d. {{ toggleSavings }}%</span
          >
        </button>
      </div>

      <div class="zy-slot-catalog-pricing__grid zy-stagger">
        <article
          v-for="view in cards"
          :key="view.card.code"
          class="zy-slot-catalog-pricing__card zy-hover-lift"
          :class="{ 'zy-slot-catalog-pricing__card--featured': view.featured }"
        >
          <div class="zy-slot-catalog-pricing__badges">
            <span v-if="view.featured" class="zy-slot-catalog-pricing__badge">Populer</span>
            <span
              v-if="view.savings"
              class="zy-slot-catalog-pricing__badge zy-slot-catalog-pricing__badge--savings"
              >Hemat {{ view.savings }}%</span
            >
          </div>
          <h3 class="zy-slot-catalog-pricing__name">{{ view.card.name }}</h3>
          <p v-if="view.card.description" class="zy-slot-catalog-pricing__desc">
            {{ view.card.description }}
          </p>
          <p class="zy-slot-catalog-pricing__price">{{ view.card.priceLabel }}</p>
          <ul
            v-if="view.card.benefits.length"
            :id="`zy-benefits-${listId}-${view.card.code}`"
            class="zy-slot-catalog-pricing__points"
          >
            <li v-for="benefit in benefitsFor(view.card)" :key="benefit">{{ benefit }}</li>
          </ul>
          <button
            v-if="view.card.benefits.length > BENEFIT_PREVIEW"
            type="button"
            class="zy-slot-catalog-pricing__more"
            :aria-expanded="expandedBenefits[view.card.code] ? 'true' : 'false'"
            :aria-controls="`zy-benefits-${listId}-${view.card.code}`"
            @click="toggleBenefits(view.card.code)"
          >
            {{
              expandedBenefits[view.card.code]
                ? 'Sembunyikan fitur'
                : `Lihat semua fitur (${view.card.benefits.length})`
            }}
          </button>
          <button
            type="button"
            class="zy-slot-catalog-pricing__cta"
            :disabled="view.card.cta.kind === 'unavailable'"
            @click="onCta(view)"
          >
            {{ view.card.ctaLabel }}
          </button>
        </article>

        <article
          v-if="config.enterpriseCard.enabled"
          class="zy-slot-catalog-pricing__card zy-slot-catalog-pricing__card--enterprise zy-hover-lift"
        >
          <h3 class="zy-slot-catalog-pricing__name">{{ config.enterpriseCard.title }}</h3>
          <ul class="zy-slot-catalog-pricing__points">
            <li v-for="point in config.enterpriseCard.points" :key="point">{{ point }}</li>
          </ul>
          <button
            type="button"
            class="zy-slot-catalog-pricing__cta"
            @click="goContact(config.enterpriseCard.title)"
          >
            Hubungi sales
          </button>
        </article>
      </div>
    </template>
  </section>
</template>
