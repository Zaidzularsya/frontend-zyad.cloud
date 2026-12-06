export type DeviceKind = 'mobile' | 'desktop' | 'unknown'

export function deviceKind(userAgent: string): DeviceKind {
  if (!userAgent) return 'unknown'
  return /Mobi|Android|iPhone|iPad/i.test(userAgent) ? 'mobile' : 'desktop'
}
