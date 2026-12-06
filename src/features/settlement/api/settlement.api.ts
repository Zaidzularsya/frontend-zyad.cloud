import { http } from '@/lib/http'
import type { ApiEnvelope, PaginatedResponse } from '@/types/api'

import type { EntryKind, EntryPayload } from '@/features/settlement/utils/settlement'

// Semua nominal adalah string desimal IDR (2 desimal).
export interface SettlementBalance {
  paid_in: string
  settled: string
  adjusted: string
  balance: string
}

// Aditif dari backend (GET /app/settlement/balance): ringkasan aktivitas org pemanggil.
export interface OwnBalance extends SettlementBalance {
  payment_count?: number
  settlement_count?: number
  last_settlement?: { amount: string; occurred_at: string } | null
}

// Filter riwayat transaksi. from/to: tanggal bisnis WIB (YYYY-MM-DD), keduanya inklusif.
export interface EntryFilterParams {
  kind?: EntryKind
  from?: string
  to?: string
  search?: string
}

export interface OrgBalance extends SettlementBalance {
  organization_id: string
  organization_name: string
  // Aditif dari backend: rekening terverifikasi (null bila belum ada) dan penanda pengajuan menunggu.
  payout_account?: PayoutAccount | null
  has_pending_payout_account?: boolean
}

export interface SettlementEntry {
  id: string
  organization_id: string
  kind: EntryKind
  amount: string
  invoice_id?: string
  provider_reference?: string
  note: string
  occurred_at: string
  created_at: string
  // Aditif dari backend: rekening tujuan (nomor dimask) untuk setoran yang dicatat dengan rekening.
  payout_account?: SettlementPayoutRef | null
}

export interface SettlementPayoutRef {
  bank_name: string
  account_number_masked: string
}

export type PayoutAccountStatus = 'pending' | 'verified' | 'rejected' | 'cancelled' | 'superseded'

export interface PayoutAccount {
  id: string
  organization_id: string
  bank_code: string
  bank_name: string
  account_number: string
  account_holder_name: string
  status: PayoutAccountStatus
  submitted_at: string
  reviewed_at: string | null
  review_note: string
}

export interface PendingPayoutAccount extends PayoutAccount {
  organization_name: string
}

export interface PayoutOverview {
  verified: PayoutAccount | null
  pending: PayoutAccount | null
  history: PayoutAccount[]
}

export interface Bank {
  code: string
  name: string
}

export interface PayoutAccountPayload {
  bank_code: string
  account_number: string
  account_holder_name: string
}

export interface AssignPayoutAccountPayload extends PayoutAccountPayload {
  note: string
}

export interface PageParams {
  page: number
  per_page: number
  search?: string
}

async function paged<T>(promise: Promise<{ data: ApiEnvelope<T[]> }>) {
  const response = await promise
  return {
    data: response.data.data,
    meta: response.data.meta as PaginatedResponse<T>['meta'],
  }
}

async function unwrap<T>(promise: Promise<{ data: ApiEnvelope<T> }>) {
  return (await promise).data.data
}

export const settlementApi = {
  // Rekening pencairan: owner (/app) dan super admin (/platform).
  getPayoutAccounts: () => unwrap<PayoutOverview>(http.get('/app/settlement/payout-accounts')),
  submitPayoutAccount: (payload: PayoutAccountPayload) =>
    unwrap<PayoutAccount>(http.post('/app/settlement/payout-accounts', payload)),
  cancelPayoutAccount: (id: string) =>
    unwrap<PayoutAccount>(http.post(`/app/settlement/payout-accounts/${id}/cancel`)),
  listBanks: () => unwrap<Bank[]>(http.get('/app/settlement/banks')),
  listPlatformBanks: () => unwrap<Bank[]>(http.get('/platform/settlements/banks')),
  listPendingPayoutAccounts: (params: { page: number; per_page: number }) =>
    paged<PendingPayoutAccount>(
      http.get('/platform/settlements/payout-accounts', {
        params: { status: 'pending', ...params },
      }),
    ),
  verifyPayoutAccount: (id: string, note?: string) =>
    unwrap<PayoutAccount>(
      http.post(`/platform/settlements/payout-accounts/${id}/verify`, { note: note ?? '' }),
    ),
  rejectPayoutAccount: (id: string, note: string) =>
    unwrap<PayoutAccount>(
      http.post(`/platform/settlements/payout-accounts/${id}/reject`, { note }),
    ),
  // BE mengembalikan array semua rekening organisasi (bukan PayoutOverview).
  getOrgPayoutAccounts: (orgId: string) =>
    unwrap<PayoutAccount[]>(http.get(`/platform/settlements/${orgId}/payout-accounts`)),
  assignPayoutAccount: (orgId: string, payload: AssignPayoutAccountPayload) =>
    unwrap<PayoutAccount>(http.post(`/platform/settlements/${orgId}/payout-accounts`, payload)),
  platform: {
    list: (params: PageParams) => paged<OrgBalance>(http.get('/platform/settlements', { params })),
    entries: (orgId: string, params: PageParams) =>
      paged<SettlementEntry>(http.get(`/platform/settlements/${orgId}/entries`, { params })),
    record: async (orgId: string, payload: EntryPayload) => {
      const response = await http.post<ApiEnvelope<SettlementEntry>>(
        `/platform/settlements/${orgId}/entries`,
        payload,
      )
      return response.data.data
    },
  },
  own: {
    balance: async () => {
      const response = await http.get<ApiEnvelope<OwnBalance>>('/app/settlement/balance')
      return response.data.data
    },
    entries: (params: PageParams & EntryFilterParams) =>
      paged<SettlementEntry>(http.get('/app/settlement/entries', { params })),
    // CSV dengan filter yang sama, tanpa paginasi (dibatasi backend).
    exportEntries: (params: EntryFilterParams) =>
      http
        .get<Blob>('/app/settlement/entries/export', { params, responseType: 'blob' })
        .then((r) => r.data),
  },
}
