import type { RouteLocationNormalized, RouteLocationRaw } from 'vue-router'

export const ACCOUNT_TABS = ['keamanan', 'sesi', 'notifikasi'] as const
export type AccountTab = (typeof ACCOUNT_TABS)[number]

/** Legacy /profile?tab=keamanan|sesi|notifikasi now lives on the account page. */
export function profileTabRedirect(
  to: RouteLocationNormalized,
  accountRouteName: 'account' | 'platform-account',
): RouteLocationRaw | undefined {
  const raw = Array.isArray(to.query.tab) ? to.query.tab[0] : to.query.tab
  const tab = ACCOUNT_TABS.find((item) => item === raw)
  if (!tab) return undefined
  return { name: accountRouteName, query: { tab } }
}

export function settlementRedirect(to: Pick<RouteLocationNormalized, 'query'>): RouteLocationRaw {
  return { name: 'org-balance', query: to.query }
}
