import type { TalentApplicationStatus } from '../types'

export type StageState = 'done' | 'current' | 'upcoming' | 'skipped' | 'unknown'

/** Empat tahap yang dilihat peserta. Urutannya sama dengan kelompok status di halaman Pendaftar. */
export const PARTICIPANT_STAGES = [
  { title: 'Pendaftaran & Seleksi', detail: 'Isi data, lalu kerjakan tugas seleksi.' },
  { title: 'Kelas', detail: 'Minggu 1-4: materi, tugas mandiri, dan evaluasi.' },
  { title: 'Proyek Tim', detail: 'Minggu 5-8: proyek bersama tim.' },
  { title: 'Hasil Akhir', detail: 'Asesmen akhir dan pengumuman kelulusan.' },
] as const

const STATES: Record<TalentApplicationStatus, readonly StageState[]> = {
  registered: ['current', 'upcoming', 'upcoming', 'upcoming'],
  invited: ['current', 'upcoming', 'upcoming', 'upcoming'],
  waitlisted: ['current', 'upcoming', 'upcoming', 'upcoming'],
  accepted: ['done', 'current', 'upcoming', 'upcoming'],
  project: ['done', 'done', 'current', 'upcoming'],
  listener: ['done', 'current', 'skipped', 'upcoming'],
  graduated: ['done', 'done', 'done', 'done'],
  // Alumni bisa berasal dari Tim Proyek atau Pendengar, jadi tahap proyek tidak diklaim.
  alumni: ['done', 'done', 'unknown', 'done'],
  rejected: ['done', 'skipped', 'skipped', 'skipped'],
  withdrawn: ['unknown', 'unknown', 'unknown', 'unknown'],
}

export const STAGE_STATE_LABEL: Record<StageState, string> = {
  done: 'Selesai',
  current: 'Sedang berjalan',
  upcoming: 'Belum mulai',
  skipped: 'Tidak diikuti',
  unknown: '',
}

/** Tahap mengikuti keputusan status, bukan jumlah modul atau tugas yang selesai. */
export function participantStages(status: TalentApplicationStatus | null) {
  const states = status ? STATES[status] : STATES.registered
  return PARTICIPANT_STAGES.map((stage, i) => ({ ...stage, state: states[i] ?? 'unknown' }))
}

/** Alasan sebuah bagian belum terbuka, untuk halaman materi, tugas, dan forum. */
export function lockedReason(status: TalentApplicationStatus): string {
  switch (status) {
    case 'registered':
      return 'Bagian ini terbuka setelah Anda diundang mengikuti seleksi.'
    case 'waitlisted':
      return 'Anda ada di daftar cadangan. Bagian ini terbuka bila Anda mendapat kursi.'
    case 'rejected':
      return 'Bagian ini hanya untuk peserta yang diterima di batch ini.'
    case 'withdrawn':
      return 'Bagian ini tertutup karena Anda sudah berhenti dari batch ini.'
    default:
      return 'Bagian ini belum terbuka untuk status Anda.'
  }
}
