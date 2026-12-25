import { describe, expect, it } from 'vitest'

import type { CatalogPackage, PackageFeature } from '@/features/catalog/api/catalog.api'

import {
  baseValues,
  buildPackagePayload,
  cardLines,
  emptyPackage,
  effectiveLimit,
  packageIssues,
  packageToForm,
  shownLimit,
  LIMITS,
  type PackageForm,
} from './package-form'

const f = (values: Record<string, unknown>): PackageFeature[] =>
  Object.entries(values).map(([feature_key, value]) => ({ feature_key, value }))

function pkg(over: Partial<CatalogPackage> & { values?: Record<string, unknown> }): CatalogPackage {
  const { values = {}, ...rest } = over
  return {
    id: 'p',
    name: 'Bisnis',
    description: '',
    tax_percent: '12.00',
    monthly_price: '100000.00',
    annual_price: null,
    is_public: true,
    system: '',
    features: f(values),
    card_texts: {},
    ...rest,
  }
}

const base = baseValues([
  pkg({
    system: 'base_tenant',
    values: {
      'crm.enabled': true,
      'crm.max_contacts': 100,
      'landing.max_pages': 3,
      'landing.max_sections_per_page': 12,
      'users.max_users': 2,
      'storage.max_bytes': 524288000,
      'receivable.enabled': true,
      'receivable.online_payment': true,
    },
  }),
])
const form = (over: Parameters<typeof pkg>[0]): PackageForm => packageToForm(pkg(over))
const heads = (list: ReturnType<typeof packageIssues>) => list.map((i) => i.title)

describe('cardLines', () => {
  // Daftar ini sama dengan TestPackageLinesMatchThePreview di backend.
  it('matches the public price card', () => {
    const lines = cardLines(
      form({
        values: {
          'mikrotik.enabled': true,
          'mikrotik.max_routers': 5,
          'landing.pro_themes': true,
          'landing.custom_domain': false,
          'users.max_users': 10,
          'storage.max_bytes': 5368709120,
          'crm.max_leads': 2500,
        },
        card_texts: { 'crm.max_leads': 'Lead sampai 2.500' },
      }),
      base,
    )
    expect(lines.map((l) => l.text)).toEqual([
      'MikroTik dan isolir otomatis',
      'Tema Pro Non-Editor',
      'Hingga 5 router MikroTik',
      'Hingga 10 user',
      'Hingga 100 kontak',
      'Lead sampai 2.500',
      '3 halaman landing page',
      'Invoice per bulan tanpa batas',
      'Storage 5 GB',
      'Perusahaan tanpa batas',
      'Deal tanpa batas',
      'Pipeline penjualan tanpa batas',
      'Penawaran per bulan tanpa batas',
      'Sales order per bulan tanpa batas',
      '12 section per halaman',
      'Subdomain tanpa batas',
      '10 area layanan',
    ])
  })

  it('omits mikrotik router limit when mikrotik is disabled', () => {
    const lines = cardLines(form({ values: { 'users.max_users': 2 } }), base)
    expect(lines.some((l) => l.key === 'mikrotik.max_routers')).toBe(false)
  })

  it('counts one subdomain when the package resells pages', () => {
    const lines = cardLines(form({ values: { 'landing.page_activation': true } }), base)
    expect(lines[0]!.text).toBe('Jual landing page ke klien')
    expect(lines.find((l) => l.key === 'domain.max_domains')!.text).toBe('1 subdomain')
  })
})

