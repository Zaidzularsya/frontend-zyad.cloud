// Penanda modul selesai, disimpan per peserta dan batch di browser ini.

export function curriculumProgressKey(userId: string | undefined, batchId: string): string {
  return `zyad_talent_curriculum_done:${userId || 'guest'}:${batchId || 'none'}`
}

export function readCompletedMaterialIds(userId: string | undefined, batchId: string): Set<string> {
  if (!batchId || typeof window === 'undefined') return new Set()
  try {
    const raw = window.localStorage.getItem(curriculumProgressKey(userId, batchId))
    if (!raw) return new Set()
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return new Set()
    return new Set(parsed.filter((item): item is string => typeof item === 'string'))
  } catch {
    return new Set()
  }
}

export function writeCompletedMaterialIds(
  userId: string | undefined,
  batchId: string,
  ids: Set<string>,
): void {
  if (!batchId || typeof window === 'undefined') return
  try {
    window.localStorage.setItem(
      curriculumProgressKey(userId, batchId),
      JSON.stringify(Array.from(ids)),
    )
  } catch {
    // Ignore storage quota errors
  }
}
