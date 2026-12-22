<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import { ChevronRight } from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import {
  formatDay,
  invoiceStatusLabel,
  isPayable,
  planName as subscriptionPlanName,
  statusBanner,
} from '@/features/customer/utils/subscription-view'
import { useEntitlementSummaryQuery } from '@/features/entitlements/api/entitlements.queries'
import { useHiddenFeatures } from '@/features/entitlements/composables/useHiddenFeatures'
import DashboardActionList from '@/features/platform-console/components/dashboard/DashboardActionList.vue'
import DashboardMetric from '@/features/platform-console/components/dashboard/DashboardMetric.vue'
import DashboardSummarySection from '@/features/platform-console/components/dashboard/DashboardSummarySection.vue'
import {
  cappedCount,
  countDueWithin,
  formatDashboardDate,
  greetingFor,
} from '@/features/platform-console/dashboard-format'
import ServiceAreaPrompt from '@/features/service-areas/components/ServiceAreaPrompt.vue'
import {
  useTenantBalanceQuery,
  useTenantBillsQuery,
  useTenantMikrotikControlQuery,
  useTenantMikrotikOnboardingQuery,
  useTenantMikrotikPreviewSummaryQuery,
  useTenantMikrotikTaskSummaryQuery,
  useTenantNewLeadsQuery,
  useTenantNewSubmissionsCountQuery,
  useTenantOpenDealsCountQuery,
  useTenantReceivableOverviewQuery,
  useTenantRoutersQuery,
  useTenantSecretsSummaryQuery,
  useTenantSentQuotationsCountQuery,
  useTenantStorageSummaryQuery,
  useTenantSubscriptionQuery,
} from '@/features/tenant-console/api/dashboard.queries'
import {
  buildTenantActionItems,
  formatStorageBytes,
  isolationModeLabel,
  type TenantActionKey,
  type TenantActionSource,
} from '@/features/tenant-console/dashboard-format'
import { formatCurrency } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth.store'
import { useTenantStore } from '@/stores/tenant.store'
import type { Permission } from '@/types/auth'

const auth = useAuthStore()
const tenant = useTenantStore()
const entitlementSummary = useEntitlementSummaryQuery()
const isFeatureHidden = useHiddenFeatures()
const now = new Date()

type QueryStatus = 'loading' | 'error' | 'ready'
function statusOf(q: { isError: { value: boolean }; data: { value: unknown } }): QueryStatus {
  if (q.isError.value) return 'error'
  if (q.data.value === undefined) return 'loading'
  return 'ready'
}

const entitlementReady = computed(
  () => !entitlementSummary.isPending.value || entitlementSummary.isError.value,
)

function hasFeatureAndPerm(feature: string | null, permission: Permission | null): boolean {
  if (permission !== null && !auth.can(permission)) return false
  if (feature === null) return true
  if (!entitlementReady.value) return false
  return !isFeatureHidden(feature)
}

// Izin + entitlement per sumber data
const canRouters = computed(() => hasFeatureAndPerm('mikrotik.enabled', 'mikrotik_router.read'))
const canSecrets = computed(() => hasFeatureAndPerm('mikrotik.enabled', 'mikrotik_secret.read'))
const canTasks = computed(() => hasFeatureAndPerm('mikrotik.enabled', 'mikrotik_task.read'))
const canControl = computed(() => hasFeatureAndPerm('mikrotik.enabled', 'mikrotik_control.read'))
const canReceivable = computed(() => hasFeatureAndPerm('receivable.enabled', 'contract.read'))
const canInvoice = computed(() => hasFeatureAndPerm('receivable.enabled', 'invoice.read'))
const canLeads = computed(() => hasFeatureAndPerm('crm.enabled', 'lead.read'))
const canDeals = computed(() => hasFeatureAndPerm('crm.enabled', 'deal.read'))
const canQuotations = computed(() => hasFeatureAndPerm('crm.enabled', 'quotation.read'))
const canSubmissions = computed(() =>
  hasFeatureAndPerm('landing.enabled', 'landing.submission.read'),
)
const canBalance = computed(() => hasFeatureAndPerm(null, 'settlement.read'))
const canStorage = computed(() => hasFeatureAndPerm(null, 'storage.object.read'))
const canLanding = computed(() => hasFeatureAndPerm('landing.enabled', null))
const canUsers = computed(() => hasFeatureAndPerm(null, 'user.read'))
const canOrgBilling = computed(() => hasFeatureAndPerm(null, 'organization.billing.read'))

