import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'

vi.mock('@/features/service-areas/api/regions.api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/service-areas/api/regions.api')>()),
  regionsApi: { children: vi.fn(), search: vi.fn() },
}))

import { regionsApi } from '@/features/service-areas/api/regions.api'
import RegionPicker from '@/features/service-areas/components/RegionPicker.vue'

const cikarang = {
  code: '32.16.09',
  parent_code: '32.16',
  level: 'district',
  name: 'Cikarang Utara',
  regency_kind: null,
  regency_name: 'Kabupaten Bekasi',
  province_name: 'Jawa Barat',
}
const tambun = { ...cikarang, code: '32.16.01', name: 'Tambun Selatan' }

function mountPicker(excluded: string[] = []) {
  return mount(RegionPicker, {
    props: { excluded },
    global: { plugins: [[VueQueryPlugin, { queryClient: new QueryClient() }]] },
  })
}

describe('RegionPicker', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.mocked(regionsApi.children).mockReset().mockResolvedValue([])
    vi.mocked(regionsApi.search)
      .mockReset()
      .mockResolvedValue([cikarang, tambun] as never)
  })

  it('tidak memanggil API pencarian bila query kurang dari 3 karakter', async () => {
    const w = mountPicker()
    await w.get('input[name="region_search"]').setValue('ci')
    vi.advanceTimersByTime(400)
    await flushPromises()
    expect(regionsApi.search).not.toHaveBeenCalled()
    vi.useRealTimers()
  })

  it('mencari dengan debounce 300 ms dan menampilkan kab/kota serta provinsi', async () => {
    const w = mountPicker()
    await w.get('input[name="region_search"]').setValue('cik')
    vi.advanceTimersByTime(250)
    await flushPromises()
    expect(regionsApi.search).not.toHaveBeenCalled()
    vi.advanceTimersByTime(100)
    await flushPromises()
    expect(regionsApi.search).toHaveBeenCalledWith('cik')
    expect(w.text()).toContain('Cikarang Utara')
    expect(w.text()).toContain('Kabupaten Bekasi, Jawa Barat')
    await w.get('button[data-testid="pick-region-32.16.09"]').trigger('click')
    expect(w.emitted('select')?.[0]).toEqual([cikarang])
    vi.useRealTimers()
  })

  it('item excluded tidak bisa dipilih', async () => {
    const w = mountPicker(['32.16.09'])
    await w.get('input[name="region_search"]').setValue('cik')
    vi.advanceTimersByTime(400)
    await flushPromises()
    const button = w.get('button[data-testid="pick-region-32.16.09"]')
    expect(button.attributes('disabled')).toBeDefined()
    await button.trigger('click')
    expect(w.emitted('select')).toBeUndefined()
    expect(
      w.get('button[data-testid="pick-region-32.16.01"]').attributes('disabled'),
    ).toBeUndefined()
    vi.useRealTimers()
  })

  it('menelusuri provinsi, kab/kota, lalu kecamatan', async () => {
    vi.mocked(regionsApi.children).mockImplementation(async (parent?: string) => {
      if (!parent)
        return [
          { ...cikarang, code: '32', parent_code: null, level: 'province', name: 'Jawa Barat' },
        ] as never
      if (parent === '32')
        return [
          {
            ...cikarang,
            code: '32.16',
            parent_code: '32',
            level: 'regency',
            name: 'Kabupaten Bekasi',
          },
        ] as never
      return [cikarang] as never
    })
    const w = mountPicker()
    await flushPromises()
    await w.get('button[data-testid="browse-region-32"]').trigger('click')
    await flushPromises()
    await w.get('button[data-testid="browse-region-32.16"]').trigger('click')
    await flushPromises()
    expect(regionsApi.children).toHaveBeenLastCalledWith('32.16')
    await w.get('button[data-testid="pick-region-32.16.09"]').trigger('click')
    expect(w.emitted('select')?.[0]?.[0]).toMatchObject({ code: '32.16.09' })
    vi.useRealTimers()
  })

  it('memfokuskan kolom pencarian saat picker dibuka', async () => {
    const w = mount(RegionPicker, {
      props: { excluded: [] },
      attachTo: document.body,
      global: { plugins: [[VueQueryPlugin, { queryClient: new QueryClient() }]] },
    })
    await flushPromises()
    expect(document.activeElement).toBe(w.get('input[name="region_search"]').element)
    w.unmount()
    vi.useRealTimers()
  })

  it('mengumumkan status pencarian lewat region aria-live polite', async () => {
    const w = mountPicker()
    await w.get('input[name="region_search"]').setValue('cik')
    vi.advanceTimersByTime(350)
    await flushPromises()
    const status = w.get('[aria-live="polite"]')
    expect(status.text()).toContain('2 kecamatan ditemukan.')

    vi.mocked(regionsApi.search).mockResolvedValue([])
    await w.get('input[name="region_search"]').setValue('xyz')
    vi.advanceTimersByTime(350)
    await flushPromises()
    expect(w.get('[aria-live="polite"]').text()).toContain(
      'Tidak ada kecamatan yang cocok dengan "xyz".',
    )
    vi.useRealTimers()
  })
})
