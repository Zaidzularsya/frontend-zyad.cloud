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

export interface SampleTenantMember {
  name: string
  email: string
  role: string
  status: 'active' | 'invited' | 'suspended'
  lastLoginAt: string | null
}

// DUMMY(P-07): GET /platform/organizations/:id/members
export function sampleTenantMembers(id: string): SampleTenantMember[] {
  const h = hash(id)
  const day = (n: number) => new Date(BASE_DATE - ((h + n) % 20) * DAY_MS).toISOString()
  return [
    {
      name: 'Rina Pratama',
      email: 'rina@example.test',
      role: 'Owner',
      status: 'active',
      lastLoginAt: day(1),
    },
    {
      name: 'Dewi Lestari',
      email: 'dewi@example.test',
      role: 'Admin',
      status: 'active',
      lastLoginAt: day(5),
    },
    {
      name: 'Agus Santoso',
      email: 'agus@example.test',
      role: 'Sales',
      status: 'suspended',
      lastLoginAt: day(9),
    },
    {
      name: 'Sari Wulandari',
      email: 'sari@example.test',
      role: 'Sales',
      status: 'invited',
      lastLoginAt: null,
    },
  ]
}

export interface SampleTenantDomain {
  host: string
  type: 'subdomain' | 'custom'
  status: 'active' | 'pending' | 'failed'
  ssl: 'active' | 'pending' | 'not_required' | 'failed'
  primary: boolean
}

// DUMMY(P-08): GET /platform/organizations/:id/domains
export function sampleTenantDomains(id: string): SampleTenantDomain[] {
  const slug =
    id
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 12) || 'tenant'
  return [
    {
      host: `${slug}.zyad.cloud`,
      type: 'subdomain',
      status: 'active',
      ssl: 'not_required',
      primary: true,
    },
    {
      host: `contoh-${slug}.example.test`,
      type: 'custom',
      status: 'pending',
      ssl: 'pending',
      primary: false,
    },
  ]
}

export interface SampleTenantEntitlement {
  featureKey: string
  name: string
  source: 'contract' | 'platform_override' | 'free_plan'
  status: 'active' | 'inactive'
  limit: string
  until: string | null
}

// DUMMY(P-17): daftar entitlement efektif per tenant
export function sampleTenantEntitlements(id: string): SampleTenantEntitlement[] {
  const h = hash(id)
  return [
    {
      featureKey: 'crm.contacts',
      name: 'Kontak CRM',
      source: 'contract',
      status: 'active',
      limit: `${500 + (h % 5) * 100} kontak`,
      until: new Date(BASE_DATE + 180 * DAY_MS).toISOString(),
    },
    {
      featureKey: 'landing.custom_domain',
      name: 'Domain kustom',
      source: 'platform_override',
      status: 'active',
      limit: 'Aktif',
      until: new Date(BASE_DATE + 30 * DAY_MS).toISOString(),
    },
    {
      featureKey: 'storage.quota',
      name: 'Kuota storage',
      source: 'free_plan',
      status: 'inactive',
      limit: '1 GB',
      until: null,
    },
  ]
}

export interface SampleTenantContract {
  number: string
  plan: string
  period: string
  status: 'active' | 'ended'
}

// DUMMY(P-02): riwayat kontrak per workspace
export function sampleTenantContracts(id: string): SampleTenantContract[] {
  const h = hash(id)
  return [
    {
      number: `CT-2026-${String(1000 + (h % 900))}`,
      plan: PLANS[(h + 1) % PLANS.length]!,
      period: '1 Jan 2026 - 31 Des 2026',
      status: 'active',
    },
    {
      number: `CT-2025-${String(1000 + ((h + 7) % 900))}`,
      plan: PLANS[h % PLANS.length]!,
      period: '1 Jan 2025 - 31 Des 2025',
      status: 'ended',
    },
  ]
}
