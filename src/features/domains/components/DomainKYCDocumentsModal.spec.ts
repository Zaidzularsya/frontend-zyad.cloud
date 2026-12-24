import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

const { listDocsMock, uploadDocMock } = vi.hoisted(() => ({
  listDocsMock: vi.fn().mockResolvedValue({
    registration_id: 'reg-coid-1',
    domain_name: 'usahakita.co.id',
    tld: '.co.id',
    status: 'pending_docs',
    required_doc_types: [
      {
        code: 'IDENTITAS_REGISTRANT',
        label: 'Identitas Registrant',
        category: 'identity',
        required_for: ['.co.id'],
        max_size_mb: 10,
      },
      {
        code: 'NIB_CO_ID',
        label: 'NIB .CO.ID',
        category: 'legal',
        required_for: ['.co.id'],
        max_size_mb: 10,
      },
    ],
    documents: [
      {
        id: 'doc-1',
        registration_id: 'reg-coid-1',
        domain_name: 'usahakita.co.id',
        doc_type: 'IDENTITAS_REGISTRANT',
        doc_label: 'Identitas Registrant',
        filename: 'ktp-pic.pdf',
        content_type: 'application/pdf',
        size_bytes: 204800,
        status: 'approved',
        created_at: '2026-12-24T05:00:00Z',
        updated_at: '2026-12-24T05:00:00Z',
      },
      {
        id: 'doc-2',
        registration_id: 'reg-coid-1',
        domain_name: 'usahakita.co.id',
        doc_type: 'NIB_CO_ID',
        doc_label: 'NIB .CO.ID',
        filename: 'nib-lama.pdf',
        content_type: 'application/pdf',
        size_bytes: 512000,
        status: 'request_info',
        reject_reason: 'Halaman NIB tidak terbaca jelas',
        created_at: '2026-12-24T05:00:00Z',
        updated_at: '2026-12-24T05:00:00Z',
      },
    ],
  }),
  uploadDocMock: vi.fn().mockResolvedValue({
    id: 'doc-3',
    doc_type: 'NIB_CO_ID',
    status: 'pending_verification',
  }),
}))

vi.mock('@/features/domains/api/domain-store.api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/domains/api/domain-store.api')>()
  return {
    ...actual,
    domainStoreApi: {
      ...actual.domainStoreApi,
      listRegistrationDocuments: listDocsMock,
      uploadRegistrationDocument: uploadDocMock,
    },
  }
})

import DomainKYCDocumentsModal from './DomainKYCDocumentsModal.vue'

describe('DomainKYCDocumentsModal', () => {
  it('menampilkan progres dokumen KYC, alasan revisi, dan tombol segarkan status', async () => {
    const wrapper = mount(DomainKYCDocumentsModal, {
      props: {
        open: true,
        registrationId: 'reg-coid-1',
        domainName: 'usahakita.co.id',
      },
      global: {
        stubs: {
          BaseButton: {
            props: ['disabled'],
            template: '<button :disabled="disabled" @click="$emit(\'click\')"><slot /></button>',
          },
        },
      },
    })

    await flushPromises()

    expect(wrapper.text()).toContain('usahakita.co.id')
    expect(wrapper.text()).toContain('1 dari 2 dokumen disetujui')
    expect(wrapper.text()).toContain('Halaman NIB tidak terbaca jelas')
    expect(wrapper.text()).toContain('Terverifikasi')
    expect(wrapper.text()).toContain('Unggah Ulang')

    const syncBtn = wrapper.findAll('button').find((b) => b.text().includes('Segarkan Status'))
    expect(syncBtn).toBeDefined()
    await syncBtn!.trigger('click')
    await flushPromises()

    expect(listDocsMock).toHaveBeenCalledWith('reg-coid-1', true)
  })
})
