import { apiClient } from '@/lib/api-client'

export interface DomainStoreTLD {
  tld: string
  enabled: boolean
  requires_documents: boolean
  min_sld_length: number
  min_years: number
  max_years: number
  markup_type?: 'flat' | 'percent'
  markup_value?: number
  rounding_unit?: number
  cached_register_cost_idr?: number | null
  cached_renew_cost_idr?: number | null
  estimated_sell_price_idr?: number | null
  cost_synced_at?: string | null
  display_order: number
}

export interface DomainCheckItem {
  domain: string
  tld: string
  available: boolean
  purchasable: boolean
  is_premium: boolean
  requires_documents: boolean
  reason?: string
  description?: string
  sell_price_idr?: number
  currency: string
  min_years: number
  max_years: number
}

export interface RegistrantProfile {
  id: string
  contact_type: 'individual' | 'organization'
  name: string
  organization_name: string
  email: string
  phone: string
  street: string
  city: string
  state: string
  postal_code: string
  country_code: string
  is_default: boolean
  created_at: string
  updated_at: string
}

export interface UpsertRegistrantProfilePayload {
  contact_type: 'individual' | 'organization'
  name: string
  organization_name?: string
  email: string
  phone: string
  street: string
  city: string
  state?: string
  postal_code: string
  country_code?: string
  is_default?: boolean
}

export interface CreateRegisterOrderPayload {
  domain_name: string
  period_years: number
  dns_mode?: 'zyad_cloudflare' | 'custom_ns'
  custom_nameservers?: string[]
  registrant_profile_id?: string
  registrant_profile?: UpsertRegistrantProfilePayload
  accepted_non_refundable: boolean
}

export interface DomainOrder {
  id: string
  organization_id: string
  organization_name?: string
  registration_id?: string | null
  action: 'register' | 'renew'
  domain_name: string
  tld: string
  period_years: number
  dns_mode: string
  cost_grand_total_idr?: number
  markup_idr?: number
  sell_price_idr: number
  receivable_invoice_id?: string | null
  payment_url?: string
  paid_at?: string | null
  status: string
  provider_order_id?: string
  attempts: number
  last_error?: string
  created_at: string
  updated_at: string
}

export interface DomainOrderListResponse {
  items: DomainOrder[]
  meta: {
    page: number
    per_page: number
    total: number
  }
}

export interface DomainRegistration {
  id: string
  organization_id: string
  organization_domain_id?: string | null
  domain_name: string
  tld: string
  status: string
  dns_mode: 'zyad_cloudflare' | 'custom_ns'
  nameservers: string[]
  auto_renew: boolean
  registered_at?: string | null
  expires_at?: string | null
  last_synced_at?: string | null
  created_at: string
  updated_at: string
}

export interface AuthCodeResult {
  domain: string
  auth_code: string
  expires_at?: string | null
}

export interface PlatformRegistrarOverview {
  driver: string
  dns_driver: string
  balance_idr: number
  available_balance_idr: number
  held_balance_idr: number
  min_balance_alert_idr: number
  balance_low: boolean
  balance_error?: string
  awaiting_balance_count: number
  provisioning_failed_count: number
  pending_payment_count: number
  active_registrations_count: number
  expiring_soon_count: number
}

export interface UpdateTLDConfigPayload {
  enabled?: boolean
  min_sld_length?: number
  min_years?: number
  max_years?: number
  markup_type?: 'flat' | 'percent'
  markup_value?: number
  rounding_unit?: number
  display_order?: number
}

export const domainStoreApi = {
  listTlds() {
    return apiClient.get<DomainStoreTLD[]>('/app/domain-store/tlds')
  },
  checkDomains(payload: { query?: string; names?: string[]; tlds?: string[] }) {
    return apiClient.post<DomainCheckItem[], typeof payload>('/app/domain-store/check', payload)
  },
  listRegistrantProfiles() {
    return apiClient.get<RegistrantProfile[]>('/app/domain-store/registrant-profiles')
  },
  createRegistrantProfile(payload: UpsertRegistrantProfilePayload) {
    return apiClient.post<RegistrantProfile, UpsertRegistrantProfilePayload>(
      '/app/domain-store/registrant-profiles',
      payload,
    )
  },
  listOrders(params?: { page?: number; per_page?: number }) {
    return apiClient.get<DomainOrderListResponse>('/app/domain-store/orders', { params })
  },
  createRegisterOrder(payload: CreateRegisterOrderPayload) {
    return apiClient.post<DomainOrder, CreateRegisterOrderPayload>(
      '/app/domain-store/orders',
      payload,
    )
  },
  listRegistrations() {
    return apiClient.get<DomainRegistration[]>('/app/domain-store/registrations')
  },
  createRenewOrder(
    registrationId: string,
    payload: { period_years: number; accepted_non_refundable: boolean },
  ) {
    return apiClient.post<DomainOrder, typeof payload>(
      `/app/domain-store/registrations/${registrationId}/renew`,
      payload,
    )
  },
  updateNameservers(
    registrationId: string,
    payload: { dns_mode: 'zyad_cloudflare' | 'custom_ns'; nameservers?: string[] },
  ) {
    return apiClient.patch<DomainRegistration, typeof payload>(
      `/app/domain-store/registrations/${registrationId}/nameservers`,
      payload,
    )
  },
  getAuthCode(registrationId: string) {
    return apiClient.post<AuthCodeResult>(
      `/app/domain-store/registrations/${registrationId}/auth-code`,
    )
  },
}

export const platformDomainRegistrarApi = {
  overview() {
    return apiClient.get<PlatformRegistrarOverview>('/platform/domain-registrar/overview')
  },
  listTlds() {
    return apiClient.get<DomainStoreTLD[]>('/platform/domain-registrar/tlds')
  },
  updateTld(tld: string, payload: UpdateTLDConfigPayload) {
    return apiClient.patch<DomainStoreTLD, UpdateTLDConfigPayload>(
      `/platform/domain-registrar/tlds/${encodeURIComponent(tld)}`,
      payload,
    )
  },
  syncCosts() {
    return apiClient.post<{ synced: number }>('/platform/domain-registrar/tlds/sync-costs')
  },
  listOrders(params?: { status?: string; search?: string; page?: number; per_page?: number }) {
    return apiClient.get<DomainOrderListResponse>('/platform/domain-registrar/orders', { params })
  },
  retryOrder(orderId: string) {
    return apiClient.post<DomainOrder>(`/platform/domain-registrar/orders/${orderId}/retry`)
  },
}

export function formatIDR(amount?: number | null) {
  if (amount == null) return '-'
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount)
}
