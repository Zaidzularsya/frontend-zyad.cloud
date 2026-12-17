import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia, setActivePinia } from 'pinia'

const push = vi.hoisted(() => vi.fn())
const orgList = vi.hoisted(() => vi.fn())
const userList = vi.hoisted(() => vi.fn())

vi.mock('vue-router', () => ({
  useRouter: () => ({ push }),
  useRoute: () => ({ path: '/platform/dashboard' }),
}))
vi.mock('@/features/platform/api/organizations.api', () => ({
  platformOrganizationsApi: { list: orgList },
}))
vi.mock('@/features/users/api/users.api', () => ({ usersApi: { list: userList } }))

import { useAuthStore } from '@/stores/auth.store'
import { useCommandPalette } from '../composables/useCommandPalette'
import CommandPalette from './CommandPalette.vue'

let wrapper: VueWrapper | null = null

function mountPalette(permissions: string[]) {
  setActivePinia(createPinia())
  useAuthStore().user = { name: 'Budi', email: 'b@x.id', permissions } as never
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  wrapper = mount(CommandPalette, {
    attachTo: document.body,
    global: { plugins: [[VueQueryPlugin, { queryClient: client }]] },
  })
  return wrapper
}

const input = () => document.body.querySelector<HTMLInputElement>('input[role="combobox"]')!

async function type(value: string) {
  input().value = value
  input().dispatchEvent(new Event('input'))
  await vi.advanceTimersByTimeAsync(300)
  await flushPromises()
}

describe('CommandPalette', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    push.mockReset()
    orgList.mockReset().mockResolvedValue({ data: [], meta: {} })
    userList.mockReset().mockResolvedValue({ data: [], meta: {} })
    useCommandPalette().hide()
  })
  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    vi.useRealTimers()
  })

  it('Ctrl+K membuka dialog dengan fokus di input dan hint saat kosong', async () => {
    mountPalette(['invoice.read'])
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))
    await flushPromises()
    expect(input()).toBeTruthy()
    expect(document.activeElement).toBe(input())
    expect(document.body.textContent).toContain('Ketik untuk mencari tenant, pengguna, atau menu')
  })

  it('grup Menu hanya berisi item yang boleh dilihat user', async () => {
    mountPalette(['invoice.read', 'platform.console.access'])
    useCommandPalette().show()
    await flushPromises()
    await type('inv')
    expect(document.body.textContent).toContain('Menu')
    expect(document.body.textContent).toContain('Invoice')
    wrapper!.unmount()

    mountPalette(['platform.console.access'])
    useCommandPalette().show()
    await flushPromises()
    await type('inv')
    expect(document.body.textContent).not.toContain('Invoice')
  })

  it('tidak memanggil API tenant/pengguna tanpa permission', async () => {
    mountPalette(['invoice.read'])
    useCommandPalette().show()
    await flushPromises()
    await type('abc')
    expect(orgList).not.toHaveBeenCalled()
    expect(userList).not.toHaveBeenCalled()
  })

  it('memanggil API dengan search dan per_page 5 bila punya permission', async () => {
    orgList.mockResolvedValue({ data: [{ id: 'o1', name: 'Acme', slug: 'acme' }], meta: {} })
    userList.mockResolvedValue({ data: [{ id: 'u1', name: 'Andi', email: 'a@x.id' }], meta: {} })
    mountPalette(['platform.organization.read', 'user.read'])
    useCommandPalette().show()
    await flushPromises()
    await type('ac')
    expect(orgList).toHaveBeenCalledWith({ search: 'ac', per_page: 5 })
    expect(userList).toHaveBeenCalledWith({ page: 1, search: 'ac', per_page: 5 })
    expect(document.body.textContent).toContain('Acme')
    expect(document.body.textContent).toContain('Andi')
  })

  it('panah bawah + Enter menavigasi ke item tersorot', async () => {
    orgList.mockResolvedValue({ data: [{ id: 'o1', name: 'Acme', slug: 'acme' }], meta: {} })
    mountPalette(['platform.organization.read'])
    useCommandPalette().show()
    await flushPromises()
    await type('acme')
    const options = document.body.querySelectorAll('[role="option"]')
    const tenantIndex = Array.from(options).findIndex((o) => o.textContent?.includes('Acme'))
    expect(tenantIndex).toBeGreaterThanOrEqual(0)
    for (let i = 0; i < tenantIndex; i++) {
      input().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    }
    input().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    input().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
    await flushPromises()
    input().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await flushPromises()
    expect(push).toHaveBeenCalledWith({
      name: 'platform-tenant-detail',
      params: { id: 'o1' },
    })
    expect(useCommandPalette().open.value).toBe(false)
  })

  it('pengguna menavigasi ke detail pengguna', async () => {
    userList.mockResolvedValue({ data: [{ id: 'u1', name: 'Zzz', email: 'z@x.id' }], meta: {} })
    mountPalette(['user.read'])
    useCommandPalette().show()
    await flushPromises()
    await type('zzz')
    const el = Array.from(document.body.querySelectorAll<HTMLElement>('[role="option"]')).find(
      (o) => o.textContent?.includes('Zzz'),
    )!
    el.click()
    expect(push).toHaveBeenCalledWith({ name: 'platform-user-detail', params: { id: 'u1' } })
  })

  it('Escape menutup dan fokus kembali ke pemicu', async () => {
    const trigger = document.createElement('button')
    document.body.appendChild(trigger)
    trigger.focus()
    mountPalette([])
    useCommandPalette().show()
    await flushPromises()
    expect(document.activeElement).toBe(input())
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(useCommandPalette().open.value).toBe(false)
    expect(document.activeElement).toBe(trigger)
    trigger.remove()
  })

  it('API tenant gagal menampilkan pesan tanpa menjatuhkan grup lain', async () => {
    orgList.mockRejectedValue(new Error('boom'))
    userList.mockResolvedValue({ data: [{ id: 'u1', name: 'Zzz', email: 'z@x.id' }], meta: {} })
    mountPalette(['platform.organization.read', 'user.read'])
    useCommandPalette().show()
    await flushPromises()
    await type('zzz')
    expect(document.body.textContent).toContain('Gagal memuat tenant')
    expect(document.body.textContent).toContain('Zzz')
  })
})
