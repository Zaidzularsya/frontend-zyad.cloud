import { normalizeAmount } from '@/features/crm/leads/utils/convert-form'
import type {
  CatalogFeatureDef,
  CatalogProduct,
  ProductPayload,
} from '@/features/catalog/api/catalog.api'
import { limitError } from '@/features/catalog/utils/entitlement-rows'
import { featureInputText, parseFeatureInput } from '@/features/catalog/utils/feature-value'
import {
  normalizePricing,
  type BillingFrequency,
  type ChargeType,
  type PaymentTiming,
} from '@/features/catalog/utils/pricing'

export interface FeatureRow {
  key: string
  raw: string | boolean
  displayLabel: string
}

export const MAX_FEATURES = 60
const LISTING_CODE = /^[a-z0-9][a-z0-9-]{0,49}$/

export interface ProductForm {
  categoryId: string
  sku: string
  name: string
  description: string
  unit: string
  basePrice: string
  taxPercent: string
  chargeType: ChargeType
  frequency: BillingFrequency
  paymentTiming: PaymentTiming
  isActive: boolean
  // Publikasi (semua org; tenant di katalog publiknya sendiri) & fitur.
  isPublic: boolean
  listingCode: string
  listingOrder: string
  features: FeatureRow[]
  // Key integer yang dipilih "Berkuota" tetapi batasnya belum diisi. Tidak punya baris di
  // `features`, jadi tanpa penanda ini ia akan hilang diam-diam saat disimpan.
  incompleteQuota: string[]
}

export function emptyProductForm(): ProductForm {
  return {
    categoryId: '',
    sku: '',
    name: '',
    description: '',
    unit: 'pcs',
    basePrice: '',
    taxPercent: '0',
    chargeType: 'one_time',
    frequency: 'monthly',
    paymentTiming: 'prepaid',
    isActive: true,
    isPublic: false,
    listingCode: '',
    listingOrder: '0',
    features: [],
    incompleteQuota: [],
  }
}

export function productToForm(p: CatalogProduct, defs: CatalogFeatureDef[] = []): ProductForm {
  const byKey = new Map(defs.map((d) => [d.key, d]))
  return {
    categoryId: p.category_id ?? '',
    sku: p.sku ?? '',
    name: p.name,
    description: p.description ?? '',
    unit: p.unit,
    basePrice: p.base_price,
    taxPercent: p.tax_percent,
    chargeType: p.charge_type ?? 'one_time',
    frequency: p.billing_frequency ?? 'monthly',
    paymentTiming: p.payment_timing ?? 'prepaid',
    isActive: p.is_active,
    isPublic: p.is_public ?? false,
    listingCode: p.listing_code ?? '',
    listingOrder: String(p.listing_order ?? 0),
    incompleteQuota: [],
    // Key nonaktif tidak ada di defs: nilai asli dipertahankan apa adanya sampai pengguna menggantinya.
    features: (p.features ?? []).map((f) => {
      const def = byKey.get(f.feature_key)
      return {
        key: f.feature_key,
        raw: def
          ? featureInputText(def, f.value)
          : typeof f.value === 'boolean'
            ? f.value
            : String(f.value ?? ''),
        displayLabel: f.display_label ?? '',
      }
    }),
  }
}

const PERCENT = /^\d{1,3}(\.\d{1,2})?$/

export interface PlatformOptions {
  platform?: boolean
  // Org non-platform: blok publikasi (is_public, listing_code, listing_order) boleh dikirim;
  // kategori wajib milik org itu sendiri (backend 422 CATEGORY_NOT_FOUND).
  listing?: boolean
  // Org non-platform berizin catalog_product.manage_entitlements: hanya fitur yang dikirim.
  entitlements?: boolean
  featureDefs?: CatalogFeatureDef[]
  maxByKey?: Record<string, number>
}

export interface ProductFormError {
  // Nama isian di form; 'features' untuk bagian fitur.
  field: string
  message: string
}

export function validateProductForm(f: ProductForm, opts: PlatformOptions = {}): string | null {
  return firstProductError(f, opts)?.message ?? null
}

export function firstProductError(
  f: ProductForm,
  opts: PlatformOptions = {},
): ProductFormError | null {
  const at = (field: string, message: string): ProductFormError => ({ field, message })
  if (!f.name.trim()) return at('name', 'Nama produk wajib diisi.')
  if (normalizeAmount(f.basePrice) === null) return at('base_price', 'Harga harus berupa angka.')
  const tax = f.taxPercent.trim().replace(',', '.') || '0'
  if (!PERCENT.test(tax) || Number(tax) > 100) {
    return at('tax_percent', 'Pajak harus antara 0 dan 100.')
  }
  if (opts.platform || opts.listing) {
    const invalid = validateListing(f)
    if (invalid) return invalid
  }
  if (opts.platform || opts.entitlements) {
    const invalid = validateFeatures(
      f,
      opts.featureDefs ?? [],
      opts.platform ? undefined : opts.maxByKey,
    )
    if (invalid) return at('features', invalid)
  }
  return null
}

