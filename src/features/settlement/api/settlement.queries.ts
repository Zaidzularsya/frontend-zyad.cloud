import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'

import { pendingPayoutCountKey } from '@/features/platform-console/api/dashboard.queries'
import {
  settlementApi,
  type AssignPayoutAccountPayload,
  type EntryFilterParams,
  type PageParams,
  type PayoutAccountPayload,
} from '@/features/settlement/api/settlement.api'
import type { EntryPayload } from '@/features/settlement/utils/settlement'

export const settlementKeys = {
  all: ['settlement'] as const,
  balances: (params: object) => [...settlementKeys.all, 'balances', params] as const,
  entries: (orgId: string, params: object) =>
    [...settlementKeys.all, 'entries', orgId, params] as const,
  ownBalance: () => [...settlementKeys.all, 'own-balance'] as const,
  payoutAccounts: () => [...settlementKeys.all, 'payout-accounts'] as const,
  banks: () => [...settlementKeys.all, 'banks'] as const,
  platformBanks: () => [...settlementKeys.all, 'platform-banks'] as const,
  pendingAccounts: (params: object) => [...settlementKeys.all, 'pending-accounts', params] as const,
  orgPayoutAccounts: (orgId: string) =>
    [...settlementKeys.all, 'org-payout-accounts', orgId] as const,
  ownEntries: (params: object) => [...settlementKeys.all, 'own-entries', params] as const,
}

export function useOrgBalancesQuery(params: Ref<PageParams>) {
  return useQuery({
    queryKey: computed(() => settlementKeys.balances(params.value)),
    queryFn: () => settlementApi.platform.list(params.value),
    placeholderData: keepPreviousData,
  })
}

export function useOrgEntriesQuery(orgId: Ref<string | null>, params: Ref<PageParams>) {
  return useQuery({
    queryKey: computed(() => settlementKeys.entries(orgId.value ?? '', params.value)),
    queryFn: () => settlementApi.platform.entries(orgId.value as string, params.value),
    enabled: computed(() => !!orgId.value),
    placeholderData: keepPreviousData,
  })
}

export function useRecordEntryMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ orgId, payload }: { orgId: string; payload: EntryPayload }) =>
      settlementApi.platform.record(orgId, payload),
    // Satu entri mengubah saldo di daftar dan riwayat: segarkan semuanya.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: settlementKeys.all }),
  })
}

export function useOwnBalanceQuery() {
  return useQuery({ queryKey: settlementKeys.ownBalance(), queryFn: settlementApi.own.balance })
}

export function useOwnEntriesQuery(params: Ref<PageParams & EntryFilterParams>) {
  return useQuery({
    queryKey: computed(() => settlementKeys.ownEntries(params.value)),
    queryFn: () => settlementApi.own.entries(params.value),
    placeholderData: keepPreviousData,
  })
}

export function usePayoutAccountsQuery() {
  return useQuery({
    queryKey: settlementKeys.payoutAccounts(),
    queryFn: settlementApi.getPayoutAccounts,
  })
}

export function useBanksQuery() {
  return useQuery({
    queryKey: settlementKeys.banks(),
    queryFn: settlementApi.listBanks,
    staleTime: 60 * 60 * 1000,
  })
}

export function usePlatformBanksQuery() {
  return useQuery({
    queryKey: settlementKeys.platformBanks(),
    queryFn: settlementApi.listPlatformBanks,
    staleTime: 60 * 60 * 1000,
  })
}

export function usePendingPayoutAccountsQuery(params: Ref<{ page: number; per_page: number }>) {
  return useQuery({
    queryKey: computed(() => settlementKeys.pendingAccounts(params.value)),
    queryFn: () => settlementApi.listPendingPayoutAccounts(params.value),
    placeholderData: keepPreviousData,
  })
}

export function useOrgPayoutAccountsQuery(orgId: Ref<string | null>) {
  return useQuery({
    queryKey: computed(() => settlementKeys.orgPayoutAccounts(orgId.value ?? '')),
    queryFn: () => settlementApi.getOrgPayoutAccounts(orgId.value as string),
    enabled: computed(() => !!orgId.value),
  })
}

export function useSubmitPayoutAccountMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: PayoutAccountPayload) => settlementApi.submitPayoutAccount(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: settlementKeys.all }),
  })
}

export function useCancelPayoutAccountMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => settlementApi.cancelPayoutAccount(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: settlementKeys.all }),
  })
}

export function useVerifyPayoutAccountMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, note }: { id: string; note?: string }) =>
      settlementApi.verifyPayoutAccount(id, note),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: settlementKeys.all }),
        queryClient.invalidateQueries({ queryKey: pendingPayoutCountKey }),
      ]),
  })
}

export function useRejectPayoutAccountMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) =>
      settlementApi.rejectPayoutAccount(id, note),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: settlementKeys.all }),
        queryClient.invalidateQueries({ queryKey: pendingPayoutCountKey }),
      ]),
  })
}

export function useAssignPayoutAccountMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ orgId, payload }: { orgId: string; payload: AssignPayoutAccountPayload }) =>
      settlementApi.assignPayoutAccount(orgId, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: settlementKeys.all }),
  })
}
