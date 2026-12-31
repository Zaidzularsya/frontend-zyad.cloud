import type { AdminTalentApplication, StatusOption } from '../types'

export const optionKey = (o: Pick<StatusOption, 'status' | 'level_result'>) =>
  `${o.status}:${o.level_result}`

type Candidate = Pick<
  AdminTalentApplication,
  'batch_id' | 'next_options' | 'seats_taken' | 'batch_capacity'
>

/**
 * Langkah yang sah untuk SEMUA orang yang dipilih. Pilihannya datang dari backend per orang;
 * di sini hanya diiris, lalu kursi dihitung untuk jumlah orang yang akan masuk per batch.
 */
export function commonNextOptions(apps: readonly Candidate[]): StatusOption[] {
  const [first, ...rest] = apps
  if (!first) return []
  return first.next_options
    .filter((o) =>
      rest.every((a) => a.next_options.some((other) => optionKey(other) === optionKey(o))),
    )
    .map((o) => ({ ...o, seats_full: o.takes_seat && exceedsSeats(apps) }))
}

function exceedsSeats(apps: readonly Candidate[]): boolean {
  const incoming = new Map<string, number>()
  for (const a of apps) incoming.set(a.batch_id, (incoming.get(a.batch_id) ?? 0) + 1)
  return apps.some((a) => a.seats_taken + (incoming.get(a.batch_id) ?? 0) > a.batch_capacity)
}
