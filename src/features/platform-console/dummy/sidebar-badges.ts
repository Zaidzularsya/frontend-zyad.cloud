// Jumlah contoh untuk badge antrean sidebar; hanya dipakai bila isConsoleDummyEnabled().
export const dummySidebarBadges = {
  // DUMMY(P-12)
  'notification-failed': 7,
  // DUMMY(P-03)
  'payout-pending': 3,
} as const

// Rujukan item pending API untuk title penanda "Data contoh" di sidebar.
export const dummySidebarBadgePending = {
  'notification-failed': 'P-12',
  'payout-pending': 'P-03',
} as const