// Queries (cache bersama sidebar badge via tenantConsoleQueryKeys)
const subscriptionQuery = useTenantSubscriptionQuery()
const billsQuery = useTenantBillsQuery()
const routersQuery = useTenantRoutersQuery()
const secretsQuery = useTenantSecretsSummaryQuery()
const tasksQuery = useTenantMikrotikTaskSummaryQuery()
const onboardingQuery = useTenantMikrotikOnboardingQuery()
const onboardingComplete = computed(() => Boolean(onboardingQuery.data.value?.complete))
const controlQuery = useTenantMikrotikControlQuery(() => onboardingComplete.value)
const previewSummaryQuery = useTenantMikrotikPreviewSummaryQuery(() => onboardingComplete.value)
const receivableQuery = useTenantReceivableOverviewQuery()
const leadsQuery = useTenantNewLeadsQuery()
const dealsQuery = useTenantOpenDealsCountQuery()
const quotationsQuery = useTenantSentQuotationsCountQuery()
const submissionsQuery = useTenantNewSubmissionsCountQuery()
const balanceQuery = useTenantBalanceQuery()
const storageQuery = useTenantStorageSummaryQuery()

// Header & konteks workspace
const firstName = computed(() => (auth.user?.name ?? '').trim().split(/\s+/)[0] ?? '')
const greeting = computed(() => {
  const g = greetingFor(now)
  return firstName.value ? `${g}, ${firstName.value}` : g
})
const workspaceName = computed(() => tenant.activeTenant?.name?.trim() || '')

// Langganan & tagihan workspace (mendukung tagihan penjual/reseller seperti sebelumnya)
const subView = computed(() => subscriptionQuery.data.value ?? null)
const billsView = computed(() => billsQuery.data.value ?? null)
const sellerName = computed(() => {
  const hasPlatformInvoices = (subView.value?.invoices.length ?? 0) > 0
  const hasSellerBills = (billsView.value?.invoices.length ?? 0) > 0
  return !hasPlatformInvoices && hasSellerBills ? (billsView.value?.seller?.name ?? '') : ''
})
const activePlanLabel = computed(() => {
  if (!subView.value) return '-'
  if (sellerName.value) return `Paket ${sellerName.value}`
  return subscriptionPlanName(subView.value)
})
const activePlanStatus = computed(() =>
  subView.value && !sellerName.value ? statusBanner(subView.value).title : '',
)
const workspaceInvoices = computed(() =>
  sellerName.value ? (billsView.value?.invoices ?? []) : (subView.value?.invoices ?? []),
)
const totalWorkspaceInvoices = computed(() => workspaceInvoices.value.length)
const openWorkspaceInvoices = computed(
  () => workspaceInvoices.value.filter((i) => isPayable(i.status)).length,
)
const recentWorkspaceInvoices = computed(() => workspaceInvoices.value.slice(0, 3))

const subtitleLine = computed(() => {
  const parts = [workspaceName.value, formatDashboardDate(now)].filter(Boolean)
  if (subView.value) {
    parts.push(
      activePlanStatus.value
        ? `${activePlanLabel.value} (${activePlanStatus.value})`
        : activePlanLabel.value,
    )
  }
  return parts.join(' · ')
})

// Hitungan Jaringan
const routers = computed(() => routersQuery.data.value ?? [])
const onlineRouters = computed(
  () => routers.value.filter((r) => r.last_check_status === 'ok').length,
)
const unhealthyRouters = computed(() => routers.value.length - onlineRouters.value)

const pendingRestoreMinutes = computed(() => {
  const oldest = tasksQuery.data.value?.oldest_pending_restore_at
  if (!oldest) return null
  return Math.max(1, Math.floor((now.getTime() - new Date(oldest).getTime()) / 60_000))
})

