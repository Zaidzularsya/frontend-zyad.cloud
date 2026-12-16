import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia, setActivePinia } from 'pinia'

const userList = vi.hoisted(() => vi.fn())
const userCreate = vi.hoisted(() => vi.fn())
const assignRole = vi.hoisted(() => vi.fn())
const removeRole = vi.hoisted(() => vi.fn())
const updateStatus = vi.hoisted(() => vi.fn())
const listRoles = vi.hoisted(() => vi.fn())
const getMatrix = vi.hoisted(() => vi.fn())

vi.mock('@/features/users/api/users.api', () => ({
  usersApi: {
    list: userList,
    create: userCreate,
    assignRole,
    removeRole,
    updateStatus,
  },
}))
vi.mock('@/features/rbac/api/rbac.api', () => ({
  rbacApi: { listRoles, getPermissionMatrix: getMatrix },
}))
vi.mock('vue-router', () => ({
  RouterLink: { props: ['to'], template: '<a :href="String(to.name ?? to)"><slot /></a>' },
}))

import { useToast } from '@/components/ui/toast'
import { useAuthStore } from '@/stores/auth.store'
import TeamPage from './TeamPage.vue'

const ROLES = [
  ['r-super', 'super_admin', 'Super Admin'],
  ['r-support', 'platform_support', 'Support'],
  ['r-sales', 'platform_sales', 'Sales'],
  ['r-finance', 'platform_finance', 'Finance'],
  ['r-marketing', 'platform_marketing', 'Marketing'],
].map(([id, slug, name]) => ({ id, slug, name, is_system: true }))

const ME = {
  id: 'u-me',
  name: 'Saya Admin',
  email: 'me@x.id',
  status: 'active',
  roles: ['super_admin'],
}
const BUDI = {
  id: 'u-budi',
  name: 'Budi Support',
  email: 'budi@x.id',
  status: 'active',
  roles: ['platform_support'],
}

let wrapper: VueWrapper | null = null

function mountPage(permissions: string[]) {
  setActivePinia(createPinia())
  useAuthStore().user = { id: 'u-me', name: 'Saya', email: 'me@x.id', permissions } as never
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  wrapper = mount(TeamPage, {
    attachTo: document.body,
    global: { plugins: [[VueQueryPlugin, { queryClient: client }]] },
  })
  return wrapper
}

const ALL = ['role.read', 'role.assign', 'user.create', 'user.update_status']

