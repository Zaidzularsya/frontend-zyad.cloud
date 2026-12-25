import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

const { overviewMock, listTldsMock, listOrdersMock, retryOrderMock, cancelOrderMock } = vi.hoisted(
  () => ({
    overviewMock: vi.fn().mockResolvedValue({
      driver: 'mock',
      dns_driver: 'mock',
      balance_idr: 500000,
      available_balance_idr: 500000,
      held_balance_idr: 0,
      min_balance_alert_idr: 1000000,
      balance_low: true,
      awaiting_balance_count: 1,
      provisioning_failed_count: 0,
      pending_payment_count: 0,
      active_registrations_count: 3,
      expiring_soon_count: 1,
    }),
    listTldsMock: vi.fn().mockResolvedValue([
      {
        tld: '.id',
        enabled: true,
        requires_documents: false,
        min_sld_length: 5,
        min_years: 1,
        max_years: 5,
        markup_type: 'flat',
        markup_value: 30000,
        rounding_unit: 1000,
        cached_register_cost_idr: 222000,
        estimated_sell_price_idr: 252000,
        display_order: 20,
      },
      {
        tld: '.co.id',
        enabled: true,
        requires_documents: true,
        min_sld_length: 3,
        min_years: 1,
        max_years: 5,
        markup_type: 'flat',
        markup_value: 35000,
        rounding_unit: 1000,
        cached_register_cost_idr: 310800,
        estimated_sell_price_idr: 346000,
        display_order: 80,
      },
    ]),
    listOrdersMock: vi.fn().mockResolvedValue({
      items: [
        {
          id: 'ord-1',
          organization_id: 'org-1',
          organization_name: 'PT Contoh Net',
          action: 'register',
          domain_name: 'contohnet.id',
          tld: '.id',
          period_years: 1,
          dns_mode: 'zyad_cloudflare',
          cost_grand_total_idr: 222000,
          markup_idr: 30000,
          sell_price_idr: 252000,
          status: 'awaiting_balance',
          attempts: 1,
          last_error: 'Saldo deposit kurang',
          created_at: '2026-12-23T07:00:00Z',
          updated_at: '2026-12-23T07:00:00Z',
        },
      ],
      meta: { page: 1, per_page: 30, total: 1 },
    }),
    retryOrderMock: vi.fn().mockResolvedValue({
      id: 'ord-1',
      domain_name: 'contohnet.id',
      status: 'completed',
    }),
    cancelOrderMock: vi.fn().mockResolvedValue({
      id: 'ord-1',
      domain_name: 'contohnet.id',
      sell_price_idr: 252000,
      status: 'refunded',
    }),
  }),
)

vi.mock('@/features/domains/api/domain-store.api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/domains/api/domain-store.api')>()
  return {
    ...actual,
    platformDomainRegistrarApi: {
      overview: overviewMock,
      listTlds: listTldsMock,
      listOrders: listOrdersMock,
      retryOrder: retryOrderMock,
      cancelOrder: cancelOrderMock,
      updateTld: vi.fn().mockResolvedValue({}),
      syncCosts: vi.fn().mockResolvedValue({ synced: 1 }),
    },
  }
})

import DomainRegistrarPage from './DomainRegistrarPage.vue'

describe('DomainRegistrarPage', () => {
  it('menampilkan peringatan saldo rendah, antrean awaiting_balance, dan memproses retry', async () => {
    const wrapper = mount(DomainRegistrarPage, {
      global: {
        stubs: {
          PageHeader: { template: '<div><slot /></div>' },
          BaseCard: { template: '<div><slot /></div>' },
          BaseButton: {
            props: ['disabled'],
            template: '<button :disabled="disabled" @click="$emit(\'click\')"><slot /></button>',
          },
        },
      },
    })

    await flushPromises()

    expect(wrapper.text()).toContain('Perlu perhatian operasional registrar')
    expect(wrapper.text()).toContain('contohnet.id')
    expect(wrapper.text()).toContain('PT Contoh Net')
    expect(wrapper.text()).toContain('.id')

    const retryBtn = wrapper.findAll('button').find((b) => b.text().includes('Proses Ulang'))
    expect(retryBtn).toBeDefined()
    await retryBtn!.trigger('click')
    await flushPromises()

    expect(retryOrderMock).toHaveBeenCalledWith('ord-1')

    const rejectBtn = wrapper.findAll('button').find((b) => b.text().includes('Tolak & Refund'))
    expect(rejectBtn).toBeDefined()
    await rejectBtn!.trigger('click')
    await flushPromises()

    const textarea = wrapper.find('textarea')
    await textarea.setValue('Pengajuan dibatalkan atas permintaan tenant')
    const confirmBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Tolak & Proses Refund'))
    expect(confirmBtn).toBeDefined()
    await confirmBtn!.trigger('click')
    await flushPromises()

    expect(cancelOrderMock).toHaveBeenCalledWith('ord-1', {
      reason: 'Pengajuan dibatalkan atas permintaan tenant',
      refund_method: 'settlement_balance',
      refund_reference: undefined,
    })
  })
})
