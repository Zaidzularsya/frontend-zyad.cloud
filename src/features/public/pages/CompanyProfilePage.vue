<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { RouterLink } from 'vue-router'

import { currentCanonicalUrl, usePageSeo } from '@/composables/usePageSeo'
import { http } from '@/lib/http'
import { landingApi, SubmitFormError } from '@/features/landing/shared/api/landing.api'

const emit = defineEmits<{
  (event: 'landing-header-mode', mode: 'section' | 'layout'): void
}>()
emit('landing-header-mode', 'section')

const WHATSAPP_NUMBER = '6289656144397'
const OFFICIAL_EMAIL = 'yulianto@zyad.cloud'
const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'] as const
const YEAR = new Date().getFullYear()

const NAV_ITEMS = [
  { label: 'Layanan', href: '#layanan' },
  { label: 'Skema Kerja', href: '#skema-kerja' },
  { label: 'Zyad Cloud', href: '#portofolio' },
  { label: 'Rekam Jejak', href: '#pengalaman' },
  { label: 'FAQ', href: '#faq' },
]

interface ArchitectureNode {
  tag: string
  label: string
  detail: string
}

interface HeroTrack {
  id: string
  tab: string
  title: string
  summary: string
  nodes: [ArchitectureNode, ArchitectureNode, ArchitectureNode]
  deliverables: string[]
  stack: string
  reference: string
  defaultEngagement: string
}

const HERO_TRACKS: HeroTrack[] = [
  {
    id: 'development',
    tab: 'System Development',
    title: 'Aplikasi web operasional, portal bisnis, dan SaaS multi-tenant',
    summary:
      'Membangun aplikasi dari awal atau melanjutkan pengembangan modul sesuai alur kerja perusahaan Anda, dari struktur database, backend API, hingga antarmuka web.',
    nodes: [
      { tag: 'Frontend', label: 'Vue 3 + TypeScript', detail: 'Portal web desktop & mobile' },
      { tag: 'Backend', label: 'Go Modular API', detail: 'RBAC, validasi & audit log' },
      { tag: 'Data', label: 'PostgreSQL + Redis', detail: 'Skema relasional & worker' },
    ],
    deliverables: [
      'Backend API berbasis Go atau Node.js dengan pengujian unit dan integrasi',
      'Antarmuka web Vue 3 / TypeScript yang responsif di desktop maupun ponsel',
      'Skema database PostgreSQL, hak akses berbasis peran, dan dokumentasi rilis',
    ],
    stack: 'Go · Vue 3 · TypeScript · PostgreSQL · Redis',
    reference: 'Diterapkan pada Zyad Cloud (CRM, billing berulang, dan isolasi data multi-tenant).',
    defaultEngagement: 'Project-Based (End-to-End)',
  },
  {
    id: 'architecture',
    tab: 'Arsitektur Sistem',
    title: 'Perancangan arsitektur, isolasi data multi-tenant, dan audit teknis',
    summary:
      'Menyusun fondasi teknis sebelum proyek dimulai, menelusuri hambatan performa query, atau merencanakan migrasi sistem lama secara bertahap dengan jendela pemeliharaan terukur dan rencana rollback.',
    nodes: [
      { tag: 'Boundary', label: 'Domain & API Spec', detail: 'Kontrak layanan & keamanan' },
      { tag: 'Isolation', label: 'PostgreSQL RLS', detail: 'Pemisahan data per tenant' },
      { tag: 'Reliability', label: 'Worker & Backup', detail: 'Idempotency & rollback rilis' },
    ],
    deliverables: [
      'Dokumen arsitektur sistem, pemetaan batas modul, dan strategi isolasi data',
      'Review indeks PostgreSQL, strategi cache Redis, dan alur background worker',
      'Pemeriksaan keamanan autentikasi, verifikasi webhook, dan alur deployment',
    ],
    stack: 'PostgreSQL RLS · Domain Modular · Background Worker · TLS',
    reference: 'Struktur multi-tenant Zyad Cloud memisahkan data organisasi langsung di level DB.',
    defaultEngagement: 'Konsultasi Arsitektur & Audit',
  },
  {
    id: 'freelance',
    tab: 'Freelance Senior',
    title: 'Dukungan Senior Fullstack & DevOps Engineer untuk sprint tim Anda',
    summary:
      'Tambahan tenaga teknis senior untuk menuntaskan fitur prioritas, membereskan kendala produksi, atau merapikan pipeline deployment tanpa harus membuka rekrutmen penuh waktu.',
    nodes: [
      { tag: 'Repo', label: 'Git Pull Request', detail: 'Review kode & konvensi tim' },
      { tag: 'Delivery', label: 'Fullstack Go / Vue', detail: 'Fitur end-to-end teruji' },
      { tag: 'Ops', label: 'Staging & Release', detail: 'Verifikasi sebelum produksi' },
    ],
    deliverables: [
      'Pengerjaan fitur end-to-end di backend API dan frontend sesuai backlog tim Anda',
      'Penambahan automated test, perbaikan bug produksi, dan refactor terarah',
      'Komunikasi langsung bersama engineer pelaksana melalui pull request yang rapi',
    ],
    stack: 'Go · Vue 3 · TypeScript · SQL · Linux · Git Workflow',
    reference: 'Berbekal pengalaman proyek enterprise Telkom (Starclick, SCONE) dan operasi SaaS.',
    defaultEngagement: 'Freelance / Dedicated Sprint',
  },
  {
    id: 'integration',
    tab: 'Integrasi & DevOps',
    title: 'Integrasi API pihak ketiga, server Linux, dan jaringan MikroTik',
    summary:
      'Menghubungkan sistem internal perusahaan dengan payment gateway, WhatsApp, email korporat, atau perangkat jaringan, sekaligus menata server produksi beserta backup terjadwal.',
    nodes: [
      { tag: 'Gateway', label: 'DOKU · WA · OAuth', detail: 'Webhook & sinkronisasi' },
      { tag: 'Server', label: 'Linux · Nginx/Caddy', detail: 'SSL, backup & pemantauan' },
      { tag: 'Network', label: 'MikroTik & VPN', detail: 'RouterOS v6/v7 & WireGuard' },
    ],
    deliverables: [
      'Integrasi payment gateway (DOKU VA, QRIS) lengkap dengan verifikasi webhook',
      'Koneksi WhatsApp Gateway serta sinkronisasi kotak masuk Gmail dan Microsoft 365',
      'Setup VPS Linux, SSL otomatis, backup PostgreSQL, WireGuard VPN, dan MikroTik API',
    ],
    stack: 'DOKU · WhatsApp API · OAuth · MikroTik ROS v6/v7 · Linux',
    reference:
      'Server produksi dan development Zyad Cloud dikelola mandiri dengan backup pra-rilis.',
    defaultEngagement: 'Maintenance & DevOps Retainer',
  },
]

const SERVICES = [
  {
    num: '01',
    track: 'System Development',
    title: 'System Development & Aplikasi Bisnis Custom',
    summary:
      'Pengembangan aplikasi web operasional, CRM, manajemen penagihan berulang, portal mitra, dan platform SaaS multi-tenant yang disusun mengikuti alur bisnis perusahaan Anda.',
    scope: [
      'Pemetaan proses kerja dan kebutuhan data bersama pemilik bisnis atau tim operasional',
      'Backend API berbasis Go dan frontend Vue 3 + TypeScript dengan hak akses berbasis peran (RBAC)',
      'Ekspor laporan PDF, pencatatan aktivitas, dan pengujian otomatis pada alur utama',
    ],
    reference:
      'Zyad Cloud: SaaS multi-tenant yang beroperasi di produksi dengan modul CRM, penawaran, sales order, invoice berulang, dan pembayaran online.',
  },
  {
    num: '02',
    track: 'Arsitektur Sistem',
    title: 'System Architecture & Technical Advisory',
    summary:
      'Perancangan fondasi teknis agar aplikasi tetap terawat saat volume data dan jumlah pengguna meningkat, termasuk penataan skema relasional dan rencana migrasi sistem eksisting.',
    scope: [
      'Pemodelan data PostgreSQL, kebijakan Row-Level Security (RLS), dan pemisahan batas modul',
      'Audit query lambat, desain antrean background worker, dan idempotency transaksi pembayaran',
      'Penyusunan spesifikasi teknis, pemilihan stack, dan rencana jendela migrasi beserta rollback',
    ],
    reference:
      'Arsitektur multi-tenant Zyad Cloud memisahkan data setiap organisasi di level database PostgreSQL dengan rilis bertag SemVer.',
  },
  {
    num: '03',
    track: 'Integrasi & DevOps',
    title: 'Integrasi API, Pembayaran & Otomasi Proses',
    summary:
      'Menghubungkan sistem yang sebelumnya berjalan terpisah agar status pembayaran, notifikasi pelanggan, dan pembaruan layanan berjalan otomatis tanpa salin-tempel manual.',
    scope: [
      'Integrasi payment gateway DOKU (Virtual Account, QRIS, kartu) dengan verifikasi tanda tangan webhook',
      'Integrasi WhatsApp Gateway serta sinkronisasi email Gmail dan Microsoft 365 melalui OAuth',
      'Integrasi API perangkat jaringan MikroTik (RouterOS v6 & v7) dan layanan DNS/cloud lainnya',
    ],
    reference:
      'Webhook DOKU di Zyad Cloud otomatis menandai tagihan lunas dan memicu pemulihan profil PPPoE di router MikroTik.',
  },
  {
    num: '04',
    track: 'Integrasi & DevOps',
    title: 'Infrastruktur Server, DevOps & Jaringan MikroTik',
    summary:
      'Penataan lingkungan server development dan produksi secara terpisah agar pembaruan aplikasi berjalan terkendali, dengan backup database rutin dan konektivitas jaringan aman.',
    scope: [
      'Setup VPS Linux, reverse proxy Nginx atau Caddy, sertifikat SSL otomatis, PostgreSQL, Redis, dan MinIO S3',
      'Pemisahan server staging/development dan produksi lengkap dengan skrip backup pra-rilis',
      'Konfigurasi router MikroTik, tunnel WireGuard VPN, dan otomasi pengelolaan akun PPPoE',
    ],
    reference:
      'Infrastruktur produksi (zyad.cloud) dan development (zyad.online) dibangun dan dioperasikan langsung oleh tim PT Zyad Technovation Indonesia.',
  },
]