describe('TeamPage', () => {
  beforeEach(() => {
    userList.mockReset().mockImplementation(async (p: { role: string }) => ({
      data: [ME, BUDI].filter((u) => u.roles.includes(p.role)),
      meta: {},
    }))
    userCreate.mockReset().mockResolvedValue({})
    assignRole.mockReset().mockResolvedValue({})
    removeRole.mockReset().mockResolvedValue({})
    updateStatus.mockReset().mockResolvedValue({})
    listRoles.mockReset().mockResolvedValue(ROLES)
    getMatrix.mockReset().mockResolvedValue({
      roles: ROLES,
      permissions: [],
      matrix: { 'r-support': { a: 'all', b: 'all' }, 'r-finance': { a: 'all' } },
    })
  })
  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    document.body.innerHTML = ''
  })

  it('tab Staf menampilkan pemegang role platform dengan label peran', async () => {
    const w = mountPage(ALL)
    await flushPromises()
    expect(userList).toHaveBeenCalledTimes(5)
    expect(userList.mock.calls.map((c) => c[0].role)).toEqual([
      'super_admin',
      'platform_support',
      'platform_sales',
      'platform_finance',
      'platform_marketing',
    ])
    expect(w.text()).toContain('Budi Support')
    expect(w.text()).toContain('Support')
    expect(w.text()).toContain('Saya Admin')
    expect(w.text()).toContain('Super Admin')
  })

  it('memilih peran Finance memanggil assign tanpa organization_id', async () => {
    const w = mountPage(ALL)
    await flushPromises()
    const select = w.get('select[aria-label="Tambah peran untuk Budi Support"]')
    await select.setValue('r-finance')
    await flushPromises()
    expect(assignRole).toHaveBeenCalledWith('u-budi', { role_id: 'r-finance' })
  })

  it('cabut Super Admin pada akun sendiri dinonaktifkan dengan keterangan', async () => {
    const w = mountPage(ALL)
    await flushPromises()
    const btn = w.get('button[aria-label="Cabut peran Super Admin dari Saya Admin"]')
    expect(btn.attributes('disabled')).toBeDefined()
    expect(btn.attributes('aria-describedby')).toBe('self-revoke-note')
    expect(w.get('#self-revoke-note').text()).toContain('Anda tidak bisa mencabut peran')
    expect(w.text()).toContain('Anda tidak bisa mencabut peran Super Admin dari akun sendiri')
  })

  it('cabut peran meminta konfirmasi lalu memanggil removeRole', async () => {
    const w = mountPage(ALL)
    await flushPromises()
    await w.get('button[aria-label="Cabut peran Support dari Budi Support"]').trigger('click')
    expect(removeRole).not.toHaveBeenCalled()
    const confirm = [...document.body.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Cabut peran',
    )!
    confirm.click()
    await flushPromises()
    expect(removeRole).toHaveBeenCalledWith('u-budi', 'r-support')
  })

  it('menonaktifkan staf meminta konfirmasi dan menampilkan pesan PLATFORM_STAFF_PROTECTED', async () => {
    updateStatus.mockRejectedValue({
      response: { data: { message: 'x', error: { code: 'PLATFORM_STAFF_PROTECTED' } } },
    })
    const w = mountPage(ALL)
    await flushPromises()
    await w.get('button[aria-label="Nonaktifkan Budi Support"]').trigger('click')
    const confirm = [...document.body.querySelectorAll('button')]
      .filter((b) => b.textContent?.trim() === 'Nonaktifkan')
      .at(-1)!
    confirm.click()
    await flushPromises()
    expect(updateStatus).toHaveBeenCalledWith('u-budi', {
      status: 'suspended',
      reason: expect.any(String),
    })
    expect(
      useToast()
        .toasts.value.map((t) => t.message)
        .join(' '),
    ).toContain('hanya dapat diubah oleh Super Admin')
  })

  async function failAssign(rejection: unknown) {
    assignRole.mockRejectedValue(rejection)
    const w = mountPage(ALL)
    await flushPromises()
    await w.get('select[aria-label="Tambah peran untuk Budi Support"]').setValue('r-finance')
    await flushPromises()
    return useToast().toasts.value.map((t) => t.message)
  }

  it('HTTP 403 dipetakan ke pesan izin berbahasa Indonesia', async () => {
    const msgs = await failAssign({
      response: { status: 403, data: { message: 'insufficient permissions' } },
    })
    expect(msgs).toContain('Anda tidak punya izin untuk tindakan ini.')
    expect(msgs.join(' ')).not.toContain('insufficient')
  })

  it('error lain memakai fallback Indonesia, bukan pesan backend', async () => {
    const msgs = await failAssign({
      response: { status: 500, data: { message: 'internal server error' } },
    })
    expect(msgs).toContain('Gagal menambahkan peran.')
    expect(msgs.join(' ')).not.toContain('internal server error')
  })

  it('undang staf mengirim role global tanpa organization_id', async () => {
    const w = mountPage(ALL)
    await flushPromises()
    await w.get('button[data-test="invite"]').trigger('click')
    const body = document.body
    const set = (sel: string, v: string) => {
      const el = body.querySelector<HTMLInputElement | HTMLSelectElement>(sel)!
      el.value = v
      el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input'))
    }
    set('#invite-name', 'Sari')
    set('#invite-email', 'sari@x.id')
    set('#invite-role', 'r-sales')
    body
      .querySelector<HTMLFormElement>('form[data-test="invite-form"]')!
      .dispatchEvent(new Event('submit', { cancelable: true }))
    await flushPromises()
    expect(userCreate).toHaveBeenCalledWith({
      name: 'Sari',
      email: 'sari@x.id',
      roles: [{ role_id: 'r-sales' }],
      send_invitation: true,
    })
  })

  it('tanpa izin tulis tidak ada tombol aksi', async () => {
    const w = mountPage(['role.read'])
    await flushPromises()
    expect(w.find('button[data-test="invite"]').exists()).toBe(false)
    expect(w.find('select[aria-label^="Tambah peran"]').exists()).toBe(false)
    expect(w.find('button[aria-label^="Cabut peran"]').exists()).toBe(false)
    expect(w.find('button[aria-label^="Nonaktifkan"]').exists()).toBe(false)
  })

  it('state kosong dan error', async () => {
    userList.mockResolvedValue({ data: [], meta: {} })
    const w = mountPage(ALL)
    await flushPromises()
    expect(w.text()).toContain('Belum ada staf platform')
    wrapper?.unmount()
    userList.mockRejectedValue(new Error('x'))
    const w2 = mountPage(ALL)
    await flushPromises()
    expect(w2.text()).toContain('Gagal memuat staf')
  })

  it('state memuat', () => {
    userList.mockReturnValue(new Promise(() => {}))
    const w = mountPage(ALL)
    expect(w.text()).toContain('Memuat')
  })

  it('tab Peran menampilkan lima peran, jumlah izin, dan tautan RBAC', async () => {
    const w = mountPage(ALL)
    await flushPromises()
    await w.get('#team-tab-roles').trigger('click')
    await flushPromises()
    const panel = w.get('#team-panel-roles')
    for (const n of ['Super Admin', 'Support', 'Sales', 'Finance', 'Marketing'])
      expect(panel.text()).toContain(n)
    expect(panel.text()).toContain('2 izin')
    expect(panel.text()).toContain('1 izin')
    expect(panel.text()).toContain('Atur izin lanjutan')
  })
})
