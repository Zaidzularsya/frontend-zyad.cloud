import { formatRupiah } from '@/features/catalog/utils/rupiah'
import type {
  CatalogPackage,
  PackageFeature,
  PackagePayload,
} from '@/features/catalog/api/catalog.api'

export interface LimitDef {
  key: string
  name: string
  // Enam batas utama tampil lebih dulu; sisanya di bawah tautan.
  main?: boolean
  // Disimpan dalam byte, diisi dalam MB atau GB.
  size?: boolean
  // Nilai yang dipakai aplikasi bila tidak ada baris sama sekali.
  fallback?: number
  // Wajib ada di set akses dasar: tanpa baris berarti tidak bisa dipakai, bukan tanpa batas.
  required?: boolean
  // Bila diisi, batas ini hanya relevan saat fitur extra/modul tersebut aktif di paket.
  requiresExtra?: string
  text: (value: string) => string
}

export interface ExtraDef {
  key: string
  name: string
  description: string
  text: string
  warning?: string
}

const MB = 1024 * 1024
const PAGE_ACTIVATION = 'landing.page_activation'
const PRO_THEMES = 'landing.pro_themes'
const MIKROTIK = 'mikrotik.enabled'
const MIKROTIK_ROUTERS = 'mikrotik.max_routers'
const CUSTOM_DOMAIN = 'landing.custom_domain'
const CUSTOM_DOMAIN_QUOTA = 'domain.max_custom_domains'

// Urutan dan teksnya sama dengan packageLimits di backend (catalog/domain/package_lines.go).
export const LIMITS: LimitDef[] = [
  {
    key: MIKROTIK_ROUTERS,
    name: 'Router MikroTik',
    main: true,
    requiresExtra: MIKROTIK,
    text: (v) => `Hingga ${v} router MikroTik`,
  },
  {
    key: 'users.max_users',
    name: 'User',
    main: true,
    required: true,
    text: (v) => `Hingga ${v} user`,
  },
  {
    key: 'crm.max_contacts',
    name: 'Kontak',
    main: true,
    required: true,
    text: (v) => `Hingga ${v} kontak`,
  },
  { key: 'crm.max_leads', name: 'Lead', main: true, text: (v) => `Hingga ${v} lead` },
  {
    key: 'landing.max_pages',
    name: 'Halaman landing page',
    main: true,
    required: true,
    text: (v) => `${v} halaman landing page`,
  },
  {
    key: 'receivable.max_invoices_per_month',
    name: 'Invoice per bulan',
    main: true,
    text: (v) => `${v} invoice per bulan`,
  },
  {
    key: 'storage.max_bytes',
    name: 'Storage',
    main: true,
    size: true,
    required: true,
    text: (v) => `Storage ${v}`,
  },
  { key: 'crm.max_companies', name: 'Perusahaan', text: (v) => `Hingga ${v} perusahaan` },
  { key: 'crm.max_deals', name: 'Deal', text: (v) => `Hingga ${v} deal` },
  { key: 'crm.max_pipelines', name: 'Pipeline penjualan', text: (v) => `${v} pipeline penjualan` },
  {
    key: 'crm.max_quotations_per_month',
    name: 'Penawaran per bulan',
    text: (v) => `${v} penawaran per bulan`,
  },
  {
    key: 'crm.max_sales_orders_per_month',
    name: 'Sales order per bulan',
    text: (v) => `${v} sales order per bulan`,
  },
  {
    key: 'landing.max_sections_per_page',
    name: 'Section per halaman',
    required: true,
    text: (v) => `${v} section per halaman`,
  },
  { key: 'domain.max_domains', name: 'Subdomain', text: (v) => `${v} subdomain` },
  {
    key: 'social.max_service_areas',
    name: 'Area layanan',
    fallback: 10,
    text: (v) => `${v} area layanan`,
  },
]

export const EXTRAS: ExtraDef[] = [
  {
    key: MIKROTIK,
    name: 'MikroTik dan isolir otomatis',
    description: 'Kelola router dan isolir pelanggan PPPoE yang menunggak.',
    text: 'MikroTik dan isolir otomatis',
  },
  {
    key: PRO_THEMES,
    name: 'Tema Pro Non-Editor',
    description: 'Akses tema siap pakai khusus ISP tanpa drag-and-drop.',
    text: 'Tema Pro Non-Editor',
  },
  {
    key: CUSTOM_DOMAIN,
    name: 'Domain sendiri',
    description: 'Tenant memakai domain miliknya untuk landing page.',
    text: 'Pakai domain sendiri',
  },
  {
    key: PAGE_ACTIVATION,
    name: 'Jual halaman ke klien',
    description: 'Tenant menagih kliennya untuk mengaktifkan landing page.',
    text: 'Jual landing page ke klien',
  },
]

