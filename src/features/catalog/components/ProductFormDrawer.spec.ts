import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia, setActivePinia } from 'pinia'

const { features, createProduct, can } = vi.hoisted(() => ({
  features: vi.fn(),
  createProduct: vi.fn(),
  can: vi.fn(),
}))

vi.mock('@/features/catalog/api/catalog.api', () => ({
  catalogApi: {
    features,
    createProduct,
    updateProduct: createProduct,
  },
}))
vi.mock('@/stores/auth.store', () => ({ useAuthStore: () => ({ can }) }))

import ProductFormDrawer from './ProductFormDrawer.vue'

const tenantFeatures = [
  { key: 'lead', name: 'Lead', module: 'crm', value_type: 'integer', tenant_max: 10 },
  { key: 'crm', name: 'CRM', module: 'crm', value_type: 'boolean' },
  { key: 'fee', name: 'Fee', module: 'core', value_type: 'decimal' },
]

const storedProduct = {
  id: 'p1',
  category_id: null,
  name: 'Paket A',
  unit: 'pcs',
  base_price: '1000.00',
  tax_percent: '0.00',
  currency: 'IDR',
  charge_type: 'one_time',
  billing_frequency: null,
  payment_timing: 'prepaid',
  is_active: true,
  created_at: '',
  updated_at: '',
  features: [{ feature_key: 'lead', value: 5, position: 0 }],
}

function mountDrawer(
  mode: 'platform' | 'workspace',
  product: unknown = null,
  categories: { id: string; name: string }[] = [],
) {
  setActivePinia(createPinia())
  const w = mount(ProductFormDrawer, {
    props: { open: false, product: product as never, categories: categories as never, mode },
    global: {
      plugins: [
        [
          VueQueryPlugin,
          { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) },
        ],
      ],
    },
    attachTo: document.body,
  })
  void w.setProps({ open: true })
  return w
}

const body = () => document.body

async function fillAndSubmit(name = 'Paket A') {
  const nameInput = body().querySelector('input[name="name"]') as HTMLInputElement
  nameInput.value = name
  nameInput.dispatchEvent(new Event('input'))
  await flushPromises()
  body()
    .querySelector('form')!
    .dispatchEvent(new Event('submit', { cancelable: true }))
  await flushPromises()
}

