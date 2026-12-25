<script setup lang="ts">
import { computed, onMounted, ref, useId } from 'vue'
import { useRouter } from 'vue-router'

import {
  publicCatalogApi,
  type PublicListing,
  type PublicListingCategory,
} from '@/features/public/api/public-catalog.api'
import {
  buildCards,
  checkoutTarget,
  defaultFrequency,
  frequenciesOf,
  frequencyLabel,
  maxYearlySavings,
  yearlySavings,
  type PricingCard,
} from '@/features/landing/renderer/sections/pricing/pricing-view'
import { useAuthStore } from '@/stores/auth.store'

const emit = defineEmits<{
  (event: 'select-contact', interest: string): void
}>()

const router = useRouter()
let auth: ReturnType<typeof useAuthStore> | null = null
try {
  auth = useAuthStore()
} catch {
  auth = null
}

const ANNUAL = 'annual'
const BENEFIT_PREVIEW = 6
const listId = useId()

const categories = ref<PublicListingCategory[]>([])
const loading = ref(true)
const errorMessage = ref('')
const activeCategoryId = ref('')
const chosenFrequency = ref<Record<string, string>>({})
const expandedBenefits = ref<Record<string, boolean>>({})

async function loadCatalog() {
  loading.value = true
  errorMessage.value = ''
  try {
    const raw = await publicCatalogApi.listListings()
    const filtered = raw
      .filter((c) => c.listings.length > 0)
      .sort((a, b) => a.position - b.position)
    categories.value = filtered
    if (!filtered.some((c) => c.id === activeCategoryId.value)) {
      activeCategoryId.value = filtered[0]?.id ?? ''
    }
  } catch (err) {
    console.error('IspLivePricingSection: failed to load catalog listings', err)
    errorMessage.value = 'Daftar paket belum dapat dimuat dari server.'
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  void loadCatalog()
})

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
  return defaultFrequency(frequencies.value)
})

const isYearly = computed(() => activeFrequency.value === ANNUAL)
const toggleSavings = computed(() =>
  activeCategory.value ? maxYearlySavings(activeCategory.value) : null,
)

interface CardView {
  card: PricingCard
  listing: PublicListing
  savings: number | null
  highlighted: boolean
}

const cards = computed<CardView[]>(() => {
  const category = activeCategory.value
  if (!category) return []
  const sorted = [...category.listings].sort((a, b) => a.order - b.order)
  const built = buildCards(category, activeFrequency.value)
  // Sorot paket berbayar paling populer untuk tim berkembang (paket berbayar kedua bila tersedia).
  const paidIndices = built
    .map((c, idx) => (c.cta.kind === 'checkout' ? idx : -1))
    .filter((idx) => idx >= 0)
  const highlightIdx = paidIndices.length >= 2 ? paidIndices[1] : paidIndices[0]

  return built.map((card, i) => ({
    card,
    listing: sorted[i]!,
    savings: isYearly.value ? yearlySavings(sorted[i]!) : null,
    highlighted: i === highlightIdx,
  }))
})

function setFrequency(frequency: string) {
  const category = activeCategory.value
  if (!category) return
  chosenFrequency.value = { ...chosenFrequency.value, [category.id]: frequency }
}

function benefitsFor(card: PricingCard): string[] {
  return expandedBenefits.value[card.code] ? card.benefits : card.benefits.slice(0, BENEFIT_PREVIEW)
}

function toggleBenefits(code: string) {
  expandedBenefits.value = { ...expandedBenefits.value, [code]: !expandedBenefits.value[code] }
}

function splitPriceLabel(label: string): { main: string; suffix: string } {
  const slash = label.indexOf('/')
  if (slash === -1) return { main: label, suffix: '' }
  return { main: label.slice(0, slash), suffix: label.slice(slash) }
}

