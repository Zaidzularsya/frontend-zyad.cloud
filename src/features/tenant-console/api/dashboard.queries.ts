import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'

import { dealsApi } from '@/features/crm/deals/api/deals.api'
import { leadsApi } from '@/features/crm/leads/api/leads.api'
import { quotationsApi } from '@/features/crm/quotations/api/quotations.api'
import { selfServeApi } from '@/features/customer/api/self-serve.api'
import { useEntitlementSummaryQuery } from '@/features/entitlements/api/entitlements.queries'
import { useHiddenFeatures } from '@/features/entitlements/composables/useHiddenFeatures'
import { landingApi } from '@/features/landing/shared/api/landing.api'
import { mikrotikApi } from '@/features/mikrotik/api/mikrotik.api'
import { jakartaDateRange } from '@/features/platform-console/dashboard-format'
import { receivableApi } from '@/features/receivable/api/receivable.api'
import { settlementApi } from '@/features/settlement/api/settlement.api'
import { storageApi } from '@/features/storage/api/storage.api'
import { useAuthStore } from '@/stores/auth.store'
import type { Permission } from '@/types/auth'

const STALE_TIME = 60_000

export const tenantConsoleQueryKeys = {
  receivableOverview: ['tenant-console', 'receivable-overview'] as const,
  mikrotikRouters: ['tenant-console', 'mikrotik-routers'] as const,
  mikrotikTaskSummary: ['tenant-console', 'mikrotik-task-summary'] as const,
  mikrotikSecretsSummary: ['tenant-console', 'mikrotik-secrets-summary'] as const,
  mikrotikOnboarding: ['tenant-console', 'mikrotik-onboarding'] as const,
  mikrotikControl: ['tenant-console', 'mikrotik-control'] as const,
  mikrotikPreviewSummary: ['tenant-console', 'mikrotik-preview-summary'] as const,
  newLeads: ['tenant-console', 'new-leads'] as const,
  openDealsCount: ['tenant-console', 'open-deals-count'] as const,
  sentQuotationsCount: ['tenant-console', 'sent-quotations-count'] as const,
  newSubmissionsCount: ['tenant-console', 'new-submissions-count'] as const,
  ownBalance: ['tenant-console', 'own-balance'] as const,
  storageSummary: ['tenant-console', 'storage-summary'] as const,
  subscription: ['tenant-console', 'subscription'] as const,
  bills: ['tenant-console', 'bills'] as const,
}

function useTenantGate(
  feature: string | null,
  permission: Permission | null,
  extra: () => boolean = () => true,
) {
  const auth = useAuthStore()
  const entitlementSummary = useEntitlementSummaryQuery(extra)
  const isFeatureHidden = useHiddenFeatures(extra)
  return computed(() => {
    if (!extra()) return false
    if (permission !== null && !auth.can(permission)) return false
    if (feature === null) return true
    // Tunggu ringkasan entitlement selesai dimuat agar tidak memicu 403 untuk fitur tak dimiliki.
    if (entitlementSummary.isPending.value && !entitlementSummary.isError.value) return false
    return !isFeatureHidden(feature)
  })
}

export function useTenantReceivableOverviewQuery(enabled: () => boolean = () => true) {
  return useQuery({
    queryKey: tenantConsoleQueryKeys.receivableOverview,
    queryFn: () => receivableApi.overview.get(),
    enabled: useTenantGate('receivable.enabled', 'contract.read', enabled),
    staleTime: STALE_TIME,
  })
}

export function useTenantRoutersQuery(enabled: () => boolean = () => true) {
  return useQuery({
    queryKey: tenantConsoleQueryKeys.mikrotikRouters,
    queryFn: async () => (await mikrotikApi.routers.list({ per_page: 200 })).data,
    enabled: useTenantGate('mikrotik.enabled', 'mikrotik_router.read', enabled),
    staleTime: STALE_TIME,
  })
}

export function useTenantMikrotikTaskSummaryQuery(enabled: () => boolean = () => true) {
  return useQuery({
    queryKey: tenantConsoleQueryKeys.mikrotikTaskSummary,
    queryFn: () => mikrotikApi.tasks.summary(),
    enabled: useTenantGate('mikrotik.enabled', 'mikrotik_task.read', enabled),
    staleTime: STALE_TIME,
  })
}

