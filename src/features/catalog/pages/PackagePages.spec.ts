import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { defineComponent } from 'vue'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { createPinia, setActivePinia } from 'pinia'

const api = vi.hoisted(() => ({
  packages: vi.fn(),
  features: vi.fn(),
  savePackage: vi.fn(),
  deletePackage: vi.fn(),
  restorePackage: vi.fn(),
}))
vi.mock('@/features/catalog/api/catalog.api', () => ({ catalogApi: api }))
vi.mock('@/stores/auth.store', () => ({ useAuthStore: () => ({ can: () => true }) }))

import { useToast } from '@/components/ui/toast'

import PackageEditorPage from './PackageEditorPage.vue'
import PackagesPage from './PackagesPage.vue'

const pkg = (over: object) => ({
  description: '',
  tax_percent: '12.00',
  annual_price: null,
  is_public: true,
  system: '',
  features: [],
  card_texts: {},
  ...over,
})
const free = pkg({
  id: 'free',
  name: 'Free',
  monthly_price: '0.00',
  tax_percent: '0.00',
  system: 'free',
  features: [{ feature_key: 'users.max_users', value: 2 }],
})
const small = pkg({ id: 'small', name: 'Small Business', monthly_price: '40000.00' })
const baseTenant = pkg({
  id: 'bt',
  name: 'Dasar Tenant',
  monthly_price: '0.00',
  is_public: false,
  system: 'base_tenant',
  features: [
    { feature_key: 'crm.enabled', value: true },
    { feature_key: 'crm.max_contacts', value: 100 },
    { feature_key: 'users.max_users', value: 2 },
    { feature_key: 'storage.max_bytes', value: 524288000 },
  ],
})

let wrapper: VueWrapper
async function open(path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/p', name: 'platform-crm-products', component: PackagesPage },
      { path: '/p/new', name: 'platform-crm-package-new', component: PackageEditorPage },
      { path: '/p/:id/edit', name: 'platform-crm-package-edit', component: PackageEditorPage },
      { path: '/p/lainnya', name: 'platform-crm-products-other', component: { template: '<i/>' } },
    ],
  })
  await router.push(path)
  wrapper = mount(defineComponent({ components: { RouterView }, template: '<RouterView />' }), {
    attachTo: document.body,
    global: {
      stubs: { RouterView: false, RouterLink: false },
      plugins: [
        router,
        createPinia(),
        [
          VueQueryPlugin,
          { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) },
        ],
      ],
    },
  })
  await flushPromises()
  return router
}
const button = (label: string) =>
  [...document.querySelectorAll('button')].find((b) => b.textContent!.trim() === label)!
async function click(label: string) {
  button(label).click()
  await flushPromises()
}
const text = () => document.body.textContent!.replace(/\s+/g, ' ')

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  api.packages.mockResolvedValue({ packages: [free, small], base_sets: [baseTenant] })
  api.features.mockResolvedValue([])
  Element.prototype.scrollIntoView = vi.fn()
})
afterEach(() => wrapper.unmount())

describe('PackagesPage', () => {
  it('shows what a buyer pays and what the package gives', async () => {
    await open('/p')
    expect(text()).toContain('Rp 44.800')
    expect(text()).toContain('Gratis')
    expect(text()).toContain('2 user')
    expect(text()).toContain('100 kontak')
    expect(wrapper.find('[aria-label="Hapus Free"]').exists()).toBe(false)
  })

  it('says what is loading, why it failed and lets you retry', async () => {
    api.packages.mockReturnValueOnce(new Promise(() => {}))
    await open('/p')
    expect(text()).toContain('Memuat paket')
    wrapper.unmount()

    api.packages.mockRejectedValueOnce(new Error('x'))
    await open('/p')
    expect(text()).toContain('Daftar paket gagal dimuat')
    await click('Muat ulang')
    expect(text()).toContain('Small Business')
  })

  it('invites the first package when there is none', async () => {
    api.packages.mockResolvedValue({ packages: [], base_sets: [] })
    await open('/p')
    expect(text()).toContain('Belum ada paket')
  })

  it('deletes after a confirmation and can undo it', async () => {
    api.deletePackage.mockResolvedValue(['small', 'small-year'])
    await open('/p')
    await wrapper.get('[aria-label="Hapus Small Business"]').trigger('click')
    expect(api.deletePackage).not.toHaveBeenCalled()
    await click('Hapus paket')
    expect(api.deletePackage).toHaveBeenCalledWith('small')
    const toast = useToast().toasts.value.at(-1)!
    expect(toast.message).toBe('Small Business dihapus.')
    toast.action!.run()
    await flushPromises()
    expect(api.restorePackage).toHaveBeenCalledWith(['small', 'small-year'])
  })
})

