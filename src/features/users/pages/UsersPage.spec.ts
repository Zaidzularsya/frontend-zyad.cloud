import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'

const route = vi.hoisted(() => ({ path: '/platform/users' }))

vi.mock('@/features/users/api/users.api', () => ({
  usersApi: { list: vi.fn().mockResolvedValue({ data: [], meta: { total: 0, total_pages: 1 } }) },
}))
vi.mock('vue-router', () => ({
  useRoute: () => route,
  useRouter: () => ({ push: vi.fn() }),
}))

import UsersPage from './UsersPage.vue'

async function render(path: string) {
  route.path = path
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const w = mount(UsersPage, {
    global: {
      plugins: [[VueQueryPlugin, { queryClient: client }]],
      stubs: { UsersTable: true },
    },
  })
  await flushPromises()
  return w
}

describe('UsersPage', () => {
  it('memakai judul Pengguna di mode platform', async () => {
    const w = await render('/platform/users')
    expect(w.get('h1').text()).toBe('Pengguna')
    expect(w.text()).toContain('Semua akun di Zyad Cloud, lintas tenant.')
  })

  it('mempertahankan judul Users di /app', async () => {
    const w = await render('/app/users')
    expect(w.get('h1').text()).toBe('Users')
  })
})