// Hitungan Storage
const storagePercent = computed(() => {
  const s = storageQuery.data.value
  if (!s || !s.limit_bytes || s.limit_bytes <= 0) return null
  return Math.min(100, Math.round((s.used_bytes / s.limit_bytes) * 100))
})

// Blok 1: Perlu tindakan
const actionSources = computed<TenantActionSource[]>(() => {
  const out: TenantActionSource[] = []

  if (canTasks.value) {
    const taskStatus = statusOf(tasksQuery)
    out.push({
      key: 'mikrotik-pending-restore',
      count: taskStatus === 'ready' ? (pendingRestoreMinutes.value !== null ? 1 : 0) : null,
      status: taskStatus,
      detail: pendingRestoreMinutes.value
        ? `terlama ${pendingRestoreMinutes.value} menit`
        : undefined,
    })
    out.push({
      key: 'mikrotik-failed-tasks',
      count: taskStatus === 'ready' ? (tasksQuery.data.value?.counts?.failed ?? 0) : null,
      status: taskStatus,
    })
  }

  if (canRouters.value) {
    const routerStatus = statusOf(routersQuery)
    out.push({
      key: 'mikrotik-unhealthy-routers',
      count:
        routerStatus === 'ready' ? (routers.value.length > 0 ? unhealthyRouters.value : 0) : null,
      status: routerStatus,
    })
  }

  if (canOrgBilling.value || subView.value !== null || subscriptionQuery.isError.value) {
    const subStatus = statusOf(subscriptionQuery)
    out.push({
      key: 'workspace-open-bills',
      count: subStatus === 'ready' ? openWorkspaceInvoices.value : null,
      status: subStatus,
    })
  }

  if (canReceivable.value && canInvoice.value) {
    const recStatus = statusOf(receivableQuery)
    out.push({
      key: 'customer-overdue-invoices',
      count: recStatus === 'ready' ? (receivableQuery.data.value?.unpaid.overdue_count ?? 0) : null,
      status: recStatus,
    })
    out.push({
      key: 'customer-failed-invoices',
      count: recStatus === 'ready' ? (receivableQuery.data.value?.failed_sends.length ?? 0) : null,
      status: recStatus,
      capped: 50,
    })
  }

  if (canSubmissions.value) {
    out.push({
      key: 'new-submissions',
      count: submissionsQuery.data.value ?? null,
      status: statusOf(submissionsQuery),
      capped: 50,
    })
  }

  if (canStorage.value) {
    const stStatus = statusOf(storageQuery)
    const pct = storagePercent.value
    out.push({
      key: 'storage-near-limit',
      count: stStatus === 'ready' ? (pct !== null && pct >= 85 ? 1 : 0) : null,
      status: stStatus,
      detail: pct !== null ? `${pct}% terpakai` : undefined,
    })
  }

  return out
})

const actions = computed(() => buildTenantActionItems(actionSources.value))
const hasActions = computed(() => actionSources.value.length > 0)

const actionLinks = computed<Partial<Record<TenantActionKey, RouteLocationRaw>>>(() => ({
  'mikrotik-pending-restore': { name: 'mikrotik-isolation', query: { tab: 'tasks' } },
  'mikrotik-failed-tasks': {
    name: 'mikrotik-isolation',
    query: { tab: 'tasks', status: 'failed' },
  },
  'mikrotik-unhealthy-routers': { name: 'mikrotik-routers' },
  'workspace-open-bills': sellerName.value ? { name: 'billing-bills' } : { name: 'billing' },
  'customer-overdue-invoices': { name: 'billing-invoices', query: { status: 'overdue' } },
  'customer-failed-invoices': { name: 'billing-invoices', query: { send_failed: '1' } },
  'new-submissions': { name: 'landing-pages-submissions' },
  'storage-near-limit': { name: 'storage' },
}))