function onCta(view: CardView) {
  const cta = view.card.cta
  if (cta.kind === 'checkout') {
    void router.push(checkoutTarget(cta.productId, auth?.isAuthenticated ?? false))
    return
  }
  if (cta.kind === 'free') {
    void router.push(auth?.isAuthenticated ? '/app/dashboard' : '/auth/register')
    return
  }
  if (cta.kind === 'contact') {
    const label = frequencyLabel(activeFrequency.value)
    emit('select-contact', label ? `${view.card.name} (${label})` : view.card.name)
  }
}
</script>

<template>
  <div class="pr-wrap">
    <div v-if="loading" class="pr-state" role="status" aria-live="polite">
      <p class="pr-state__title">Memuat daftar paket harga dari katalog Zyad Cloud...</p>
      <div class="pr-skeleton-grid" aria-hidden="true">
        <div v-for="n in 3" :key="n" class="pr-skeleton-card"></div>
      </div>
    </div>

    <div v-else-if="errorMessage" class="pr-state pr-state--error" role="alert">
      <p class="pr-state__title">{{ errorMessage }}</p>
      <p class="pr-state__copy">
        Periksa koneksi internet Anda lalu muat ulang, atau diskusikan kebutuhan paket langsung
        bersama tim kami.
      </p>
      <div class="pr-state__actions">
        <button type="button" class="pr-btn pr-btn--primary" @click="loadCatalog">
          Muat ulang harga
        </button>
        <button
          type="button"
          class="pr-btn pr-btn--ghost"
          @click="emit('select-contact', 'Permintaan Daftar Harga ISP')"
        >
          Hubungi tim sales
        </button>
      </div>
    </div>

    <div v-else-if="categories.length === 0" class="pr-state" role="status">
      <p class="pr-state__title">Paket publik sedang diperbarui.</p>
      <p class="pr-state__copy">
        Anda tetap bisa membuat akun gratis atau konsultasi kebutuhan jumlah pelanggan PPPoE bersama
        tim kami.
      </p>
      <div class="pr-state__actions">
        <RouterLink to="/auth/register" class="pr-btn pr-btn--primary">
          Buat Akun Gratis
        </RouterLink>
        <button
          type="button"
          class="pr-btn pr-btn--ghost"
          @click="emit('select-contact', 'Konsultasi Paket ISP')"
        >
          Konsultasi Paket
        </button>
      </div>
    </div>

    <template v-else>
      <div class="pr-controls">
        <div
          v-if="categories.length > 1"
          class="pr-pills"
          role="tablist"
          aria-label="Kategori paket"
        >
          <button
            v-for="category in categories"
            :key="category.id"
            type="button"
            role="tab"
            class="pr-pill"
            :aria-selected="category.id === activeCategory?.id"
            @click="activeCategoryId = category.id"
          >
            {{ category.name }}
          </button>
        </div>

        <div
          v-if="frequencies.length > 1"
          class="pr-pills"
          role="group"
          aria-label="Frekuensi penagihan"
        >
          <button
            v-for="frequency in frequencies"
            :key="frequency"
            type="button"
            class="pr-pill"
            :aria-pressed="frequency === activeFrequency"
            @click="setFrequency(frequency)"
          >
            {{ frequencyLabel(frequency) }}
            <span v-if="frequency === ANNUAL && toggleSavings" class="pr-save-chip">
              Hemat s.d. {{ toggleSavings }}%
            </span>
          </button>
        </div>
      </div>

      <div class="pr-grid">
        <article
          v-for="view in cards"
          :key="view.card.code"
          class="pr-card"
          :class="{ 'pr-card--highlight': view.highlighted }"
        >
          <div class="pr-card__top">
            <div class="pr-badges">
              <span v-if="view.highlighted" class="pr-badge pr-badge--rec">Rekomendasi ISP</span>
              <span v-if="view.savings" class="pr-badge pr-badge--save">
                Hemat {{ view.savings }}%
              </span>
            </div>
            <h3 class="pr-card__name">{{ view.card.name }}</h3>
            <p v-if="view.card.description" class="pr-card__desc">{{ view.card.description }}</p>
            <p class="pr-card__price">
              <span class="pr-card__price-main">{{
                splitPriceLabel(view.card.priceLabel).main
              }}</span>
              <span
                v-if="splitPriceLabel(view.card.priceLabel).suffix"
                class="pr-card__price-suffix"
              >
                {{ splitPriceLabel(view.card.priceLabel).suffix }}
              </span>
            </p>
          </div>

          <ul
            v-if="view.card.benefits.length"
            :id="`isp-benefits-${listId}-${view.card.code}`"
            class="pr-list"
          >
            <li v-for="benefit in benefitsFor(view.card)" :key="benefit">{{ benefit }}</li>
          </ul>

          <button
            v-if="view.card.benefits.length > BENEFIT_PREVIEW"
            type="button"
            class="pr-more"
            :aria-expanded="expandedBenefits[view.card.code] ? 'true' : 'false'"
            :aria-controls="`isp-benefits-${listId}-${view.card.code}`"
            @click="toggleBenefits(view.card.code)"
          >
            {{
              expandedBenefits[view.card.code]
                ? 'Sembunyikan sebagian fitur'
                : `Lihat semua fitur (${view.card.benefits.length})`
            }}
          </button>

          <button
            type="button"
            class="pr-cta"
            :class="view.highlighted ? 'pr-cta--primary' : 'pr-cta--outline'"
            :disabled="view.card.cta.kind === 'unavailable'"
            @click="onCta(view)"
          >
            {{ view.card.ctaLabel }}
          </button>
        </article>
      </div>

      <div class="pr-enterprise">
        <div>
          <p class="pr-enterprise__kicker">Skala ISP Menengah &amp; Multi-Wilayah</p>
          <h3 class="pr-enterprise__title">
            Butuh kuota pelanggan lebih besar, banyak router MikroTik, atau desain website ISP
            khusus?
          </h3>
          <p class="pr-enterprise__copy">
            Tim kami mendampingi migrasi data PPPoE, integrasi multi-router, hingga pembuatan
            website ISP non-editor sesuai identitas perusahaan Anda.
          </p>
        </div>
        <button
          type="button"
          class="pr-btn pr-btn--navy"
          @click="emit('select-contact', 'Paket Enterprise / Custom Website ISP')"
        >
          Diskusikan Kebutuhan ISP
        </button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.pr-wrap {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.pr-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 12px;
}