const ENGAGEMENT_MODELS = [
  {
    id: 'Project-Based (End-to-End)',
    code: '01',
    label: 'Ruang lingkup disepakati di awal',
    title: 'Project-Based (End-to-End)',
    fit: 'Untuk pembuatan sistem baru, portal operasional, atau modul aplikasi lengkap dari analisis hingga rilis.',
    points: [
      'Rincian ruang lingkup, pembagian milestone, dan jadwal review di server staging',
      'Serah terima source code ke repositori klien, akses server, dan dokumentasi teknis',
      'Penawaran, kontrak kerja sama, NDA, dan invoice resmi PT Zyad Technovation Indonesia',
    ],
  },
  {
    id: 'Freelance / Dedicated Sprint',
    code: '02',
    label: 'Fleksibel per sprint atau bulan',
    title: 'Freelance / Dedicated Sprint',
    fit: 'Untuk tim produk yang sudah berjalan dan memerlukan tambahan Senior Fullstack Go/Vue atau DevOps Engineer.',
    points: [
      'Langsung mengikuti alur Git, issue tracker, dan pull request di repositori tim Anda',
      'Fokus menuntaskan fitur prioritas, integrasi API, atau perbaikan kendala produksi',
      'Durasi fleksibel mengikuti kebutuhan sprint tanpa proses rekrutmen jangka panjang',
    ],
  },
  {
    id: 'Konsultasi Arsitektur & Audit',
    code: '03',
    label: 'Review teknis & rencana perbaikan',
    title: 'Konsultasi Arsitektur & Audit',
    fit: 'Untuk proyek sebelum masuk fase coding atau sistem berjalan yang mulai berat dirawat dan lambat.',
    points: [
      'Pemeriksaan skema database, struktur API, keamanan autentikasi, dan alur deployment',
      'Laporan rekomendasi perbaikan yang diurutkan berdasarkan risiko operasional',
      'Sesi pembahasan langsung bersama pemilik bisnis dan tim developer internal Anda',
    ],
  },
  {
    id: 'Maintenance & DevOps Retainer',
    code: '04',
    label: 'Pemeliharaan berkala',
    title: 'Maintenance & DevOps Retainer',
    fit: 'Untuk perusahaan yang ingin server, backup database, dan aplikasi bisnis terus dirawat secara terjadwal.',
    points: [
      'Pengecekan kesehatan server, pembaruan keamanan, dan uji pemulihan backup database',
      'Penanganan insiden produksi serta penyesuaian fitur minor yang disepakati bulanan',
      'Catatan pekerjaan dan riwayat perubahan sistem yang terdokumentasi rapi',
    ],
  },
]

interface ProofLayer {
  id: string
  tab: string
  heading: string
  summary: string
  specs: Array<{ label: string; value: string }>
}

const PROOF_LAYERS: ProofLayer[] = [
  {
    id: 'data',
    tab: 'Data & Multi-Tenant',
    heading: 'Isolasi data antar organisasi di level database PostgreSQL',
    summary:
      'Zyad Cloud dirancang untuk menampung banyak organisasi bisnis pada satu platform sambil menjaga batas akses data secara ketat di lapisan database dan aplikasi.',
    specs: [
      {
        label: 'Isolasi Tenant',
        value: 'PostgreSQL Row-Level Security (RLS) dengan scope konteks organisasi terverifikasi.',
      },
      {
        label: 'Modul Bisnis',
        value:
          'CRM, penawaran PDF, sales order, penagihan berulang, landing page, dan paket layanan.',
      },
      {
        label: 'Hak Akses',
        value: 'Role-Based Access Control (RBAC) dan pembatasan kuota paket berbasis entitlement.',
      },
    ],
  },
  {
    id: 'integrations',
    tab: 'Pembayaran & Integrasi',
    heading: 'Alur transaksi, komunikasi, dan perangkat jaringan yang saling terhubung',
    summary:
      'Setiap integrasi pihak ketiga dijalankan dengan verifikasi webhook dan pencatatan status sehingga admin tidak perlu menyalin data antar aplikasi secara manual.',
    specs: [
      {
        label: 'Payment Gateway',
        value: 'DOKU Virtual Account, QRIS, dan kartu dengan verifikasi webhook dan rekonsiliasi.',
      },
      {
        label: 'Komunikasi & Email',
        value:
          'WhatsApp Gateway serta integrasi kotak masuk Gmail dan Microsoft 365 berbasis OAuth.',
      },
      {
        label: 'Jaringan & Domain',
        value: 'API MikroTik RouterOS v6/v7 via WireGuard VPN serta manajemen DNS Cloudflare.',
      },
    ],
  },
  {
    id: 'ops',
    tab: 'Stack & Operasional Rilis',
    heading: 'Lingkungan staging dan produksi terpisah dengan disiplin rilis bertag',
    summary:
      'Pembaruan diuji terlebih dahulu di server development (zyad.online) sebelum dinaikkan ke produksi (zyad.cloud) dengan prosedur backup database dan jalur rollback.',
    specs: [
      {
        label: 'Teknologi Inti',
        value: 'Go (API & background worker), Vue 3 + TypeScript, PostgreSQL, Redis, dan MinIO S3.',
      },
      {
        label: 'Disiplin Rilis',
        value:
          'Pull Request ke branch staging-dev, rilis produksi bertag SemVer, dan backup pra-rilis.',
      },
      {
        label: 'Web Server & TLS',
        value:
          'Nginx dan Caddy dengan pembaruan SSL otomatis serta pemisahan kebijakan indeks SEO.',
      },
    ],
  },
]

const EXPERIENCE_ROWS = [
  {
    system: 'Zyad Cloud (Produk Produksi)',
    role: 'Founder, System Architect, Fullstack Go/Vue & DevOps',
    scope:
      'Perancangan, pengembangan, dan pengoperasian SaaS multi-tenant CRM, billing DOKU, WhatsApp, email OAuth, dan otomasi MikroTik.',
  },
  {
    system: 'Starclick (Aplikasi Telkom)',
    role: 'Programmer Fullstack',
    scope: 'Pengembangan fitur aplikasi operasional di lingkungan enterprise.',
  },
  {
    system: 'Starclick (Aplikasi Telkom)',
    role: 'Support Maintenance, Ticketing & DevOps',
    scope: 'Penanganan tiket insiden produksi, pemeliharaan layanan, dan dukungan infrastruktur.',
  },
  {
    system: 'SCONE (Aplikasi Telkom)',
    role: 'Programmer Fullstack',
    scope: 'Pengembangan dan pemeliharaan modul aplikasi web.',
  },
  {
    system: 'EtherNet (UMKM RT/RW Net)',
    role: 'IT Infrastruktur & Teknis Jaringan',
    scope: 'Pengelolaan router MikroTik, jaringan pelanggan, dan operasional teknis lapangan.',
  },
]

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Diskusi & Pemetaan Scope',
    desc: 'Anda berdiskusi langsung dengan engineer pelaksana untuk memetakan masalah bisnis, sistem yang sudah ada, dan ruang lingkup kerja.',
  },
  {
    step: '02',
    title: 'Rancangan Arsitektur & Milestone',
    desc: 'Kami menyusun struktur database, daftar integrasi API, pembagian tahapan pengerjaan, dan estimasi jadwal review.',
  },
  {
    step: '03',
    title: 'Pengembangan di Server Staging',
    desc: 'Progres dapat diuji langsung di server staging terpisah. Setiap perubahan melalui pengujian otomatis dan review kode sebelum rilis.',
  },
  {
    step: '04',
    title: 'Rilis Produksi & Serah Terima',
    desc: 'Konfigurasi domain, SSL, backup database terjadwal, dokumentasi operasional, serta opsi maintenance pasca-rilis.',
  },
]

const FAQS = [
  {
    q: 'Apakah bisa bekerja sama secara freelance maupun kontrak resmi perusahaan (PT)?',
    a: 'Bisa keduanya. PT Zyad Technovation Indonesia memiliki legalitas resmi (NIB 1707240085533) sehingga dapat menerbitkan penawaran, perjanjian kerja sama, NDA, dan invoice resmi perusahaan, sekaligus melayani kebutuhan freelance per proyek atau per sprint.',
  },
  {
    q: 'Mengapa menggunakan istilah IT Solution, bukan Digital Agency?',
    a: 'Fokus kami adalah rekayasa perangkat lunak dan infrastruktur teknis: pengembangan aplikasi bisnis, arsitektur sistem, integrasi API, server Linux/DevOps, dan jaringan MikroTik. Kami tidak mengerjakan layanan konten media sosial atau kampanye iklan.',
  },
  {
    q: 'Apakah source code dan akses server menjadi milik klien setelah proyek selesai?',
    a: 'Ya. Pada pengerjaan custom system development, seluruh source code di repositori klien, dokumentasi teknis, serta akses server dan database diserahkan kepada Anda sesuai kontrak kerja sama.',
  },
  {
    q: 'Teknologi apa saja yang menjadi keahlian utama tim kami?',
    a: 'Stack utama kami meliputi Go (Golang) untuk backend API dan worker, Vue 3 dan TypeScript untuk aplikasi web, PostgreSQL (termasuk desain multi-tenant Row-Level Security), Redis, MinIO/S3, server Linux (Nginx/Caddy), serta integrasi DOKU, WhatsApp, OAuth Gmail/Microsoft 365, dan MikroTik RouterOS.',
  },
  {
    q: 'Apakah melayani klien di luar Jawa Tengah secara remote?',
    a: 'Ya. Kantor operasional kami berada di Purbalingga, Jawa Tengah, dan kami melayani perusahaan serta UMKM di seluruh Indonesia secara remote melalui rapat daring, WhatsApp, dan akses server staging.',
  },
]

// Host-aware SEO & Rich Structured Data (ProfessionalService + FAQPage + BreadcrumbList)
usePageSeo(() => {
  const canonical = currentCanonicalUrl('/perusahaan')
  const ogImage = currentCanonicalUrl('/branding/og-perusahaan.png')
  const logoUrl = currentCanonicalUrl('/branding/zyad-logo-dark.svg')
  return {
    title:
      'Jasa IT Solution, System Development & Arsitektur Sistem | PT Zyad Technovation Indonesia',
    description:
      'PT Zyad Technovation Indonesia (NIB 1707240085533) melayani jasa IT solution, pengembangan sistem custom, arsitektur sistem, integrasi API, DevOps, dan freelance senior fullstack engineer (Go, Vue 3, PostgreSQL).',
    canonical,
    ogImage,
    ogImageAlt:
      'PT Zyad Technovation Indonesia - Jasa IT Solution, System Development, dan Arsitektur Sistem',
    siteName: 'PT Zyad Technovation Indonesia',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'ProfessionalService',
        '@id': `${canonical}#service`,
        name: 'PT Zyad Technovation Indonesia',
        alternateName: 'Zyad Technovation',
        url: canonical,
        image: ogImage,
        logo: logoUrl,
        description:
          'Perusahaan jasa IT solution, pengembangan sistem custom (system development), arsitektur sistem, integrasi API, DevOps, dan layanan freelance senior fullstack engineer di Indonesia.',
        email: OFFICIAL_EMAIL,
        telephone: '+62-896-5614-4397',
        identifier: {
          '@type': 'PropertyValue',
          name: 'NIB',
          value: '1707240085533',
        },
        address: {
          '@type': 'PostalAddress',
          streetAddress: 'Desa Lumpang, Kec. Karanganyar',
          addressLocality: 'Purbalingga',
          addressRegion: 'Jawa Tengah',
          addressCountry: 'ID',
        },
        areaServed: {
          '@type': 'Country',
          name: 'Indonesia',
        },
        hasOfferCatalog: {
          '@type': 'OfferCatalog',
          name: 'Layanan IT Solution & Software Engineering',
          itemListElement: SERVICES.map((s) => ({
            '@type': 'Offer',
            itemOffered: {
              '@type': 'Service',
              name: s.title,
              description: s.summary,
            },
          })),
        },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: FAQS.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.a,
          },
        })),
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Beranda', item: currentCanonicalUrl('/') },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Profil Perusahaan & Jasa IT Solution',
            item: canonical,
          },
        ],
      },
    ],
  }
})

