import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref, type Ref } from 'vue'

const selfOrgRefs: Ref<string>[] = []
const updateSelf = vi.fn().mockResolvedValue([])
const tenant = vi.hoisted(() => ({ activeTenantId: 'org-active' as string | null }))

vi.mock('@/features/notifications/api/notifications.queries', () => ({
  useMyNotificationPreferencesQuery: (orgId: Ref<string>) => {
    selfOrgRefs.push(orgId)
    return {
      data: ref([{ event_type: 'invoice.paid', channel: 'email', is_enabled: true }]),
      refetch: vi.fn().mockResolvedValue({}),
    }
  },
  useAdminUserNotificationPreferencesQuery: () => ({
    data: ref(undefined),
    refetch: vi.fn().mockResolvedValue({}),
  }),
  useUpdateMyNotificationPreferencesMutation: () => ({
    mutateAsync: updateSelf,
    isPending: ref(false),
  }),
  useUpdateUserNotificationPreferencesMutation: () => ({
    mutateAsync: vi.fn(),
    isPending: ref(false),
  }),
}))
vi.mock('@/stores/tenant.store', () => ({ useTenantStore: () => tenant }))

import NotificationPreferencePanel from './NotificationPreferencePanel.vue'

describe('NotificationPreferencePanel', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    selfOrgRefs.length = 0
    tenant.activeTenantId = 'org-active'
  })

  it('self mode: Indonesian copy, no raw Organization ID input, active tenant used', async () => {
    const wrapper = mount(NotificationPreferencePanel, { props: { mode: 'self' } })
    await flushPromises()
    const text = wrapper.text()
    expect(text).toContain('Preferensi notifikasi saya')
    expect(text).not.toContain('My preferences')
    expect(text).not.toContain('Organization ID')
    expect(wrapper.find('input[placeholder*="Organization ID"]').exists()).toBe(false)
    expect(selfOrgRefs[0]!.value).toBe('org-active')

    await wrapper.find('[data-testid="save-self-preferences"]').trigger('click')
    await flushPromises()
    expect(updateSelf).toHaveBeenCalledWith({
      organizationId: 'org-active',
      payload: {
        preferences: [{ event_type: 'invoice.paid', channel: 'email', is_enabled: true }],
      },
    })
  })

  it('self mode without an active tenant uses global preferences', async () => {
    tenant.activeTenantId = null
    mount(NotificationPreferencePanel, { props: { mode: 'self' } })
    await flushPromises()
    expect(selfOrgRefs[0]!.value).toBe('')
  })

  it('full mode keeps the Organization ID input and admin card', async () => {
    const wrapper = mount(NotificationPreferencePanel)
    await flushPromises()
    expect(wrapper.text()).toContain('My preferences')
    expect(wrapper.text()).toContain('Admin user override')
    expect(wrapper.findAll('input[placeholder="Organization ID (optional)"]')).toHaveLength(2)
    expect(selfOrgRefs[0]!.value).toBe('')
  })
})