describe('packageToForm and buildPackagePayload', () => {
  it('keeps features the form does not show, unless they were retired', () => {
    const payload = buildPackagePayload(
      form({
        values: {
          'crm.enabled': true,
          'membership.enabled': true,
          'whatsapp.max_sessions': 2,
          'users.max_users': 5,
        },
      }),
      new Set(['crm.enabled', 'whatsapp.max_sessions', 'users.max_users']),
    )
    expect(payload.features).toEqual(
      f({ 'crm.enabled': true, 'whatsapp.max_sessions': 2, 'users.max_users': 5 }),
    )
  })

  it('stores storage in bytes and leaves empty limits out', () => {
    const edited = form({ values: { 'storage.max_bytes': 1073741824 } })
    expect(edited.limits['storage.max_bytes']).toBe(1024)
    edited.limits['storage.max_bytes'] = 750
    edited.limits['users.max_users'] = 4
    expect(buildPackagePayload(edited).features).toEqual(
      f({ 'users.max_users': 4, 'storage.max_bytes': 786432000 }),
    )
  })

  it('drops the custom domain quota together with the custom domain', () => {
    const edited = form({
      values: { 'landing.custom_domain': true, 'domain.max_custom_domains': 5 },
    })
    expect(buildPackagePayload(edited).features).toHaveLength(2)
    delete edited.extras['landing.custom_domain']
    expect(buildPackagePayload(edited).features).toEqual([])
  })

  it('sends a yearly price only while it is sold yearly', () => {
    const edited = form({ annual_price: '900000.00' })
    expect(buildPackagePayload(edited)).toMatchObject({
      monthly_price: '100000',
      annual_price: '900000',
      tax_percent: '12',
    })
    edited.sellAnnual = false
    expect(buildPackagePayload(edited).annual_price).toBeNull()
  })

  it('copies the contents of another package but not its name, price or card texts', () => {
    const copy = emptyPackage(
      pkg({
        values: { 'users.max_users': 7, 'mikrotik.enabled': true, 'crm.enabled': true },
        card_texts: { 'users.max_users': 'Tim' },
      }),
    )
    expect(copy).toMatchObject({ id: '', name: '', monthly: null, isPublic: false, texts: {} })
    expect(buildPackagePayload(copy).features).toHaveLength(3)
  })
})

describe('packageIssues', () => {
  const small = pkg({
    id: 's',
    name: 'Kecil',
    monthly_price: '50000.00',
    values: { 'users.max_users': 100, 'mikrotik.enabled': true },
  })

  it('blocks publishing without a name and a price', () => {
    const list = packageIssues(emptyPackage(), [], base)
    expect(list.filter((i) => i.blocking).map((i) => i.field)).toEqual(['name', 'price'])
  })

  it('blocks a zero limit and an empty yearly price, and flags a yearly price that saves nothing', () => {
    const edited = form({ values: { 'users.max_users': 0 } })
    edited.sellAnnual = true
    expect(
      packageIssues(edited, [], base)
        .filter((i) => i.blocking)
        .map((i) => i.field),
    ).toEqual(['annual', 'users.max_users'])
    edited.annual = 1_200_000
    expect(heads(packageIssues(edited, [], base))).toContain('Harga tahunan tidak lebih murah')
  })

  it('groups what a cheaper package gives more of, and can level it', () => {
    const edited = form({})
    const [issue] = packageIssues(edited, [small], base)
    expect(issue!.title).toBe('Lebih sedikit dari Kecil, padahal lebih mahal')
    expect(issue!.message).toBe(
      'User: 2, di Kecil 100. MikroTik dan isolir otomatis: tidak ada, di Kecil ada.',
    )
    issue!.fix!.apply(edited)
    expect(effectiveLimit(edited, 'users.max_users', base)).toBe(100)
    expect(heads(packageIssues(edited, [small], base))).toEqual([])
  })

  it('does not warn that MikroTik or custom domain are not ready to sell', () => {
    expect(heads(packageIssues(form({ values: { 'mikrotik.enabled': true } }), [], base))).toEqual(
      [],
    )
    expect(
      heads(packageIssues(form({ values: { 'landing.custom_domain': true } }), [], base)),
    ).toEqual([])
  })

  it('ignores drafts and pricier packages in the comparison', () => {
    expect(
      packageIssues(
        form({}),
        [
          { ...small, is_public: false },
          { ...small, monthly_price: '200000.00' },
        ],
        base,
      ),
    ).toEqual([])
  })

  it('blocks MikroTik when billing is switched off in the package', () => {
    const list = packageIssues(
      form({ values: { 'mikrotik.enabled': true, 'receivable.enabled': false } }),
      [],
      base,
    )
    expect(list.find((i) => i.blocking)!.title).toBe('MikroTik butuh modul tagihan')
  })

  it('requires the numbers of a base access set, without a price', () => {
    const list = packageIssues(
      form({
        system: 'base_tenant',
        monthly_price: '0',
        values: { 'users.max_users': 2, 'crm.enabled': true, 'landing.enabled': true },
      }),
      [],
      base,
    )
    expect(list.map((i) => i.field)).toEqual([
      'crm.max_contacts',
      'landing.max_pages',
      'storage.max_bytes',
      'landing.max_sections_per_page',
    ])
  })
})

it('shows limits the way people read them', () => {
  const storage = LIMITS.find((l) => l.key === 'storage.max_bytes')!
  const leads = LIMITS.find((l) => l.key === 'crm.max_leads')!
  expect(shownLimit(storage, 2048)).toBe('2 GB')
  expect(shownLimit(storage, 1500)).toBe('1.500 MB')
  expect(shownLimit(leads, Infinity)).toBe('Tanpa batas')
})
