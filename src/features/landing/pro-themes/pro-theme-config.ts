export type ProThemeKey = 'isp-pro-sky' | 'isp-pro-navy'

export interface ProThemeMeta {
  key: ProThemeKey
  name: string
  tagline: string
  badge: string
  previewSwatches: [string, string, string]
}

export interface ProThemeCoverageItem {
  area: string
  status: 'Tersedia' | 'Segera Hadir'
  note: string
}

export interface ProThemeHighlightItem {
  title: string
  description: string
}

export interface ProThemeFaqItem {
  q: string
  a: string
}

export interface ProThemeConfig {
  theme_key: ProThemeKey
  brand_name: string
  tagline: string
  accent_color: string
  hero_badge: string
  hero_headline: string
  hero_subheadline: string
  hero_cta_label: string
  hero_secondary_label: string
  whatsapp_number: string
  support_hours: string
  office_address: string
  show_isolir_link: boolean
  coverage_title: string
  coverage_areas: ProThemeCoverageItem[]
  highlights: ProThemeHighlightItem[]
  pricing_source: 'catalog' | 'manual'
  pricing_title: string
  pricing_subtitle: string
  form_id: string
  psb_title: string
  psb_subtitle: string
  faqs: ProThemeFaqItem[]
}

export const PRO_THEME_CATALOG: ReadonlyArray<ProThemeMeta> = [
  {
    key: 'isp-pro-sky',
    name: 'ISP Pro Sky',
    tagline: 'Terang, bersih, fokus cek area & pendaftaran pasang baru RT/RW Net.',
    badge: 'Populer RT/RW Net',
    previewSwatches: ['#F7F9FB', '#0058BE', '#22D3EE'],
  },
  {
    key: 'isp-pro-navy',
    name: 'Fiber Executive',
    tagline: 'Hero gelap navy tegas untuk ISP fiber rumahan, kantor, dan dedicated.',
    badge: 'Fiber & Bisnis',
    previewSwatches: ['#0B1F3A', '#0EA5E9', '#2DD4BF'],
  },
]

const SAFE_HEX_RE = /^#[0-9a-fA-F]{6}$/

export function safeHexColor(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback
  const trimmed = raw.trim()
  return SAFE_HEX_RE.test(trimmed) ? trimmed : fallback
}

export function normalizeWhatsAppDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '')
  if (!digits) return ''
  return digits.startsWith('0') ? `62${digits.slice(1)}` : digits
}

export function defaultProThemeConfig(
  themeKey: ProThemeKey = 'isp-pro-sky',
  brandName = '',
): ProThemeConfig {
  return {
    theme_key: themeKey,
    brand_name: brandName || 'Nama ISP Anda',
    tagline: 'Internet Fiber Cepat & Stabil untuk Rumah dan Usaha',
    accent_color: themeKey === 'isp-pro-navy' ? '#0EA5E9' : '#0058BE',
    hero_badge: 'Layanan Internet Fiber & RT/RW Net',
    hero_headline: 'Internet rumahan stabil tanpa kuota FUP, siap pasang cepat.',
    hero_subheadline:
      'Nikmati koneksi fiber optik berkecepatan konsisten, tagihan bulanan praktis lewat WhatsApp, dan tim teknisi lokal yang mudah dihubungi.',
    hero_cta_label: 'Daftar Pasang Baru',
    hero_secondary_label: 'Lihat Paket Internet',
    whatsapp_number: '081234567890',
    support_hours: 'Senin sampai Minggu, 08.00 - 21.00 WIB',
    office_address: 'Alamat kantor layanan atau basecamp teknisi Anda',
    show_isolir_link: true,
    coverage_title: 'Cek Jangkauan Area Pemasangan',
    coverage_areas: [
      { area: 'Kecamatan Kota / Pusat', status: 'Tersedia', note: 'ODP siap pasang 1x24 jam' },
      { area: 'Perumahan Griya Asri', status: 'Tersedia', note: 'Jalur fiber FTTH aktif' },
      { area: 'Desa Sukamaju', status: 'Tersedia', note: 'Tersedia paket rumahan & usaha' },
      { area: 'Kawasan Timur', status: 'Segera Hadir', note: 'Pendaftaran antrean survei' },
    ],
    highlights: [
      {
        title: 'Koneksi Stabil Tanpa FUP',
        description:
          'Kecepatan penuh untuk kerja dari rumah, belajar online, CCTV, dan hiburan keluarga tanpa penurunan kuota harian.',
      },
      {
        title: 'Tagihan Otomatis & Bayar Praktis',
        description:
          'Notifikasi tagihan dikirim langsung ke WhatsApp lengkap dengan pilihan pembayaran QRIS dan Virtual Account.',
      },
      {
        title: 'Teknisi Lokal Siaga',
        description:
          'Penanganan kendala kabel dan perangkat langsung ditangani tim lapangan terdekat tanpa antre call center panjang.',
      },
      {
        title: 'Buka Isolir Otomatis Saat Lunas',
        description:
          'Jika melewati tanggal jatuh tempo, koneksi langsung pulih otomatis setelah pembayaran terkonfirmasi.',
      },
    ],
    pricing_source: 'catalog',
    pricing_title: 'Pilihan Paket Internet',
    pricing_subtitle: 'Pilih kecepatan yang sesuai kebutuhan rumah, kos, atau tempat usaha Anda.',
    form_id: '',
    psb_title: 'Formulir Pendaftaran Pasang Baru (PSB)',
    psb_subtitle:
      'Isi data di bawah ini agar tim kami dapat mengecek ketersediaan ODP terdekat dan menjadwalkan pemasangan.',
    faqs: [
      {
        q: 'Berapa lama proses pemasangan setelah saya mendaftar?',
        a: 'Setelah formulir diterima, tim kami melakukan verifikasi lokasi ODP dan menjadwalkan instalasi teknisi sesuai ketersediaan slot di area Anda.',
      },
      {
        q: 'Apakah modem atau ONT sudah termasuk saat pemasangan?',
        a: 'Perangkat ONT dipinjamkan selama berlangganan atau mengikuti ketentuan paket pemasangan yang Anda pilih.',
      },
      {
        q: 'Bagaimana cara membayar tagihan internet setiap bulan?',
        a: 'Tagihan bulanan dikirim otomatis ke nomor WhatsApp terdaftar lengkap dengan tautan pembayaran QRIS dan Virtual Account, atau melalui konfirmasi admin.',
      },
      {
        q: 'Bagaimana jika koneksi terisolir karena lupa bayar?',
        a: 'Anda dapat membuka halaman Cek Tagihan / Isolir untuk melunasi invoice yang tertunda. Setelah lunas, koneksi akan aktif kembali secara otomatis.',
      },
    ],
  }
}

