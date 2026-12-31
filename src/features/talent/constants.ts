import type {
  ProgramPhase,
  TalentApplicationStatus,
  TalentBackground,
  TalentBatchStatus,
  TalentRateUnit,
  TalentRoleInterest,
} from './types'

export const BACKGROUND_OPTIONS: ReadonlyArray<{ value: TalentBackground; label: string }> = [
  { value: 'non_tech', label: 'Non-IT / Umum' },
  { value: 'student', label: 'Mahasiswa / Fresh Graduate' },
  { value: 'it_support', label: 'IT Support / Helpdesk' },
  { value: 'network_infra', label: 'Jaringan / Server / ISP' },
  { value: 'junior_dev', label: 'Junior Developer' },
  { value: 'career_switcher', label: 'Pindah Karier ke Teknologi' },
  { value: 'other', label: 'Lainnya' },
]

export const ROLE_INTEREST_OPTIONS: ReadonlyArray<{
  value: TalentRoleInterest
  label: string
  summary: string
}> = [
  {
    value: 'solution_engineer',
    label: 'Solution Engineer (SA & Builder)',
    summary:
      'Merangkap System Analyst dan Builder: memahami kebutuhan, merancang alur sistem, dan membangun fitur aplikasi.',
  },
  {
    value: 'qa',
    label: 'QA (Quality Assurance)',
    summary:
      'Menyusun skenario uji, melaporkan bug reproduktif, dan memverifikasi hasil proyek layak digunakan.',
  },
]

export const RATE_UNIT_OPTIONS: ReadonlyArray<{
  value: TalentRateUnit
  label: string
  shortLabel: string
  hint: string
}> = [
  {
    value: 'per_project',
    label: 'Per Proyek',
    shortLabel: 'per proyek',
    hint: 'Cocok untuk pengerjaan per hasil (landing page, modul fitur, atau paket QA).',
  },
  {
    value: 'per_week',
    label: 'Per Minggu',
    shortLabel: 'per minggu',
    hint: 'Cocok untuk sprint mingguan dengan target deliverable terjadwal.',
  },
  {
    value: 'per_month',
    label: 'Per Bulan',
    shortLabel: 'per bulan',
    hint: 'Cocok untuk keterlibatan retainer atau pendampingan modul berkelanjutan.',
  },
]

export type StatusTone = 'sky' | 'amber' | 'teal' | 'slate' | 'rose'

const STATUS_BADGE: Record<StatusTone, string> = {
  sky: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-200 dark:border-sky-800',
  amber:
    'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800',
  teal: 'bg-teal-50 text-teal-900 border-teal-200 dark:bg-teal-950/60 dark:text-teal-200 dark:border-teal-800',
  slate:
    'bg-gray-100 text-gray-800 border-gray-300 dark:bg-gray-800 dark:text-gray-200 dark:border-gray-700',
  rose: 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/60 dark:text-red-200 dark:border-red-800',
}

function statusMeta(label: string, tone: StatusTone, adminHint: string, description: string) {
  return { label, tone, adminHint, description, badgeClass: STATUS_BADGE[tone] }
}

/** `description` untuk peserta, `adminHint` untuk panduan di halaman Pendaftar.
 * Satu-satunya daftar nama status peserta di frontend, sama dengan label di backend. */
export const APPLICATION_STATUS_META: Record<
  TalentApplicationStatus,
  ReturnType<typeof statusMeta>
> = {
  registered: statusMeta(
    'Terdaftar',
    'sky',
    'Sudah mendaftar, belum diundang seleksi.',
    'Pendaftaran Anda tercatat. Setelah pendaftaran ditutup, Anda diundang mengerjakan tugas seleksi.',
  ),
  invited: statusMeta(
    'Ikut Seleksi',
    'amber',
    'Sedang mengerjakan tugas seleksi.',
    'Kerjakan tugas seleksi sebelum tenggatnya. Hasilnya menentukan siapa yang mendapat kursi.',
  ),
  waitlisted: statusMeta(
    'Cadangan',
    'slate',
    'Layak, tetapi menunggu kursi kosong.',
    'Anda ada di daftar cadangan. Kami mengabari bila ada kursi yang kosong.',
  ),
  accepted: statusMeta(
    'Diterima',
    'teal',
    'Peserta kelas minggu 1-4.',
    'Anda peserta kelas minggu 1-4. Di akhir minggu 4 ada evaluasi untuk masuk tim proyek.',
  ),
  project: statusMeta(
    'Tim Proyek',
    'teal',
    'Mengerjakan proyek tim minggu 5-8.',
    'Anda mengerjakan proyek bersama tim di minggu 5-8, lalu mengikuti asesmen akhir.',
  ),
  listener: statusMeta(
    'Pendengar',
    'sky',
    'Mengikuti materi sampai selesai, tanpa proyek tim.',
    'Anda tetap mengikuti materi dan forum sampai selesai, tanpa tugas proyek tim.',
  ),
  graduated: statusMeta(
    'Lulus',
    'teal',
    'Lulus asesmen akhir di level L1 atau L2.',
    'Anda lulus asesmen akhir. Materi dan hasil tugas tetap bisa dibaca.',
  ),
  alumni: statusMeta(
    'Alumni',
    'slate',
    'Mengikuti sampai selesai, belum lulus.',
    'Anda mengikuti program sampai selesai, tetapi belum lulus. Anda boleh mengulang di batch berikutnya.',
  ),
  rejected: statusMeta(
    'Belum Diterima',
    'rose',
    'Tidak terpilih dalam seleksi.',
    'Anda belum terpilih di batch ini dan boleh mendaftar lagi di batch berikutnya.',
  ),
  withdrawn: statusMeta(
    'Mengundurkan Diri',
    'slate',
    'Berhenti sebelum program selesai.',
    'Anda sudah berhenti dari batch ini.',
  ),
}

