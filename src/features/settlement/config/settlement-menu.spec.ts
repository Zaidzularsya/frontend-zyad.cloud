import { describe, expect, it } from 'vitest'

import {
  customerMenuGroups,
  customerOrganizationMenuItems,
  platformMenuGroups,
} from '@/config/menu'

const flat = (groups: typeof platformMenuGroups) =>
  groups.flatMap((g) => g.items.flatMap((i) => [i, ...(i.children ?? [])]))

describe('settlement menu', () => {
  it('admin entry lives only in platform menu, guarded by settlement.manage', () => {
    // Backend /platform/settlements* mensyaratkan settlement.manage.
    const item = flat(platformMenuGroups).find((i) => i.route === 'platform-settlements')
    expect(item?.permission).toBe('settlement.manage')
    expect(flat(customerMenuGroups).some((i) => i.route === 'platform-settlements')).toBe(false)
  })
  it('my balance moved out of the Billing group into the organization menu', () => {
    expect(flat(customerMenuGroups).some((i) => i.route === 'billing-settlement')).toBe(false)
    const item = customerOrganizationMenuItems.find((i) => i.route === 'org-balance')
    expect(item?.permission).toBe('settlement.read')
    expect(flat(platformMenuGroups).some((i) => i.route === 'org-balance')).toBe(false)
  })
})
