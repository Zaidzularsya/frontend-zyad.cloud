import { http } from '@/lib/http'
import type { ServiceAreaView } from '@/features/service-areas/api/service-areas.api'
import type { ApiEnvelope, PaginatedResponse } from '@/types/api'

export interface PlatformOrganizationListParams {
  page?: number
  per_page?: number
  search?: string
  type?: string
  status?: string
}

export interface PlatformOrganizationSummary {
  id: string
  name: string
  slug: string
  type: string
  status: string
  created_at?: string
}

export interface PlatformOrganization {
  id: string
  type: string
  slug: string
  name: string
  status: string
  timezone: string
  locale: string
  region?: string
  data_placement: string
  metadata: Record<string, unknown>
  created_at: string
  updated_at: string
}

export interface PlatformOrganizationDetail {
  organization: PlatformOrganization
  placement: { type: string; supported: boolean; status: string }
  domains: {
    total: number
    active: number
    pending: number
    failed: number
    ssl_failed: number
    primary_active: number
  }
  entitlements: { total: number; active: number; max_version: number }
  health: { status: string; issues: string[] }
}

export interface EntitlementOverridePayload {
  feature_key: string
  status: 'active' | 'inactive'
  limits: Record<string, unknown>
  effective_until?: string
  reason: string
}

export const platformOrganizationsApi = {
  async get(id: string) {
    const r = await http.get<ApiEnvelope<PlatformOrganizationDetail>>(
      `/platform/organizations/${id}`,
    )
    return r.data.data
  },

  async changeStatus(id: string, body: { status: string; reason: string }) {
    const r = await http.patch<ApiEnvelope<PlatformOrganization>>(
      `/platform/organizations/${id}/status`,
      body,
    )
    return r.data.data
  },

  async provision(id: string) {
    const r = await http.post<ApiEnvelope<PlatformOrganizationDetail>>(
      `/platform/organizations/${id}/provision`,
    )
    return r.data.data
  },

  async upsertEntitlement(id: string, body: EntitlementOverridePayload) {
    const r = await http.patch<ApiEnvelope<unknown>>(`/platform/organizations/${id}/entitlements`, {
      ...body,
      source: 'platform_override',
    })
    return r.data.data
  },

  async serviceAreas(id: string) {
    const r = await http.get<ApiEnvelope<ServiceAreaView>>(
      `/platform/organizations/${id}/service-areas`,
    )
    return r.data.data
  },

  async list(params: PlatformOrganizationListParams = {}) {
    const response = await http.get<ApiEnvelope<PlatformOrganizationSummary[]>>(
      '/platform/organizations',
      { params },
    )

    return {
      data: response.data.data,
      meta: response.data.meta as PaginatedResponse<PlatformOrganizationSummary>['meta'],
    }
  },
}
