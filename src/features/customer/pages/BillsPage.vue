<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { CalendarClock, CircleAlert, CircleCheck, FileText, Wallet } from 'lucide-vue-next'

import PageHeader from '@/components/common/PageHeader.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import StatCard from '@/components/ui/StatCard.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import type { Tone } from '@/components/ui/tone'
import type { SubscriptionInvoice } from '@/features/customer/api/self-serve.api'
import { useBillsQuery, useSubscriptionQuery } from '@/features/customer/api/self-serve.queries'
import {
  billCategory,
  isOverdue,
  summarizeBills,
  todayInJakarta,
  type BillFilter,
} from '@/features/customer/utils/bills-summary'
import {
  formatDay,
  invoiceStatusLabel,
  isPayable,
} from '@/features/customer/utils/subscription-view'
import { formatCurrency } from '@/lib/utils'

const router = useRouter()
const billsQuery = useBillsQuery()
const subscriptionQuery = useSubscriptionQuery()

const view = computed(() => billsQuery.data.value ?? null)
const invoices = computed(() => view.value?.invoices ?? [])
const today = computed(() => todayInJakarta())
const summary = computed(() => summarizeBills(invoices.value, today.value))
// Terlama dulu (due_date terkecil); due_date kosong di urutan terakhir.
const firstOverdue = computed(
  () =>
    [...summary.value.overdue].sort((a, b) => {
      if (!a.due_date !== !b.due_date) return a.due_date ? -1 : 1
      return a.due_date < b.due_date ? -1 : a.due_date > b.due_date ? 1 : 0
    })[0] ?? null,
)

const FILTERS: { key: BillFilter; label: string }[] = [
  { key: 'all', label: 'Semua' },
  { key: 'unpaid', label: 'Belum dibayar' },
  { key: 'paid', label: 'Lunas' },
  { key: 'void', label: 'Dibatalkan' },
]
const filter = ref<BillFilter>('all')
const visible = computed(() =>
  filter.value === 'all'
    ? invoices.value
    : invoices.value.filter((inv) => billCategory(inv.status) === filter.value),
)

function money(value: string) {
  const parsed = Number(value)
  return Number.isNaN(parsed) ? value : formatCurrency(parsed)
}

function badge(inv: SubscriptionInvoice): { tone: Tone; label: string } {
  if (isOverdue(inv, today.value)) return { tone: 'danger', label: 'Terlambat' }
  const category = billCategory(inv.status)
  const tone: Tone = category === 'paid' ? 'success' : category === 'void' ? 'neutral' : 'warning'
  return { tone, label: invoiceStatusLabel(inv.status) }
}

function canPay(inv: SubscriptionInvoice) {
  return isPayable(inv.status) && !!inv.url
}

const subscription = computed(() => subscriptionQuery.data.value ?? null)
const emptyKind = computed<'free' | 'first' | 'plain'>(() => {
  const sub = subscription.value
  if (!sub) return 'plain'
  if (sub.status === 'free') return 'free'
  return sub.next_invoice_date ? 'first' : 'plain'
})

