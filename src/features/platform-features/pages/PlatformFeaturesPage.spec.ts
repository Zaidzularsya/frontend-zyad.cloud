import { flushPromises, mount } from '@vue/test-utils'
import { computed, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useToast } from '@/components/ui/toast'
import type { PlatformFeature } from '@/features/platform-features/api/platform-features.api'

const features = ref<PlatformFeature[]>([])
const isError = ref(false)
const createFeature = vi.fn()
const updateFeature = vi.fn()
const refetch = vi.fn()

vi.mock('@/features/platform-features/api/platform-features.queries', () => ({
  usePlatformFeaturesQuery: () => ({
    data: computed(() => ({
      data: features.value,
      meta: { total: features.value.length, total_pages: 1 },
    })),
    isLoading: ref(false),
    isFetching: ref(false),
    isError,
    refetch,
  }),
  useCreatePlatformFeatureMutation: () => ({ mutateAsync: createFeature, isPending: ref(false) }),
  useUpdatePlatformFeatureMutation: () => ({ mutateAsync: updateFeature, isPending: ref(false) }),
}))

import PlatformFeaturesPage from './PlatformFeaturesPage.vue'

const feature = (over: Partial<PlatformFeature> = {}): PlatformFeature => ({
  id: 'f1',
  feature_key: 'crm.enabled',
  module: 'crm',
  name: 'CRM',
  description: 'Akses modul CRM',
  value_type: 'boolean',
  unit: '',
  reset_strategy: 'never',
  is_active: true,
  tenant_offerable: false,
  tenant_max: null,
  created_at: '',
  updated_at: '',
  ...over,
})

function mountPage() {
  return mount(PlatformFeaturesPage, {
    global: {
      stubs: {
        PermissionGate: { template: '<div><slot /></div>' },
        FeatureFormModal: {
          name: 'FeatureFormModal',
          props: ['isOpen', 'mode', 'featureToEdit', 'defaultModule'],
          emits: ['create', 'update', 'close'],
          template:
            '<div v-if="isOpen" data-test="modal" :data-mode="mode" :data-module="defaultModule" />',
        },
      },
    },
  })
}

describe('PlatformFeaturesPage', () => {
  beforeEach(() => {
    window.scrollTo = vi.fn()
    isError.value = false
    features.value = [
      feature(),
      feature({
        id: 'f2',
        feature_key: 'user.max',
        module: 'user',
        name: 'Maks pengguna',
        value_type: 'integer',
        unit: 'users',
        is_active: false,
      }),
    ]
    createFeature.mockReset().mockResolvedValue({})
    updateFeature.mockReset().mockResolvedValue({})
    refetch.mockReset()
  })

  it('menampilkan kartu per modul lalu membuka detail modul beserta deskripsi modul dan fitur', async () => {
    const wrapper = mountPage()
    await flushPromises()

    expect(wrapper.find('[data-test="module-grid"]').exists()).toBe(true)
    expect(wrapper.get('[data-test="module-card-crm"]').text()).toContain('CRM & Penjualan')
    expect(wrapper.get('[data-test="module-card-user"]').text()).toContain('Pengguna & Tim')

    await wrapper.get('[data-test="module-card-crm"]').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Modul inti penjualan')
    expect(wrapper.text()).toContain('crm.enabled')
    expect(wrapper.text()).toContain('Akses modul CRM')

    await wrapper.get('[data-test="detail-feature-f1"]').trigger('click')
    expect(wrapper.get('[data-test="detail-panel-f1"]').text()).toContain(
      'Tentang modul CRM & Penjualan',
    )
    expect(wrapper.get('[data-test="detail-panel-f1"]').text()).toContain('Akses modul CRM')

    await wrapper.get('[data-test="add-feature"]').trigger('click')
    expect(wrapper.get('[data-test="modal"]').attributes('data-module')).toBe('crm')
  })

  it('menampilkan semua fitur dengan key, modul, tipe, unit, dan status', async () => {
    const wrapper = mountPage()
    await flushPromises()
    await wrapper.get('[data-test="view-all"]').trigger('click')
    const text = wrapper.text()
    expect(text).toContain('crm.enabled')
    expect(text).toContain('Maks pengguna')
    expect(text).toContain('integer')
    expect(text).toContain('users')
    expect(text).toContain('Aktif')
    expect(text).toContain('Nonaktif')
    expect(text).not.toContain('Product Catalog')
  })

  it('menampilkan badge penanda tenant per baris', async () => {
    features.value = [
      feature({ tenant_offerable: true }),
      feature({
        id: 'f2',
        feature_key: 'user.max',
        value_type: 'integer',
        tenant_offerable: true,
        tenant_max: 25,
      }),
      feature({ id: 'f3', feature_key: 'x.y' }),
    ]
    const wrapper = mountPage()
    await flushPromises()
    await wrapper.get('[data-test="view-all"]').trigger('click')
    const text = wrapper.text()
    expect(text).toContain('Tenant')
    expect(text).toContain('Boleh ditawarkan, maks 25')
    expect(wrapper.findAll('[data-test="tenant-badge"]')).toHaveLength(2)
    expect(text).not.toContain('maks 0')
  })

  it('membuka modal tambah lalu mengirim fitur baru', async () => {
    const wrapper = mountPage()
    await wrapper.get('[data-test="add-feature"]').trigger('click')
    expect(wrapper.get('[data-test="modal"]').attributes('data-mode')).toBe('create')

    const payload = { feature_key: 'x.y', module: 'x', name: 'XY', value_type: 'boolean' }
    wrapper.findComponent({ name: 'FeatureFormModal' }).vm.$emit('create', payload)
    await flushPromises()
    expect(createFeature).toHaveBeenCalledWith(payload)
  })

  it('mengubah fitur lewat modal edit', async () => {
    const wrapper = mountPage()
    await wrapper.get('[data-test="view-all"]').trigger('click')
    await wrapper.get('[data-test="edit-feature-f1"]').trigger('click')
    expect(wrapper.get('[data-test="modal"]').attributes('data-mode')).toBe('edit')

    wrapper.findComponent({ name: 'FeatureFormModal' }).vm.$emit('update', { name: 'CRM Baru' })
    await flushPromises()
    expect(updateFeature).toHaveBeenCalledWith({ id: 'f1', payload: { name: 'CRM Baru' } })
  })

  it('menonaktifkan fitur aktif dengan is_active=false dan menyediakan Urungkan', async () => {
    const wrapper = mountPage()
    await wrapper.get('[data-test="view-all"]').trigger('click')
    await wrapper.get('[data-test="toggle-feature-f1"]').trigger('click')
    await flushPromises()
    expect(updateFeature).toHaveBeenCalledWith({ id: 'f1', payload: { is_active: false } })
    const toast = useToast().toasts.value.at(-1)!
    expect(toast.action?.label).toBe('Urungkan')
    toast.action!.run()
    await flushPromises()
    expect(updateFeature).toHaveBeenLastCalledWith({ id: 'f1', payload: { is_active: true } })
  })

  it('menampilkan state error dengan tombol Muat ulang saat gagal memuat', async () => {
    isError.value = true
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.text()).toContain('Daftar fitur gagal dimuat')
    const retry = wrapper.findAll('button').find((b) => b.text().trim() === 'Muat ulang')!
    await retry.trigger('click')
    expect(refetch).toHaveBeenCalled()
  })
})
