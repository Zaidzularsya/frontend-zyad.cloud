import { describe, expect, it } from 'vitest'

import { migrateLegacyCareer } from './talent-career-state'

describe('migrateLegacyCareer', () => {
  it('membuang data contoh, kontrak, dan rekening, lalu mempertahankan isian peserta', () => {
    const result = migrateLegacyCareer(
      JSON.stringify({
        skills: [
          { id: 'sk-1', name: 'Contoh', category: 'engineering', mastery: 'Mahir' },
          { id: 'sk-1766000000000', name: 'Go', category: 'engineering', mastery: 'Dasar' },
        ],
        portfolioItems: [
          { id: 'pf-1', source: 'proyek_internal', title: 'Contoh', qaScore: 92 },
          { id: 'pf-custom-1', source: 'karya_mandiri', title: 'Karya saya', stack: [] },
        ],
        contracts: [{ id: 'ctr-1' }],
        bankAccount: { accountNumber: '123' },
      }),
    )
    expect(Object.keys(result)).toEqual(['skills', 'portfolioItems'])
    expect(result.skills.map((s) => s.name)).toEqual(['Go'])
    expect(result.portfolioItems.map((p) => p.title)).toEqual(['Karya saya'])
    expect(result.portfolioItems[0]).not.toHaveProperty('source')
  })
})
