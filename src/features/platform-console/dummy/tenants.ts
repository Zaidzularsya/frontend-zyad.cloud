const PLANS = ['Free', 'Starter', 'Bisnis']
const BASE_DATE = Date.UTC(2026, 11, 1)
const DAY_MS = 86_400_000

function hash(id: string): number {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return h
}

// DUMMY(P-01): paket aktif, jumlah pengguna, aktivitas terakhir
export function sampleTenantListExtras(id: string): {
  plan: string
  users: number
  lastActivity: string
} {
  const h = hash(id)
  return {
    plan: PLANS[h % PLANS.length]!,
    users: (h % 40) + 1,
    lastActivity: new Date(BASE_DATE - (h % 30) * DAY_MS).toISOString(),
  }
}
