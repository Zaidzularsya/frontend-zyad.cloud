<script setup lang="ts">
import { computed } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

import BaseCard from '@/components/ui/BaseCard.vue'
import {
  useDashboardOverviewQuery,
  useNewLeadsQuery,
  useNewSubmissionsCountQuery,
  useOpenDealsCountQuery,
  usePendingPayoutCountQuery,
  useRecentTenantsQuery,
  useSentQuotationsCountQuery,
  useTenantStatusCountQuery,
} from '@/features/platform-console/api/dashboard.queries'
import { platformRoleLabel } from '@/features/platform-console/access'
import DashboardActionList from '@/features/platform-console/components/dashboard/DashboardActionList.vue'
import DashboardMetric from '@/features/platform-console/components/dashboard/DashboardMetric.vue'
import DashboardRevenueTrend from '@/features/platform-console/components/dashboard/DashboardRevenueTrend.vue'
import DashboardSummarySection from '@/features/platform-console/components/dashboard/DashboardSummarySection.vue'
import DummyDataBadge from '@/features/platform-console/components/DummyDataBadge.vue'
import {
  buildActionItems,
  cappedCount,
  countDueWithin,
  countRecentSince,
  formatDashboardDate,
  greetingFor,
  type ActionKey,
  type ActionSource,
} from '@/features/platform-console/dashboard-format'
import {
  dummyFailedNotifications7d,
  dummyRevenueTrend,
} from '@/features/platform-console/dummy/dashboard'
import { isConsoleDummyEnabled } from '@/features/platform-console/dummy/flag'
import { useModerationSummaryQuery } from '@/features/social-moderation/api/moderation.queries'
import { formatCurrency } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth.store'

const auth = useAuthStore()
const now = new Date()
const dummyEnabled = isConsoleDummyEnabled()

type Status = 'loading' | 'error' | 'ready'
// Tanpa data dianggap memuat (termasuk query paused/offline), bukan siap: angka kosong
// tidak boleh terbaca sebagai 0 atau "antrean bersih".
function statusOf(q: { isError: { value: boolean }; data: { value: unknown } }): Status {
  if (q.isError.value) return 'error'
  if (q.data.value === undefined) return 'loading'
  return 'ready'
}

// Izin sumber. Query sudah ter-gate izin yang sama; di sini dipakai untuk menentukan
// seksi/metrik mana yang dirender.
const canModeration = computed(() => auth.can('platform.social.moderate'))
const canContract = computed(() => auth.can('contract.read'))
const canPayout = computed(() => auth.can('settlement.manage'))
const canNotifications = computed(() => auth.can('notification_log.read') && dummyEnabled)
const canTenants = computed(() => auth.can('platform.organization.read'))
const canLeads = computed(() => auth.can('lead.read'))
const canDeals = computed(() => auth.can('deal.read'))
const canQuotations = computed(() => auth.can('quotation.read'))
const canSubmissions = computed(() => auth.can('landing.submission.read'))
const canInvoice = computed(() => auth.can('invoice.read'))

const moderation = useModerationSummaryQuery(canModeration)
const overview = useDashboardOverviewQuery()
const payout = usePendingPayoutCountQuery()
const tenantActive = useTenantStatusCountQuery('active')
const tenantSuspended = useTenantStatusCountQuery('suspended')
const recentTenants = useRecentTenantsQuery()
const leads = useNewLeadsQuery()
const deals = useOpenDealsCountQuery()
const quotations = useSentQuotationsCountQuery()
const submissions = useNewSubmissionsCountQuery()

const firstName = computed(() => (auth.user?.name ?? '').trim().split(/\s+/)[0] ?? '')
const roleLabel = computed(() => platformRoleLabel(auth.user?.roles))
const greeting = computed(() => {
  const g = greetingFor(now)
  return firstName.value ? `${g}, ${firstName.value}` : g
})
const dateLine = computed(() =>
  roleLabel.value
    ? `${formatDashboardDate(now)} · Peran: ${roleLabel.value}`
    : formatDashboardDate(now),
)

