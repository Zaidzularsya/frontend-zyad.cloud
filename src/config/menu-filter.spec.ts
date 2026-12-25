import { Globe } from 'lucide-vue-next'
import { describe, expect, it } from 'vitest'

import { filterMenuByPermission } from './menu-filter'
import type { MenuGroup } from './menu'

const groups: MenuGroup[] = [
  {
    label: 'A',
    items: [
      { label: 'Bebas', route: 'a', icon: Globe },
      { label: 'Terkunci', route: 'b', icon: Globe, permission: 'lead.read' },
      {
        label: 'Induk',
        icon: Globe,
        children: [
          { label: 'C1', route: 'c1', permission: 'lead.read' },
          { label: 'C2', route: 'c2', permission: 'deal.read' },
        ],
      },
    ],
  },
  { label: 'B', items: [{ label: 'X', route: 'x', icon: Globe, permission: 'deal.read' }] },
]

describe('filterMenuByPermission', () => {
  it('item tanpa permission tetap tampil; item terkunci dibuang; grup kosong dibuang', () => {
    const out = filterMenuByPermission(groups, [])
    expect(out.map((g) => g.label)).toEqual(['A'])
    expect(out[0]!.items.map((i) => i.label)).toEqual(['Bebas'])
  })

  it('child difilter, induk tanpa route dan tanpa child dibuang', () => {
    const out = filterMenuByPermission(groups, ['lead.read'])
    expect(out[0]!.items.map((i) => i.label)).toEqual(['Bebas', 'Terkunci', 'Induk'])
    expect(out[0]!.items[2]!.children?.map((c) => c.label)).toEqual(['C1'])
  })

  it('induk dengan route tetap tampil walau semua child terfilter (perilaku lama)', () => {
    const g: MenuGroup[] = [
      {
        label: 'G',
        items: [
          {
            label: 'P',
            route: 'p',
            icon: Globe,
            children: [{ label: 'K', route: 'k', permission: 'deal.read' }],
          },
        ],
      },
    ]
    expect(filterMenuByPermission(g, [])[0]!.items[0]!.children).toEqual([])
  })
})