function onRetryAction(key: string) {
  const k = key as TenantActionKey
  if (k === 'mikrotik-pending-restore' || k === 'mikrotik-failed-tasks') {
    void tasksQuery.refetch()
  } else if (k === 'mikrotik-unhealthy-routers') {
    void routersQuery.refetch()
  } else if (k === 'workspace-open-bills') {
    void subscriptionQuery.refetch()
    void billsQuery.refetch()
  } else if (k === 'customer-overdue-invoices' || k === 'customer-failed-invoices') {
    void receivableQuery.refetch()
  } else if (k === 'new-submissions') {
    void submissionsQuery.refetch()
  } else if (k === 'storage-near-limit') {
    void storageQuery.refetch()
  }
}

// Bagian Ringkasan Operasional
const showNetworkSection = computed(
  () => canRouters.value || canSecrets.value || (canControl.value && onboardingComplete.value),
)
const showBillingSection = computed(() => canReceivable.value)
const showSalesSection = computed(() => canLeads.value || canDeals.value || canQuotations.value)
const showWorkspaceSection = computed(
  () => canBalance.value || canStorage.value || canSubmissions.value,
)
const hasOperationalModules = computed(
  () => showNetworkSection.value || showBillingSection.value || showSalesSection.value,
)

const dueSoon = computed(() => {
  const upcoming = receivableQuery.data.value?.upcoming
  if (!upcoming) return null
  return countDueWithin(upcoming, now, 14)
})

const recurringRows = computed(() => receivableQuery.data.value?.recurring_by_frequency ?? [])

// Langkah awal khusus tenant baru / Free (tanpa modul bisnis aktif)
const starterSteps = computed(() => {
  const steps: Array<{ label: string; description: string; to: RouteLocationRaw }> = []
  if (canLanding.value) {
    steps.push({
      label: 'Buat halaman situs',
      description: 'Atur halaman profil bisnis atau penawaran agar langsung bisa diakses.',
      to: { name: 'landing-pages-pages' },
    })
  }
  steps.push({
    label: 'Atur area layanan',
    description: 'Tentukan wilayah jangkauan bisnis agar mudah ditemukan calon pelanggan.',
    to: { name: 'service-areas' },
  })
  if (canUsers.value) {
    steps.push({
      label: 'Undang tim Anda',
      description: 'Tambahkan anggota tim dan sesuaikan izin akses per bagian kerja.',
      to: { name: 'users' },
    })
  }
  steps.push({
    label: 'Lihat pilihan paket',
    description: 'Aktifkan modul Penjualan, Penagihan, atau Jaringan MikroTik sesuai kebutuhan.',
    to: { name: 'billing' },
  })
  return steps
})

const invoiceTone: Record<string, string> = {
  issued: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200',
  overdue: 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-200',
  paid: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200',
  void: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300',
}
</script>