/** Pengelompokan status di halaman Pendaftar, mengikuti urutan program. */
export const APPLICATION_STATUS_GROUPS: ReadonlyArray<{
  id: string
  label: string
  statuses: readonly TalentApplicationStatus[]
}> = [
  {
    id: 'intake',
    label: 'Pendaftaran & Seleksi',
    statuses: ['registered', 'invited', 'waitlisted'],
  },
  { id: 'class', label: 'Kelas', statuses: ['accepted', 'listener'] },
  { id: 'project', label: 'Proyek Tim', statuses: ['project'] },
  {
    id: 'result',
    label: 'Hasil Akhir',
    statuses: ['graduated', 'alumni', 'rejected', 'withdrawn'],
  },
]

export const PROGRAM_PHASE_OPTIONS: ReadonlyArray<{
  value: ProgramPhase
  label: string
  taskHint: string
  materialHint: string
}> = [
  {
    value: 'selection',
    label: 'Seleksi',
    taskHint: 'Terbuka sejak peserta berstatus Ikut Seleksi.',
    materialHint: 'Terbuka sejak peserta berstatus Ikut Seleksi.',
  },
  {
    value: 'class',
    label: 'Kelas (minggu 1-4)',
    taskHint: 'Terbuka untuk Diterima, Pendengar, dan Tim Proyek.',
    materialHint: 'Terbuka setelah peserta diterima.',
  },
  {
    value: 'project',
    label: 'Proyek tim (minggu 5-8)',
    taskHint: 'Hanya terbuka untuk Tim Proyek.',
    materialHint: 'Terbuka setelah peserta diterima.',
  },
]

export const BATCH_STATUS_META: Record<TalentBatchStatus, { label: string; badgeClass: string }> = {
  draft: {
    label: 'Draf',
    badgeClass:
      'bg-gray-100 text-gray-700 border-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-700',
  },
  open: {
    label: 'Dibuka',
    badgeClass:
      'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-200 dark:border-teal-800',
  },
  closed: {
    label: 'Ditutup',
    badgeClass:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800',
  },
  archived: {
    label: 'Arsip',
    badgeClass:
      'bg-gray-100 text-gray-500 border-gray-200 dark:bg-gray-900 dark:text-gray-400 dark:border-gray-800',
  },
}

export const CURRICULUM_WEEKS = {
  foundation: [
    {
      week: 'Minggu 1',
      theme: 'Cara kerja software',
      topics:
        'Browser, server, database, API, algoritma lewat flowchart, akun Git, dan pengenalan alat AI.',
      proof: 'Repo Git pertama dan satu flowchart proses operasional sehari-hari.',
    },
    {
      week: 'Minggu 2',
      theme: 'Fundamental pemrograman',
      topics:
        'Variabel, kondisi, perulangan, fungsi, array, objek, membaca pesan error, dan AI sebagai tutor.',
      proof: '10 latihan mandiri dan rekaman video 3 menit menjelaskan satu solusi.',
    },
    {
      week: 'Minggu 3',
      theme: 'Data dan SQL',
      topics:
        'ERD, relasi tabel, tipe data, constraint, SELECT, JOIN, agregasi, index, transaksi, dan backup.',
      proof: 'Diagram ERD dan 10 query SQL yang berjalan benar.',
    },
    {
      week: 'Minggu 4',
      theme: 'Analisis sistem & disiplin AI coding',
      topics:
        'User story, kriteria penerimaan, alur spesifikasi ke kode dan tes, dasar keamanan, serta gerbang presentasi tanpa AI.',
      proof: 'Aplikasi CRUD kecil buatan sendiri yang sudah online dan dijelaskan langsung.',
    },
  ],
  project: [
    {
      week: 'Minggu 5',
      theme: 'Sprint 1: Memahami klien',
      topics:
        'Wawancara kebutuhan, batas scope, backlog, rancangan data tim, pembagian peran, dan alur branch Git.',
      proof: 'Spesifikasi satu halaman, backlog terstruktur, dan ERD tim.',
    },
    {
      week: 'Minggu 6',
      theme: 'Sprint 2: Membangun & deploy',
      topics:
        'Implementasi fitur inti, pull request, peer code review, Docker, dan deployment ke VPS staging bootcamp.',
      proof: 'Versi staging yang bisa diuji langsung oleh klien simulasi.',
    },
    {
      week: 'Minggu 7',
      theme: 'Sprint 3: Kondisi nyata',
      topics:
        'Perubahan permintaan mendadak, simulasi gangguan migrasi database, uji silang antartim, dan pengecekan keamanan.',
      proof: 'Laporan bug tim lain dan catatan pemulihan insiden.',
    },
    {
      week: 'Minggu 8',
      theme: 'Rilis & Demo Day',
      topics:
        'UAT bersama klien simulasi, perbaikan akhir, dokumentasi serah terima, presentasi 15 menit, dan retrospektif.',
      proof: 'Aplikasi final, panduan pengguna, dan demo di hadapan tim penilai.',
    },
  ],
} as const
