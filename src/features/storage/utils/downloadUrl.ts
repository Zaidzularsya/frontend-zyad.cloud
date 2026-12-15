// URL presigned wajib https. http hanya diterima saat aplikasi sendiri dibuka lewat http (dev lokal).
// Skema lain (javascript:, data:, blob:) ditolak karena masuk ke src/href atau window.open.
export function isSafeDownloadUrl(url: string): boolean {
  if (/^https:/i.test(url)) return true
  return /^http:/i.test(url) && window.location.protocol === 'http:'
}