const nextDueHint = computed(() => summary.value.nextDue?.number)
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="Tagihan"
      description="Tagihan yang diterbitkan penjual paket untuk workspace ini."
    />

    <div v-if="billsQuery.isPending.value" class="space-y-3" data-testid="bills-loading">
      <div class="h-40 animate-pulse rounded-2xl bg-gray-100 dark:bg-gray-900"></div>
    </div>

    <div
      v-else-if="billsQuery.isError.value"
      class="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
      role="alert"
      data-testid="bills-error"
    >
      <span>Gagal memuat tagihan. Coba lagi.</span>
      <BaseButton variant="outline" data-testid="bills-reload" @click="billsQuery.refetch()"
        >Muat ulang</BaseButton
      >
    </div>

    <template v-else-if="view">
      <p v-if="view.seller" class="text-sm text-gray-500" data-testid="bills-seller">
        Penjual:
        <span class="font-semibold text-gray-900 dark:text-gray-100">{{ view.seller.name }}</span>
      </p>

      <BaseCard v-if="!invoices.length">
        <div
          v-if="subscriptionQuery.isPending.value"
          class="h-40 animate-pulse rounded-2xl bg-gray-100 dark:bg-gray-900"
          data-testid="bills-empty-loading"
        ></div>
        <div v-else data-testid="bills-empty">
          <EmptyState
            v-if="emptyKind === 'free'"
            :icon="FileText"
            :title="
              subscription?.base_access ? 'Belum ada tagihan' : 'Paket Free tidak punya tagihan'
            "
            description="Kalau nanti berlangganan, semua tagihan muncul di sini dan dikirim ke email Anda."
          >
            <template #actions>
              <BaseButton
                variant="outline"
                data-testid="bills-see-subscription"
                @click="router.push({ name: 'billing' })"
                >Lihat langganan</BaseButton
              >
            </template>
          </EmptyState>
          <EmptyState
            v-else-if="emptyKind === 'first'"
            :icon="CalendarClock"
            :title="`Tagihan pertama terbit ${formatDay(subscription?.next_invoice_date ?? '')}`"
          />
          <EmptyState v-else :icon="FileText" title="Belum ada tagihan." />
        </div>
      </BaseCard>

      <template v-else>
        <div class="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Perlu dibayar"
            :value="formatCurrency(summary.unpaidTotal)"
            :hint="`${summary.unpaidCount} invoice`"
            :icon="Wallet"
            :tone="summary.unpaidCount ? 'warning' : 'neutral'"
          />
          <StatCard
            label="Jatuh tempo terdekat"
            :value="summary.nextDue ? formatDay(summary.nextDue.due_date) : '-'"
            :hint="nextDueHint"
            :icon="CalendarClock"
          />
          <StatCard
            label="Sudah lunas"
            :value="`${summary.paidCount} invoice`"
            :icon="CircleCheck"
            tone="success"
          />
        </div>

        <div
          v-if="firstOverdue"
          class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
          role="alert"
          data-testid="overdue-banner"
        >
          <span class="flex items-center gap-2">
            <CircleAlert class="h-4 w-4 shrink-0" aria-hidden="true" />
            {{ summary.overdue.length }} tagihan lewat jatuh tempo, mulai dari invoice
            {{ firstOverdue.number }}.
          </span>
          <a
            v-if="firstOverdue.url"
            :href="firstOverdue.url"
            class="rounded-lg bg-red-600 px-3 py-1.5 font-semibold text-white hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
            >Bayar sekarang</a
          >
        </div>

        <BaseCard>
          <div class="flex flex-wrap gap-2" role="group" aria-label="Filter tagihan">
            <button
              v-for="item in FILTERS"
              :key="item.key"
              type="button"
              class="rounded-full border px-3 py-1 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
              :class="
                filter === item.key
                  ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                  : 'text-gray-600 hover:bg-gray-50 dark:text-gray-400 dark:hover:bg-gray-800'
              "
              :aria-pressed="filter === item.key"
              :data-testid="`bills-filter-${item.key}`"
              @click="filter = item.key"
            >
              {{ item.label }}
            </button>
          </div>

          <p v-if="!visible.length" class="mt-4 text-sm text-gray-500">
            Tidak ada tagihan untuk filter ini.
          </p>
          <template v-else>
            <div class="mt-3 hidden overflow-x-auto sm:block">
              <table class="w-full text-left text-sm" data-testid="bills-table">
                <thead class="text-xs uppercase text-gray-500">
                  <tr>
                    <th class="py-2 pr-4 font-medium">Nomor</th>
                    <th class="py-2 pr-4 font-medium">Periode</th>
                    <th class="py-2 pr-4 font-medium">Jatuh tempo</th>
                    <th class="py-2 pr-4 text-right font-medium">Total</th>
                    <th class="py-2 pr-4 font-medium">Status</th>
                    <th class="py-2 font-medium"><span class="sr-only">Aksi</span></th>
                  </tr>
                </thead>
                <tbody class="divide-y">
                  <tr v-for="invoice in visible" :key="invoice.number">
                    <td class="py-2 pr-4 font-medium">{{ invoice.number }}</td>
                    <td class="py-2 pr-4">{{ invoice.period_label || '-' }}</td>
                    <td class="py-2 pr-4">{{ formatDay(invoice.due_date) }}</td>
                    <td class="py-2 pr-4 text-right tabular-nums">{{ money(invoice.total) }}</td>
                    <td class="py-2 pr-4">
                      <StatusBadge :tone="badge(invoice).tone" :label="badge(invoice).label" />
                    </td>
                    <td class="py-2 text-right">
                      <a
                        v-if="canPay(invoice)"
                        :href="invoice.url"
                        class="font-semibold text-brand-600 hover:underline"
                        data-testid="pay-link"
                        >Bayar</a
                      >
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <ul class="mt-3 space-y-3 sm:hidden" data-testid="bills-cards">
              <li
                v-for="invoice in visible"
                :key="invoice.number"
                class="rounded-xl border p-3 text-sm"
              >
                <div class="flex items-center justify-between gap-2">
                  <span class="font-medium">{{ invoice.number }}</span>
                  <StatusBadge :tone="badge(invoice).tone" :label="badge(invoice).label" />
                </div>
                <p class="mt-1 text-gray-500">
                  {{ invoice.period_label || '-' }} · Jatuh tempo {{ formatDay(invoice.due_date) }}
                </p>
                <div class="mt-2 flex items-center justify-between">
                  <span class="font-semibold tabular-nums">{{ money(invoice.total) }}</span>
                  <a
                    v-if="canPay(invoice)"
                    :href="invoice.url"
                    class="font-semibold text-brand-600 hover:underline"
                    >Bayar</a
                  >
                </div>
              </li>
            </ul>
          </template>
        </BaseCard>
      </template>
    </template>
  </div>
</template>