const limitKeys = new Set(LIMITS.map((l) => l.key))
const extraKeys = new Set(EXTRAS.map((e) => e.key))

export interface PackageForm {
  id: string
  system: CatalogPackage['system']
  isPublic: boolean
  name: string
  description: string
  tax: number
  monthly: number | null
  sellAnnual: boolean
  annual: number | null
  // Storage dalam MB; batas lain apa adanya. Tanpa key = ikut akses dasar.
  limits: Record<string, number>
  extras: Record<string, boolean>
  texts: Record<string, string>
  // Fitur yang tidak punya isian di form; dikirim kembali apa adanya.
  rest: PackageFeature[]
}

// Nilai akses dasar per key: angka batas (storage dalam MB) dan modul yang menyala.
export interface BaseValues {
  limits: Record<string, number>
  modules: Record<string, boolean>
}

export function isBaseSet(system: string): boolean {
  return system === 'base_tenant' || system === 'base_customer'
}

function readContents(features: PackageFeature[], keepExtras: boolean) {
  const limits: Record<string, number> = {}
  const extras: Record<string, boolean> = {}
  const rest: PackageFeature[] = []
  for (const feature of features) {
    const def = LIMITS.find((l) => l.key === feature.feature_key)
    if (def && typeof feature.value === 'number') {
      limits[def.key] = def.size ? Math.floor(feature.value / MB) : feature.value
    } else if (keepExtras && extraKeys.has(feature.feature_key)) {
      if (feature.value === true) extras[feature.feature_key] = true
    } else if (!limitKeys.has(feature.feature_key)) {
      rest.push({ feature_key: feature.feature_key, value: feature.value })
    }
  }
  return { limits, extras, rest }
}

const DEFAULT_BASE: BaseValues = {
  limits: {
    'users.max_users': 2,
    'crm.max_contacts': 100,
    'landing.max_pages': 3,
    'storage.max_bytes': 500,
    'landing.max_sections_per_page': 12,
  },
  modules: { 'receivable.enabled': true, 'receivable.online_payment': true },
}

// Akses dasar tenant; angka bawaan dipakai bila set dasarnya belum dibuat di database.
export function baseValues(baseSets: CatalogPackage[]): BaseValues {
  const set = baseSets.find((p) => p.system === 'base_tenant')
  if (!set) return DEFAULT_BASE
  const modules: Record<string, boolean> = {}
  for (const f of set.features) if (typeof f.value === 'boolean') modules[f.feature_key] = f.value
  return { limits: readContents(set.features, false).limits, modules }
}

export function packageToForm(p: CatalogPackage): PackageForm {
  return {
    id: p.id,
    system: p.system,
    isPublic: p.is_public,
    name: p.name,
    description: p.description,
    tax: Number(p.tax_percent) || 0,
    monthly: Number(p.monthly_price) || null,
    sellAnnual: p.annual_price !== null,
    annual: p.annual_price === null ? null : Number(p.annual_price) || null,
    texts: { ...p.card_texts },
    ...readContents(p.features, !isBaseSet(p.system)),
  }
}

export function emptyPackage(from?: CatalogPackage): PackageForm {
  return {
    id: '',
    system: '',
    isPublic: false,
    name: '',
    description: '',
    tax: 12,
    monthly: null,
    sellAnnual: false,
    annual: null,
    texts: {},
    ...readContents(from?.features ?? [], true),
  }
}

export function effectiveLimit(form: PackageForm, key: string, base: BaseValues): number {
  const own = form.limits[key]
  if (own !== undefined) return own
  const inherited = isBaseSet(form.system) ? undefined : base.limits[key]
  if (inherited !== undefined) return inherited
  // Paket yang menjual halaman ke klien mendapat tepat satu subdomain bila tidak diatur.
  if (key === 'domain.max_domains' && form.extras[PAGE_ACTIVATION]) return 1
  return LIMITS.find((l) => l.key === key)?.fallback ?? Infinity
}

const LIMIT_MODULES: Record<string, string> = {
  crm: 'crm.enabled',
  landing: 'landing.enabled',
  receivable: 'receivable.enabled',
  domain: 'domain.enabled',
}