// Perlu tindakan
const actionSources = computed<ActionSource[]>(() => {
  const out: ActionSource[] = []
  if (canModeration.value) {
    out.push({
      key: 'moderation',
      count: moderation.data.value?.open_reports ?? null,
      status: statusOf(moderation),
    })
  }
  if (canContract.value) {
    out.push({
      key: 'failed-invoices',
      count: overview.data.value?.failed_sends.length ?? null,
      status: statusOf(overview),
      capped: 50,
    })
  }
  if (canPayout.value) {
    out.push({
      key: 'payout-pending',
      count: payout.data.value ?? null,
      status: statusOf(payout),
    })
  }
  // DUMMY(P-12): total log notifikasi gagal 7 hari (API belum punya total/filter tanggal)
  if (canNotifications.value) {
    out.push({
      key: 'failed-notifications',
      count: dummyFailedNotifications7d,
      status: 'ready',
      sample: 'P-12',
    })
  }
  return out
})
const actions = computed(() => buildActionItems(actionSources.value))
const hasActions = computed(() => actionSources.value.length > 0)

const actionLinks = computed<Partial<Record<ActionKey, RouteLocationRaw>>>(() => ({
  moderation: { name: 'platform-social-moderation' },
  ...(canInvoice.value
    ? { 'failed-invoices': { name: 'platform-billing-invoices', query: { send_failed: '1' } } }
    : {}),
  'payout-pending': { name: 'platform-settlements', query: { tab: 'verification' } },
  'failed-notifications': { name: 'platform-notification-logs', query: { status: 'failed' } },
}))

const retryByKey: Record<ActionKey, () => unknown> = {
  moderation: () => moderation.refetch(),
  'failed-invoices': () => overview.refetch(),
  'payout-pending': () => payout.refetch(),
  'failed-notifications': () => undefined,
}

// Ringkasan
const newTenants7d = computed(() =>
  recentTenants.data.value
    ? cappedCount(countRecentSince(recentTenants.data.value, now, 7), 100)
    : null,
)
const upcoming14 = computed(() =>
  overview.data.value ? countDueWithin(overview.data.value.upcoming, now, 14) : null,
)
const recurring = computed(() => overview.data.value?.recurring_by_frequency ?? [])
const showSales = computed(() => canLeads.value || canDeals.value || canQuotations.value)
const hasSummary = computed(
  () => canTenants.value || showSales.value || canContract.value || canSubmissions.value,
)
const hasAnyContent = computed(() => hasActions.value || hasSummary.value)

function count(n: number | undefined | null): string | null {
  return n == null ? null : n.toLocaleString('id-ID')
}
</script>

