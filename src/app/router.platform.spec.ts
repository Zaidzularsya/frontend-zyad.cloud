import { createPinia, setActivePinia } from 'pinia'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RouteRecordRaw } from 'vue-router'

import { platformMenuGroups, platformRoutePermissions } from '@/config/menu'
import { useAuthStore } from '@/stores/auth.store'
import { useTenantStore } from '@/stores/tenant.store'

// Router mengimpor banyak modul; diimpor sekali di beforeAll dengan timeout longgar agar tes
// pertama tidak flaky saat suite penuh berjalan paralel.
let router: (typeof import('@/app/router'))['router']

type MenuNode = { route?: string; children?: readonly MenuNode[] }

function menuRouteNames(nodes: readonly MenuNode[]): string[] {
  return nodes.flatMap((n) => [...(n.route ? [n.route] : []), ...menuRouteNames(n.children ?? [])])
}

function platformChildren(): RouteRecordRaw[] {
  const platform = router.getRoutes().find((r) => r.path === '/platform' && r.children.length)
  return (platform?.children ?? []) as RouteRecordRaw[]
}

describe('router /platform', () => {
  beforeAll(async () => {
    vi.stubGlobal('scrollTo', vi.fn())
    router = (await import('@/app/router')).router
  }, 30_000)

  beforeEach(() => {
    setActivePinia(createPinia())
    useTenantStore().hydrate(
      [{ id: 'platform-org', name: 'Zyad', slug: 'zyad', organizationType: 'platform' }] as never,
      'platform-org',
    )
  })

  it('setiap route di platformRoutePermissions punya meta.permissions sama dengan peta', () => {
    for (const [name, expected] of Object.entries(platformRoutePermissions)) {
      const record = router.getRoutes().find((r) => r.name === name)
      expect(record, name).toBeDefined()
      expect(record!.meta.permissions, name).toEqual([expected].flat())
    }
  })

  it('Dana Tenant mensyaratkan settlement.manage seperti backend', () => {
    const record = router.getRoutes().find((r) => r.name === 'platform-settlements')
    expect(record?.meta.permissions).toEqual(['settlement.manage'])
  })

  it('platform-mail-senders mensyaratkan platform.mail.sender.read', () => {
    const record = router.getRoutes().find((r) => r.name === 'platform-mail-senders')
    expect(record?.path).toBe('/platform/mail-senders')
    expect(record?.meta.permissions).toEqual(['platform.mail.sender.read'])
  })

  it('platform-tenant-detail mensyaratkan platform.organization.read', () => {
    const record = router.getRoutes().find((r) => r.name === 'platform-tenant-detail')
    expect(record?.path).toBe('/platform/tenants/:id')
    expect(record?.meta.permissions).toEqual(['platform.organization.read'])
  })

  it('platform-user-detail mensyaratkan user.read', () => {
    const record = router.getRoutes().find((r) => r.name === 'platform-user-detail')
    expect(record?.meta.permissions).toEqual(['user.read'])
  })

  it('route kembar /app tidak ikut ditimpa peta platform', () => {
    const app = router.getRoutes().find((r) => r.name === 'crm-leads')
    const platform = router.getRoutes().find((r) => r.name === 'platform-crm-leads')
    expect(app?.meta.permissions).toEqual(['lead.read'])
    expect(platform?.meta.permissions).toEqual(
      [platformRoutePermissions['platform-crm-leads']].flat(),
    )
  })

  it('setiap route pada platformMenuGroups ada di router', () => {
    const names = platformMenuGroups.flatMap((g) => menuRouteNames(g.items))
    expect(names.length).toBeGreaterThan(0)
    for (const name of names) expect(router.hasRoute(name), name).toBe(true)
  })

  it('route baru console terdaftar di bawah /platform', () => {
    const names = platformChildren().map((r) => r.name)
    for (const n of [
      'platform-tenants',
      'platform-team',
      'platform-notification-templates',
      'platform-notification-logs',
    ]) {
      expect(names).toContain(n)
    }
  })

  async function pushAsStaff(path: string) {
    const auth = useAuthStore()
    auth.user = {
      id: 'u1',
      roles: ['platform_support'],
      permissions: [
        'platform.console.access',
        'notification_template.read',
        'notification_log.read',
      ],
    } as never
    auth.initialized = true
    await router.push('/platform/dashboard')
    await router.push(path)
    return router.currentRoute.value
  }

  it('/platform/notifications?tab=logs diarahkan ke platform-notification-logs', async () => {
    const route = await pushAsStaff('/platform/notifications?tab=logs')
    expect(route.name).toBe('platform-notification-logs')
    expect(route.path).toBe('/platform/notification-logs')
  })

  it('/platform/notifications tanpa tab diarahkan ke platform-notification-templates', async () => {
    expect((await pushAsStaff('/platform/notifications')).name).toBe(
      'platform-notification-templates',
    )
    expect((await pushAsStaff('/platform/notifications?tab=templates')).name).toBe(
      'platform-notification-templates',
    )
  })

  it('route notifications di /app tidak berubah', () => {
    expect(router.hasRoute('notifications')).toBe(true)
    expect(router.resolve({ name: 'notifications' }).path).toBe('/app/notifications')
  })

  it('user Sales yang membuka platform-finance-dashboard diarahkan ke forbidden', async () => {
    const auth = useAuthStore()
    auth.user = {
      id: 'u1',
      roles: ['platform_sales'],
      permissions: ['platform.console.access', 'lead.read'],
    } as never
    auth.initialized = true

    await router.push({ name: 'platform-finance-dashboard' })
    expect(router.currentRoute.value.name).toBe('forbidden')
  })
})