// Interactive state & choreographed motion
const mobileMenuOpen = ref(false)
const activeTrackId = ref(HERO_TRACKS[0]!.id)
const activeProofId = ref(PROOF_LAYERS[0]!.id)
const selectedEngagementId = ref(ENGAGEMENT_MODELS[0]!.id)
const openFaqIndex = ref<number | null>(0)
const scrollProgress = ref(0)
const heroReady = ref(false)
const pageRoot = ref<HTMLElement | null>(null)
let revealObserver: IntersectionObserver | null = null
let scrollCleanup: (() => void) | null = null

const activeTrack = computed(
  () => HERO_TRACKS.find((t) => t.id === activeTrackId.value) ?? HERO_TRACKS[0]!,
)

const activeProof = computed(
  () => PROOF_LAYERS.find((p) => p.id === activeProofId.value) ?? PROOF_LAYERS[0]!,
)

// Project Brief Inquiry Form (live CRM submission + WhatsApp fallback)
const formId = ref('')
const loadingForm = ref(true)
const submitting = ref(false)
const submitted = ref(false)
const submittedVia = ref<'crm' | 'whatsapp'>('crm')
const submitError = ref('')
const waFallbackUrl = ref('')

const brief = reactive({
  name: '',
  phone: '',
  email: '',
  company: '',
  serviceType: 'System Development',
  engagement: 'Project-Based (End-to-End)',
  timeline: '',
  details: '',
  consent: false,
  website: '',
})

const briefErrors = reactive<Record<string, string>>({})