<template>
  <div class="space-y-6">
    <header>
      <h1 class="text-2xl font-semibold text-gray-900 dark:text-gray-100">{{ greeting }}</h1>
      <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">{{ dateLine }}</p>
    </header>

    <BaseCard v-if="!hasAnyContent">
      <p class="text-sm text-gray-600 dark:text-gray-300">
        Belum ada ringkasan untuk peran Anda di sini. Buka pekerjaan Anda lewat menu di samping.
      </p>
    </BaseCard>

    <template v-else>
      <DashboardSummarySection v-if="hasActions" title="Perlu tindakan">
        <BaseCard>
          <DashboardActionList
            :items="actions.items"
            :all-clear="actions.allClear"
            :links="actionLinks"
            @retry="(key) => retryByKey[key]()"
          />
        </BaseCard>
      </DashboardSummarySection>

      <DashboardSummarySection v-if="canTenants" title="Operasional">
        <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <DashboardMetric
            label="Tenant aktif"
            :value="count(tenantActive.data.value)"
            :status="statusOf(tenantActive)"
            context="Lihat daftar tenant"
            :to="{ name: 'platform-tenants', query: { status: 'active' } }"
            @retry="tenantActive.refetch()"
          />
          <DashboardMetric
            label="Tenant baru 7 hari"
            :value="newTenants7d"
            :status="statusOf(recentTenants)"
            context="Pendaftaran 7 hari terakhir"
            :to="{ name: 'platform-tenants' }"
            @retry="recentTenants.refetch()"
          />
          <DashboardMetric
            label="Tenant ditangguhkan"
            :value="count(tenantSuspended.data.value)"
            :status="statusOf(tenantSuspended)"
            context="Lihat tenant ditangguhkan"
            :to="{ name: 'platform-tenants', query: { status: 'suspended' } }"
            @retry="tenantSuspended.refetch()"
          />
        </div>
      </DashboardSummarySection>

      <DashboardSummarySection v-if="showSales" title="Penjualan">
        <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <DashboardMetric
            v-if="canLeads"
            label="Lead baru 7 hari"
            :value="count(leads.data.value?.current)"
            :status="statusOf(leads)"
            :context="
              leads.data.value ? `7 hari sebelumnya: ${leads.data.value.previous}` : undefined
            "
            :to="{ name: 'platform-crm-leads' }"
            @retry="leads.refetch()"
          />
          <DashboardMetric
            v-if="canDeals"
            label="Deal terbuka"
            :value="count(deals.data.value)"
            :status="statusOf(deals)"
            context="Belum menang atau kalah"
            :to="{ name: 'platform-crm-deals' }"
            @retry="deals.refetch()"
          />
          <DashboardMetric
            v-if="canQuotations"
            label="Quotation menunggu jawaban"
            :value="count(quotations.data.value)"
            :status="statusOf(quotations)"
            context="Sudah dikirim ke pelanggan"
            :to="{ name: 'platform-crm-quotations', query: { status: 'sent' } }"
            @retry="quotations.refetch()"
          />
        </div>
      </DashboardSummarySection>

      <DashboardSummarySection v-if="canContract" title="Keuangan">
        <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <DashboardMetric
            label="Tagihan belum lunas"
            :value="
              overview.data.value
                ? formatCurrency(Number(overview.data.value.unpaid.total_balance))
                : null
            "
            :status="statusOf(overview)"
            money
            :context="
              overview.data.value
                ? `${overview.data.value.unpaid.count} invoice, ${overview.data.value.unpaid.overdue_count} lewat jatuh tempo`
                : undefined
            "
            :to="canInvoice ? { name: 'platform-billing-invoices' } : undefined"
            @retry="overview.refetch()"
          />
          <DashboardMetric
            label="Pendapatan berulang"
            :value="null"
            :status="statusOf(overview)"
            :to="canInvoice ? { name: 'platform-billing-recurring' } : undefined"
            @retry="overview.refetch()"
          >
            <ul v-if="recurring.length" class="space-y-1 text-sm text-gray-900 dark:text-gray-100">
              <li v-for="row in recurring" :key="row.frequency" class="tabular-nums">
                {{ row.label }}: {{ formatCurrency(Number(row.amount)) }}
              </li>
            </ul>
            <p v-else class="text-sm text-gray-600 dark:text-gray-300">
              Belum ada kontrak berulang aktif.
            </p>
          </DashboardMetric>
          <DashboardMetric
            label="Tagihan terbit 14 hari"
            :value="upcoming14 ? String(upcoming14.count) : null"
            :status="statusOf(overview)"
            :context="upcoming14 ? `Total ${formatCurrency(upcoming14.total)}` : undefined"
            :to="canInvoice ? { name: 'platform-billing-recurring' } : undefined"
            @retry="overview.refetch()"
          />
        </div>
        <!-- DUMMY(P-06): deret pendapatan bulanan -->
        <BaseCard v-if="dummyEnabled">
          <div class="mb-3 flex flex-wrap items-center gap-2">
            <h3 class="text-sm font-semibold text-gray-900 dark:text-gray-100">
              Tren pendapatan bulanan
            </h3>
            <DummyDataBadge pending-id="P-06" />
          </div>
          <DashboardRevenueTrend :data="dummyRevenueTrend" />
        </BaseCard>
      </DashboardSummarySection>

      <DashboardSummarySection v-if="canSubmissions" title="Situs Zyad">
        <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <DashboardMetric
            label="Kiriman formulir baru"
            :value="submissions.data.value == null ? null : String(submissions.data.value)"
            :status="statusOf(submissions)"
            context="Belum ditindaklanjuti"
            :to="{ name: 'platform-landing-pages-submissions', query: { status: 'new' } }"
            @retry="submissions.refetch()"
          />
        </div>
      </DashboardSummarySection>
    </template>
  </div>
</template>
