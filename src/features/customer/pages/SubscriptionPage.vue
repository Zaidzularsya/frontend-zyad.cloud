<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { CircleAlert, CircleCheck, Loader2, Lock } from 'lucide-vue-next'

import PageHeader from '@/components/common/PageHeader.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import PlanCompare from '@/features/customer/components/PlanCompare.vue'
import PlanHeroCard from '@/features/customer/components/PlanHeroCard.vue'
import { useSubscriptionQuery } from '@/features/customer/api/self-serve.queries'
import { frequencyLabel, priceLabel, purchasable } from '@/features/customer/utils/plan-price'
import UsageSection from '@/features/entitlements/components/UsageSection.vue'
import { useEntitlementSummaryQuery } from '@/features/entitlements/api/entitlements.queries'
import { nextMonthlyReset } from '@/features/entitlements/utils/quota-reset'
import { groupUsage, nearLimitRows } from '@/features/entitlements/utils/usage-groups'
import { publicCatalogApi, type PublicListing } from '@/features/public/api/public-catalog.api'

const router = useRouter()
const route = useRoute()

const subscriptionQuery = useSubscriptionQuery()
const summaryQuery = useEntitlementSummaryQuery()

const view = computed(() => subscriptionQuery.data.value ?? null)
const loading = computed(
  () =>
    subscriptionQuery.isPending.value ||
    (subscriptionQuery.isError.value && subscriptionQuery.isFetching.value),
)
// Pengguna tanpa organization.billing.read (mis. sales) mendapat 403 di langganan,
// tetapi tetap berhak melihat pemakaian (entitlement summary tanpa cek izin).
const forbidden = computed(
  () =>
    subscriptionQuery.isError.value &&
    (subscriptionQuery.error.value as { response?: { status?: number } } | null)?.response
      ?.status === 403,
)
const loadError = computed(() =>
  subscriptionQuery.isError.value && !forbidden.value
    ? 'Data langganan tidak dapat dimuat. Coba lagi.'
    : '',
)
function load() {
  void subscriptionQuery.refetch()
}

// ---- Pemakaian ----
const summaryItems = computed(() => summaryQuery.data.value ?? [])
const groups = computed(() => groupUsage(summaryItems.value))
const nearLimit = computed(() => nearLimitRows(groups.value))
const reset = computed(() =>
  summaryItems.value.some((i) => i.state === 'quota' && i.reset_strategy === 'monthly')
    ? nextMonthlyReset(new Date())
    : null,
)
const lockedFeatures = computed(() => summaryItems.value.filter((i) => i.state === 'hidden'))

// Scroll ke #pemakaian setelah data dimuat (anchor dari redirect /app/billing/usage).
watch(
  () => [loading.value, summaryQuery.isPending.value, route.hash] as const,
  async ([subLoading, sumPending, hash]) => {
    if (hash !== '#pemakaian' || subLoading || sumPending) return
    await nextTick()
    document.getElementById('pemakaian')?.scrollIntoView?.()
  },
  { immediate: true },
)

// ---- Katalog: dipakai Bandingkan paket dan picker ----
const catalogListings = ref<PublicListing[]>([])
const catalogLoading = ref(false)
const catalogError = ref('')
const catalogLoaded = ref(false)
let catalogRequested = false

const selectablePlans = computed(() =>
  catalogListings.value.filter((listing) => purchasable(listing).length > 0),
)

async function loadCatalog() {
  if (catalogRequested && !catalogError.value) return
  catalogRequested = true
  catalogLoading.value = true
  catalogError.value = ''
  try {
    const categories = await publicCatalogApi.listListings()
    catalogListings.value = categories.flatMap((category) => category.listings)
    catalogLoaded.value = true
  } catch {
    catalogError.value = 'Katalog paket tidak dapat dimuat.'
  } finally {
    catalogLoading.value = false
  }
}

const isFree = computed(() => view.value?.status === 'free')
const showCompare = ref(false)
watch(
  isFree,
  (free) => {
    if (free) void loadCatalog()
  },
  { immediate: true },
)
const compareVisible = computed(
  () =>
    !catalogError.value && selectablePlans.value.length > 0 && (isFree.value || showCompare.value),
)
const canToggleCompare = computed(
  () =>
    !!view.value &&
    !isFree.value &&
    !catalogError.value &&
    !(catalogLoaded.value && !selectablePlans.value.length),
)

function toggleCompare() {
  showCompare.value = !showCompare.value
  if (showCompare.value) void loadCatalog()
}

// ---- Pilih paket: listing katalog → varian → /app/checkout?product= ----
const pickerOpen = ref(false)
const pick = reactive({ listing_code: '', product_id: '' })

const selectedVariants = computed(() => {
  const listing = selectablePlans.value.find((l) => l.code === pick.listing_code)
  return listing ? purchasable(listing) : []
})

function selectPlan(listing: PublicListing) {
  pick.listing_code = listing.code
  const variants = purchasable(listing)
  if (!variants.some((v) => v.product_id === pick.product_id)) {
    const monthly = variants.find((v) => v.billing_frequency === 'monthly')
    pick.product_id = (monthly ?? variants[0])?.product_id ?? ''
  }
}

async function openPicker(listing?: PublicListing) {
  pick.listing_code = ''
  pick.product_id = ''
  pickerOpen.value = true
  if (listing) selectPlan(listing)
  await loadCatalog()
}