describe('ProductFormDrawer entitlement section', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
    features.mockReset().mockResolvedValue(tenantFeatures)
    createProduct.mockReset().mockResolvedValue({ id: 'p1' })
    can.mockReset()
  })

  async function pickKind(kind: 'admin' | 'features') {
    const radio = body().querySelector(`input[name="kind"][value="${kind}"]`) as HTMLInputElement
    radio.checked = true
    radio.dispatchEvent(new Event('change'))
    await flushPromises()
  }
  const limit = () => body().querySelector('#feature-lead') as HTMLInputElement
  const kind = () =>
    (body().querySelector('input[name="kind"]:checked') as HTMLInputElement | null)?.value
  const press = async (label: string) => {
    ;[...body().querySelectorAll('button')].find((b) => b.textContent!.trim() === label)!.click()
    await flushPromises()
  }

  it('asks an allowed tenant what the product is, administrative first', async () => {
    can.mockReturnValue(true)
    const w = mountDrawer('workspace')
    await flushPromises()
    expect(kind()).toBe('admin')
    expect(body().textContent).toContain('Pelanggan mendapat akses dasar.')
    expect(limit()).toBeNull()
    await fillAndSubmit()
    expect(createProduct.mock.calls[0]!.at(-1)).toHaveProperty('features', [])
    w.unmount()
  })

  it('offers only boolean and integer features and sends what was filled', async () => {
    can.mockReturnValue(true)
    const w = mountDrawer('workspace')
    await flushPromises()
    await pickKind('features')
    expect(body().querySelector('#feature-crm')).not.toBeNull()
    expect(body().querySelector('#feature-fee')).toBeNull()
    limit().value = '5'
    limit().dispatchEvent(new Event('input'))
    await fillAndSubmit()
    expect(createProduct.mock.calls[0]!.at(-1).features).toMatchObject([
      { feature_key: 'lead', value: 5 },
    ])
    w.unmount()
  })

  it('drops the features when an existing product becomes administrative', async () => {
    can.mockReturnValue(true)
    const w = mountDrawer('workspace', storedProduct)
    await flushPromises()
    expect(kind()).toBe('features')
    await pickKind('admin')
    await fillAndSubmit()
    expect(createProduct.mock.calls[0]!.at(-1)).toHaveProperty('features', [])
    w.unmount()
  })

  it('refuses a product with features that has none, and a limit above the maximum', async () => {
    can.mockReturnValue(true)
    const w = mountDrawer('workspace')
    await flushPromises()
    await pickKind('features')
    await fillAndSubmit()
    expect(body().querySelector('[role="alert"]')!.textContent).toContain(
      'Pilih minimal satu fitur',
    )
    limit().value = '11'
    limit().dispatchEvent(new Event('input'))
    await fillAndSubmit()
    expect(createProduct).not.toHaveBeenCalled()
    expect(body().textContent).toContain('Maksimum 10')
    w.unmount()
  })

  it('names the wrong field next to it and focuses it', async () => {
    can.mockReturnValue(false)
    const w = mountDrawer('workspace')
    await flushPromises()
    const price = body().querySelector('input[name="base_price"]') as HTMLInputElement
    price.value = 'abc'
    price.dispatchEvent(new Event('input'))
    await fillAndSubmit()
    expect(price.getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(price)
    expect(price.closest('label')!.textContent).toContain('Harga harus berupa angka.')
    w.unmount()
  })

  it('asks before closing a changed form', async () => {
    can.mockReturnValue(false)
    const w = mountDrawer('workspace')
    await flushPromises()
    await press('Batal')
    expect(w.emitted('close')).toHaveLength(1)

    const name = body().querySelector('input[name="name"]') as HTMLInputElement
    name.value = 'Internet'
    name.dispatchEvent(new Event('input'))
    await flushPromises()
    await press('Batal')
    expect(w.emitted('close')).toHaveLength(1)
    await press('Buang perubahan')
    expect(w.emitted('close')).toHaveLength(2)
    w.unmount()
  })

  it('tenant without permission is not asked for a kind and sends no features key', async () => {
    can.mockReturnValue(false)
    const w = mountDrawer('workspace')
    await flushPromises()
    expect(body().querySelector('input[name="kind"]')).toBeNull()
    expect(features).not.toHaveBeenCalled()
    await fillAndSubmit()
    expect(createProduct).toHaveBeenCalledTimes(1)
    const payload = createProduct.mock.calls[0]!.at(-1)
    expect(payload).not.toHaveProperty('features')
    w.unmount()
  })

  it('platform mode still shows the entitlement table and sends features', async () => {
    can.mockReturnValue(false)
    const w = mountDrawer('platform')
    await flushPromises()
    expect(body().querySelector('input[name="kind"]')).toBeNull()
    expect(body().querySelector('[data-testid="entitlement-row"]')).not.toBeNull()
    await fillAndSubmit()
    expect(createProduct).toHaveBeenCalledTimes(1)
    expect(createProduct.mock.calls[0]!.at(-1)).toHaveProperty('features', [])
    w.unmount()
  })

  it('tenant without permission editing a product with features sends no features and skips the endpoint', async () => {
    can.mockReturnValue(false)
    const w = mountDrawer('workspace', storedProduct)
    await flushPromises()
    await fillAndSubmit()
    expect(features).not.toHaveBeenCalled()
    expect(createProduct).toHaveBeenCalledTimes(1)
    expect(createProduct.mock.calls[0]![0]).toBe('p1')
    expect(createProduct.mock.calls[0]!.at(-1)).not.toHaveProperty('features')
    w.unmount()
  })

  it('lets a product with a retired feature drop it before saving', async () => {
    can.mockReturnValue(true)
    const w = mountDrawer('workspace', {
      ...storedProduct,
      needs_update: true,
      features: [
        { feature_key: 'lead', value: 5, position: 0 },
        { feature_key: 'gone', value: 3, position: 1 },
      ],
    })
    await flushPromises()
    await fillAndSubmit()
    expect(createProduct).not.toHaveBeenCalled()
    ;(body().querySelector('[aria-label="Hapus fitur gone"]') as HTMLButtonElement).click()
    await flushPromises()
    await fillAndSubmit()
    expect(createProduct.mock.calls[0]!.at(-1).features).toMatchObject([{ feature_key: 'lead' }])
    w.unmount()
  })

  it('features fetch error shows a retry', async () => {
    can.mockReturnValue(true)
    features.mockRejectedValueOnce(new Error('boom'))
    const w = mountDrawer('workspace', storedProduct)
    await flushPromises()
    expect(body().textContent).toContain('Daftar fitur gagal dimuat')
    await press('Coba lagi')
    expect(limit().value).toBe('5')
    w.unmount()
  })

  it('does not save a product with features while the feature list is missing', async () => {
    can.mockReturnValue(true)
    features.mockRejectedValue(new Error('boom'))
    const w = mountDrawer('workspace')
    await flushPromises()
    await pickKind('features')
    await fillAndSubmit()
    expect(createProduct).not.toHaveBeenCalled()
    expect(body().textContent).toContain('Daftar fitur belum dimuat')
    w.unmount()
  })

  it('features fetch error does not block saving other fields and sends no features', async () => {
    can.mockReturnValue(true)
    features.mockRejectedValue(new Error('boom'))
    const w = mountDrawer('workspace', storedProduct)
    await flushPromises()
    await fillAndSubmit()
    expect(createProduct).toHaveBeenCalledTimes(1)
    expect(createProduct.mock.calls[0]!.at(-1)).not.toHaveProperty('features')
    w.unmount()
  })
})

