export interface SelectOption {
  value: string
  label: string
}

const TIMEZONES: SelectOption[] = [
  { value: 'Asia/Jakarta', label: 'WIB — Asia/Jakarta' },
  { value: 'Asia/Makassar', label: 'WITA — Asia/Makassar' },
  { value: 'Asia/Jayapura', label: 'WIT — Asia/Jayapura' },
]

const LANGUAGES: SelectOption[] = [
  { value: 'id', label: 'Indonesia' },
  { value: 'en', label: 'English' },
]

// Nilai tersimpan di luar daftar tetap muncul apa adanya agar tidak hilang saat form dibuka.
function withCurrent(base: SelectOption[], current: string): SelectOption[] {
  if (!current || base.some((o) => o.value === current)) return base
  return [...base, { value: current, label: current }]
}

function labelOf(base: SelectOption[], value: string): string {
  return base.find((o) => o.value === value)?.label ?? value
}

export const timezoneOptions = (current: string) => withCurrent(TIMEZONES, current)
export const languageOptions = (current: string) => withCurrent(LANGUAGES, current)
export const timezoneLabel = (value: string) => labelOf(TIMEZONES, value)
export const languageLabel = (value: string) => labelOf(LANGUAGES, value)