function submitPick() {
  if (!pick.product_id) return
  pickerOpen.value = false
  void router.push(`/app/checkout?product=${encodeURIComponent(pick.product_id)}`)
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="Langganan & pemakaian"
      description="Paket, pemakaian kuota, dan fitur workspace ini."
    />

    <div v-if="loading" class="space-y-3" data-testid="subscription-loading">
      <div class="h-40 animate-pulse rounded-2xl bg-gray-100 dark:bg-gray-900"></div>
      <div class="h-40 animate-pulse rounded-2xl bg-gray-100 dark:bg-gray-900"></div>
    </div>

    <div
      v-else-if="loadError"
      class="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
      role="alert"
    >
      <span>{{ loadError }}</span>
      <BaseButton variant="outline" @click="load">Muat ulang</BaseButton>
    </div>

    <p
      v-else-if="forbidden"
      class="rounded-2xl border border-gray-200/80 bg-gray-50 px-4 py-3 text-sm text-gray-600 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300"
      data-testid="plan-managed-note"
    >
      Paket dikelola oleh owner/admin organisasi.
    </p>

    <PlanHeroCard v-else-if="view" :view="view" :reset="reset" @pick="openPicker()" />

    <template v-if="!loading">
      <div
        v-if="nearLimit.length"
        class="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-900/20 dark:text-amber-200"
        role="status"
        data-testid="near-limit-alert"
      >
        <CircleAlert class="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        <p>
          <b class="font-semibold">{{ nearLimit.length }} kuota hampir penuh:</b>
          {{ nearLimit.map((r) => r.label).join(', ') }}
        </p>
      </div>

      <div
        v-if="summaryQuery.isPending.value"
        class="h-40 animate-pulse rounded-2xl bg-gray-100 dark:bg-gray-900"
        data-testid="usage-loading"
      ></div>
      <p
        v-else-if="summaryQuery.isError.value"
        role="alert"
        class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-900/20 dark:text-amber-200"
      >
        Pemakaian paket belum dapat dimuat. Coba muat ulang halaman beberapa saat lagi.
      </p>
      <UsageSection v-else :items="summaryItems" />

      <BaseCard v-if="(view && view.features.length) || lockedFeatures.length">
        <h2 class="text-base font-semibold">Fitur paket</h2>
        <ul class="mt-3 grid gap-2 sm:grid-cols-2">
          <li
            v-for="feature in view?.features ?? []"
            :key="feature.feature_key"
            class="flex items-center gap-2 text-sm"
          >
            <CircleCheck class="size-4 shrink-0 text-emerald-600" aria-hidden="true" />
            {{ feature.label || feature.feature_key }}
          </li>
          <li
            v-for="feature in lockedFeatures"
            :key="feature.feature_key"
            class="flex items-center gap-2 text-sm text-gray-500"
            data-testid="locked-feature"
          >
            <Lock class="size-4 shrink-0" aria-hidden="true" />
            <span>{{ feature.name }}</span>
            <span class="text-xs">Upgrade untuk membuka</span>
          </li>
        </ul>
      </BaseCard>

      <div v-if="view && canToggleCompare">
        <BaseButton variant="outline" data-testid="compare-toggle" @click="toggleCompare">
          {{ showCompare ? 'Sembunyikan paket lain' : 'Lihat paket lain' }}
        </BaseButton>
      </div>
      <PlanCompare v-if="view && compareVisible" :listings="selectablePlans" @select="openPicker" />
    </template>

    <BaseModal :open="pickerOpen" title="Pilih paket" @close="pickerOpen = false">
      <form class="space-y-4" @submit.prevent="submitPick">
        <div v-if="catalogLoading" class="flex items-center gap-2 text-sm text-gray-500">
          <Loader2 class="size-4 animate-spin" /> Memuat paket…
        </div>
        <p v-else-if="catalogError" class="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {{ catalogError }}
        </p>
        <p v-else-if="!selectablePlans.length" class="text-sm text-gray-500">
          Belum ada paket yang bisa dibeli saat ini.
        </p>
        <div v-else class="space-y-3">
          <button
            v-for="plan in selectablePlans"
            :key="plan.code"
            type="button"
            class="w-full rounded-2xl border p-4 text-left transition"
            :class="
              pick.listing_code === plan.code
                ? 'border-brand-500 bg-brand-50/60 ring-1 ring-brand-500'
                : 'border-gray-200/80 hover:border-brand-300 dark:border-gray-800'
            "
            @click="selectPlan(plan)"
          >
            <div class="flex items-start justify-between gap-3">
              <p class="font-semibold">{{ plan.name }}</p>
              <p class="shrink-0 text-sm font-semibold text-brand-600">
                {{ priceLabel(plan, pick.product_id) }}
              </p>
            </div>
          </button>
          <div v-if="selectedVariants.length > 1" class="space-y-2">
            <label class="text-sm font-medium" for="sub-frequency">Frekuensi penagihan</label>
            <select
              id="sub-frequency"
              v-model="pick.product_id"
              class="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm dark:border-gray-800 dark:bg-gray-950"
            >
              <option
                v-for="variant in selectedVariants"
                :key="variant.product_id"
                :value="variant.product_id"
              >
                {{ frequencyLabel(variant) }}
              </option>
            </select>
          </div>
        </div>
        <div class="flex justify-end gap-3 pt-2">
          <BaseButton variant="outline" @click="pickerOpen = false">Batal</BaseButton>
          <BaseButton type="submit" :disabled="!pick.product_id">Lanjut ke Checkout</BaseButton>
        </div>
      </form>
    </BaseModal>
  </div>
</template>