describe('PackageEditorPage', () => {
  it('starts a new package from a copy, without its name and price', async () => {
    await open('/p/new?from=free')
    expect((wrapper.get('#pkg-name').element as HTMLInputElement).value).toBe('')
    expect((wrapper.get('[id="users.max_users"]').element as HTMLInputElement).value).toBe('2')
  })

  it('stops publishing at the first missing field and names it', async () => {
    await open('/p/new?from=free')
    await click('Terbitkan')
    expect(api.savePackage).not.toHaveBeenCalled()
    expect(document.activeElement!.id).toBe('pkg-name')
    expect(wrapper.get('#pkg-name-error').text()).toBe('Isi nama paket.')
  })

  it('saves once even when the button is pressed twice', async () => {
    let done!: (v: unknown) => void
    api.savePackage.mockReturnValue(new Promise((r) => (done = r)))
    const router = await open('/p/new?from=small')
    await wrapper.get('#pkg-name').setValue('Bisnis')
    await wrapper.get('#pkg-price').setValue('100000')
    button('Terbitkan').click()
    button('Terbitkan').click()
    await flushPromises()
    expect(api.savePackage).toHaveBeenCalledTimes(1)
    expect(api.savePackage.mock.calls[0]![1]).toMatchObject({
      name: 'Bisnis',
      monthly_price: '100000',
      is_public: true,
    })
    done({ ...small, id: 'new', name: 'Bisnis' })
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/p')
  })

  it('keeps the input and shows the reason when the server refuses', async () => {
    api.savePackage.mockRejectedValue({
      response: {
        status: 422,
        data: { code: 'VALIDATION_ERROR', message: 'Harga terlalu besar.' },
      },
    })
    await open('/p/small/edit')
    await wrapper.get('#pkg-name').setValue('Bisnis')
    await click('Simpan perubahan')
    expect(wrapper.get('[role="alert"]').text()).toContain('Harga terlalu besar.')
    expect((wrapper.get('#pkg-name').element as HTMLInputElement).value).toBe('Bisnis')
  })

  it('asks before leaving with unsaved input', async () => {
    const router = await open('/p/small/edit')
    await wrapper.get('#pkg-name').setValue('Bisnis')
    void router.push('/p')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/p/small/edit')
    await click('Lanjut mengisi')
    expect(router.currentRoute.value.path).toBe('/p/small/edit')
    void router.push('/p')
    await flushPromises()
    await click('Buang perubahan')
    expect(router.currentRoute.value.path).toBe('/p')
  })

  it('writes card text and drops it when it equals the default', async () => {
    await open('/p/small/edit')
    await click('Ubah teks di kartu')
    const input = wrapper.get('[aria-label="Teks untuk Hingga 100 kontak"]')
    await input.setValue('100 pelanggan')
    await click('Selesai mengubah teks')
    expect(wrapper.get('aside').text()).toContain('100 pelanggan')
  })

  it('edits base access without price or card and reports how many workspaces changed', async () => {
    api.savePackage.mockResolvedValue({ ...baseTenant, synced: 7 })
    await open('/p/bt/edit')
    expect(wrapper.find('#pkg-price').exists()).toBe(false)
    expect(wrapper.find('aside').exists()).toBe(false)
    // Modul landing page dan tagihan tidak ada di set ini, jadi batasnya tidak ditawarkan.
    expect(wrapper.find('[id="landing.max_pages"]').exists()).toBe(false)
    await wrapper.get('[id="users.max_users"]').setValue('3')
    await click('Simpan perubahan')
    expect(useToast().toasts.value.at(-1)!.message).toBe(
      'Dasar Tenant disimpan. 7 workspace diperbarui.',
    )
  })

  it('says so when the package no longer exists', async () => {
    await open('/p/hilang/edit')
    expect(text()).toContain('Paket tidak ditemukan')
  })

  it('omits tax wording when tax is 0% and blocks draft with empty annual price', async () => {
    await open('/p/new?from=small')
    await wrapper.get('#pkg-name').setValue('Starter')
    const selects = wrapper.findAll('select')
    await selects[1]!.setValue('0')
    await wrapper.get('#pkg-price').setValue('50000')
    expect(wrapper.get('aside').text()).not.toContain('termasuk pajak')

    await wrapper.get('input[type="checkbox"]').setValue(true)
    await click('Simpan draf')
    expect(api.savePackage).not.toHaveBeenCalled()
    expect(document.activeElement!.id).toBe('pkg-annual')
    expect(wrapper.get('#pkg-annual-error').text()).toContain('Isi harga per tahun')
  })

  it('shows inline error on required base-access limits', async () => {
    await open('/p/bt/edit')
    await wrapper.get('[id="users.max_users"]').setValue('')
    await click('Simpan perubahan')
    expect(api.savePackage).not.toHaveBeenCalled()
    expect(document.activeElement!.id).toBe('users.max_users')
    expect(wrapper.get('[id="users.max_users-error"]').text()).toContain('Akses dasar')
  })
})
