import type {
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

export const APPLICATION_STATUS_META: Record<
  TalentApplicationStatus,
  { label: string; description: string; badgeClass: string }
> = {
  registered: {
    label: 'Terdaftar',
    description:
      'Data pendaftaran Anda sudah tercatat. Tim Zyad Cloud akan meninjau profil sebelum mengirimkan undangan seleksi tugas mandiri.',
    badgeClass:
      'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-200 dark:border-sky-800',
  },
  invited: {
    label: 'Diundang Seleksi',
    description:
      'Anda masuk ke tahap seleksi tugas mandiri. Cek email terdaftar untuk instruksi pengerjaan dan batas waktu pengumpulan.',
    badgeClass:
      'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800',
  },
  accepted: {
    label: 'Diterima',
    description:
      'Selamat, Anda diterima sebagai peserta Batch 1 Bootcamp Zero to Project. Pantau email untuk jadwal sesi pembuka.',
    badgeClass:
      'bg-teal-50 text-teal-900 border-teal-200 dark:bg-teal-950/60 dark:text-teal-200 dark:border-teal-800',
  },
  waitlisted: {
    label: 'Cadangan',
    description:
      'Pendaftaran Anda berada di daftar cadangan. Kami akan menghubungi jika kursi di batch ini terbuka kembali.',
    badgeClass:
      'bg-gray-100 text-gray-800 border-gray-300 dark:bg-gray-800 dark:text-gray-200 dark:border-gray-700',
  },
  rejected: {
    label: 'Belum Diterima',
    description:
      'Untuk batch ini Anda belum terpilih. Anda tetap dapat memperbarui portofolio dan mendaftar kembali pada batch berikutnya.',
    badgeClass:
      'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/60 dark:text-red-200 dark:border-red-800',
  },
}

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

export const PROGRAM_STAGES = [
  {
    step: '01',
    title: 'Daftar dengan Akun Google',
    detail: 'Masuk dengan akun Google dan lengkapi formulir onboarding peserta.',
  },
  {
    step: '02',
    title: 'Pelajari Materi di Modul',
    detail: 'Pelajari materi fondasi secara terstruktur melalui modul yang telah disediakan.',
  },
  {
    step: '03',
    title: 'Tugas Mandiri & Fondasi (Minggu 1-4)',
    detail:
      'Latihan praktik cara kerja software, pemrograman, data & SQL, dan disiplin spesifikasi.',
  },
  {
    step: '04',
    title: 'Gerbang Minggu 4',
    detail:
      'Jelaskan aplikasi buatan sendiri selama 10 menit tanpa AI sebelum lanjut ke proyek tim.',
  },
  {
    step: '05',
    title: 'Proyek Tim & Verifikasi QA (Minggu 5-8)',
    detail:
      'Kolaborasi Solution Engineer (SA & Builder) bersama QA mengerjakan studi kasus nyata hingga deploy VPS.',
  },
  {
    step: '06',
    title: 'Asesmen Pemahaman & Praktik',
    detail: 'Uji praktik mandiri dan wawancara terstruktur untuk menentukan kesiapan masuk proyek.',
  },
  {
    step: '07',
    title: 'Kesempatan Proyek Internal Pertama',
    detail:
      'Peserta yang lolos asesmen berkesempatan mengerjakan proyek internal pertama. Proyek dibayar apabila mendapat nilai QA baik dan dapat digunakan.',
  },
] as const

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
