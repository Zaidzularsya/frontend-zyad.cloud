import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mutateAsync = vi.fn()
const quota = ref<{ quota_bytes: number | null; default_bytes: number; used_bytes: number } | null>(
  null,
)

vi.mock('@/features/social-moderation/api/moderation.queries', () => ({
  useUserQuotaQuery: () => ({ data: quota, isLoading: ref(false) }),
  useSetUserQuotaMutation: () => ({ mutateAsync, isPending: ref(false) }),
}))

import UserQuotaDialog from './UserQuotaDialog.vue'

async function fill(selector: string, value: string) {
  const el = document.body.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!
  el.value = value
  el.dispatchEvent(new Event('input'))
  await flushPromises()
}

async function save() {
  document.body.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'))
  await flushPromises()
}

describe('UserQuotaDialog', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
    mutateAsync.mockReset().mockResolvedValue(undefined)
    quota.value = { quota_bytes: 5 * 1024 * 1024, default_bytes: 1024, used_bytes: 10 }
    mount(UserQuotaDialog, { props: { userId: 'u1' }, attachTo: document.body })
  })

  it('sends null (reset to default) when the field is cleared', async () => {
    await fill('[data-test="quota-mb"]', '')
    await fill('[data-test="quota-reason"]', 'Kembalikan ke bawaan')
    await save()
    expect(mutateAsync).toHaveBeenCalledWith({
      userId: 'u1',
      quotaBytes: null,
      reason: 'Kembalikan ke bawaan',
    })
  })

  it('keeps an explicit 0', async () => {
    await fill('[data-test="quota-mb"]', '0')
    await fill('[data-test="quota-reason"]', 'Blokir upload')
    await save()
    expect(mutateAsync.mock.calls[0]![0].quotaBytes).toBe(0)
  })

  it('keeps the exact stored bytes when only the reason is filled', async () => {
    quota.value = { quota_bytes: 5 * 1024 * 1024 + 123, default_bytes: 1024, used_bytes: 10 }
    await flushPromises()
    await fill('[data-test="quota-reason"]', 'Cek')
    await save()
    expect(mutateAsync.mock.calls[0]![0].quotaBytes).toBe(5 * 1024 * 1024 + 123)
  })
})
