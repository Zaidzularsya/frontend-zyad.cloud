/**
 * Data contoh (dummy) di console hanya aktif bila `VITE_CONSOLE_DUMMY_DATA`
 * bernilai tepat `'true'`. Nilai lain (`'1'`, kosong, `'TRUE'`) sengaja tidak
 * mengaktifkan, supaya production tidak pernah menampilkan data palsu karena
 * salah ketik di env.
 */
export function isConsoleDummyEnabled(
  env: Record<string, string | undefined> = import.meta.env,
): boolean {
  return env.VITE_CONSOLE_DUMMY_DATA === 'true'
}
