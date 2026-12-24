import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'

import { dealsApi } from '@/features/crm/deals/api/deals.api'
import { leadsApi } from '@/features/crm/leads/api/leads.api'
import { quotationsApi } from '@/features/crm/quotations/api/quotations.api'
import { landingApi } from '@/features/landing/shared/api/landing.api'
import { platformOrganizationsApi } from '@/features/platform/api/organizations.api'
import { receivableApi } from '@/features/receivable/api/receivable.api'
import { settlementApi } from '@/features/settlement/api/settlement.api'
import { useAuthStore } from '@/stores/auth.store'

import { jakartaDateRange } from '../dashboard-format'

const STALE_TIME = 60_000

export const pendingPayoutCountKey = ['platform-dashboard', 'pending-payout-count'] as const

export function useDashboardOverviewQuery() {
  const auth = useAuthStore()
  return useQuery({
    queryKey: ['platform-dashboard', 'receivable-overview'],
    queryFn: () => receivableApi.overview.get(),
    enabled: computed(() => auth.can('contract.read')),
    staleTime: STALE_TIME,
  })
}

// `enabled` opsional (mis. hanya di mode platform); selalu di-AND dengan permission.
export function usePendingPayoutCountQuery(enabled: () => boolean = () => true) {
  const auth = useAuthStore()
  return useQuery({
    queryKey: pendingPayoutCountKey,
    queryFn: async () =>
      (await settlementApi.listPendingPayoutAccounts({ page: 1, per_page: 1 })).meta.total,
    enabled: computed(() => enabled() && auth.can('settlement.manage')),
    staleTime: STALE_TIME,
  })
}

export function useTenantStatusCountQuery(status: 'active' | 'suspended') {
  const auth = useAuthStore()
  return useQuery({
    queryKey: ['platform-dashboard', 'tenant-count', status],
    queryFn: async () =>
      (await platformOrganizationsApi.list({ type: 'customer', status, page: 1, per_page: 1 })).meta
        .total,
    enabled: computed(() => auth.can('platform.organization.read')),
    staleTime: STALE_TIME,
  })
}

export function useRecentTenantsQuery() {
  const auth = useAuthStore()
  return useQuery({
    queryKey: ['platform-dashboard', 'recent-tenants'],
    queryFn: async () =>
      (
        await platformOrganizationsApi.list({ type: 'customer', page: 1, per_page: 100 })
      ).data.flatMap((o) => (o.created_at ? [o.created_at] : [])),
    enabled: computed(() => auth.can('platform.organization.read')),
    staleTime: STALE_TIME,
  })
}

export function useNewLeadsQuery() {
  const auth = useAuthStore()
  return useQuery({
    queryKey: ['platform-dashboard', 'new-leads'],
    queryFn: async () => (await leadsApi.dashboard(jakartaDateRange(new Date(), 7))).created,
    enabled: computed(() => auth.can('lead.read')),
    staleTime: STALE_TIME,
  })
}

export function useOpenDealsCountQuery() {
  const auth = useAuthStore()
  return useQuery({
    queryKey: ['platform-dashboard', 'open-deals-count'],
    queryFn: async () => (await dealsApi.list({ page: 1, per_page: 1, status: 'open' })).meta.total,
    enabled: computed(() => auth.can('deal.read')),
    staleTime: STALE_TIME,
  })
}

export function useSentQuotationsCountQuery() {
  const auth = useAuthStore()
  return useQuery({
    queryKey: ['platform-dashboard', 'sent-quotations-count'],
    queryFn: async () =>
      (await quotationsApi.list({ page: 1, per_page: 1, status: 'sent' })).meta.total,
    enabled: computed(() => auth.can('quotation.read')),
    staleTime: STALE_TIME,
  })
}

export function useNewSubmissionsCountQuery() {
  const auth = useAuthStore()
  return useQuery({
    queryKey: ['platform-dashboard', 'new-submissions-count'],
    queryFn: async () => {
      const response = await landingApi.listSubmissions({ page: 1, per_page: 1, status: 'new' })
      return response.meta?.total ?? response.data.length
    },
    enabled: computed(() => auth.can('landing.submission.read')),
    staleTime: STALE_TIME,
  })
}