function selectForBrief(serviceType: string, engagement?: string) {
  brief.serviceType = serviceType
  if (engagement) {
    brief.engagement = engagement
    selectedEngagementId.value = engagement
  }
  const el = document.getElementById('konsultasi')
  el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function chooseEngagement(modelId: string) {
  selectedEngagementId.value = modelId
  brief.engagement = modelId
  const el = document.getElementById('konsultasi')
  el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function buildWhatsAppHref(customIntro?: string): string {
  const lines = [
    customIntro ||
      'Halo PT Zyad Technovation Indonesia, saya ingin mendiskusikan kebutuhan layanan IT Solution.',
    brief.name.trim() ? `Nama: ${brief.name.trim()}` : '',
    brief.company.trim() ? `Perusahaan / Instansi: ${brief.company.trim()}` : '',
    brief.serviceType ? `Layanan: ${brief.serviceType}` : '',
    brief.engagement ? `Skema kerja: ${brief.engagement}` : '',
    brief.timeline ? `Target waktu: ${brief.timeline}` : '',
    brief.details.trim() ? `Ringkasan kebutuhan: ${brief.details.trim()}` : '',
  ].filter(Boolean)
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`
}

function validateBrief(): boolean {
  Object.keys(briefErrors).forEach((k) => {
    briefErrors[k] = ''
  })
  let ok = true
  if (!brief.name.trim()) {
    briefErrors.name = 'Nama lengkap wajib diisi.'
    ok = false
  }
  if (!brief.phone.trim()) {
    briefErrors.phone = 'Nomor WhatsApp wajib diisi.'
    ok = false
  }
  if (!brief.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(brief.email.trim())) {
    briefErrors.email = 'Masukkan alamat email yang valid.'
    ok = false
  }
  if (!brief.details.trim()) {
    briefErrors.details = 'Tuliskan gambaran singkat proyek atau kendala yang ingin dibahas.'
    ok = false
  }
  if (!brief.consent) {
    briefErrors.consent = 'Centang persetujuan pemrosesan data terlebih dahulu.'
    ok = false
  }
  return ok
}

function buildContext(): Record<string, string> {
  const params = new URLSearchParams(window.location.search)
  const ctx: Record<string, string> = { source_page: 'perusahaan-it-solution' }
  if (document.referrer) ctx.referrer = document.referrer
  for (const key of UTM_KEYS) {
    const val = params.get(key)
    if (val) ctx[key] = val
  }
  return ctx
}

let attemptKey: string | null = null

async function submitBrief() {
  if (submitting.value) return
  submitError.value = ''
  if (!validateBrief()) return

  if (!formId.value) {
    waFallbackUrl.value = buildWhatsAppHref()
    submittedVia.value = 'whatsapp'
    submitted.value = true
    window.open(waFallbackUrl.value, '_blank', 'noopener,noreferrer')
    return
  }

  submitting.value = true
  attemptKey ??= crypto.randomUUID()
  try {
    const noteParts = [
      `[IT Solution Brief]`,
      `Layanan: ${brief.serviceType}`,
      `Skema: ${brief.engagement}`,
      brief.timeline ? `Timeline: ${brief.timeline}` : '',
      `Kebutuhan: ${brief.details.trim()}`,
    ].filter(Boolean)

    await landingApi.submitPublicForm(
      formId.value,
      {
        fields: {
          name: brief.name.trim(),
          email: brief.email.trim(),
          phone: brief.phone.trim(),
          company: brief.company.trim() || undefined,
          interest: `${brief.serviceType} (${brief.engagement})`,
          message: noteParts.join(' | '),
          consent: true,
          page_url: window.location.href,
        },
        consent: true,
        website: brief.website,
        context: buildContext(),
      },
      attemptKey,
    )
    attemptKey = null
    submittedVia.value = 'crm'
    waFallbackUrl.value = buildWhatsAppHref()
    submitted.value = true
  } catch (err) {
    if (err instanceof SubmitFormError && err.status === 429) {
      submitError.value = 'Terlalu banyak percobaan pengiriman. Silakan coba beberapa menit lagi.'
    } else {
      submitError.value =
        'Brief belum berhasil terkirim ke sistem. Anda bisa mencoba lagi atau langsung lanjut lewat WhatsApp.'
      waFallbackUrl.value = buildWhatsAppHref()
    }
  } finally {
    submitting.value = false
  }
}

function resetBrief() {
  submitted.value = false
  submitError.value = ''
  brief.details = ''
}

function toggleFaq(index: number) {
  openFaqIndex.value = openFaqIndex.value === index ? null : index
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && mobileMenuOpen.value) {
    mobileMenuOpen.value = false
  }
}

function updateScrollProgress() {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
  scrollProgress.value = Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100))
}

function setupScrollMotion() {
  const root = pageRoot.value
  if (!root) return
  const targets = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'))

  const reduceMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const onScroll = () => {
    updateScrollProgress()
    if (!reduceMotion) {
      for (const el of targets) {
        if (el.classList.contains('is-revealed')) continue
        if (el.getBoundingClientRect().top <= window.innerHeight + 60) {
          el.classList.add('is-revealed')
          revealObserver?.unobserve(el)
        }
      }
    }
  }

  window.addEventListener('scroll', onScroll, { passive: true })
  scrollCleanup = () => window.removeEventListener('scroll', onScroll)
  updateScrollProgress()

  if (reduceMotion || typeof IntersectionObserver === 'undefined') {
    targets.forEach((el) => el.classList.add('is-revealed'))
    heroReady.value = true
    return
  }

  root.classList.add('cp-motion-ready')
  revealObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting || entry.boundingClientRect.top <= window.innerHeight + 60) {
          entry.target.classList.add('is-revealed')
          revealObserver?.unobserve(entry.target)
        }
      }
    },
    { threshold: 0.01, rootMargin: '0px 0px 80px 0px' },
  )

  targets.forEach((el) => revealObserver?.observe(el))
  onScroll()
  requestAnimationFrame(() => {
    heroReady.value = true
  })
}

onMounted(async () => {
  emit('landing-header-mode', 'section')
  window.addEventListener('keydown', onKeydown)
  setupScrollMotion()

  try {
    const res = await http.get<{
      data?: {
        forms?: Array<{ id?: string; ID?: string }>
        Forms?: Array<{ id?: string; ID?: string }>
      }
      forms?: Array<{ id?: string; ID?: string }>
      Forms?: Array<{ id?: string; ID?: string }>
    }>('/public/landing/resolve?home=1')
    const payload = res.data?.data ?? res.data
    const list = payload?.forms ?? payload?.Forms ?? []
    formId.value = list[0]?.id ?? list[0]?.ID ?? ''
  } catch {
    formId.value = ''
  } finally {
    loadingForm.value = false
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  scrollCleanup?.()
  scrollCleanup = null
  revealObserver?.disconnect()
  revealObserver = null
})
</script>

<template>
  <div ref="pageRoot" class="cp-page" :class="{ 'is-hero-ready': heroReady }">
    <a href="#konten-utama" class="cp-skip">Lewati ke konten utama</a>

    <!-- FULL-WIDTH CORPORATE ENGINEERING TOPBAR (distinct from Zyad Cloud white pill nav) -->
    <header class="cp-topbar">
      <div
        class="cp-scroll-bar"
        :style="{ transform: `scaleX(${scrollProgress / 100})` }"
        aria-hidden="true"
      ></div>
      <nav class="cp-container cp-topbar__inner" aria-label="Navigasi profil perusahaan">
        <a href="#konten-utama" class="cp-brand">
          <img
            src="/branding/zyad-logo-dark.svg"
            alt="PT Zyad Technovation Indonesia"
            class="cp-brand__logo"
            width="28"
            height="28"
          />
          <span class="cp-brand__text">
            <strong>PT Zyad Technovation</strong>
            <small>IT Solution &amp; Engineering</small>
          </span>
        </a>

        <div class="cp-nav-links">
          <a v-for="item in NAV_ITEMS" :key="item.href" :href="item.href" class="cp-nav-link">
            {{ item.label }}
          </a>
        </div>

        <div class="cp-nav-actions">
          <RouterLink to="/" class="cp-nav-product">Produk: Zyad Cloud</RouterLink>
          <a href="#konsultasi" class="cp-nav-cta">Kirim Brief</a>
        </div>

        <button
          type="button"
          class="cp-menu-btn"
          :aria-expanded="mobileMenuOpen"
          aria-controls="cp-mobile-menu"
          @click="mobileMenuOpen = !mobileMenuOpen"
        >
          {{ mobileMenuOpen ? 'Tutup' : 'Menu' }}
        </button>
      </nav>

      <Transition name="cp-drawer">
        <div v-if="mobileMenuOpen" id="cp-mobile-menu" class="cp-mobile-drawer">
          <div class="cp-container cp-mobile-drawer__inner">
            <a
              v-for="item in NAV_ITEMS"
              :key="item.href"
              :href="item.href"
              class="cp-mobile-drawer__link"
              @click="mobileMenuOpen = false"
            >
              {{ item.label }}
            </a>
            <RouterLink to="/" class="cp-mobile-drawer__link" @click="mobileMenuOpen = false">
              Produk: Zyad Cloud
            </RouterLink>
            <div class="cp-mobile-drawer__actions">
              <a
                href="#konsultasi"
                class="cp-btn cp-btn--teal cp-btn--full"
                @click="mobileMenuOpen = false"
              >
                Kirim Brief Proyek
              </a>
              <a
                :href="buildWhatsAppHref()"
                target="_blank"
                rel="noopener noreferrer"
                class="cp-btn cp-btn--ghost-dark cp-btn--full"
              >
                Chat WhatsApp
              </a>
            </div>
          </div>
        </div>
      </Transition>
    </header>

    <main id="konten-utama">
      <!-- DARK EDITORIAL HERO + LIVE ARCHITECTURE INSPECTOR -->
      <section class="cp-hero" aria-labelledby="cp-hero-title">
        <div class="cp-container cp-hero__grid">
          <div class="cp-hero__copy">
            <p class="cp-kicker cp-stagger cp-stagger--1">
              <span class="cp-kicker__bar" aria-hidden="true"></span>
              <span>PT Zyad Technovation Indonesia · NIB 1707240085533</span>
            </p>

            <h1 id="cp-hero-title" class="cp-h1 cp-stagger cp-stagger--2">
              Jasa <span class="cp-h1__teal">IT Solution</span>, System Development, dan Arsitektur
              Sistem.
            </h1>

            <p class="cp-lead cp-stagger cp-stagger--3">
              Kami merancang, membangun, dan mengoperasikan perangkat lunak bisnis: aplikasi web
              custom, SaaS multi-tenant, integrasi API, DevOps, hingga dukungan freelance senior
              fullstack engineer. Diskusi teknis dan pengerjaan ditangani langsung oleh engineer
              yang menulis kode dan mengelola server.
            </p>

            <div class="cp-hero__ctas cp-stagger cp-stagger--4">
              <a href="#konsultasi" class="cp-btn cp-btn--teal">Kirim Brief Proyek</a>
              <a
                :href="buildWhatsAppHref()"
                target="_blank"
                rel="noopener noreferrer"
                class="cp-btn cp-btn--ghost-dark"
              >
                Chat WhatsApp Langsung
              </a>
            </div>

            <dl class="cp-meta-strip cp-stagger cp-stagger--5">
              <div>
                <dt>Pengalaman Founder</dt>
                <dd>±7 tahun (Telkom Starclick, SCONE, &amp; SaaS)</dd>
              </div>
              <div>
                <dt>Badan Hukum</dt>
                <dd>PT resmi, kontrak &amp; NDA tersedia</dd>
              </div>
              <div>
                <dt>Pola Kerja</dt>
                <dd>Project-Based, Freelance, atau Retainer</dd>
              </div>
            </dl>
          </div>

          <!-- Interactive Architecture & Scope Inspector (Dark Matte Slate) -->
          <div
            class="cp-inspector cp-stagger cp-stagger--3"
            aria-label="Inspektor arsitektur dan cakupan layanan IT"
          >
            <div class="cp-inspector__head">
              <span class="cp-inspector__title">Cakupan Teknis &amp; Arsitektur</span>
              <span class="cp-inspector__stack">Go · Vue 3 · PostgreSQL</span>
            </div>

            <div class="cp-tabs" role="tablist" aria-label="Pilih bidang layanan IT">
              <button
                v-for="track in HERO_TRACKS"
                :key="track.id"
                type="button"
                role="tab"
                class="cp-tab"
                :aria-selected="activeTrackId === track.id"
                @click="activeTrackId = track.id"
              >
                {{ track.tab }}
              </button>
            </div>

            <Transition name="cp-swap" mode="out-in">
              <div :key="activeTrack.id" class="cp-inspector__body" role="tabpanel">
                <!-- Animated 3-Node System Architecture Flow -->
                <div class="cp-arch-flow" aria-label="Alur lapisan arsitektur">
                  <div
                    v-for="(node, idx) in activeTrack.nodes"
                    :key="node.label"
                    class="cp-arch-node"
                  >
                    <span class="cp-arch-node__tag">{{ node.tag }}</span>
                    <strong class="cp-arch-node__label">{{ node.label }}</strong>
                    <span class="cp-arch-node__detail">{{ node.detail }}</span>
                    <span v-if="idx < 2" class="cp-arch-connector" aria-hidden="true"></span>
                  </div>
                </div>

                <h2 class="cp-inspector__heading">{{ activeTrack.title }}</h2>
                <p class="cp-inspector__summary">{{ activeTrack.summary }}</p>

                <ul class="cp-dark-list">
                  <li v-for="item in activeTrack.deliverables" :key="item">{{ item }}</li>
                </ul>

                <p class="cp-inspector__ref">
                  <strong>Referensi di produksi:</strong> {{ activeTrack.reference }}
                </p>

                <div class="cp-inspector__foot">
                  <span class="cp-inspector__tech">{{ activeTrack.stack }}</span>
                  <button
                    type="button"
                    class="cp-btn cp-btn--teal cp-btn--sm"
                    @click="selectForBrief(activeTrack.tab, activeTrack.defaultEngagement)"
                  >
                    Diskusikan {{ activeTrack.tab }}
                  </button>
                </div>
              </div>
            </Transition>
          </div>
        </div>
      </section>

      <!-- SECTION 2: EDITORIAL HAIRLINE SERVICE LEDGER (Warm Alabaster, distinct from SaaS 2x2 cards) -->
      <section id="layanan" class="cp-section cp-section--stone" data-reveal>
        <div class="cp-container">
          <div class="cp-head-editorial">
            <div>
              <p class="cp-eyebrow">
                <span class="cp-eyebrow__line" aria-hidden="true"></span>
                <span>Layanan IT Solution</span>
              </p>
              <h2 class="cp-h2">Empat bidang pekerjaan teknis yang kami tangani</h2>
            </div>
            <p class="cp-sub">
              Keempat cakupan layanan di bawah ini berasal dari pekerjaan harian kami dalam
              membangun, mengintegrasikan, dan mengoperasikan sistem produksi.
            </p>
          </div>

          <ol class="cp-ledger">
            <li
              v-for="(svc, idx) in SERVICES"
              :key="svc.num"
              class="cp-ledger-row"
              :style="{ '--row-delay': `${idx * 70}ms` }"
            >
              <div class="cp-ledger-row__index">
                <span class="cp-ledger-num">{{ svc.num }}</span>
                <h3 class="cp-ledger-title">{{ svc.title }}</h3>
                <button type="button" class="cp-ledger-trigger" @click="selectForBrief(svc.track)">
                  Pilih layanan ini
                </button>
              </div>

              <div class="cp-ledger-row__detail">
                <p class="cp-ledger-summary">{{ svc.summary }}</p>
                <ul class="cp-light-list">
                  <li v-for="point in svc.scope" :key="point">{{ point }}</li>
                </ul>
                <p class="cp-ledger-ref">
                  <strong>Referensi di Zyad Cloud:</strong> {{ svc.reference }}
                </p>
              </div>
            </li>
          </ol>
        </div>
      </section>

      <!-- SECTION 3: ASYMMETRIC SPLIT ENGAGEMENT SELECTOR (White surface, interactive row highlight) -->
      <section id="skema-kerja" class="cp-section cp-section--white" data-reveal>
        <div class="cp-container cp-split-engage">
          <div class="cp-split-engage__aside">
            <p class="cp-eyebrow">
              <span class="cp-eyebrow__line" aria-hidden="true"></span>
              <span>Skema Kerja Sama</span>
            </p>
            <h2 class="cp-h2">Pola kerja yang menyesuaikan tahap sistem dan tim Anda</h2>
            <p class="cp-sub">
              Pilih skema yang paling mendekati kebutuhan Anda saat ini. Setiap pilihan akan
              otomatis mengisi formulir brief di bagian bawah agar diskusi awal lebih terarah.
            </p>
            <div class="cp-aside-note">
              <strong>Kontrak PT atau Freelance:</strong> seluruh skema dapat berjalan dengan
              perjanjian resmi PT Zyad Technovation Indonesia beserta NDA bila diperlukan.
            </div>
          </div>

          <div class="cp-engage-stack">
            <article
              v-for="model in ENGAGEMENT_MODELS"
              :key="model.id"
              class="cp-engage-row"
              :class="{ 'is-selected': selectedEngagementId === model.id }"
            >
              <div class="cp-engage-row__top">
                <div>
                  <span class="cp-engage-code">{{ model.code }} · {{ model.label }}</span>
                  <h3 class="cp-h3">{{ model.title }}</h3>
                </div>
                <button
                  type="button"
                  class="cp-btn cp-btn--outline-light cp-btn--sm"
                  @click="chooseEngagement(model.id)"
                >
                  Pilih Skema Ini
                </button>
              </div>
              <p class="cp-engage-fit">{{ model.fit }}</p>
              <ul class="cp-light-list cp-engage-points">
                <li v-for="pt in model.points" :key="pt">{{ pt }}</li>
              </ul>
            </article>
          </div>
        </div>
      </section>

      <!-- SECTION 4: DEEP MIDNIGHT NAVY FLAGSHIP PROOF (Interactive 3-Layer Explorer) -->
      <section id="portofolio" class="cp-section cp-section--navy" data-reveal>
        <div class="cp-container cp-proof-grid">
          <div class="cp-proof-copy">
            <p class="cp-eyebrow cp-eyebrow--dark">
              <span class="cp-eyebrow__line" aria-hidden="true"></span>
              <span>Produk Produksi Kami</span>
            </p>
            <h2 class="cp-h2 cp-h2--dark">
              Zyad Cloud: sistem produksi yang kami bangun dan jalankan sendiri
            </h2>
            <p class="cp-sub cp-sub--dark">
              Selain mengerjakan proyek klien, PT Zyad Technovation Indonesia mengembangkan dan
              mengoperasikan Zyad Cloud sebagai produk SaaS multi-tenant sendiri. Anda dapat
              meninjau langsung kualitas antarmuka, arsitektur data, dan alur integrasinya.
            </p>
            <div class="cp-proof-actions">
              <RouterLink to="/" class="cp-btn cp-btn--teal">Buka Produk Zyad Cloud</RouterLink>
              <a href="#konsultasi" class="cp-btn cp-btn--ghost-dark">
                Diskusikan Sistem untuk Bisnis Anda
              </a>
            </div>
          </div>

          <div class="cp-proof-explorer">
            <div class="cp-proof-tabs" role="tablist" aria-label="Lapisan arsitektur Zyad Cloud">
              <button
                v-for="layer in PROOF_LAYERS"
                :key="layer.id"
                type="button"
                role="tab"
                class="cp-proof-tab"
                :aria-selected="activeProofId === layer.id"
                @click="activeProofId = layer.id"
              >
                {{ layer.tab }}
              </button>
            </div>

            <Transition name="cp-swap" mode="out-in">
              <div :key="activeProof.id" class="cp-proof-panel" role="tabpanel">
                <h3 class="cp-proof-panel__title">{{ activeProof.heading }}</h3>
                <p class="cp-proof-panel__summary">{{ activeProof.summary }}</p>
                <dl class="cp-spec-dl">
                  <div v-for="spec in activeProof.specs" :key="spec.label" class="cp-spec-item">
                    <dt>{{ spec.label }}</dt>
                    <dd>{{ spec.value }}</dd>
                  </div>
                </dl>
              </div>
            </Transition>
          </div>
        </div>
      </section>

      <!-- SECTION 5: RESPONSIVE CAREER LEDGER (No Mobile Horizontal Clip) + 4-STEP PROCESS -->
      <section id="pengalaman" class="cp-section cp-section--stone" data-reveal>
        <div class="cp-container">
          <div class="cp-head-editorial">
            <div>
              <p class="cp-eyebrow">
                <span class="cp-eyebrow__line" aria-hidden="true"></span>
                <span>Rekam Jejak Teknis</span>
              </p>
              <h2 class="cp-h2">
                Pengalaman founder sekitar 7 tahun di aplikasi, DevOps, dan jaringan
              </h2>
            </div>
            <p class="cp-sub">
              Berangkat dari pengembangan dan pemeliharaan aplikasi operasional di lingkungan
              Telkom, pengelolaan jaringan UMKM RT/RW Net, hingga membangun produk SaaS secara
              mandiri.
            </p>
          </div>

          <div class="cp-career-list" role="list" aria-label="Riwayat sistem dan peran teknis">
            <div class="cp-career-head" aria-hidden="true">
              <span>Sistem / Lingkungan</span>
              <span>Peran</span>
              <span>Fokus Pengerjaan</span>
            </div>
            <article
              v-for="(row, idx) in EXPERIENCE_ROWS"
              :key="`${row.system}-${row.role}`"
              class="cp-career-row"
              role="listitem"
              :style="{ '--row-delay': `${idx * 55}ms` }"
            >
              <h3 class="cp-career-row__sys">{{ row.system }}</h3>
              <p class="cp-career-row__role">{{ row.role }}</p>
              <p class="cp-career-row__scope">{{ row.scope }}</p>
            </article>
          </div>

          <div class="cp-process">
            <div class="cp-process__head">
              <h3 class="cp-h3">Tahapan pengerjaan bersama klien</h3>
              <p>
                Alur komunikasi langsung antara Anda dan engineer pelaksana dari diskusi awal hingga
                rilis produksi.
              </p>
            </div>
            <ol class="cp-process-grid">
              <li
                v-for="(wf, idx) in WORKFLOW_STEPS"
                :key="wf.step"
                class="cp-process-step"
                :style="{ '--row-delay': `${idx * 75}ms` }"
              >
                <span class="cp-process-num">{{ wf.step }}</span>
                <h4>{{ wf.title }}</h4>
                <p>{{ wf.desc }}</p>
              </li>
            </ol>
          </div>
        </div>
      </section>

      <!-- SECTION 6: SMOOTH ANIMATED FAQ ACCORDION -->
      <section id="faq" class="cp-section cp-section--white" data-reveal>
        <div class="cp-container cp-faq-grid">
          <div class="cp-faq-aside">
            <p class="cp-eyebrow">
              <span class="cp-eyebrow__line" aria-hidden="true"></span>
              <span>Pertanyaan Umum</span>
            </p>
            <h2 class="cp-h2">Hal yang sering ditanyakan sebelum memulai kerja sama</h2>
            <p class="cp-sub">
              Jika ada pertanyaan mengenai cakupan proyek, estimasi biaya, atau perjanjian
              kerahasiaan (NDA), tuliskan langsung melalui formulir brief atau WhatsApp.
            </p>
          </div>

          <div class="cp-faq-list">
            <div
              v-for="(faq, idx) in FAQS"
              :key="faq.q"
              class="cp-faq-item"
              :class="{ 'is-open': openFaqIndex === idx }"
            >
              <button
                type="button"
                class="cp-faq-btn"
                :aria-expanded="openFaqIndex === idx"
                :aria-controls="`cp-faq-panel-${idx}`"
                @click="toggleFaq(idx)"
              >
                <span>{{ faq.q }}</span>
                <span class="cp-faq-plus" aria-hidden="true"></span>
              </button>
              <div
                :id="`cp-faq-panel-${idx}`"
                class="cp-faq-collapse"
                :aria-hidden="openFaqIndex !== idx"
              >
                <div class="cp-faq-body">
                  <p>{{ faq.a }}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- SECTION 7: PROJECT BRIEF FORM + OFFICIAL PT LEGALITAS -->
      <section id="konsultasi" class="cp-section cp-section--stone" data-reveal>
        <div class="cp-container cp-contact-grid">
          <div class="cp-legal-aside">
            <p class="cp-eyebrow">
              <span class="cp-eyebrow__line" aria-hidden="true"></span>
              <span>Konsultasi &amp; Legalitas</span>
            </p>
            <h2 class="cp-h2">Sampaikan kebutuhan proyek atau engineer Anda</h2>
            <p class="cp-sub">
              Kirim gambaran singkat melalui formulir di samping atau hubungi kami langsung lewat
              WhatsApp. Kami membaca setiap brief secara langsung dan membalas untuk menyepakati
              jadwal diskusi teknis.
            </p>

            <dl class="cp-legal-card">
              <div class="cp-legal-row">
                <dt>Badan Usaha</dt>
                <dd>PT Zyad Technovation Indonesia</dd>
              </div>
              <div class="cp-legal-row">
                <dt>NIB</dt>
                <dd class="cp-tabular">1707240085533</dd>
              </div>
              <div class="cp-legal-row">
                <dt>Alamat</dt>
                <dd>Desa Lumpang, Kec. Karanganyar, Kab. Purbalingga, Jawa Tengah</dd>
              </div>
              <div class="cp-legal-row">
                <dt>Email Resmi</dt>
                <dd>
                  <a :href="`mailto:${OFFICIAL_EMAIL}`">{{ OFFICIAL_EMAIL }}</a>
                </dd>
              </div>
              <div class="cp-legal-row">
                <dt>WhatsApp</dt>
                <dd>
                  <a :href="buildWhatsAppHref()" target="_blank" rel="noopener noreferrer">
                    +62 896-5614-4397
                  </a>
                </dd>
              </div>
            </dl>

            <div class="cp-legal-actions">
              <a
                :href="buildWhatsAppHref()"
                target="_blank"
                rel="noopener noreferrer"
                class="cp-btn cp-btn--outline-light"
              >
                Chat WhatsApp Sekarang
              </a>
              <a :href="`mailto:${OFFICIAL_EMAIL}`" class="cp-btn cp-btn--outline-light">
                Kirim Email Resmi
              </a>
            </div>
          </div>

          <div class="cp-form-card">
            <div v-if="submitted" class="cp-success" role="status" aria-live="polite">
              <h3>
                {{
                  submittedVia === 'crm'
                    ? 'Brief proyek Anda sudah kami terima'
                    : 'Lanjutkan brief proyek di WhatsApp'
                }}
              </h3>
              <p>
                {{
                  submittedVia === 'crm'
                    ? 'Kami akan menghubungi nomor WhatsApp atau email Anda untuk menyepakati jadwal diskusi teknis.'
                    : 'Ringkasan brief Anda sudah disiapkan di pesan WhatsApp. Klik tombol di bawah jika jendela WhatsApp belum terbuka.'
                }}
              </p>
              <div class="cp-success__actions">
                <a
                  :href="waFallbackUrl || buildWhatsAppHref()"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="cp-btn cp-btn--dark cp-btn--full"
                >
                  Konfirmasi Cepat via WhatsApp
                </a>
                <button
                  type="button"
                  class="cp-btn cp-btn--outline-light cp-btn--full"
                  @click="resetBrief"
                >
                  Kirim brief proyek lain
                </button>
              </div>
            </div>

            <form v-else class="cp-form" novalidate @submit.prevent="submitBrief">
              <input
                v-model="brief.website"
                type="text"
                name="website"
                tabindex="-1"
                autocomplete="off"
                class="cp-honeypot"
                aria-hidden="true"
              />

              <div class="cp-form-row">
                <label class="cp-field">
                  <span>Nama lengkap *</span>
                  <input
                    v-model="brief.name"
                    type="text"
                    autocomplete="name"
                    placeholder="Nama Anda"
                    :aria-invalid="Boolean(briefErrors.name)"
                    required
                  />
                  <span v-if="briefErrors.name" class="cp-err" role="alert">{{
                    briefErrors.name
                  }}</span>
                </label>

                <label class="cp-field">
                  <span>No. WhatsApp *</span>
                  <input
                    v-model="brief.phone"
                    type="tel"
                    autocomplete="tel"
                    placeholder="08xxxxxxxxxx"
                    :aria-invalid="Boolean(briefErrors.phone)"
                    required
                  />
                  <span v-if="briefErrors.phone" class="cp-err" role="alert">{{
                    briefErrors.phone
                  }}</span>
                </label>
              </div>

              <div class="cp-form-row">
                <label class="cp-field">
                  <span>Email *</span>
                  <input
                    v-model="brief.email"
                    type="email"
                    autocomplete="email"
                    placeholder="nama@perusahaan.co.id"
                    :aria-invalid="Boolean(briefErrors.email)"
                    required
                  />
                  <span v-if="briefErrors.email" class="cp-err" role="alert">{{
                    briefErrors.email
                  }}</span>
                </label>

                <label class="cp-field">
                  <span>Perusahaan / Instansi (opsional)</span>
                  <input
                    v-model="brief.company"
                    type="text"
                    autocomplete="organization"
                    placeholder="Nama perusahaan atau usaha"
                  />
                </label>
              </div>

              <div class="cp-form-row">
                <label class="cp-field">
                  <span>Layanan dibutuhkan</span>
                  <select v-model="brief.serviceType">
                    <option value="System Development">System Development (Web / SaaS)</option>
                    <option value="Arsitektur Sistem">Arsitektur Sistem &amp; Audit Teknis</option>
                    <option value="Freelance Senior">Freelance Senior Fullstack / DevOps</option>
                    <option value="Integrasi & DevOps">Integrasi API, Server &amp; MikroTik</option>
                    <option value="Lainnya / Kombinasi">Lainnya / Kombinasi Layanan</option>
                  </select>
                </label>

                <label class="cp-field">
                  <span>Skema kerja sama</span>
                  <select v-model="brief.engagement">
                    <option value="Project-Based (End-to-End)">Project-Based (End-to-End)</option>
                    <option value="Freelance / Dedicated Sprint">
                      Freelance / Dedicated Sprint
                    </option>
                    <option value="Konsultasi Arsitektur & Audit">
                      Konsultasi Arsitektur &amp; Audit
                    </option>
                    <option value="Maintenance & DevOps Retainer">
                      Maintenance &amp; DevOps Retainer
                    </option>
                  </select>
                </label>
              </div>

              <label class="cp-field">
                <span>Estimasi target waktu (opsional)</span>
                <select v-model="brief.timeline">
                  <option value="">Belum ditentukan / fleksibel</option>
                  <option value="Segera (bulan ini)">Segera (bulan ini)</option>
                  <option value="1 sampai 3 bulan ke depan">1 sampai 3 bulan ke depan</option>
                  <option value="Eksplorasi anggaran dan arsitektur dulu">
                    Eksplorasi anggaran dan arsitektur dulu
                  </option>
                </select>
              </label>

              <label class="cp-field">
                <span>Ringkasan kebutuhan proyek *</span>
                <textarea
                  v-model="brief.details"
                  rows="4"
                  placeholder="Contoh: membangun portal penagihan multi-cabang, integrasi payment gateway, atau butuh freelance Go/Vue selama 2 bulan."
                  :aria-invalid="Boolean(briefErrors.details)"
                  required
                ></textarea>
                <span v-if="briefErrors.details" class="cp-err" role="alert">{{
                  briefErrors.details
                }}</span>
              </label>

              <label class="cp-consent">
                <input v-model="brief.consent" type="checkbox" />
                <span>
                  Saya menyetujui data brief di atas diproses untuk keperluan diskusi proyek sesuai
                  <RouterLink :to="{ name: 'legal-privacy' }">Kebijakan Privasi</RouterLink>.
                </span>
              </label>
              <span v-if="briefErrors.consent" class="cp-err" role="alert">{{
                briefErrors.consent
              }}</span>

              <div v-if="submitError" class="cp-submit-error" role="alert">
                <p>{{ submitError }}</p>
                <a
                  v-if="waFallbackUrl"
                  :href="waFallbackUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Kirim langsung lewat WhatsApp
                </a>
              </div>

              <button
                type="submit"
                class="cp-btn cp-btn--dark cp-btn--full"
                :disabled="submitting || loadingForm"
              >
                {{
                  submitting
                    ? 'Mengirim brief proyek...'
                    : loadingForm
                      ? 'Menyiapkan formulir...'
                      : 'Kirim Brief & Jadwalkan Diskusi'
                }}
              </button>
            </form>
          </div>
        </div>
      </section>
    </main>

    <!-- CORPORATE MIDNIGHT FOOTER -->
    <footer class="cp-footer">
      <div class="cp-container cp-footer__grid">
        <div class="cp-footer__brand">
          <div class="cp-footer__logo-row">
            <img
              src="/branding/zyad-logo-dark.svg"
              alt="PT Zyad Technovation Indonesia"
              width="28"
              height="28"
            />
            <span>PT Zyad Technovation Indonesia</span>
          </div>
          <p class="cp-footer__desc">
            Perusahaan jasa IT solution, system development, arsitektur sistem, integrasi API,
            DevOps, serta pengembang platform Zyad Cloud (NIB 1707240085533).
          </p>
          <ul class="cp-footer__contacts">
            <li>
              <a :href="`mailto:${OFFICIAL_EMAIL}`">{{ OFFICIAL_EMAIL }}</a>
            </li>
            <li>
              <a :href="buildWhatsAppHref()" target="_blank" rel="noopener noreferrer">
                WhatsApp: +62 89656144397
              </a>
            </li>
          </ul>
          <p class="cp-footer__copy">© {{ YEAR }} PT Zyad Technovation Indonesia.</p>
        </div>

        <div class="cp-footer__col">
          <p class="cp-footer__col-title">Navigasi</p>
          <ul>
            <li><a href="#layanan">Layanan IT Solution</a></li>
            <li><a href="#skema-kerja">Skema Kerja Sama</a></li>
            <li><a href="#portofolio">Zyad Cloud</a></li>
            <li><a href="#pengalaman">Rekam Jejak</a></li>
            <li><RouterLink to="/">Produk Zyad Cloud</RouterLink></li>
          </ul>
        </div>

        <div class="cp-footer__col">
          <p class="cp-footer__col-title">Legal</p>
          <ul>
            <li><RouterLink :to="{ name: 'legal-terms' }">Syarat &amp; Ketentuan</RouterLink></li>
            <li><RouterLink :to="{ name: 'legal-privacy' }">Kebijakan Privasi</RouterLink></li>
            <li><RouterLink :to="{ name: 'legal-refund' }">Kebijakan Refund</RouterLink></li>
            <li><RouterLink :to="{ name: 'legal-aup' }">Acceptable Use Policy</RouterLink></li>
          </ul>
        </div>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.cp-page {
  min-height: 100vh;
  background: #f6f7f9;
  color: #0b1f3a;
  font-family:
    'Inter',
    system-ui,
    -apple-system,
    sans-serif;
  overflow-x: clip;
}

.cp-skip {
  position: absolute;
  left: -9999px;
  top: 12px;
  z-index: 100;
  padding: 10px 16px;
  border-radius: 8px;
  background: #14b8a6;
  color: #071324;
  font-size: 14px;
  font-weight: 700;
  text-decoration: none;
}

.cp-skip:focus {
  left: 16px;
}

.cp-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 24px;
}

/* FULL-WIDTH CORPORATE TOPBAR (1 allowed glass accent per R-10) */
.cp-topbar {
  position: sticky;
  top: 0;
  z-index: 40;
  background: rgba(7, 19, 36, 0.92);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);
}

.cp-scroll-bar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2px;
  background: #14b8a6;
  transform-origin: left center;
  transition: transform 90ms linear;
}

.cp-topbar__inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  min-height: 68px;
}

.cp-brand {
  display: inline-flex;
  align-items: center;
  gap: 11px;
  text-decoration: none;
  color: #ffffff;
  flex-shrink: 0;
}

.cp-brand__logo {
  display: block;
  width: 28px;
  height: 28px;
  object-fit: contain;
}

.cp-brand__text {
  display: flex;
  flex-direction: column;
  line-height: 1.15;
}

.cp-brand__text strong {
  font-size: 15px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: #ffffff;
}

.cp-brand__text small {
  font-size: 11.5px;
  font-weight: 500;
  color: #94a3b8;
}

.cp-nav-links {
  display: flex;
  align-items: center;
  gap: 4px;
}

.cp-nav-link {
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 500;
  color: #cbd5e1;
  text-decoration: none;
  transition:
    color 160ms ease,
    background-color 160ms ease;
}

.cp-nav-link:hover {
  color: #ffffff;
  background: rgba(255, 255, 255, 0.06);
}

.cp-nav-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}

.cp-nav-product {
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  padding: 6px 10px;
  border-radius: 6px;
  font-size: 13.5px;
  font-weight: 600;
  color: #2dd4bf;
  text-decoration: none;
  transition: color 160ms ease;
}

.cp-nav-product:hover {
  color: #5eead4;
}

.cp-nav-cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 40px;
  padding: 8px 16px;
  border-radius: 8px;
  background: #14b8a6;
  color: #071324;
  font-size: 13.5px;
  font-weight: 700;
  text-decoration: none;
  transition:
    background-color 160ms ease,
    transform 160ms ease;
}

.cp-nav-cta:hover {
  background: #2dd4bf;
  transform: translateY(-1px);
}

.cp-menu-btn {
  display: none;
  align-items: center;
  justify-content: center;
  min-width: 72px;
  min-height: 44px;
  padding: 8px 14px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.35);
  background: rgba(255, 255, 255, 0.05);
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

.cp-mobile-drawer {
  border-top: 1px solid rgba(148, 163, 184, 0.16);
  background: #071324;
}

.cp-mobile-drawer__inner {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-top: 12px;
  padding-bottom: 18px;
}

.cp-mobile-drawer__link {
  display: flex;
  align-items: center;
  min-height: 46px;
  padding: 8px 10px;
  border-radius: 8px;
  color: #e2e8f0;
  font-size: 15px;
  font-weight: 600;
  text-decoration: none;
}

.cp-mobile-drawer__link:hover {
  background: rgba(255, 255, 255, 0.06);
}

.cp-mobile-drawer__actions {
  display: grid;
  grid-template-columns: 1fr;
  gap: 10px;
  margin-top: 10px;
  padding-top: 12px;
  border-top: 1px solid rgba(148, 163, 184, 0.16);
}

.cp-drawer-enter-active,
.cp-drawer-leave-active {
  transition:
    opacity 180ms ease,
    transform 180ms ease;
}

.cp-drawer-enter-from,
.cp-drawer-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

/* FOCUS VISIBLE (WCAG AA across dark & light surfaces) */
.cp-topbar a:focus-visible,
.cp-topbar button:focus-visible,
.cp-hero a:focus-visible,
.cp-hero button:focus-visible,
.cp-section--navy a:focus-visible,
.cp-section--navy button:focus-visible,
.cp-footer a:focus-visible {
  outline: 2px solid #2dd4bf;
  outline-offset: 2px;
}

.cp-section--stone a:focus-visible,
.cp-section--stone button:focus-visible,
.cp-section--stone input:focus-visible,
.cp-section--stone select:focus-visible,
.cp-section--stone textarea:focus-visible,
.cp-section--white a:focus-visible,
.cp-section--white button:focus-visible,
.cp-section--white input:focus-visible,
.cp-section--white select:focus-visible,
.cp-section--white textarea:focus-visible {
  outline: 2px solid #0f766e;
  outline-offset: 2px;
}

/* SHARED BUTTONS */
.cp-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 48px;
  padding: 12px 22px;
  border-radius: 8px;
  font-size: 14.5px;
  font-weight: 700;
  text-decoration: none;
  cursor: pointer;
  transition:
    background-color 160ms ease,
    border-color 160ms ease,
    color 160ms ease,
    transform 160ms ease;
}

.cp-btn--sm {
  min-height: 44px;
  padding: 9px 16px;
  font-size: 13.5px;
}

.cp-btn--full {
  width: 100%;
}

.cp-btn--teal {
  border: 1px solid #14b8a6;
  background: #14b8a6;
  color: #071324;
}

.cp-btn--teal:hover {
  background: #2dd4bf;
  border-color: #2dd4bf;
  transform: translateY(-1px);
}

.cp-btn--dark {
  border: 1px solid #0b1f3a;
  background: #0b1f3a;
  color: #ffffff;
}

.cp-btn--dark:hover:not(:disabled) {
  background: #0f766e;
  border-color: #0f766e;
  transform: translateY(-1px);
}

.cp-btn--dark:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.cp-btn--ghost-dark {
  border: 1px solid rgba(148, 163, 184, 0.42);
  background: transparent;
  color: #ffffff;
}

.cp-btn--ghost-dark:hover {
  border-color: #2dd4bf;
  background: rgba(45, 212, 191, 0.08);
}

.cp-btn--outline-light {
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0b1f3a;
}

.cp-btn--outline-light:hover {
  border-color: #0f766e;
  color: #0f766e;
  background: #f0fdfa;
}

/* DARK EDITORIAL HERO */
.cp-hero {
  background: linear-gradient(180deg, #071324 0%, #0b1c34 100%);
  color: #ffffff;
  padding: 68px 0 84px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);
}

.cp-hero__grid {
  display: grid;
  grid-template-columns: minmax(0, 0.96fr) minmax(0, 1.04fr);
  gap: 48px;
  align-items: start;
}

.cp-kicker {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin: 0 0 18px;
  font-size: 13px;
  font-weight: 600;
  color: #2dd4bf;
}

.cp-kicker__bar {
  width: 24px;
  height: 2px;
  background: #14b8a6;
  flex-shrink: 0;
}

.cp-h1 {
  margin: 0 0 20px;
  font-size: clamp(34px, 4.3vw, 54px);
  line-height: 1.08;
  font-weight: 800;
  letter-spacing: -0.03em;
  color: #ffffff;
}

.cp-h1__teal {
  color: #2dd4bf;
}

.cp-lead {
  margin: 0 0 28px;
  font-size: clamp(15.5px, 1.4vw, 17.5px);
  line-height: 1.7;
  color: #cbd5e1;
  max-width: 54ch;
}

.cp-hero__ctas {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 34px;
}

.cp-meta-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 0;
  padding-top: 22px;
  border-top: 1px solid rgba(148, 163, 184, 0.2);
}

.cp-meta-strip dt {
  font-size: 12px;
  font-weight: 600;
  color: #94a3b8;
  margin-bottom: 4px;
}

.cp-meta-strip dd {
  margin: 0;
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.45;
  color: #e2e8f0;
}

/* Choreographed Hero Entrance (MOTION 3) */
.cp-motion-ready .cp-stagger {
  opacity: 0;
  transform: translateY(16px);
  transition:
    opacity 460ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 460ms cubic-bezier(0.22, 1, 0.36, 1);
}

.cp-motion-ready.is-hero-ready .cp-stagger {
  opacity: 1;
  transform: translateY(0);
}

.cp-motion-ready.is-hero-ready .cp-stagger--1 {
  transition-delay: 20ms;
}
.cp-motion-ready.is-hero-ready .cp-stagger--2 {
  transition-delay: 80ms;
}
.cp-motion-ready.is-hero-ready .cp-stagger--3 {
  transition-delay: 140ms;
}
.cp-motion-ready.is-hero-ready .cp-stagger--4 {
  transition-delay: 200ms;
}
.cp-motion-ready.is-hero-ready .cp-stagger--5 {
  transition-delay: 260ms;
}

/* INTERACTIVE ARCHITECTURE INSPECTOR (DARK MATTE PANEL) */
.cp-inspector {
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: #0e2038;
  overflow: hidden;
  box-shadow: 0 24px 48px -28px rgba(0, 0, 0, 0.55);
}

.cp-inspector__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 20px;
  background: #071324;
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);
}

.cp-inspector__title {
  font-size: 13px;
  font-weight: 700;
  color: #ffffff;
}

.cp-inspector__stack {
  font-size: 12px;
  font-weight: 600;
  color: #5eead4;
}

.cp-tabs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  padding: 12px 16px;
  background: rgba(7, 19, 36, 0.5);
  border-bottom: 1px solid rgba(148, 163, 184, 0.14);
}

.cp-tab {
  min-height: 44px;
  padding: 8px 12px;
  border-radius: 7px;
  border: 1px solid rgba(148, 163, 184, 0.18);
  background: transparent;
  color: #cbd5e1;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color 150ms ease,
    border-color 150ms ease,
    color 150ms ease;
}

.cp-tab:hover {
  border-color: rgba(45, 212, 191, 0.5);
  color: #ffffff;
}

.cp-tab[aria-selected='true'] {
  background: #14b8a6;
  border-color: #14b8a6;
  color: #071324;
  font-weight: 700;
}

.cp-inspector__body {
  padding: 20px;
}

/* 3-Node Architecture Flow Schematic with subtle entry motion */
.cp-arch-flow {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 18px;
}

.cp-arch-node {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 11px 12px;
  border-radius: 8px;
  border: 1px solid rgba(45, 212, 191, 0.28);
  background: rgba(7, 19, 36, 0.65);
  animation: cpNodeIn 300ms ease both;
}

.cp-arch-node:nth-child(2) {
  animation-delay: 55ms;
}

.cp-arch-node:nth-child(3) {
  animation-delay: 110ms;
}

@keyframes cpNodeIn {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.cp-arch-node__tag {
  font-size: 11px;
  font-weight: 700;
  color: #5eead4;
}

.cp-arch-node__label {
  font-size: 13px;
  font-weight: 700;
  color: #ffffff;
  line-height: 1.3;
}

.cp-arch-node__detail {
  font-size: 11.5px;
  color: #cbd5e1;
  line-height: 1.35;
}

.cp-arch-connector {
  position: absolute;
  top: 50%;
  right: -11px;
  width: 11px;
  height: 2px;
  background: #2dd4bf;
  transform: translateY(-50%);
}

.cp-inspector__heading {
  margin: 0 0 8px;
  font-size: 18px;
  font-weight: 700;
  line-height: 1.3;
  color: #ffffff;
}

.cp-inspector__summary {
  margin: 0 0 14px;
  font-size: 14px;
  line-height: 1.6;
  color: #cbd5e1;
}

.cp-dark-list {
  margin: 0 0 14px;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.cp-dark-list li {
  position: relative;
  padding-left: 18px;
  font-size: 13.5px;
  line-height: 1.5;
  color: #e2e8f0;
}

.cp-dark-list li::before {
  content: '✓';
  position: absolute;
  left: 0;
  color: #2dd4bf;
  font-weight: 700;
}

.cp-inspector__ref {
  margin: 0 0 16px;
  padding: 10px 12px;
  border-radius: 8px;
  background: rgba(7, 19, 36, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.2);
  font-size: 13px;
  line-height: 1.5;
  color: #e2e8f0;
}

.cp-inspector__ref strong {
  color: #5eead4;
}

.cp-inspector__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 14px;
  border-top: 1px solid rgba(148, 163, 184, 0.16);
}

.cp-inspector__tech {
  font-size: 12.5px;
  font-weight: 600;
  color: #cbd5e1;
}

/* Panel swap transition */
.cp-swap-enter-active,
.cp-swap-leave-active {
  transition:
    opacity 130ms ease,
    transform 130ms ease;
}

.cp-swap-enter-from {
  opacity: 0;
  transform: translateY(6px);
}

.cp-swap-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

/* SECTION SCROLL REVEAL (reliable threshold + staggered children) */
.cp-motion-ready [data-reveal] {
  opacity: 0;
  transform: translateY(18px);
  transition:
    opacity 440ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 440ms cubic-bezier(0.22, 1, 0.36, 1);
}

.cp-motion-ready [data-reveal].is-revealed {
  opacity: 1;
  transform: translateY(0);
}

.cp-motion-ready [data-reveal] .cp-ledger-row,
.cp-motion-ready [data-reveal] .cp-career-row,
.cp-motion-ready [data-reveal] .cp-process-step {
  opacity: 0;
  transform: translateY(12px);
  transition:
    opacity 400ms ease var(--row-delay, 0ms),
    transform 400ms ease var(--row-delay, 0ms),
    background-color 160ms ease;
}

.cp-motion-ready [data-reveal].is-revealed .cp-ledger-row,
.cp-motion-ready [data-reveal].is-revealed .cp-career-row,
.cp-motion-ready [data-reveal].is-revealed .cp-process-step {
  opacity: 1;
  transform: translateY(0);
}

/* SHARED SECTION RHYTHM */
.cp-section {
  padding: 88px 0;
  scroll-margin-top: 76px;
}

.cp-section--stone {
  background: #f6f7f9;
}

.cp-section--white {
  background: #ffffff;
}

.cp-section--navy {
  background: #071324;
  color: #ffffff;
  padding: 96px 0;
}

.cp-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin: 0 0 12px;
  font-size: 13px;
  font-weight: 700;
  color: #0f766e;
}

.cp-eyebrow--dark {
  color: #2dd4bf;
}

.cp-eyebrow__line {
  width: 22px;
  height: 2px;
  background: currentColor;
  flex-shrink: 0;
}

.cp-h2 {
  margin: 0 0 14px;
  font-size: clamp(26px, 3vw, 38px);
  line-height: 1.16;
  font-weight: 800;
  letter-spacing: -0.025em;
  color: #0b1f3a;
}

.cp-h2--dark {
  color: #ffffff;
}

.cp-h3 {
  margin: 0 0 8px;
  font-size: 19px;
  line-height: 1.3;
  font-weight: 700;
  color: #0b1f3a;
}

.cp-sub {
  margin: 0;
  font-size: 15.5px;
  line-height: 1.65;
  color: #475569;
  max-width: 56ch;
}

.cp-sub--dark {
  color: #cbd5e1;
}

.cp-head-editorial {
  display: grid;
  grid-template-columns: minmax(0, 1.08fr) minmax(0, 0.92fr);
  gap: 32px;
  align-items: end;
  margin-bottom: 44px;
}

/* SECTION 2: EDITORIAL HAIRLINE SERVICE LEDGER */
.cp-ledger {
  margin: 0;
  padding: 0;
  list-style: none;
  border-top: 1px solid #cbd5e1;
}

.cp-ledger-row {
  display: grid;
  grid-template-columns: minmax(0, 0.42fr) minmax(0, 0.58fr);
  gap: 32px;
  padding: 32px 18px;
  border-bottom: 1px solid #cbd5e1;
  transition: background-color 160ms ease;
}

.cp-ledger-row:hover {
  background: #ffffff;
}

.cp-ledger-row__index {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
}

.cp-ledger-num {
  font-size: 13px;
  font-weight: 800;
  color: #0f766e;
  font-variant-numeric: tabular-nums;
}

.cp-ledger-title {
  margin: 0;
  font-size: 21px;
  line-height: 1.28;
  font-weight: 700;
  color: #0b1f3a;
}

.cp-ledger-trigger {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 6px 0;
  border: 0;
  background: transparent;
  color: #0f766e;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 4px;
}

.cp-ledger-trigger:hover {
  color: #0b1f3a;
}

.cp-ledger-summary {
  margin: 0 0 14px;
  font-size: 15px;
  line-height: 1.65;
  color: #334155;
}

.cp-light-list {
  margin: 0 0 14px;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.cp-light-list li {
  position: relative;
  padding-left: 18px;
  font-size: 14px;
  line-height: 1.55;
  color: #334155;
}

.cp-light-list li::before {
  content: '✓';
  position: absolute;
  left: 0;
  color: #0f766e;
  font-weight: 700;
}

.cp-ledger-ref {
  margin: 0;
  padding: 12px 14px;
  border-radius: 8px;
  background: #f0fdfa;
  border: 1px solid #99f6e4;
  font-size: 13.5px;
  line-height: 1.55;
  color: #115e59;
}

.cp-ledger-ref strong {
  color: #0b1f3a;
}

/* SECTION 3: ASYMMETRIC ENGAGEMENT SELECTOR */
.cp-split-engage {
  display: grid;
  grid-template-columns: minmax(0, 0.4fr) minmax(0, 0.6fr);
  gap: 44px;
  align-items: start;
}

.cp-split-engage__aside {
  position: sticky;
  top: 96px;
}

.cp-aside-note {
  margin-top: 22px;
  padding: 14px 16px;
  border-radius: 8px;
  background: #f6f7f9;
  border: 1px solid #d5dde5;
  font-size: 13.5px;
  line-height: 1.6;
  color: #334155;
}

.cp-aside-note strong {
  color: #0b1f3a;
}

.cp-engage-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.cp-engage-row {
  padding: 24px;
  border-radius: 10px;
  border: 1px solid #d5dde5;
  background: #ffffff;
  transition:
    border-color 180ms ease,
    box-shadow 180ms ease,
    transform 180ms ease;
}

.cp-engage-row:hover {
  border-color: #94a3b8;
  transform: translateY(-1px);
}

.cp-engage-row.is-selected {
  border-color: #0f766e;
  box-shadow: 0 12px 28px -20px rgba(15, 118, 110, 0.45);
}

.cp-engage-row__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 10px;
}

.cp-engage-code {
  display: inline-block;
  margin-bottom: 6px;
  font-size: 12.5px;
  font-weight: 700;
  color: #0f766e;
}

.cp-engage-fit {
  margin: 0 0 12px;
  font-size: 14.5px;
  line-height: 1.6;
  color: #475569;
}

.cp-engage-points {
  margin-bottom: 0;
}

/* SECTION 4: DEEP MIDNIGHT NAVY FLAGSHIP PROOF */
.cp-proof-grid {
  display: grid;
  grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr);
  gap: 44px;
  align-items: start;
}

.cp-proof-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 26px;
}

.cp-proof-explorer {
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: #0e2038;
  overflow: hidden;
}

.cp-proof-tabs {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  padding: 10px;
  background: rgba(7, 19, 36, 0.72);
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);
}

.cp-proof-tab {
  min-height: 44px;
  padding: 8px 10px;
  border-radius: 7px;
  border: 1px solid transparent;
  background: transparent;
  color: #cbd5e1;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color 150ms ease,
    color 150ms ease;
}

.cp-proof-tab:hover {
  color: #ffffff;
  background: rgba(255, 255, 255, 0.06);
}

.cp-proof-tab[aria-selected='true'] {
  background: #14b8a6;
  color: #071324;
  font-weight: 700;
}

.cp-proof-panel {
  padding: 24px;
}

.cp-proof-panel__title {
  margin: 0 0 8px;
  font-size: 19px;
  line-height: 1.3;
  font-weight: 700;
  color: #ffffff;
}

.cp-proof-panel__summary {
  margin: 0 0 18px;
  font-size: 14px;
  line-height: 1.65;
  color: #cbd5e1;
}

.cp-spec-dl {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.cp-spec-item {
  padding: 14px 16px;
  border-radius: 8px;
  background: rgba(7, 19, 36, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.18);
}

.cp-spec-item dt {
  font-size: 12.5px;
  font-weight: 700;
  color: #5eead4;
  margin-bottom: 4px;
}

.cp-spec-item dd {
  margin: 0;
  font-size: 14px;
  line-height: 1.55;
  color: #e2e8f0;
}

/* SECTION 5: RESPONSIVE CAREER LEDGER + 4-STEP PROCESS */
.cp-career-list {
  border-top: 1px solid #cbd5e1;
  margin-bottom: 44px;
}

.cp-career-head,
.cp-career-row {
  display: grid;
  grid-template-columns: minmax(0, 0.28fr) minmax(0, 0.28fr) minmax(0, 0.44fr);
  gap: 20px;
  align-items: baseline;
  padding: 16px 14px;
  border-bottom: 1px solid #d5dde5;
}

.cp-career-head {
  font-size: 12.5px;
  font-weight: 700;
  color: #475569;
  background: #edf1f5;
}

.cp-career-row {
  background: #ffffff;
}

.cp-career-row__sys {
  margin: 0;
  font-size: 14.5px;
  font-weight: 700;
  color: #0b1f3a;
}

.cp-career-row__role {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: #0f766e;
}

.cp-career-row__scope {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  color: #334155;
}

.cp-process {
  padding: 32px;
  border-radius: 12px;
  background: #ffffff;
  border: 1px solid #d5dde5;
}

.cp-process__head {
  margin-bottom: 24px;
}

.cp-process__head p {
  margin: 0;
  font-size: 14.5px;
  color: #475569;
}

.cp-process-grid {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 18px;
}

.cp-process-step {
  padding: 20px;
  border-radius: 10px;
  background: #f6f7f9;
  border: 1px solid #e2e8f0;
}

.cp-process-num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  margin-bottom: 12px;
  border-radius: 8px;
  background: #0b1f3a;
  color: #2dd4bf;
  font-size: 13px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.cp-process-step h4 {
  margin: 0 0 8px;
  font-size: 15.5px;
  line-height: 1.35;
  font-weight: 700;
  color: #0b1f3a;
}

.cp-process-step p {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.6;
  color: #475569;
}

/* SECTION 6: SMOOTH ANIMATED FAQ ACCORDION */
.cp-faq-grid {
  display: grid;
  grid-template-columns: minmax(0, 0.38fr) minmax(0, 0.62fr);
  gap: 44px;
  align-items: start;
}

.cp-faq-list {
  border-top: 1px solid #cbd5e1;
}

.cp-faq-item {
  border-bottom: 1px solid #cbd5e1;
}

.cp-faq-btn {
  width: 100%;
  min-height: 60px;
  padding: 18px 4px;
  border: 0;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  text-align: left;
  font-size: 15.5px;
  font-weight: 700;
  color: #0b1f3a;
  cursor: pointer;
}

.cp-faq-btn:hover {
  color: #0f766e;
}

.cp-faq-plus {
  position: relative;
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}

.cp-faq-plus::before,
.cp-faq-plus::after {
  content: '';
  position: absolute;
  top: 50%;
  left: 0;
  width: 16px;
  height: 2px;
  background: #0f766e;
  border-radius: 2px;
  transition: transform 200ms ease;
}

.cp-faq-plus::after {
  transform: rotate(90deg);
}

.cp-faq-item.is-open .cp-faq-plus::after {
  transform: rotate(0deg);
}

.cp-faq-collapse {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 240ms ease;
}

.cp-faq-item.is-open .cp-faq-collapse {
  grid-template-rows: 1fr;
}

.cp-faq-body {
  overflow: hidden;
}

.cp-faq-body p {
  margin: 0;
  padding: 0 4px 20px;
  font-size: 14.5px;
  line-height: 1.68;
  color: #475569;
}

/* SECTION 7: BRIEF FORM & OFFICIAL LEGALITAS */
.cp-contact-grid {
  display: grid;
  grid-template-columns: minmax(0, 0.45fr) minmax(0, 0.55fr);
  gap: 40px;
  align-items: start;
}

.cp-legal-card {
  margin: 24px 0 20px;
  padding: 4px 18px;
  border-radius: 10px;
  background: #ffffff;
  border: 1px solid #d5dde5;
}

.cp-legal-row {
  display: grid;
  grid-template-columns: 112px minmax(0, 1fr);
  gap: 12px;
  padding: 13px 0;
  border-bottom: 1px solid #e2e8f0;
  font-size: 14px;
}

.cp-legal-row:last-child {
  border-bottom: 0;
}

.cp-legal-row dt {
  font-weight: 600;
  color: #475569;
}

.cp-legal-row dd {
  margin: 0;
  font-weight: 600;
  color: #0b1f3a;
  word-break: break-word;
}

.cp-legal-row a {
  color: #0f766e;
  text-decoration: none;
}

.cp-legal-row a:hover {
  text-decoration: underline;
}

.cp-tabular {
  font-variant-numeric: tabular-nums;
}

.cp-legal-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.cp-form-card {
  padding: 30px;
  border-radius: 12px;
  background: #ffffff;
  border: 1px solid #d5dde5;
}

.cp-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.cp-honeypot {
  position: absolute;
  left: -9999px;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}

.cp-form-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.cp-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13.5px;
  font-weight: 600;
  color: #0b1f3a;
}

.cp-field input,
.cp-field select,
.cp-field textarea {
  width: 100%;
  padding: 11px 13px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0b1f3a;
  font: inherit;
  font-size: 14px;
  font-weight: 400;
  transition: border-color 150ms ease;
}

.cp-field input:focus,
.cp-field select:focus,
.cp-field textarea:focus {
  border-color: #0f766e;
}

.cp-field textarea {
  resize: vertical;
  min-height: 108px;
}

.cp-err {
  font-size: 12.5px;
  font-weight: 600;
  color: #b91c1c;
}

.cp-consent {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  font-size: 13px;
  line-height: 1.55;
  color: #475569;
  cursor: pointer;
}

.cp-consent input {
  margin-top: 3px;
  width: 18px;
  height: 18px;
  flex-shrink: 0;
  accent-color: #0f766e;
}

.cp-consent a {
  color: #0f766e;
  font-weight: 600;
}

.cp-submit-error {
  padding: 12px 14px;
  border-radius: 8px;
  background: #fef2f2;
  border: 1px solid #fecaca;
  font-size: 13.5px;
  color: #991b1b;
}

.cp-submit-error p {
  margin: 0 0 6px;
}

.cp-submit-error a {
  color: #0f766e;
  font-weight: 700;
}

.cp-success {
  padding: 10px 4px;
}

.cp-success h3 {
  margin: 0 0 10px;
  font-size: 20px;
  color: #0b1f3a;
}

.cp-success p {
  margin: 0 0 20px;
  font-size: 14.5px;
  line-height: 1.6;
  color: #475569;
}

.cp-success__actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

/* CORPORATE FOOTER */
.cp-footer {
  background: #060f1d;
  color: #cbd5e1;
  padding: 64px 0 48px;
  border-top: 1px solid rgba(148, 163, 184, 0.14);
}

.cp-footer__grid {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(0, 0.75fr) minmax(0, 0.75fr);
  gap: 40px;
}

.cp-footer__logo-row {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
  color: #ffffff;
  font-size: 16px;
  font-weight: 700;
}

.cp-footer__desc {
  margin: 0 0 16px;
  max-width: 44ch;
  font-size: 14px;
  line-height: 1.65;
  color: #94a3b8;
}

.cp-footer__contacts {
  margin: 0 0 18px;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.cp-footer__contacts a {
  color: #e2e8f0;
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
}

.cp-footer__contacts a:hover {
  color: #2dd4bf;
  text-decoration: underline;
}

.cp-footer__copy {
  margin: 0;
  font-size: 12.5px;
  color: #94a3b8;
}

.cp-footer__col-title {
  margin: 0 0 14px;
  font-size: 13.5px;
  font-weight: 700;
  color: #ffffff;
}

.cp-footer__col ul {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.cp-footer__col a {
  color: #cbd5e1;
  font-size: 14px;
  text-decoration: none;
}

.cp-footer__col a:hover {
  color: #2dd4bf;
}

/* BREAKPOINTS: intentional mobile & tablet reflow (antislop-layoutmobile) */
@media (max-width: 1040px) {
  .cp-hero__grid,
  .cp-head-editorial,
  .cp-split-engage,
  .cp-proof-grid,
  .cp-faq-grid,
  .cp-contact-grid {
    grid-template-columns: 1fr;
    gap: 28px;
  }

  .cp-split-engage__aside {
    position: static;
  }

  .cp-ledger-row {
    grid-template-columns: 1fr;
    gap: 16px;
    padding: 26px 8px;
  }

  .cp-process-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .cp-footer__grid {
    grid-template-columns: 1fr;
    gap: 32px;
  }
}

@media (max-width: 860px) {
  .cp-nav-links,
  .cp-nav-actions {
    display: none;
  }

  .cp-menu-btn {
    display: inline-flex;
  }

  .cp-career-head {
    display: none;
  }

  .cp-career-row {
    grid-template-columns: 1fr;
    gap: 6px;
    padding: 18px 16px;
  }
}

@media (max-width: 640px) {
  .cp-container {
    padding: 0 18px;
  }

  .cp-topbar__inner {
    min-height: 60px;
  }

  .cp-hero {
    padding: 36px 0 48px;
  }

  .cp-hero__ctas {
    flex-direction: column;
  }

  .cp-hero__ctas .cp-btn {
    width: 100%;
  }

  .cp-meta-strip {
    grid-template-columns: 1fr;
    gap: 12px;
  }

  .cp-arch-flow {
    grid-template-columns: 1fr;
  }

  .cp-arch-connector {
    display: none;
  }

  .cp-proof-tabs {
    grid-template-columns: 1fr;
  }

  .cp-section,
  .cp-section--navy {
    padding: 56px 0;
  }

  .cp-engage-row__top {
    flex-direction: column;
    align-items: stretch;
  }

  .cp-process {
    padding: 20px;
  }

  .cp-process-grid {
    grid-template-columns: 1fr;
  }

  .cp-form-row {
    grid-template-columns: 1fr;
  }

  .cp-form-card {
    padding: 20px;
  }

  .cp-legal-row {
    grid-template-columns: 1fr;
    gap: 4px;
  }

  .cp-legal-actions {
    flex-direction: column;
  }

  .cp-legal-actions .cp-btn {
    width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .cp-motion-ready .cp-stagger,
  .cp-motion-ready [data-reveal],
  .cp-motion-ready [data-reveal] .cp-ledger-row,
  .cp-motion-ready [data-reveal] .cp-career-row,
  .cp-motion-ready [data-reveal] .cp-process-step {
    opacity: 1;
    transform: none;
    transition: none;
  }

  .cp-arch-node {
    animation: none;
  }

  .cp-swap-enter-active,
  .cp-swap-leave-active,
  .cp-drawer-enter-active,
  .cp-drawer-leave-active,
  .cp-faq-collapse {
    transition: none;
  }
}
</style>