describe('ProductFormDrawer publishing (tenant)', () => {
  const categories = [{ id: 'cat-own', name: 'Internet', position: 0 }]

  beforeEach(() => {
    document.body.innerHTML = ''
    features.mockReset().mockResolvedValue(tenantFeatures)
    createProduct.mockReset().mockResolvedValue({ id: 'p1' })
    can.mockReset().mockReturnValue(false)
  })

  // Tiap input memancarkan form utuh dari props; tunggu render agar input berikutnya tidak
  // menimpa yang sebelumnya (seperti interaksi nyata yang berurutan).
  async function setInput(name: string, value: string) {
    const el = body().querySelector(`[name="${name}"]`) as HTMLInputElement | HTMLSelectElement
    el.value = value
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input'))
    await flushPromises()
  }

  async function togglePublic(checked: boolean) {
    const pub = body().querySelector('input[name="is_public"]') as HTMLInputElement
    pub.checked = checked
    pub.dispatchEvent(new Event('change'))
    await flushPromises()
  }

  it('workspace mode shows publishing fields without the generic feature list', async () => {
    const w = mountDrawer('workspace', null, categories)
    await flushPromises()
    expect(body().querySelector('input[name="is_public"]')).not.toBeNull()
    expect(body().querySelector('input[name="listing_code"]')).toBeNull()
    await togglePublic(true)
    expect(body().querySelector('input[name="listing_code"]')).not.toBeNull()
    expect(body().querySelector('input[name="listing_order"]')).not.toBeNull()
    expect(body().querySelector('[data-testid="feature-row"]')).toBeNull()
    expect(body().textContent).not.toContain('Tambah fitur')
    w.unmount()
  })

  it('sends the listing block when the tenant publishes, without features', async () => {
    const w = mountDrawer('workspace', null, categories)
    await flushPromises()
    await setInput('category', 'cat-own')
    await togglePublic(true)
    await setInput('listing_code', 'wifi-20')
    await setInput('listing_order', '2')
    await fillAndSubmit('WiFi 20 Mbps')
    expect(createProduct).toHaveBeenCalledTimes(1)
    const payload = createProduct.mock.calls[0]!.at(-1)
    expect(payload).toMatchObject({
      category_id: 'cat-own',
      is_public: true,
      listing_code: 'wifi-20',
      listing_order: 2,
    })
    expect(payload).not.toHaveProperty('features')
    w.unmount()
  })

  it('fills the listing code from the name', async () => {
    const w = mountDrawer('workspace', null, categories)
    await flushPromises()
    await setInput('name', 'WiFi 20 Mbps')
    await togglePublic(true)
    expect((body().querySelector('[name="listing_code"]') as HTMLInputElement).value).toBe(
      'wifi-20-mbps',
    )
    w.unmount()
  })

  it('blocks publishing without a category', async () => {
    const w = mountDrawer('workspace', null, categories)
    await flushPromises()
    await togglePublic(true)
    await setInput('listing_code', 'wifi-20')
    await fillAndSubmit()
    expect(createProduct).not.toHaveBeenCalled()
    expect(body().querySelector('[role="alert"]')!.textContent).toContain('Kategori wajib')
    w.unmount()
  })

  it('create without publishing sends no listing keys', async () => {
    const w = mountDrawer('workspace', null, categories)
    await flushPromises()
    await fillAndSubmit()
    const payload = createProduct.mock.calls[0]!.at(-1)
    expect(payload).not.toHaveProperty('is_public')
    expect(payload).not.toHaveProperty('listing_code')
    expect(payload).not.toHaveProperty('listing_order')
    w.unmount()
  })

  it('editing a public tenant product can unpublish it (listing block sent)', async () => {
    const w = mountDrawer(
      'workspace',
      {
        ...storedProduct,
        features: [],
        category_id: 'cat-own',
        is_public: true,
        listing_code: 'wifi-20',
        listing_order: 1,
      },
      categories,
    )
    await flushPromises()
    const pub = body().querySelector('input[name="is_public"]') as HTMLInputElement
    expect(pub.checked).toBe(true)
    pub.checked = false
    pub.dispatchEvent(new Event('change'))
    await flushPromises()
    await fillAndSubmit()
    expect(createProduct.mock.calls[0]!.at(-1)).toMatchObject({
      is_public: false,
      listing_code: 'wifi-20',
      listing_order: 1,
    })
    w.unmount()
  })

  it('platform mode is unchanged: publishing + entitlement table, listing always sent', async () => {
    const w = mountDrawer('platform', null, categories)
    await flushPromises()
    expect(body().querySelector('input[name="is_public"]')).not.toBeNull()
    expect(body().querySelector('[data-testid="entitlement-row"]')).not.toBeNull()
    await fillAndSubmit()
    expect(createProduct.mock.calls[0]!.at(-1)).toMatchObject({
      is_public: false,
      listing_code: '',
      listing_order: 0,
      features: [],
    })
    w.unmount()
  })
})