<template>
  <div class="space-y-6">
    <header class="space-y-1">
      <h1 class="text-2xl font-semibold tracking-tight text-gray-900 dark:text-gray-100">
        {{ greeting }}
      </h1>
      <p class="text-sm text-gray-600 dark:text-gray-400">
        {{ subtitleLine }}
      </p>
    </header>

    <ServiceAreaPrompt />

    <BaseCard v-if="hasActions">
      <h2 class="mb-2 text-base font-semibold text-gray-900 dark:text-gray-100">Perlu tindakan</h2>
      <DashboardActionList
        :items="actions.items"
        :all-clear="actions.allClear"
        :links="actionLinks"
        @retry="onRetryAction"
      />
    </BaseCard>

    <DashboardSummarySection v-if="showNetworkSection" title="Jaringan">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <DashboardMetric
          v-if="canRouters"
          label="Router online"
          :value="
            routersQuery.data.value === undefined
              ? null
              : routers.length === 0
                ? 'Belum ada'
                : `${onlineRouters} / ${routers.length}`
          "
          :context="
            routers.length === 0
              ? 'Tambah router MikroTik untuk mulai memantau'
              : unhealthyRouters > 0
                ? `${unhealthyRouters} router perlu diperiksa`
                : 'Semua router terhubung normal'
          "
          :to="{ name: 'mikrotik-routers' }"
          :status="statusOf(routersQuery)"
          @retry="routersQuery.refetch()"
        />

        <DashboardMetric
          v-if="canSecrets"
          label="Akun PPPoE aktif"
          :value="
            secretsQuery.data.value === undefined ? null : String(secretsQuery.data.value.active)
          "
          :context="
            secretsQuery.data.value
              ? `${secretsQuery.data.value.inactive} akun nonaktif atau terisolir`
              : undefined
          "
          :to="{ name: 'mikrotik-accounts' }"
          :status="statusOf(secretsQuery)"
          @retry="secretsQuery.refetch()"
        />

        <DashboardMetric
          v-if="canControl && onboardingComplete"
          label="Mode isolir"
          :value="
            controlQuery.data.value === undefined
              ? null
              : isolationModeLabel(controlQuery.data.value.mode)
          "
          :context="
            previewSummaryQuery.data.value
              ? `${previewSummaryQuery.data.value.target} kandidat siap isolir · ${controlQuery.data.value?.isolated_secrets ?? 0} terisolir`
              : undefined
          "
          :to="{ name: 'mikrotik-isolation' }"
          :status="statusOf(controlQuery)"
          @retry="controlQuery.refetch()"
        />
      </div>
    </DashboardSummarySection>

    <DashboardSummarySection v-if="showBillingSection" title="Penagihan">
      <div
        v-if="receivableQuery.isError.value"
        class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900"
        role="alert"
      >
        <p class="text-sm text-gray-600 dark:text-gray-300">
          Gagal memuat ringkasan penagihan pelanggan.
        </p>
        <BaseButton variant="secondary" @click="receivableQuery.refetch()">Coba lagi</BaseButton>
      </div>
      <div v-else class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DashboardMetric
          label="Tagihan belum lunas"
          :value="
            receivableQuery.data.value
              ? formatCurrency(Number(receivableQuery.data.value.unpaid.total_balance))
              : null
          "
          :context="
            receivableQuery.data.value
              ? `${receivableQuery.data.value.unpaid.count} invoice terbuka`
              : undefined
          "
          :to="canInvoice ? { name: 'billing-invoices', query: { status: 'issued' } } : undefined"
          :status="statusOf(receivableQuery)"
          money
          @retry="receivableQuery.refetch()"
        />

        <DashboardMetric
          label="Pendapatan berulang"
          :value="null"
          :to="{ name: 'billing-recurring' }"
          :status="statusOf(receivableQuery)"
          money
          @retry="receivableQuery.refetch()"
        >
          <p v-if="!recurringRows.length" class="text-sm text-gray-500 dark:text-gray-400">
            Belum ada kontrak berulang aktif.
          </p>
          <ul v-else class="space-y-1 text-sm">
            <li
              v-for="row in recurringRows"
              :key="row.frequency"
              class="flex items-baseline justify-between gap-2"
            >
              <span class="text-gray-600 dark:text-gray-400">{{ row.label }}</span>
              <span class="font-semibold tabular-nums text-gray-900 dark:text-gray-100">
                {{ formatCurrency(Number(row.amount)) }}
              </span>
            </li>
          </ul>
        </DashboardMetric>

        <DashboardMetric
          label="Kontrak aktif"
          :value="
            receivableQuery.data.value ? String(receivableQuery.data.value.active_contracts) : null
          "
          context="Langganan pelanggan berjalan"
          :to="{ name: 'contracts' }"
          :status="statusOf(receivableQuery)"
          @retry="receivableQuery.refetch()"
        />

        <DashboardMetric
          label="Jatuh tempo 14 hari"
          :value="dueSoon ? String(dueSoon.count) : null"
          :context="dueSoon ? `Estimasi ${formatCurrency(dueSoon.total)}` : undefined"
          :to="{ name: 'billing-recurring' }"
          :status="statusOf(receivableQuery)"
          @retry="receivableQuery.refetch()"
        />
      </div>
    </DashboardSummarySection>

    <DashboardSummarySection v-if="showSalesSection" title="Penjualan">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <DashboardMetric
          v-if="canLeads"
          label="Lead baru (7 hari)"
          :value="
            leadsQuery.data.value === undefined ? null : String(leadsQuery.data.value.current)
          "
          :context="
            leadsQuery.data.value !== undefined
              ? `7 hari sebelumnya: ${leadsQuery.data.value.previous}`
              : 'Masuk dalam 7 hari terakhir'
          "
          :to="{ name: 'crm-leads' }"
          :status="statusOf(leadsQuery)"
          @retry="leadsQuery.refetch()"
        />

        <DashboardMetric
          v-if="canDeals"
          label="Deal terbuka"
          :value="dealsQuery.data.value === undefined ? null : String(dealsQuery.data.value)"
          context="Sedang diproses di pipeline"
          :to="{ name: 'crm-deals' }"
          :status="statusOf(dealsQuery)"
          @retry="dealsQuery.refetch()"
        />

        <DashboardMetric
          v-if="canQuotations"
          label="Quotation terkirim"
          :value="
            quotationsQuery.data.value === undefined ? null : String(quotationsQuery.data.value)
          "
          context="Menunggu persetujuan pelanggan"
          :to="{ name: 'crm-quotations', query: { status: 'sent' } }"
          :status="statusOf(quotationsQuery)"
          @retry="quotationsQuery.refetch()"
        />
      </div>
    </DashboardSummarySection>

    <DashboardSummarySection v-if="showWorkspaceSection" title="Situs &amp; Workspace">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <DashboardMetric
          v-if="canBalance"
          label="Saldo tersedia"
          :value="
            balanceQuery.data.value ? formatCurrency(Number(balanceQuery.data.value.balance)) : null
          "
          context="Hasil pembayaran online siap cair"
          :to="{ name: 'org-balance' }"
          :status="statusOf(balanceQuery)"
          money
          @retry="balanceQuery.refetch()"
        />

        <DashboardMetric
          v-if="canStorage"
          label="Penyimpanan terpakai"
          :value="
            storageQuery.data.value ? formatStorageBytes(storageQuery.data.value.used_bytes) : null
          "
          :context="
            storageQuery.data.value?.limit_bytes
              ? `Dari kuota ${formatStorageBytes(storageQuery.data.value.limit_bytes)} (${storagePercent ?? 0}%)`
              : 'Tanpa batas kuota tetap'
          "
          :to="{ name: 'storage' }"
          :status="statusOf(storageQuery)"
          @retry="storageQuery.refetch()"
        />

        <DashboardMetric
          v-if="canSubmissions"
          label="Kiriman formulir baru"
          :value="
            submissionsQuery.data.value === undefined
              ? null
              : cappedCount(submissionsQuery.data.value, 50)
          "
          context="Dari halaman situs Anda"
          :to="{ name: 'landing-pages-submissions' }"
          :status="statusOf(submissionsQuery)"
          @retry="submissionsQuery.refetch()"
        />
      </div>
    </DashboardSummarySection>

    <DashboardSummarySection v-if="!hasOperationalModules" title="Langkah awal workspace">
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <RouterLink
          v-for="step in starterSteps"
          :key="step.label"
          :to="step.to"
          class="flex items-center justify-between gap-3 rounded-2xl border bg-white p-4 shadow-sm outline-none transition hover:border-brand-300 hover:bg-brand-50/40 focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-gray-800 dark:bg-gray-900 dark:hover:border-brand-700 dark:hover:bg-brand-950/30"
        >
          <div class="min-w-0">
            <p class="text-sm font-semibold text-gray-900 dark:text-gray-100">{{ step.label }}</p>
            <p class="mt-0.5 text-xs text-gray-600 dark:text-gray-400">{{ step.description }}</p>
          </div>
          <ChevronRight class="size-4 shrink-0 text-gray-400" aria-hidden="true" />
        </RouterLink>
      </div>
    </DashboardSummarySection>

    <BaseCard>
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 class="text-base font-semibold text-gray-900 dark:text-gray-100">
            Langganan &amp; Tagihan Workspace
          </h2>
          <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
            Paket aktif workspace Anda dan riwayat tagihan langganan terbaru.
          </p>
        </div>
        <RouterLink
          :to="sellerName ? { name: 'billing-bills' } : { name: 'billing' }"
          class="inline-flex min-h-11 items-center rounded-lg border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-700 outline-none hover:bg-gray-50 focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800 sm:min-h-0"
        >
          Kelola langganan
        </RouterLink>
      </div>

      <div
        v-if="subscriptionQuery.isError.value"
        class="mt-4 flex flex-wrap items-center justify-between gap-3"
        role="alert"
      >
        <p class="text-sm text-red-600 dark:text-red-400">
          Gagal memuat langganan. Coba muat ulang untuk melihat status paket.
        </p>
        <BaseButton variant="secondary" @click="subscriptionQuery.refetch()">Coba lagi</BaseButton>
      </div>

      <div v-else class="mt-4 space-y-4">
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div
            class="rounded-xl border bg-gray-50/70 p-3.5 dark:border-gray-800 dark:bg-gray-950/50"
          >
            <p class="text-xs text-gray-500 dark:text-gray-400">Paket Aktif</p>
            <div
              v-if="subscriptionQuery.isPending.value"
              class="mt-1.5 h-6 w-28 animate-pulse rounded bg-gray-200 dark:bg-gray-800"
            />
            <div v-else class="mt-1 flex flex-wrap items-center gap-2">
              <p class="text-base font-semibold text-gray-900 dark:text-gray-100">
                {{ activePlanLabel }}
              </p>
              <span
                v-if="activePlanStatus"
                class="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
              >
                {{ activePlanStatus }}
              </span>
            </div>
          </div>

          <div
            class="rounded-xl border bg-gray-50/70 p-3.5 dark:border-gray-800 dark:bg-gray-950/50"
          >
            <p class="text-xs text-gray-500 dark:text-gray-400">Total Tagihan</p>
            <div
              v-if="subscriptionQuery.isPending.value"
              class="mt-1.5 h-6 w-12 animate-pulse rounded bg-gray-200 dark:bg-gray-800"
            />
            <p
              v-else
              class="mt-1 text-base font-semibold tabular-nums text-gray-900 dark:text-gray-100"
              data-test="total-invoices"
            >
              {{ totalWorkspaceInvoices }}
            </p>
          </div>

          <div
            class="rounded-xl border bg-gray-50/70 p-3.5 dark:border-gray-800 dark:bg-gray-950/50"
          >
            <p class="text-xs text-gray-500 dark:text-gray-400">Belum Dibayar</p>
            <div
              v-if="subscriptionQuery.isPending.value"
              class="mt-1.5 h-6 w-12 animate-pulse rounded bg-gray-200 dark:bg-gray-800"
            />
            <p
              v-else
              class="mt-1 text-base font-semibold tabular-nums text-gray-900 dark:text-gray-100"
              data-test="open-invoices"
            >
              {{ openWorkspaceInvoices }}
            </p>
          </div>
        </div>

        <div v-if="recentWorkspaceInvoices.length" class="space-y-2">
          <div
            v-for="invoice in recentWorkspaceInvoices"
            :key="invoice.number"
            class="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 dark:border-gray-800"
          >
            <div class="min-w-0">
              <p class="truncate text-sm font-medium text-gray-900 dark:text-gray-100">
                {{ invoice.number }}
              </p>
              <p class="text-xs text-gray-500 dark:text-gray-400">
                Jatuh tempo {{ invoice.due_date ? formatDay(invoice.due_date) : '-' }}
              </p>
            </div>
            <div class="flex items-center gap-3">
              <span
                class="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                :class="
                  invoiceTone[invoice.status] ??
                  'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'
                "
              >
                {{ invoiceStatusLabel(invoice.status) }}
              </span>
              <span class="text-sm font-semibold tabular-nums text-gray-900 dark:text-gray-100">
                {{ formatCurrency(Number(invoice.total)) }}
              </span>
            </div>
          </div>
        </div>
        <p
          v-else-if="!subscriptionQuery.isPending.value"
          class="text-sm text-gray-500 dark:text-gray-400"
        >
          Belum ada tagihan langganan untuk workspace ini.
        </p>
      </div>
    </BaseCard>
  </div>
</template>
