import type {
  PlatformFeature,
  PlatformFeatureResetStrategy,
  PlatformFeatureValueType,
} from '@/features/platform-features/api/platform-features.api'

export type ModuleIllustrationKind =
  | 'crm'
  | 'landing'
  | 'receivable'
  | 'mikrotik'
  | 'whatsapp'
  | 'domain'
  | 'storage'
  | 'media'
  | 'users'
  | 'roles'
  | 'social'
  | 'pos'
  | 'membership'
  | 'automation'
  | 'default'

export interface ModuleMeta {
  key: string
  title: string
  summary: string
  description: string
  illustration: ModuleIllustrationKind
  accent: 'sky' | 'teal'
}

const MODULE_META: Record<string, Omit<ModuleMeta, 'key'>> = {
  crm: {
    title: 'CRM & Penjualan',
    summary: 'Kelola kontak, perusahaan, lead, pipeline, deal, penawaran, dan sales order.',
    description:
      'Modul inti penjualan untuk mencatat prospek hingga transaksi. Fitur di modul ini mengatur akses pipeline, formulir lead, serta kuota kontak, perusahaan, deal, penawaran, dan sales order.',
    illustration: 'crm',
    accent: 'sky',
  },
  landing: {
    title: 'Landing Page',
    summary: 'Bangun halaman promosi, atur section, aktivasi halaman klien, dan domain halaman.',
    description:
      'Editor halaman publik untuk promosi dan profil bisnis tenant. Fitur di modul ini mengendalikan jumlah halaman aktif, batas section per halaman, domain kustom, serta kemampuan menjual halaman ke klien.',
    illustration: 'landing',
    accent: 'teal',
  },
  receivable: {
    title: 'Tagihan & Pembayaran',
    summary: 'Terbitkan invoice rutin, tagihan berulang, dan terima pembayaran online.',
    description:
      'Modul penagihan untuk bisnis berlangganan maupun tagihan satuan. Fitur di sini menentukan akses penagihan, pembayaran online otomatis, serta batas invoice per bulan.',
    illustration: 'receivable',
    accent: 'sky',
  },
  mikrotik: {
    title: 'MikroTik & Jaringan',
    summary: 'Hubungkan router MikroTik dan jalankan isolir otomatis pelanggan PPPoE.',
    description:
      'Integrasi jaringan khusus ISP dan RT/RW Net untuk sinkronisasi pelanggan PPPoE serta isolir otomatis saat invoice melewati jatuh tempo.',
    illustration: 'mikrotik',
    accent: 'teal',
  },
  whatsapp: {
    title: 'WhatsApp',
    summary: 'Hubungkan sesi WhatsApp untuk mengirim penawaran, invoice, dan notifikasi.',
    description:
      'Saluran komunikasi WhatsApp milik tenant untuk pengiriman dokumen transaksi dan pengingat tagihan pelanggan secara otomatis.',
    illustration: 'whatsapp',
    accent: 'teal',
  },
  domain: {
    title: 'Domain & Subdomain',
    summary: 'Atur subdomain zyads dan pengelolaan domain kustom untuk halaman publik.',
    description:
      'Mengatur kuota subdomain bawaan, domain milik sendiri, serta kesiapan SSL untuk halaman yang dipublikasikan tenant.',
    illustration: 'domain',
    accent: 'sky',
  },
  storage: {
    title: 'Penyimpanan',
    summary: 'Kapasitas ruang simpan berkas, lampiran, dan aset gambar di workspace.',
    description:
      'Menentukan total batas penyimpanan file yang dapat diunggah oleh workspace pada media, dokumen, maupun lampiran.',
    illustration: 'storage',
    accent: 'sky',
  },
  media: {
    title: 'Manajer Media',
    summary: 'Pengelolaan pustaka gambar, dokumen, dan batas ukuran per unggahan.',
    description:
      'Pengaturan pustaka media workspace, termasuk akses galeri media serta batas kapasitas dan ukuran berkas.',
    illustration: 'media',
    accent: 'teal',
  },
  users: {
    title: 'Pengguna & Tim',
    summary: 'Jumlah anggota tim yang dapat bergabung dan izin mengundang pengguna baru.',
    description:
      'Mengatur kapasitas kolaborasi tim di dalam satu workspace, termasuk batas maksimal akun aktif dan hak mengundang anggota.',
    illustration: 'users',
    accent: 'sky',
  },
  user: {
    title: 'Pengguna & Tim',
    summary: 'Jumlah anggota tim yang dapat bergabung dan izin mengundang pengguna baru.',
    description:
      'Mengatur kapasitas kolaborasi tim di dalam satu workspace, termasuk batas maksimal akun aktif dan hak mengundang anggota.',
    illustration: 'users',
    accent: 'sky',
  },
  roles: {
    title: 'Peran & Hak Akses',
    summary: 'Pengaturan peran kustom dan pembatasan izin akses antar anggota tim.',
    description:
      'Memberi keleluasaan tenant membuat peran tambahan di luar peran standar sesuai struktur operasional tim.',
    illustration: 'roles',
    accent: 'teal',
  },
  social: {
    title: 'Area Layanan & Sosial',
    summary: 'Jangkauan wilayah layanan bisnis dan kehadiran profil publik di Zyad.',
    description:
      'Mengatur cakupan area layanan yang dapat didaftarkan tenant agar mudah ditemukan calon pelanggan di wilayah tersebut.',
    illustration: 'social',
    accent: 'teal',
  },
  pos: {
    title: 'Kasir (POS)',
    summary: 'Modul pencatatan penjualan kasir dan batas produk ritel.',
    description:
      'Definisi fitur untuk kebutuhan kasir ritel dan katalog produk kasir di masa mendatang.',
    illustration: 'pos',
    accent: 'sky',
  },
  membership: {
    title: 'Keanggotaan',
    summary: 'Pengelolaan program keanggotaan dan batas jumlah anggota terdaftar.',
    description:
      'Definisi fitur untuk pengelolaan member dan batas kapasitas anggota dalam satu organisasi.',
    illustration: 'membership',
    accent: 'teal',
  },
  automation: {
    title: 'Otomatisasi',
    summary: 'Alur kerja otomatis dan batas eksekusi proses per bulan.',
    description:
      'Definisi fitur untuk skenario otomatisasi lintas modul dan kuota eksekusi bulanan.',
    illustration: 'automation',
    accent: 'sky',
  },
}