function asString(value: unknown, fallback: string, maxLen = 400): string {
  if (typeof value !== 'string') return fallback
  const trimmed = value.trim()
  return trimmed ? trimmed.slice(0, maxLen) : fallback
}

function asOptionalString(value: unknown, fallback: string, maxLen = 400): string {
  if (typeof value !== 'string') return fallback
  return value.trim().slice(0, maxLen)
}

export function parseProThemeConfig(
  raw: Record<string, unknown> | null | undefined,
  fallbackBrand = '',
): ProThemeConfig {
  const rawKey = raw?.theme_key
  const themeKey: ProThemeKey =
    rawKey === 'isp-pro-navy' || rawKey === 'isp-pro-sky' ? rawKey : 'isp-pro-sky'
  const d = defaultProThemeConfig(themeKey, fallbackBrand)
  if (!raw || typeof raw !== 'object') return d

  const coverageAreas = Array.isArray(raw.coverage_areas)
    ? raw.coverage_areas
        .filter((item): item is Record<string, unknown> =>
          Boolean(item && typeof item === 'object'),
        )
        .map((item) => ({
          area: asOptionalString(item.area, '', 120),
          status: (item.status === 'Segera Hadir' ? 'Segera Hadir' : 'Tersedia') as
            | 'Tersedia'
            | 'Segera Hadir',
          note: asOptionalString(item.note, '', 160),
        }))
        .filter((item) => item.area.length > 0)
        .slice(0, 20)
    : d.coverage_areas

  const highlights = Array.isArray(raw.highlights)
    ? raw.highlights
        .filter((item): item is Record<string, unknown> =>
          Boolean(item && typeof item === 'object'),
        )
        .map((item) => ({
          title: asOptionalString(item.title, '', 100),
          description: asOptionalString(item.description, '', 260),
        }))
        .filter((item) => item.title.length > 0)
        .slice(0, 8)
    : d.highlights

  const faqs = Array.isArray(raw.faqs)
    ? raw.faqs
        .filter((item): item is Record<string, unknown> =>
          Boolean(item && typeof item === 'object'),
        )
        .map((item) => ({
          q: asOptionalString(item.q, '', 180),
          a: asOptionalString(item.a, '', 500),
        }))
        .filter((item) => item.q.length > 0 && item.a.length > 0)
        .slice(0, 12)
    : d.faqs

  return {
    theme_key: themeKey,
    brand_name: asString(raw.brand_name, d.brand_name, 120),
    tagline: asOptionalString(raw.tagline, d.tagline, 180),
    accent_color: safeHexColor(raw.accent_color, d.accent_color),
    hero_badge: asOptionalString(raw.hero_badge, d.hero_badge, 100),
    hero_headline: asString(raw.hero_headline, d.hero_headline, 180),
    hero_subheadline: asOptionalString(raw.hero_subheadline, d.hero_subheadline, 360),
    hero_cta_label: asString(raw.hero_cta_label, d.hero_cta_label, 50),
    hero_secondary_label: asOptionalString(raw.hero_secondary_label, d.hero_secondary_label, 50),
    whatsapp_number: asOptionalString(raw.whatsapp_number, d.whatsapp_number, 30),
    support_hours: asOptionalString(raw.support_hours, d.support_hours, 120),
    office_address: asOptionalString(raw.office_address, d.office_address, 240),
    show_isolir_link:
      typeof raw.show_isolir_link === 'boolean' ? raw.show_isolir_link : d.show_isolir_link,
    coverage_title: asString(raw.coverage_title, d.coverage_title, 120),
    coverage_areas: coverageAreas,
    highlights,
    pricing_source: raw.pricing_source === 'manual' ? 'manual' : 'catalog',
    pricing_title: asString(raw.pricing_title, d.pricing_title, 120),
    pricing_subtitle: asOptionalString(raw.pricing_subtitle, d.pricing_subtitle, 240),
    form_id: asOptionalString(raw.form_id, '', 80),
    psb_title: asString(raw.psb_title, d.psb_title, 120),
    psb_subtitle: asOptionalString(raw.psb_subtitle, d.psb_subtitle, 260),
    faqs,
  }
}
