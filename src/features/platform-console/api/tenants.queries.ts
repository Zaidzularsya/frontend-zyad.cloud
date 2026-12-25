import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'

import { auditApi } from '@/features/audit/api/audit.api'
import {
  platformOrganizationsApi,
  type EntitlementOverridePayload,
} from '@/features/platform/api/organizations.api'
import { platformFeaturesApi } from '@/features/platform-features/api/platform-features.api'
import { storageQuotaApi } from '@/features/platform/api/storageQuota.api'

export const tenantKeys = {
  list: ['platform-console', 'tenants'] as const,
  root: (id: string) => ['platform-console', 'tenant', id] as const,
  detail: (id: string) => ['platform-console', 'tenant', id, 'detail'] as const,
  storage: (id: string) => ['platform-console', 'tenant', id, 'storage'] as const,
  serviceAreas: (id: string) => ['platform-console', 'tenant', id, 'service-areas'] as const,
  audit: (id: string, page: number) => ['platform-console', 'tenant', id, 'audit', page] as const,
}

export function useTenantDetailQuery(id: Ref<string>) {
  return useQuery({
    queryKey: computed(() => tenantKeys.detail(id.value)),
    queryFn: () => platformOrganizationsApi.get(id.value),
  })
}

export function useTenantStorageQuery(id: Ref<string>, enabled: Ref<boolean>) {
  return useQuery({
    queryKey: computed(() => tenantKeys.storage(id.value)),
    queryFn: () => storageQuotaApi.getUsage(id.value),
    enabled,
  })
}

export function useTenantServiceAreasQuery(id: Ref<string>, enabled: Ref<boolean>) {
  return useQuery({
    queryKey: computed(() => tenantKeys.serviceAreas(id.value)),
    queryFn: () => platformOrganizationsApi.serviceAreas(id.value),
    enabled,
  })
}

export function useTenantAuditQuery(id: Ref<string>, page: Ref<number>, enabled: Ref<boolean>) {
  return useQuery({
    queryKey: computed(() => tenantKeys.audit(id.value, page.value)),
    queryFn: () =>
      auditApi.listAuditLogs({ page: page.value, per_page: 20, organization_id: id.value }),
    enabled,
    placeholderData: keepPreviousData,
  })
}

export function useActiveFeaturesQuery(enabled: Ref<boolean>) {
  return useQuery({
    queryKey: ['platform-console', 'features', 'active'],
    queryFn: async () => (await platformFeaturesApi.list({ is_active: true, per_page: 100 })).data,
    enabled,
  })
}

export function useTenantMutations(id: Ref<string>) {
  const client = useQueryClient()
  const refresh = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: tenantKeys.root(id.value) }),
      client.invalidateQueries({ queryKey: tenantKeys.list }),
    ])
  return {
    changeStatus: useMutation({
      mutationFn: (v: { status: string; reason: string }) =>
        platformOrganizationsApi.changeStatus(id.value, v),
      onSuccess: refresh,
    }),
    provision: useMutation({
      mutationFn: () => platformOrganizationsApi.provision(id.value),
      onSuccess: refresh,
    }),
    upsertEntitlement: useMutation({
      mutationFn: (p: EntitlementOverridePayload) =>
        platformOrganizationsApi.upsertEntitlement(id.value, p),
      onSuccess: refresh,
    }),
    setStorageQuota: useMutation({
      mutationFn: (v: { limitBytes: number; effectiveUntil: string; reason: string }) =>
        storageQuotaApi.setQuota(id.value, v.limitBytes, {
          effectiveUntil: v.effectiveUntil,
          reason: v.reason,
        }),
      onSuccess: refresh,
    }),
  }
}
