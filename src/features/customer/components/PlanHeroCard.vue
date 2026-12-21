<script setup lang="ts">
import { computed } from 'vue'
import { CircleAlert, CircleCheck, Clock, Info } from 'lucide-vue-next'

import { FREQUENCIES } from '@/features/catalog/utils/pricing'
import type { SubscriptionView } from '@/features/customer/api/self-serve.api'
import { formatDay, planName, statusBanner } from '@/features/customer/utils/subscription-view'
import { useAuthStore } from '@/stores/auth.store'

const props = defineProps<{
  view: SubscriptionView
  /** Reset kuota bulanan; null bila paket tidak punya kuota bulanan. */
  reset: { date: string; daysLeft: number } | null
}>()
defineEmits<{ pick: [] }>()

const auth = useAuthStore()
const canSeeBills = computed(() => auth.can('organization.billing.read'))

const banner = computed(() => statusBanner(props.view))
const bannerClass = computed(() => {
  switch (banner.value.tone) {
    case 'success':
      return 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950 dark:text-emerald-200'
    case 'warning':
      return 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/50 dark:bg-amber-950 dark:text-amber-200'
    case 'danger':
      return 'border-red-200 bg-red-50 text-red-800 dark:border-red-900/50 dark:bg-red-950 dark:text-red-200'
    default:
      return 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900/50 dark:bg-sky-950 dark:text-sky-200'
  }
})
const bannerIcon = computed(() => {
  switch (banner.value.tone) {
    case 'success':
      return CircleCheck
    case 'warning':
      return Clock
    case 'danger':
      return CircleAlert
    default:
      return Info
  }
})
const frequency = computed(
  () => FREQUENCIES.find((f) => f.value === props.view.product?.frequency)?.label ?? '',
)
const resetText = computed(() => {
  if (!props.reset) return ''
  const day = formatDay(props.reset.date).replace(/ \d{4}$/, '')
  return `Kuota bulanan direset ${day} · ${props.reset.daysLeft} hari lagi`
})
</script>

<template>
  <section
    class="rounded-2xl bg-gradient-to-br from-brand-700 via-brand-600 to-brand-500 p-5 text-white shadow-sm sm:p-6"
    data-testid="plan-hero"
  >
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div class="min-w-0">
        <p class="text-xs font-medium uppercase tracking-wide">Paket Anda</p>
        <p class="mt-1 truncate text-2xl font-semibold" data-testid="subscription-product">
          {{ view.product || view.base_access ? planName(view) : 'Free' }}
        </p>
        <p v-if="frequency || view.contract_number" class="mt-1 text-sm">
          <span v-if="frequency">{{ frequency }}</span>
          <span v-if="frequency && view.contract_number"> · </span>
          <span v-if="view.contract_number">Kontrak {{ view.contract_number }}</span>
        </p>
        <p v-if="resetText" class="mt-1 text-sm" data-testid="plan-reset">{{ resetText }}</p>
      </div>
      <button
        type="button"
        class="inline-flex items-center justify-center rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-brand-700 shadow-sm outline-none hover:bg-brand-50 focus-visible:ring-4 focus-visible:ring-white/60"
        data-testid="plan-pick"
        @click="$emit('pick')"
      >
        {{ view.status === 'free' ? 'Pilih paket' : 'Upgrade paket' }}
      </button>
    </div>

    <div
      class="mt-4 flex items-start gap-3 rounded-xl border px-4 py-3"
      :class="bannerClass"
      data-testid="subscription-banner"
      role="status"
    >
      <component :is="bannerIcon" class="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <div>
        <p class="font-semibold">{{ banner.title }}</p>
        <p class="text-sm">{{ banner.text }}</p>
      </div>
    </div>

    <p
      v-if="view.next_invoice_date"
      class="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/30 pt-4 text-sm"
      data-testid="next-invoice"
    >
      <span>
        Tagihan berikutnya:
        <b class="font-semibold">{{ formatDay(view.next_invoice_date) }}</b>
      </span>
      <RouterLink
        v-if="canSeeBills"
        :to="{ name: 'billing-bills' }"
        class="rounded font-semibold underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-white"
        data-testid="see-bills"
      >
        Lihat tagihan
      </RouterLink>
    </p>
  </section>
</template>