.pr-pills {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 5px;
  border-radius: 999px;
  background: #edf2f7;
}

.pr-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 8px 18px;
  border-radius: 999px;
  border: 0;
  background: transparent;
  color: #475569;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color 150ms ease,
    color 150ms ease;
}

.pr-pill[aria-selected='true'],
.pr-pill[aria-pressed='true'] {
  background: #0b1f3a;
  color: #ffffff;
}

.pr-pill:focus-visible {
  outline: 2px solid #0058be;
  outline-offset: 2px;
}

.pr-save-chip {
  padding: 2px 8px;
  border-radius: 999px;
  background: #ccfbf1;
  color: #0f5132;
  font-size: 12px;
  font-weight: 700;
}

.pr-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 20px;
  align-items: stretch;
}

.pr-card {
  display: flex;
  flex-direction: column;
  padding: 28px 24px;
  border-radius: 16px;
  border: 1px solid #d5dde5;
  background: #ffffff;
  transition:
    transform 180ms ease,
    box-shadow 180ms ease,
    border-color 180ms ease;
}

.pr-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 18px 36px -20px rgba(11, 31, 58, 0.16);
}

.pr-card--highlight {
  border: 2px solid #0058be;
  box-shadow: 0 18px 36px -18px rgba(0, 88, 190, 0.24);
}

.pr-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  min-height: 26px;
  margin-bottom: 10px;
}

.pr-badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
}

.pr-badge--rec {
  background: #e0f2fe;
  color: #0058be;
}

.pr-badge--save {
  background: #ccfbf1;
  color: #0f5132;
}

.pr-card__name {
  margin: 0 0 6px;
  font-size: 20px;
  font-weight: 700;
  color: #0b1f3a;
}

