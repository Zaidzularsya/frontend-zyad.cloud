import { http } from '@/lib/http'
import type { PaginatedResponse } from '@/types/api'

import type { BillingFrequency, ChargeType, PaymentTiming } from '../utils/pricing'

export interface CatalogCategory {
  id: string
  name: string
  position: number
}

export interface CatalogFeatureDef {
  key: string
  name: string
  module: string
  value_type: 'boolean' | 'integer' | 'decimal' | 'string'
  unit?: string
  // never|monthly|yearly|custom; read-only registry metadata.
  reset_strategy?: string
  // Batas atas integer untuk produk tenant; hanya ada pada daftar fitur org non-platform.
  tenant_max?: number
}

export interface ProductFeature {
  feature_key: string
  value: unknown
  display_label?: string
  label?: string
  position: number
}

export interface CatalogProduct {
  id: string
  category_id: string | null
  category_name?: string
  sku?: string
  name: string
  description?: string
  unit: string
  base_price: string
  tax_percent: string
  currency: string
  charge_type: ChargeType
  billing_frequency: BillingFrequency | null
  payment_timing: PaymentTiming
  is_active: boolean
  // Hanya terisi untuk katalog platform; org lain selalu false/[].
  is_public?: boolean
  listing_code?: string | null
  listing_order?: number
  features?: ProductFeature[]
  // Produk tidak lagi sesuai katalog/batas fitur; dihitung backend saat dibaca.
  needs_update?: boolean
  created_at: string
  updated_at: string
}

export interface ProductPayload {
  category_id?: string
  sku?: string
  name: string
  description?: string
  unit?: string
  base_price?: string
  tax_percent?: string
  // Atribut harga selalu dikirim utuh (backend menolak sebagian).
  charge_type?: ChargeType
  billing_frequency?: BillingFrequency | null
  payment_timing?: PaymentTiming
  is_active?: boolean
  // Katalog platform saja; org lain yang mengirim ini ditolak 422.
  is_public?: boolean
  listing_code?: string
  listing_order?: number
  features?: Omit<ProductFeature, 'label'>[]
}

export interface PackageFeature {
  feature_key: string
  value: unknown
}

// Paket platform: satu isi, harga bulanan dan (opsional) tahunan. Backend menyimpannya sebagai satu produk
// per frekuensi dan mengurus SKU, kode listing, kategori, serta urutannya.
export interface CatalogPackage {
  id: string
  name: string
  description: string
  tax_percent: string
  monthly_price: string
  annual_price: string | null
  is_public: boolean
  system: '' | 'free' | 'base_tenant' | 'base_customer'
  features: PackageFeature[]
  card_texts: Record<string, string>
  // Jumlah workspace yang ikut diperbarui; hanya saat menyimpan set akses dasar.
  synced?: number
}

export type PackagePayload = Omit<CatalogPackage, 'id' | 'system' | 'synced'>

export interface CatalogPackageList {
  packages: CatalogPackage[]
  base_sets: CatalogPackage[]
}

export interface ProductListParams {
  // Hanya produk di luar halaman paket (katalog platform).
  exclude_packages?: boolean
  page: number
  per_page: number
  q?: string
  category_id?: string
  is_active?: boolean
}

export interface CategoryPayload {
  name?: string
  position?: number
}

export const catalogApi = {
  products: async (params: ProductListParams) => {
    const response = await http.get<{
      success: boolean
      data: CatalogProduct[]
      meta: PaginatedResponse<CatalogProduct>['meta']
    }>('/app/catalog/products', {
      params: {
        ...params,
        is_active: params.is_active === undefined ? undefined : String(params.is_active),
      },
    })

    return { data: response.data.data, meta: response.data.meta }
  },

  product: (id: string) =>
    http
      .get<{ success: boolean; data: CatalogProduct }>(`/app/catalog/products/${id}`)
      .then((response) => response.data.data),

  createProduct: (payload: ProductPayload) =>
    http
      .post<{ success: boolean; data: CatalogProduct }>('/app/catalog/products', payload)
      .then((response) => response.data.data),

  updateProduct: (id: string, payload: Partial<ProductPayload>) =>
    http
      .patch<{ success: boolean; data: CatalogProduct }>(`/app/catalog/products/${id}`, payload)
      .then((response) => response.data.data),

  deleteProduct: (id: string) => http.delete(`/app/catalog/products/${id}`),

  packages: () =>
    http
      .get<{ success: boolean; data: CatalogPackageList }>('/app/catalog/packages')
      .then((response) => response.data.data),

  savePackage: (id: string, payload: PackagePayload) =>
    (id
      ? http.put<{ success: boolean; data: CatalogPackage }>(`/app/catalog/packages/${id}`, payload)
      : http.post<{ success: boolean; data: CatalogPackage }>('/app/catalog/packages', payload)
    ).then((response) => response.data.data),

  deletePackage: (id: string) =>
    http
      .delete<{ success: boolean; data: { product_ids: string[] } }>(`/app/catalog/packages/${id}`)
      .then((response) => response.data.data.product_ids),

  restorePackage: (productIds: string[]) =>
    http.post('/app/catalog/packages/restore', { product_ids: productIds }),

  features: () =>
    http
      .get<{ success: boolean; data: CatalogFeatureDef[] }>('/app/catalog/features')
      .then((response) => response.data.data),

  categories: () =>
    http
      .get<{ success: boolean; data: CatalogCategory[] }>('/app/catalog/categories')
      .then((response) => response.data.data),

  createCategory: (payload: { name: string; position?: number }) =>
    http
      .post<{ success: boolean; data: CatalogCategory }>('/app/catalog/categories', payload)
      .then((response) => response.data.data),

  updateCategory: (id: string, payload: CategoryPayload) =>
    http
      .patch<{ success: boolean; data: CatalogCategory }>(`/app/catalog/categories/${id}`, payload)
      .then((response) => response.data.data),

  deleteCategory: (id: string) => http.delete(`/app/catalog/categories/${id}`),
}
