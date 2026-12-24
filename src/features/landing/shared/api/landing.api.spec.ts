import { beforeEach, describe, expect, it, vi } from 'vitest'

const httpGet = vi.fn()
const httpPut = vi.fn()
const httpPost = vi.fn()

vi.mock('@/lib/http', () => ({
  http: {
    get: (...a: unknown[]) => httpGet(...a),
    put: (...a: unknown[]) => httpPut(...a),
    post: (...a: unknown[]) => httpPost(...a),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}))

import { landingApi } from './landing.api'

describe('landingApi — GrapesJS document', () => {
  beforeEach(() => vi.clearAllMocks())

  it('getDocument() calls the document endpoint and normalises the payload', async () => {
    httpGet.mockResolvedValue({
      data: {
        success: true,
        data: {
          landing_page_id: 'p1',
          project: { pages: [{ name: 'Home' }] },
          html: '<body><h1>Hi</h1></body>',
          css: 'h1{color:red}',
          updated_at: '2026-09-10T08:00:00Z',
        },
      },
    })

    const res = await landingApi.getDocument('p1')

    expect(httpGet).toHaveBeenCalledWith('/admin/landing-pages/p1/document', { params: undefined })
    expect(res.data).toEqual({
      landing_page_id: 'p1',
      project: { pages: [{ name: 'Home' }] },
      html: '<body><h1>Hi</h1></body>',
      css: 'h1{color:red}',
      updated_at: '2026-09-10T08:00:00Z',
    })
  })

  it('getDocument() falls back to safe defaults for a blank document row', async () => {
    httpGet.mockResolvedValue({ data: { success: true, data: { landing_page_id: 'p1' } } })

    const res = await landingApi.getDocument('p1')

    expect(res.data.project).toEqual({})
    expect(res.data.html).toBe('')
    expect(res.data.css).toBe('')
  })

  it('saveDocument() PUTs the project/html/css body', async () => {
    httpPut.mockResolvedValue({
      data: { success: true, data: { landing_page_id: 'p1', updated_at: '2026-09-10T09:00:00Z' } },
    })
    const payload = { project: { pages: [] }, html: '<body>x</body>', css: 'x{}' }

    const res = await landingApi.saveDocument('p1', payload)

    expect(httpPut).toHaveBeenCalledWith('/admin/landing-pages/p1/document', payload)
    expect(res.data.updated_at).toBe('2026-09-10T09:00:00Z')
  })
})

import {
  normalizeForm,
  normalizeFormField,
  normalizeSubmission,
  SubmitFormError,
} from './landing.api'

describe('normalizeSubmission', () => {
  it('reads PascalCase domain structs (admin list / retry)', () => {
    const s = normalizeSubmission({
      ID: 's1',
      LandingPageID: 'p1',
      FormID: 'f1',
      Reference: 'SUB-1',
      Status: 'new',
      SubmittedData: { name: 'A' },
      SourceURL: 'https://contoh.zyad.cloud/promo',
      UTMSource: 'google',
      SubmittedAt: '2026-10-07T01:00:00Z',
      UpdatedAt: '2026-10-07T01:05:00Z',
      CRMLeadID: '',
      CRMSyncStatus: 'failed',
      CRMSyncError: 'LANDING_FORM_OWNER_MISSING: x',
    })
    expect(s).toEqual({
      id: 's1',
      landing_page_id: 'p1',
      form_id: 'f1',
      reference: 'SUB-1',
      status: 'new',
      submitted_data: { name: 'A' },
      source_url: 'https://contoh.zyad.cloud/promo',
      referrer: '',
      utm_source: 'google',
      utm_medium: '',
      utm_campaign: '',
      utm_term: '',
      utm_content: '',
      submitted_at: '2026-10-07T01:00:00Z',
      updated_at: '2026-10-07T01:05:00Z',
      crm_lead_id: null,
      crm_sync_status: 'failed',
      crm_sync_error: 'LANDING_FORM_OWNER_MISSING: x',
    })
  })

  it('reads snake_case DTOs and defaults unknown sync status to skipped', () => {
    const s = normalizeSubmission({
      id: 's2',
      crm_lead_id: 'l1',
      crm_sync_status: 'weird',
      crm_sync_error: null,
    })
    expect(s.crm_lead_id).toBe('l1')
    expect(s.crm_sync_status).toBe('skipped')
    expect(s.crm_sync_error).toBeNull()
    expect(s.submitted_data).toEqual({})
  })
})

describe('normalizeForm — CRM fields', () => {
  it('maps create_crm_lead and lead_owner_user_id from both shapes', () => {
    expect(normalizeForm({ ID: 'f', CreateCRMLead: true, LeadOwnerUserID: '' })).toMatchObject({
      create_crm_lead: true,
      lead_owner_user_id: null,
    })
    expect(
      normalizeForm({ id: 'f', create_crm_lead: false, lead_owner_user_id: 'u1' }),
    ).toMatchObject({
      create_crm_lead: false,
      lead_owner_user_id: 'u1',
    })
  })
})

describe('normalizeForm — fields', () => {
  it('maps PascalCase Fields sorted by SortOrder, null/missing options become []', () => {
    const f = normalizeForm({
      ID: 'f',
      Fields: [
        { ID: 'b', Key: 'email', Type: 'email', Label: 'Email', IsRequired: true, SortOrder: 2 },
        {
          ID: 'a',
          Key: 'size',
          Type: 'select',
          Label: 'Ukuran',
          Options: ['1–10'],
          Placeholder: 'x',
          IsRequired: false,
          SortOrder: 1,
        },
        { ID: 'c', Key: 'n', Type: 'text', Label: 'N', Options: null, SortOrder: 3 },
      ],
    })
    expect(f.fields?.map((x) => x.key)).toEqual(['size', 'email', 'n'])
    expect(f.fields?.[0]).toMatchObject({ options: ['1–10'], placeholder: 'x', required: false })
    expect(f.fields?.[1]).toMatchObject({ required: true, options: [] })
    expect(f.fields?.[2]!.options).toEqual([])
  })

  it('maps snake_case fields and keeps fields undefined when absent', () => {
    expect(
      normalizeForm({ id: 'f', fields: [{ key: 'k', type: 'text', label: 'K', required: true }] })
        .fields,
    ).toMatchObject([{ key: 'k', required: true }])
    expect(normalizeForm({ id: 'f' }).fields).toBeUndefined()
    expect(normalizeForm({ ID: 'f', Fields: [] }).fields).toEqual([])
  })
})

describe('landingApi — submissions', () => {
  beforeEach(() => vi.clearAllMocks())

  it('listSubmissions normalises a bare array and sends params', async () => {
    httpGet.mockResolvedValue({
      data: { success: true, data: [{ ID: 's1', CRMSyncStatus: 'created' }] },
    })
    const res = await landingApi.listSubmissions({ page: 2, per_page: 20, landing_page_id: 'p1' })
    expect(httpGet).toHaveBeenCalledWith('/admin/landing-submissions', {
      params: { page: 2, per_page: 20, landing_page_id: 'p1' },
    })
    expect(res.data[0]!.id).toBe('s1')
    expect(res.meta.total).toBe(1)
  })

  it('retrySubmissionCrmSync posts and normalises', async () => {
    httpPost.mockResolvedValue({
      data: { success: true, data: { ID: 's1', CRMSyncStatus: 'merged' } },
    })
    const res = await landingApi.retrySubmissionCrmSync('s1')
    expect(httpPost).toHaveBeenCalledWith('/admin/landing-submissions/s1/crm-sync', undefined)
    expect(res.crm_sync_status).toBe('merged')
  })

  it('submitPublicForm sends Idempotency-Key and throws SubmitFormError with status', async () => {
    httpPost.mockResolvedValueOnce({ data: { success: true } })
    await landingApi.submitPublicForm(
      'f1',
      { fields: { name: 'A' }, consent: true, website: '', context: {} },
      'key-1',
    )
    expect(httpPost).toHaveBeenCalledWith(
      '/public/landing/forms/f1/submissions',
      { fields: { name: 'A' }, consent: true, website: '', context: {} },
      { headers: { 'Idempotency-Key': 'key-1' } },
    )

    httpPost.mockRejectedValueOnce({ response: { status: 429, data: { code: 'RATE_LIMITED' } } })
    await expect(
      landingApi.submitPublicForm(
        'f1',
        { fields: {}, consent: true, website: '', context: {} },
        'k',
      ),
    ).rejects.toMatchObject({ name: 'SubmitFormError', status: 429, code: 'RATE_LIMITED' })
  })
})

describe('normalizeForm — aksi setelah kirim & default field', () => {
  it('reads PascalCase after-submit config', () => {
    expect(
      normalizeForm({
        ID: 'f',
        AfterSubmit: 'whatsapp',
        WhatsAppNumber: '6281234567890',
        WhatsAppMessage: 'Halo',
      }),
    ).toMatchObject({
      after_submit: 'whatsapp',
      whatsapp_number: '6281234567890',
      whatsapp_message: 'Halo',
    })
  })

  it('defaults to message, or redirect when an old backend only sends redirect_url', () => {
    expect(normalizeForm({}).after_submit).toBe('message')
    expect(normalizeForm({ after_submit: 'popup' }).after_submit).toBe('message')
    expect(normalizeForm({ RedirectURL: '/ok' }).after_submit).toBe('redirect')
    expect(normalizeForm({}).whatsapp_number).toBeNull()
  })

  it('maps field default_value from both casings', () => {
    expect(normalizeFormField({ DefaultValue: 'X' }).default_value).toBe('X')
    expect(normalizeFormField({ default_value: 'Y' }).default_value).toBe('Y')
    expect(normalizeFormField({}).default_value).toBe('')
  })
})

describe('landingApi.submitPublicForm — missing_fields', () => {
  it('exposes missing_fields from a 422 response', async () => {
    httpPost.mockRejectedValueOnce({
      response: {
        status: 422,
        data: { code: 'VALIDATION_ERROR', message: 'x', data: { missing_fields: ['email'] } },
      },
    })
    const err = await landingApi
      .submitPublicForm('f', { fields: {}, consent: true, website: '', context: {} }, 'k')
      .catch((e: unknown) => e)
    expect(err).toBeInstanceOf(SubmitFormError)
    expect((err as SubmitFormError).missingFields).toEqual(['email'])
  })

  it('defaults missingFields to []', () => {
    expect(new SubmitFormError(500, 'X').missingFields).toEqual([])
  })
})