.pr-card__desc {
  margin: 0 0 14px;
  font-size: 14px;
  line-height: 1.5;
  color: #475569;
}

.pr-card__price {
  margin: 0 0 20px;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 4px;
  line-height: 1.2;
  color: #0b1f3a;
  font-variant-numeric: tabular-nums;
}

.pr-card__price-main {
  font-size: clamp(21px, 1.75vw, 25px);
  font-weight: 800;
  letter-spacing: -0.02em;
}

.pr-card__price-suffix {
  font-size: 13.5px;
  font-weight: 500;
  color: #475569;
}

.pr-list {
  flex: 1;
  margin: 0 0 14px;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 9px;
  font-size: 14px;
  line-height: 1.45;
  color: #191c1e;
}

.pr-list li {
  position: relative;
  padding-left: 22px;
}

.pr-list li::before {
  content: '\2713';
  position: absolute;
  left: 0;
  color: #0058be;
  font-weight: 700;
}

.pr-more {
  align-self: flex-start;
  min-height: 44px;
  margin: 0 0 12px;
  padding: 0;
  border: 0;
  background: transparent;
  color: #0058be;
  font-size: 13.5px;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}

.pr-more:focus-visible {
  outline: 2px solid #0058be;
  outline-offset: 2px;
}

.pr-cta {
  width: 100%;
  min-height: 46px;
  padding: 11px 18px;
  border-radius: 10px;
  font-size: 14.5px;
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color 150ms ease,
    border-color 150ms ease,
    color 150ms ease;
}

.pr-cta--primary {
  border: 1px solid #0058be;
  background: #0058be;
  color: #ffffff;
}

.pr-cta--primary:hover:not(:disabled) {
  background: #004799;
}

.pr-cta--outline {
  border: 1px solid #0b1f3a;
  background: #ffffff;
  color: #0b1f3a;
}

.pr-cta--outline:hover:not(:disabled) {
  background: #f1f5f9;
}

.pr-cta:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.pr-cta:focus-visible {
  outline: 2px solid #0058be;
  outline-offset: 2px;
}

.pr-enterprise {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 28px;
  border-radius: 16px;
  border: 1px solid #d5dde5;
  background: #ffffff;
}

.pr-enterprise__kicker {
  margin: 0 0 6px;
  font-size: 13px;
  font-weight: 600;
  color: #0058be;
}

.pr-enterprise__title {
  margin: 0 0 8px;
  font-size: 20px;
  line-height: 1.3;
  font-weight: 700;
  color: #0b1f3a;
  max-width: 44ch;
}

.pr-enterprise__copy {
  margin: 0;
  font-size: 14.5px;
  line-height: 1.55;
  color: #475569;
  max-width: 60ch;
}

.pr-state {
  padding: 28px 24px;
  border-radius: 16px;
  border: 1px solid #d5dde5;
  background: #ffffff;
  text-align: center;
}

.pr-state--error {
  border-color: #fecaca;
  background: #fef2f2;
}

.pr-state__title {
  margin: 0 0 8px;
  font-size: 16px;
  font-weight: 700;
  color: #0b1f3a;
}

.pr-state__copy {
  margin: 0 auto 18px;
  max-width: 52ch;
  font-size: 14px;
  line-height: 1.55;
  color: #475569;
}

.pr-state__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px;
}

.pr-skeleton-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 16px;
  margin-top: 16px;
}

.pr-skeleton-card {
  height: 260px;
  border-radius: 14px;
  background: #edf2f7;
}

.pr-btn {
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

.pr-btn--primary {
  border: 1px solid #0058be;
  background: #0058be;
  color: #ffffff;
}

.pr-btn--navy {
  border: 1px solid #0b1f3a;
  background: #0b1f3a;
  color: #ffffff;
}

.pr-btn--navy:hover {
  background: #132f55;
}

.pr-btn--ghost {
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0b1f3a;
}

.pr-btn:focus-visible {
  outline: 2px solid #0058be;
  outline-offset: 2px;
}
</style>
