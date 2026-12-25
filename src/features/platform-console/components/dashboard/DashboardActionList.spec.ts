import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { ActionItem } from '../../dashboard-format'
import DashboardActionList from './DashboardActionList.vue'

const global = { stubs: { RouterLink: RouterLinkStub } }
const item = (over: Partial<ActionItem> = {}): ActionItem => ({
  key: 'moderation',
  text: '3 laporan konten menunggu ditinjau',
  actionLabel: 'Tinjau laporan',
  destination: 'Moderasi Konten',
  status: 'ready',
  ...over,
})

describe('DashboardActionList', () => {
  it('allClear menampilkan teks persis', () => {
    const w = mount(DashboardActionList, {
      props: { items: [], allClear: true, links: {} },
      global,
    })
    expect(w.text()).toContain('Tidak ada yang perlu ditindaklanjuti. Semua antrean bersih.')
  })

  it('ul berlabel dan tombol link bila ada tujuan', () => {
    const w = mount(DashboardActionList, {
      props: { items: [item()], allClear: false, links: { moderation: '/mod' } },
      global,
    })
    expect(w.get('ul').attributes('aria-label')).toBe('Perlu tindakan')
    expect(w.getComponent(RouterLinkStub).text()).toContain('Tinjau laporan')
    expect(w.text()).toContain('Moderasi Konten')
  })

  it('tanpa link tombol tidak dirender tetapi teks tampil', () => {
    const w = mount(DashboardActionList, {
      props: { items: [item()], allClear: false, links: {} },
      global,
    })
    expect(w.findComponent(RouterLinkStub).exists()).toBe(false)
    expect(w.text()).toContain('3 laporan konten menunggu ditinjau')
    expect(w.text()).not.toContain('Tinjau laporan')
  })

  it('error meng-emit retry dengan key', async () => {
    const w = mount(DashboardActionList, {
      props: {
        items: [item({ key: 'failed-invoices', text: 'Invoice gagal terkirim', status: 'error' })],
        allClear: false,
        links: {},
      },
      global,
    })
    expect(w.text()).toContain('Gagal memuat Invoice gagal terkirim.')
    await w.get('button').trigger('click')
    expect(w.emitted('retry')![0]).toEqual(['failed-invoices'])
  })

  it('loading menampilkan skeleton', () => {
    const w = mount(DashboardActionList, {
      props: { items: [item({ status: 'loading' })], allClear: false, links: {} },
      global,
    })
    expect(w.find('.animate-pulse').exists()).toBe(true)
  })

  it('item sample menampilkan chip Data contoh', () => {
    const w = mount(DashboardActionList, {
      props: { items: [item({ sample: 'P-12' })], allClear: false, links: {} },
      global,
    })
    expect(w.text()).toContain('Data contoh')
  })
})