// Set akses dasar tanpa suatu modul tidak memakai batas modul itu, jadi isiannya tidak ditawarkan.
export function editableLimits(form: PackageForm): LimitDef[] {
  if (isBaseSet(form.system)) {
    return LIMITS.filter((l) => {
      if (l.requiresExtra) return false
      const module = LIMIT_MODULES[l.key.split('.')[0]!]
      return !module || form.rest.some((f) => f.feature_key === module && f.value === true)
    })
  }
  return LIMITS.filter((l) => !l.requiresExtra || form.extras[l.requiresExtra])
}

export function shownLimit(def: LimitDef, value: number): string {
  if (value === Infinity) return 'Tanpa batas'
  if (!def.size) return value.toLocaleString('id-ID')
  return value >= 1024 && value % 1024 === 0
    ? `${(value / 1024).toLocaleString('id-ID')} GB`
    : `${value.toLocaleString('id-ID')} MB`
}

export interface CardLine {
  key: string
  text: string
  // Teks bawaan, dipakai saat teks kartu dikosongkan.
  original: string
  extra: boolean
}

export function cardLines(form: PackageForm, base: BaseValues): CardLine[] {
  const line = (key: string, original: string, extra: boolean): CardLine => ({
    key,
    original,
    extra,
    text: form.texts[key]?.trim() || original,
  })
  return [
    ...EXTRAS.filter((e) => form.extras[e.key]).map((e) => line(e.key, e.text, true)),
    ...LIMITS.filter(
      (l) => !l.requiresExtra || form.extras[l.requiresExtra] || base.modules[l.requiresExtra],
    ).map((l) => {
      const value = effectiveLimit(form, l.key, base)
      return line(
        l.key,
        value === Infinity ? `${l.name} tanpa batas` : l.text(shownLimit(l, value)),
        false,
      )
    }),
  ]
}

export function withTax(price: number, tax: number): number {
  return price * (1 + tax / 100)
}

export interface PackageIssue {
  field: string
  title: string
  message: string
  // Menghalangi penerbitan; yang lain hanya peringatan.
  blocking: boolean
  fix?: { label: string; apply: (form: PackageForm) => void }
}

function moduleOn(form: PackageForm, key: string, base: BaseValues): boolean {
  const own = form.rest.find((f) => f.feature_key === key)
  return own ? own.value === true : base.modules[key] === true
}

export function packageIssues(
  form: PackageForm,
  others: CatalogPackage[],
  base: BaseValues,
): PackageIssue[] {
  const issues: PackageIssue[] = []
  const block = (field: string, title: string, message: string) =>
    issues.push({ field, title, message, blocking: true })
  const warn = (field: string, title: string, message: string, fix?: PackageIssue['fix']) =>
    issues.push({ field, title, message, blocking: false, fix })

  if (!form.name.trim()) block('name', 'Nama belum diisi', 'Isi nama paket.')
  if (!form.system && !form.monthly) {
    block('price', 'Harga belum diisi', 'Isi harga per bulan, lebih dari Rp 0.')
  }
  if (form.sellAnnual && !form.annual) {
    block(
      'annual',
      'Harga tahunan belum diisi',
      'Isi harga per tahun, atau matikan penjualan tahunan.',
    )
  }
  for (const l of editableLimits(form)) {
    if (form.limits[l.key] === 0) block(l.key, `${l.name} diisi 0`, 'Isi minimal 1.')
    else if (isBaseSet(form.system) && l.required && form.limits[l.key] === undefined) {
      block(l.key, `${l.name} belum diisi`, 'Akses dasar harus punya angka untuk batas ini.')
    }
  }
  if (isBaseSet(form.system)) return issues

  if (form.extras[MIKROTIK]) {
    if (!moduleOn(form, 'receivable.enabled', base)) {
      block(
        MIKROTIK,
        'MikroTik butuh modul tagihan',
        'Isolir otomatis membaca invoice yang menunggak. Modul tagihan sedang dimatikan di paket ini.',
      )
    } else if (!moduleOn(form, 'receivable.online_payment', base)) {
      warn(
        MIKROTIK,
        'MikroTik tanpa pembayaran online',
        'Pelanggan yang diisolir tidak bisa langsung membayar sendiri.',
      )
    }
  }
  if (form.sellAnnual && form.annual && form.monthly && form.annual >= form.monthly * 12) {
    warn(
      'annual',
      'Harga tahunan tidak lebih murah',
      `Dua belas kali harga bulanan adalah ${formatRupiah(form.monthly * 12)}.`,
    )
  }
  issues.push(...comparisonIssues(form, others, base))
  for (const e of EXTRAS) {
    if (form.extras[e.key] && e.warning) warn(e.key, `${e.name} belum siap dijual`, e.warning)
  }
  return issues
}