function titleCase(value: string): string {
  return value
    .split(/[_-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

export function getModuleMeta(moduleKey: string): ModuleMeta {
  const normalized = moduleKey.trim().toLowerCase()
  const known = MODULE_META[normalized]
  if (known) return { key: moduleKey, ...known }
  const title = titleCase(moduleKey) || 'Modul lain'
  return {
    key: moduleKey,
    title,
    summary: `Kumpulan fitur dan kuota yang tergabung dalam modul ${title}.`,
    description: `Fitur dan batas pemakaian yang mengatur kemampuan modul ${title} di setiap paket atau produk.`,
    illustration: 'default',
    accent: 'sky',
  }
}

export const RESET_LABELS: Record<PlatformFeatureResetStrategy, string> = {
  never: 'Tanpa reset',
  monthly: 'Reset bulanan',
  yearly: 'Reset tahunan',
  custom: 'Reset custom',
}

export const VALUE_TYPE_LABELS: Record<PlatformFeatureValueType, string> = {
  boolean: 'Sakelar (aktif/nonaktif)',
  integer: 'Kuota angka bulat',
  decimal: 'Angka desimal',
  string: 'Teks bebas',
}

export function describeFeatureBehavior(feature: PlatformFeature): string {
  const typeText = VALUE_TYPE_LABELS[feature.value_type] ?? feature.value_type
  const unitText = feature.unit ? ` dengan satuan ${feature.unit}` : ''
  const resetText =
    feature.reset_strategy === 'monthly'
      ? 'Pemakaian dihitung ulang setiap awal bulan.'
      : feature.reset_strategy === 'yearly'
        ? 'Pemakaian dihitung ulang setiap awal tahun.'
        : feature.reset_strategy === 'custom'
          ? 'Pemakaian mengikuti siklus reset khusus.'
          : 'Batas berlaku terus selama paket aktif.'

  if (feature.value_type === 'boolean') {
    return `${typeText}. Mengaktifkan atau mematikan kemampuan ini pada workspace.`
  }
  return `${typeText}${unitText}. ${resetText}`
}

export function describeTenantPolicy(feature: PlatformFeature): string {
  if (!feature.tenant_offerable) {
    return 'Hanya diatur oleh platform Zyad dan tidak muncul di form produk tenant.'
  }
  if (feature.tenant_max != null) {
    return `Tenant berizin boleh menjual fitur ini di katalognya hingga batas maksimum ${feature.tenant_max.toLocaleString('id-ID')}${feature.unit ? ` ${feature.unit}` : ''}.`
  }
  return 'Tenant berizin boleh menjual fitur ini langsung di katalog produknya.'
}
