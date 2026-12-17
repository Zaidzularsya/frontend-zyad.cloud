import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import DashboardMetric from './DashboardMetric.vue'

const global = { stubs: { RouterLink: RouterLinkStub } }

describe('DashboardMetric', () => {
  it('menampilkan skeleton saat memuat', () => {
    const w = mount(DashboardMetric, {
      props: { label: 'Tenant aktif', value: null, status: 'loading' },
      global,
    })
    expect(w.find('.animate-pulse').exists()).toBe(true)
    expect(w.text()).not.toContain('0')
  })

  it('menampilkan error dan meng-emit retry', async () => {
    const w = mount(DashboardMetric, {
      props: { label: 'Tenant aktif', value: null, status: 'error' },
      global,
    })
    expect(w.text()).toContain('Gagal memuat Tenant aktif.')
    await w.get('button').trigger('click')
    expect(w.emitted('retry')).toHaveLength(1)
  })

  it('merender link bernama "{label}: {value}" bila ada to', () => {
    const w = mount(DashboardMetric, {
      props: {
        label: 'Tenant aktif',
        value: '8',
        context: '2 baru',
        to: '/tenants',
        status: 'ready',
      },
      global,
    })
    const link = w.getComponent(RouterLinkStub)
    expect(link.attributes('aria-label')).toBe('Tenant aktif: 8')
    expect(w.text()).toContain('2 baru')
  })

  it('tanpa to tidak ada link', () => {
    const w = mount(DashboardMetric, {
      props: { label: 'Tenant aktif', value: '8', status: 'ready' },
      global,
    })
    expect(w.findComponent(RouterLinkStub).exists()).toBe(false)
    expect(w.text()).toContain('8')
  })

  it('money menambah break-words pada angka, tanpa money tidak', () => {
    const base = { label: 'Piutang', value: 'Rp 1.000', status: 'ready' as const }
    const withMoney = mount(DashboardMetric, { props: { ...base, money: true }, global })
    const without = mount(DashboardMetric, { props: base, global })
    expect(withMoney.html()).toContain('break-words')
    expect(without.html()).not.toContain('break-words')
    expect(withMoney.html()).toContain('tabular-nums')
  })

  it('value null dengan to tidak merender link "label: null"', () => {
    const w = mount(DashboardMetric, {
      props: { label: 'Tenant aktif', value: null, to: '/tenants', status: 'ready' },
      global,
    })
    expect(w.findComponent(RouterLinkStub).exists()).toBe(false)
    expect(w.html()).not.toContain('null')
  })

  it('samplePendingId menampilkan chip Data contoh', () => {
    const w = mount(DashboardMetric, {
      props: { label: 'Tren', value: '1', status: 'ready', samplePendingId: 'P-06' },
      global,
    })
    expect(w.text()).toContain('Data contoh')
  })

  it('slot menggantikan angka dan label menjadi link', () => {
    const w = mount(DashboardMetric, {
      props: { label: 'Pendapatan berulang', value: null, to: '/inv', status: 'ready' },
      slots: { default: '<ul><li>Bulanan</li></ul>' },
      global,
    })
    expect(w.text()).toContain('Bulanan')
    expect(w.getComponent(RouterLinkStub).attributes('aria-label')).toBe('Pendapatan berulang')
  })
})