interface Gap {
  field: string
  text: string
  apply: (form: PackageForm) => void
}

// Paket yang lebih mahal tidak boleh memberi lebih sedikit. Tiap batas dibandingkan dengan paket lebih murah
// yang paling longgar, lalu dikelompokkan per paket supaya satu masalah tidak muncul belasan kali.
function comparisonIssues(
  form: PackageForm,
  others: CatalogPackage[],
  base: BaseValues,
): PackageIssue[] {
  const cheaper = others
    .filter(
      (p) =>
        p.id !== form.id &&
        p.is_public &&
        !isBaseSet(p.system) &&
        Number(p.monthly_price) < (form.monthly ?? 0),
    )
    .map((p) => ({ name: p.name, id: p.id, form: packageToForm(p), gaps: [] as Gap[] }))
  for (const l of LIMITS) {
    if (l.requiresExtra && !form.extras[l.requiresExtra]) continue
    const own = effectiveLimit(form, l.key, base)
    if (own === 0) continue
    let best = own
    let from: (typeof cheaper)[number] | undefined
    for (const other of cheaper) {
      if (l.requiresExtra && !other.form.extras[l.requiresExtra]) continue
      const value = effectiveLimit(other.form, l.key, base)
      if (value > best) [best, from] = [value, other]
    }
    if (!from) continue
    const target = best
    from.gaps.push({
      field: l.key,
      text: `${l.name}: ${shownLimit(l, own)}, di ${from.name} ${target === Infinity ? 'tanpa batas' : shownLimit(l, target)}`,
      apply: (f) => {
        if (target === Infinity) delete f.limits[l.key]
        else f.limits[l.key] = target
        delete f.texts[l.key]
      },
    })
  }
  for (const e of EXTRAS) {
    const from = form.extras[e.key] ? undefined : cheaper.find((p) => p.form.extras[e.key])
    from?.gaps.push({
      field: e.key,
      text: `${e.name}: tidak ada, di ${from.name} ada`,
      apply: (f) => {
        f.extras[e.key] = true
      },
    })
  }
  return cheaper
    .filter((p) => p.gaps.length > 0)
    .map(({ name, gaps }) => ({
      field: gaps[0]!.field,
      title: `Lebih sedikit dari ${name}, padahal lebih mahal`,
      message:
        gaps
          .slice(0, 3)
          .map((g) => g.text)
          .join('. ') + (gaps.length > 3 ? `. Dan ${gaps.length - 3} hal lain.` : '.'),
      blocking: false,
      fix: { label: `Samakan dengan ${name}`, apply: (f) => gaps.forEach((g) => g.apply(f)) },
    }))
}

// activeKeys: fitur yang masih aktif di registry. Fitur yang sudah dipensiunkan ditolak backend, jadi dilepas.
export function buildPackagePayload(form: PackageForm, activeKeys?: Set<string>): PackagePayload {
  const customDomain = isBaseSet(form.system) || form.extras[CUSTOM_DOMAIN]
  const texts: Record<string, string> = {}
  for (const [key, text] of Object.entries(form.texts)) if (text.trim()) texts[key] = text.trim()
  return {
    name: form.name.trim(),
    description: form.description.trim(),
    tax_percent: String(form.tax),
    monthly_price: String(form.monthly ?? 0),
    annual_price: form.sellAnnual ? String(form.annual ?? 0) : null,
    is_public: form.isPublic,
    features: [
      ...form.rest.filter(
        (f) =>
          (!activeKeys || activeKeys.has(f.feature_key)) &&
          (customDomain || f.feature_key !== CUSTOM_DOMAIN_QUOTA),
      ),
      ...EXTRAS.filter((e) => form.extras[e.key]).map((e) => ({ feature_key: e.key, value: true })),
      ...LIMITS.filter(
        (l) =>
          form.limits[l.key] !== undefined && (!l.requiresExtra || form.extras[l.requiresExtra]),
      ).map((l) => ({
        feature_key: l.key,
        value: l.size ? form.limits[l.key]! * MB : form.limits[l.key]!,
      })),
    ],
    card_texts: texts,
  }
}