export function listingCodeFrom(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, 50)
    .replace(/-+$/, '')
}

function validateListing(f: ProductForm): ProductFormError | null {
  const code = f.listingCode.trim()
  if (f.isPublic && !code) {
    return { field: 'listing_code', message: 'Kode listing wajib bila tampil di halaman harga.' }
  }
  if (f.isPublic && !f.categoryId) {
    return { field: 'category', message: 'Kategori wajib bila tampil di halaman harga.' }
  }
  if (code && !LISTING_CODE.test(code)) {
    return {
      field: 'listing_code',
      message: 'Kode listing hanya huruf kecil, angka, dan tanda -, maksimal 50 karakter.',
    }
  }
  if (!/^\d{1,6}$/.test(f.listingOrder.trim() || '0')) {
    return { field: 'listing_order', message: 'Urutan harus bilangan bulat.' }
  }
  return null
}

export function validateFeatures(
  f: ProductForm,
  defs: CatalogFeatureDef[],
  maxByKey?: Record<string, number>,
): string | null {
  if (f.features.length > MAX_FEATURES) return `Maksimal ${MAX_FEATURES} fitur per produk.`
  const byKey = new Map(defs.map((d) => [d.key, d]))
  const pending = f.incompleteQuota.find((key) => !f.features.some((r) => r.key === key))
  if (pending) {
    return `${byKey.get(pending)?.name ?? pending}: batas belum diisi. Isi batas atau pilih "Tidak diatur".`
  }
  for (const row of f.features) {
    const def = byKey.get(row.key)
    if (!def) return `Fitur "${row.key || '(belum dipilih)'}" tidak aktif. Ganti atau hapus.`
    const parsed = parseFeatureInput(def, row.raw)
    if (!parsed.ok) return `${def.name}: ${parsed.error}.`
    const limit = def.value_type === 'integer' ? limitError(row.raw, maxByKey?.[row.key]) : null
    if (limit) return `${def.name}: ${limit}.`
    if (row.displayLabel.trim().length > 200) return `${def.name}: label maksimal 200 karakter.`
  }
  return null
}

export function buildProductPayload(
  f: ProductForm,
  opts: { editing?: boolean } & PlatformOptions = {},
): ProductPayload {
  const pricing = normalizePricing({
    charge_type: f.chargeType,
    billing_frequency: f.frequency,
    payment_timing: f.paymentTiming,
  })
  const clear = (v: string) => (v.trim() ? v.trim() : opts.editing ? '' : undefined)
  const payload: ProductPayload = {
    name: f.name.trim(),
    sku: clear(f.sku),
    description: f.description.trim() || undefined,
    category_id: clear(f.categoryId),
    unit: f.unit.trim() || 'pcs',
    base_price: normalizeAmount(f.basePrice) || '0',
    tax_percent: f.taxPercent.trim().replace(',', '.') || '0',
    charge_type: pricing.charge_type,
    billing_frequency: pricing.billing_frequency,
    payment_timing: pricing.payment_timing,
    is_active: f.isActive,
  }
  // Platform selalu mengirim blok listing. Org lain mengirimnya saat edit (agar bisa berhenti
  // tampil) atau saat produk baru diisi publikasinya. Fitur juga boleh dikirim org lain yang
  // berizin; tanpa izin key `features` tidak dikirim (403).
  const listingFilled = f.isPublic || f.listingCode.trim() !== ''
  if (opts.platform || (opts.listing && (opts.editing || listingFilled))) {
    payload.is_public = f.isPublic
    payload.listing_code = f.listingCode.trim()
    payload.listing_order = Number(f.listingOrder.trim() || '0')
  }
  if (opts.platform || opts.entitlements) {
    const byKey = new Map((opts.featureDefs ?? []).map((d) => [d.key, d]))
    payload.features = f.features.map((row, position) => {
      const def = byKey.get(row.key)
      const parsed = def ? parseFeatureInput(def, row.raw) : null
      return {
        feature_key: row.key,
        value: parsed?.ok ? parsed.value : row.raw,
        display_label: row.displayLabel.trim() || undefined,
        position,
      }
    })
  }
  return payload
}