export function useTenantSecretsSummaryQuery(enabled: () => boolean = () => true) {
  return useQuery({
    queryKey: tenantConsoleQueryKeys.mikrotikSecretsSummary,
    queryFn: () => mikrotikApi.secrets.summary(),
    enabled: useTenantGate('mikrotik.enabled', 'mikrotik_secret.read', enabled),
    staleTime: STALE_TIME,
  })
}

export function useTenantMikrotikOnboardingQuery(enabled: () => boolean = () => true) {
  return useQuery({
    queryKey: tenantConsoleQueryKeys.mikrotikOnboarding,
    queryFn: () => mikrotikApi.onboarding.get(),
    enabled: useTenantGate('mikrotik.enabled', 'mikrotik_router.read', enabled),
    staleTime: STALE_TIME,
  })
}

export function useTenantMikrotikControlQuery(enabled: () => boolean = () => true) {
  return useQuery({
    queryKey: tenantConsoleQueryKeys.mikrotikControl,
    queryFn: () => mikrotikApi.control.get(),
    enabled: useTenantGate('mikrotik.enabled', 'mikrotik_control.read', enabled),
    staleTime: STALE_TIME,
  })
}

export function useTenantMikrotikPreviewSummaryQuery(enabled: () => boolean = () => true) {
  return useQuery({
    queryKey: tenantConsoleQueryKeys.mikrotikPreviewSummary,
    queryFn: () => mikrotikApi.control.previewSummary(),
    enabled: useTenantGate('mikrotik.enabled', 'mikrotik_control.read', enabled),
    staleTime: STALE_TIME,
  })
}

export function useTenantNewLeadsQuery(enabled: () => boolean = () => true) {
  return useQuery({
    queryKey: tenantConsoleQueryKeys.newLeads,
    queryFn: async () => (await leadsApi.dashboard(jakartaDateRange(new Date(), 7))).created,
    enabled: useTenantGate('crm.enabled', 'lead.read', enabled),
    staleTime: STALE_TIME,
  })
}

export function useTenantOpenDealsCountQuery(enabled: () => boolean = () => true) {
  return useQuery({
    queryKey: tenantConsoleQueryKeys.openDealsCount,
    queryFn: async () => (await dealsApi.list({ page: 1, per_page: 1, status: 'open' })).meta.total,
    enabled: useTenantGate('crm.enabled', 'deal.read', enabled),
    staleTime: STALE_TIME,
  })
}

export function useTenantSentQuotationsCountQuery(enabled: () => boolean = () => true) {
  return useQuery({
    queryKey: tenantConsoleQueryKeys.sentQuotationsCount,
    queryFn: async () =>
      (await quotationsApi.list({ page: 1, per_page: 1, status: 'sent' })).meta.total,
    enabled: useTenantGate('crm.enabled', 'quotation.read', enabled),
    staleTime: STALE_TIME,
  })
}

export function useTenantNewSubmissionsCountQuery(enabled: () => boolean = () => true) {
  return useQuery({
    queryKey: tenantConsoleQueryKeys.newSubmissionsCount,
    queryFn: async () => {
      const response = await landingApi.listSubmissions({ page: 1, per_page: 1, status: 'new' })
      return response.meta?.total ?? response.data.length
    },
    enabled: useTenantGate('landing.enabled', 'landing.submission.read', enabled),
    staleTime: STALE_TIME,
  })
}

export function useTenantBalanceQuery(enabled: () => boolean = () => true) {
  return useQuery({
    queryKey: tenantConsoleQueryKeys.ownBalance,
    queryFn: () => settlementApi.own.balance(),
    enabled: useTenantGate(null, 'settlement.read', enabled),
    staleTime: STALE_TIME,
  })
}

export function useTenantStorageSummaryQuery(enabled: () => boolean = () => true) {
  return useQuery({
    queryKey: tenantConsoleQueryKeys.storageSummary,
    queryFn: () => storageApi.summary(),
    enabled: useTenantGate(null, 'storage.object.read', enabled),
    staleTime: STALE_TIME,
  })
}

export function useTenantSubscriptionQuery(enabled: () => boolean = () => true) {
  return useQuery({
    queryKey: tenantConsoleQueryKeys.subscription,
    queryFn: () => selfServeApi.subscription(),
    enabled: computed(() => enabled()),
    staleTime: STALE_TIME,
  })
}

export function useTenantBillsQuery(enabled: () => boolean = () => true) {
  return useQuery({
    queryKey: tenantConsoleQueryKeys.bills,
    queryFn: () => selfServeApi.bills().catch(() => null),
    enabled: computed(() => enabled()),
    staleTime: STALE_TIME,
  })
}
