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
  { label: 'Layanan IT', href: '#layanan' },
  { label: 'Skema Kerja', href: '#skema-kerja' },
  { label: 'Bukti Produksi', href: '#portofolio' },
  { label: 'Pengalaman', href: '#pengalaman' },
  { label: 'FAQ', href: '#faq' },
]

interface HeroTrack {
  id: string
  tab: string
  title: string
  summary: string
  deliverables: string[]
  stack: string
  proof: string
  defaultEngagement: string
}

const HERO_TRACKS: HeroTrack[] = [
  {
    id: 'development',
    tab: 'System Development',
    title: 'Aplikasi web, portal bisnis, dan SaaS multi-tenant custom',
    summary:
      'Membangun sistem informasi dari nol atau mengembangkan modul lanjutan sesuai alur kerja operasional perusahaan Anda, bukan memaksa bisnis mengikuti template kaku.',
    deliverables: [
      'Backend API Go / Node.js dengan struktur modular dan teruji',
      'Frontend Vue 3 / TypeScript responsif untuk desktop dan mobile',
      'Skema database PostgreSQL, hak akses berbasis peran, dan audit log',
    ],
    stack: 'Go · Vue 3 · TypeScript · PostgreSQL · Redis',
    proof: 'Terbukti pada Zyad Cloud (CRM, billing berulang, multi-tenant RLS, dan page builder).',
    defaultEngagement: 'Project-Based (End-to-End)',
  },
  {
    id: 'architecture',
    tab: 'Arsitektur Sistem',
    title: 'Desain arsitektur, isolasi data multi-tenant, dan audit teknis',
    summary:
      'Membantu tim bisnis atau CTO menyusun rancangan sistem yang rapi sejak awal, mengurai bottleneck database, atau merencanakan migrasi dari sistem lama tanpa downtime.',
    deliverables: [
      'Blueprint arsitektur aplikasi, batas modul, dan strategi isolasi data (RLS)',
      'Desain skema database, indeks, strategi caching Redis, dan antrean worker',
      'Review keamanan API, alur pembayaran/webhook, dan checklist kesiapan rilis',
    ],
    stack: 'PostgreSQL RLS · Domain Modular · Event & Worker · Nginx/TLS',
    proof: 'Diterapkan langsung pada arsitektur multi-tenant dan sistem penagihan Zyad Cloud.',
    defaultEngagement: 'Konsultasi Arsitektur & Audit',
  },
  {
    id: 'freelance',
    tab: 'Freelance Senior',
    title: 'Senior Fullstack & DevOps Engineer siap masuk ke tim Anda',
    summary:
      'Butuh tenaga teknis senior untuk mempercepat rilis fitur, membereskan utang teknis, atau membantu sprint tanpa proses rekrutmen panjang? Ditangani langsung oleh engineer berpengalaman sekitar 7 tahun.',
    deliverables: [
      'Pengerjaan fitur fullstack (backend Go/API + frontend Vue/TypeScript)',
      'Integrasi modul baru, penulisan unit/integration test, dan perbaikan bug produksi',
      'Komunikasi langsung dengan engineer pembuat kode melalui Git PR yang rapi',
    ],
    stack: 'Go · Vue 3 · TypeScript · SQL · Linux · Git Workflow',
    proof: 'Pengalaman menangani aplikasi skala enterprise Telkom (Starclick, SCONE) dan SaaS.',
    defaultEngagement: 'Freelance / Dedicated Sprint',
  },
  {
    id: 'integration',
    tab: 'Integrasi & DevOps',
    title: 'Integrasi API pihak ketiga, server Linux, CI/CD, dan jaringan MikroTik',
    summary:
      'Menghubungkan sistem bisnis Anda dengan payment gateway, WhatsApp, email korporat, atau perangkat jaringan, sekaligus menata server produksi yang stabil dan rutin ter-backup.',
    deliverables: [
      'Integrasi payment gateway (DOKU, VA, QRIS), webhook aman, dan rekonsiliasi',
      'Integrasi WhatsApp Gateway, sinkronisasi email Gmail/Microsoft 365 (OAuth)',
      'Setup VPS Linux, Nginx, SSL otomatis, WireGuard VPN, backup PostgreSQL, dan MikroTik API',
    ],
    stack: 'DOKU · WhatsApp API · OAuth · MikroTik ROS v6/v7 · Linux · Nginx',
    proof: 'Server produksi dan development Zyad Cloud dikelola mandiri dengan backup otomatis.',
    defaultEngagement: 'Maintenance & DevOps Retainer',
  },
]

const SERVICES = [
  {
    num: '01',
    title: 'System Development & Aplikasi Bisnis Custom',
    summary:
      'Pengembangan aplikasi web operasional, CRM, ERP ringan, sistem penagihan berulang, portal mitra, hingga platform SaaS multi-tenant yang disesuaikan dengan proses bisnis Anda.',
    scope: [
      'Analisis kebutuhan dan pemetaan alur kerja bersama pemilik bisnis',
      'Backend API yang cepat dan terstruktur (Go) dengan frontend modern (Vue 3)',
      'Manajemen hak akses (RBAC), laporan PDF/ekspor data, dan riwayat aktivitas',
    ],
    proof:
      'Zyad Cloud: SaaS multi-tenant yang beroperasi di produksi dengan modul CRM, penawaran, sales order, penagihan berulang, dan pembayaran online.',
  },
  {
    num: '02',
    title: 'System Architecture & Technical Advisory',
    summary:
      'Perancangan fondasi teknis agar sistem tetap stabil saat data dan pengguna bertumbuh, termasuk penataan database relasional, pemisahan layanan, dan rencana migrasi sistem lama.',
    scope: [
      'Desain arsitektur sistem, pemodelan data PostgreSQL, dan kebijakan Row-Level Security',
      'Audit performa query, strategi background worker, idempotency transaksi, dan keamanan API',
      'Pendampingan pemilihan teknologi serta penyusunan dokumen spesifikasi teknis',
    ],
    proof:
      'Arsitektur multi-tenant Zyad Cloud memisahkan data tiap organisasi langsung di level database PostgreSQL dengan rilis bertag yang dapat di-rollback.',
  },
  {
    num: '03',
    title: 'Integrasi API, Pembayaran & Otomasi Alur Kerja',
    summary:
      'Menyatukan aplikasi yang sebelumnya berjalan terpisah agar data mengalir otomatis tanpa input berulang di spreadsheet atau pesan manual.',
    scope: [
      'Integrasi payment gateway (DOKU Virtual Account, QRIS, kartu) lengkap dengan verifikasi webhook',
      'Otomasi notifikasi WhatsApp, sinkronisasi kotak masuk Gmail & Microsoft 365 via OAuth',
      'Integrasi API perangkat jaringan MikroTik (RouterOS v6 & v7) dan layanan pihak ketiga lainnya',
    ],
    proof:
      'Webhook DOKU di Zyad Cloud otomatis menandai invoice lunas dan memicu pembukaan akses PPPoE MikroTik secara otomatis.',
  },
  {
    num: '04',
    title: 'Infrastruktur Cloud, DevOps & Jaringan MikroTik',
    summary:
      'Penataan server produksi yang rapi dan terukur, mulai dari konfigurasi Linux, web server Nginx, sertifikat SSL otomatis, backup database terjadwal, hingga konektivitas VPN jaringan.',
    scope: [
      'Setup VPS Linux, Nginx reverse proxy, SSL otomatis, Redis, PostgreSQL, dan MinIO S3',
      'Alur rilis terpisah antara server staging/development dan produksi dengan backup pra-rilis',
      'Konfigurasi jaringan MikroTik, tunnel WireGuard VPN, dan otomasi manajemen PPPoE',
    ],
    proof:
      'Seluruh infrastruktur produksi (zyad.cloud) dan development (zyad.online) dibangun dan dioperasikan sendiri oleh tim kami.',
  },
]

const ENGAGEMENT_MODELS = [
  {
    id: 'Project-Based (End-to-End)',
    badge: 'Ruang lingkup jelas',
    title: 'Project-Based (End-to-End)',
    fit: 'Cocok untuk pembuatan aplikasi baru, portal bisnis, atau modul sistem lengkap dari analisis sampai live.',
    points: [
      'Dokumen ruang lingkup, pembagian milestone, dan estimasi waktu transparan',
      'Uji coba bersama di server staging sebelum naik ke produksi',
      'Serah terima penuh source code, akses server, dan dokumentasi',
    ],
  },
  {
    id: 'Freelance / Dedicated Sprint',
    badge: 'Fleksibel per sprint',
    title: 'Freelance / Dedicated Sprint',
    fit: 'Cocok untuk tim yang sudah punya produk berjalan dan butuh senior fullstack atau DevOps engineer tambahan.',
    points: [
      'Langsung bergabung pada alur Git, issue tracker, dan pull request tim Anda',
      'Fokus menuntaskan fitur prioritas, integrasi API, atau perbaikan performa',
      'Tanpa komitmen rekrutmen jangka panjang, durasi mengikuti kebutuhan sprint',
    ],
  },
  {
    id: 'Konsultasi Arsitektur & Audit',
    badge: 'Keputusan teknis tepat',
    title: 'Konsultasi Arsitektur & Audit',
    fit: 'Cocok sebelum memulai proyek besar atau saat sistem eksisting mulai melambat dan sulit dirawat.',
    points: [
      'Review arsitektur aplikasi, skema database, keamanan API, dan alur deployment',
      'Rekomendasi perbaikan terurut berdasarkan dampak bisnis dan risiko',
      'Sesi diskusi teknis langsung dengan owner dan tim developer Anda',
    ],
  },
  {
    id: 'Maintenance & DevOps Retainer',
    badge: 'Operasional terjaga',
    title: 'Maintenance & DevOps Retainer',
    fit: 'Cocok untuk perusahaan yang ingin server, backup database, dan aplikasi bisnis terus terpantau rapi.',
    points: [
      'Pemantauan kesehatan server, pembaruan keamanan, dan verifikasi backup berkala',
      'Penanganan kendala produksi serta penyesuaian fitur kecil rutin',
      'Laporan pekerjaan berkala yang jelas dan terukur',
    ],
  },
]

const EXPERIENCE_ROWS = [
  {
    system: 'Zyad Cloud (Produk Produksi)',
    role: 'Founder, System Architect, Fullstack Go/Vue & DevOps',
    scope:
      'Platform SaaS multi-tenant CRM, billing berulang DOKU, WhatsApp, email OAuth, landing page builder, dan auto-isolir MikroTik.',
  },
  {
    system: 'Starclick (Aplikasi Telkom)',
    role: 'Programmer Fullstack',
    scope: 'Pengembangan fitur aplikasi operasional berskala besar.',
  },
  {
    system: 'Starclick (Aplikasi Telkom)',
    role: 'Support Maintenance, Ticketing & DevOps',
    scope: 'Penanganan insiden operasional, pemeliharaan layanan, dan dukungan infrastruktur.',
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
    title: 'Diskusi Masalah & Pemetaan Scope',
    desc: 'Anda berdiskusi langsung dengan engineer yang akan membangun sistem. Kami memetakan kebutuhan bisnis, sistem eksisting, dan target hasil sebelum menyusun penawaran.',
  },
  {
    step: '02',
    title: 'Rancangan Arsitektur & Milestone',
    desc: 'Kami menyusun struktur database, alur layar utama, daftar integrasi API, serta tahapan pengerjaan beserta jadwal review yang disepakati bersama.',
  },
  {
    step: '03',
    title: 'Pengembangan di Server Staging Terpisah',
    desc: 'Setiap kemajuan dapat Anda coba langsung di lingkungan staging. Perubahan kode melalui pengujian otomatis dan peninjauan rapi sebelum rilis.',
  },
  {
    step: '04',
    title: 'Rilis Produksi, Serah Terima & Maintenance',
    desc: 'Setup domain, SSL, backup database otomatis, dokumentasi operasional, serta opsi dukungan maintenance setelah sistem digunakan tim Anda.',
  },
]

const FAQS = [
  {
    q: 'Apakah bisa bekerja sama dalam skema freelance maupun kontrak resmi perusahaan (PT)?',
    a: 'Bisa keduanya. PT Zyad Technovation Indonesia memiliki legalitas resmi (NIB 1707240085533) sehingga dapat menerbitkan penawaran, perjanjian kerja sama, NDA, dan invoice resmi perusahaan, sekaligus tetap fleksibel untuk kebutuhan freelance per proyek atau per sprint.',
  },
  {
    q: 'Apakah source code dan akses server menjadi milik klien setelah proyek selesai?',
    a: 'Ya. Untuk pengerjaan custom development, seluruh source code di repositori klien, dokumentasi teknis, serta akses penuh ke server dan database diserahkan kepada Anda sesuai kesepakatan kontrak.',
  },
  {
    q: 'Teknologi apa saja yang paling kuat dikerjakan oleh tim PT Zyad Technovation Indonesia?',
    a: 'Fokus utama kami meliputi Go (Golang) untuk backend API dan worker berkinerja tinggi, Vue 3 dan TypeScript untuk antarmuka web modern, PostgreSQL (termasuk desain multi-tenant Row-Level Security), Redis, MinIO/S3, server Linux/Nginx, serta integrasi DOKU, WhatsApp, OAuth email, dan MikroTik RouterOS.',
  },
  {
    q: 'Apakah melayani klien di luar Jawa Tengah atau kerja jarak jauh (remote)?',
    a: 'Ya. Meski berdomisili di Purbalingga, Jawa Tengah, kami melayani klien perusahaan dan UMKM dari seluruh Indonesia secara remote dengan komunikasi terstruktur melalui WhatsApp, rapat daring, dan akses langsung ke server staging.',
  },
  {
    q: 'Bagaimana cara memulai diskusi jika kebutuhan sistem masih berupa gambaran awal?',
    a: 'Anda tidak perlu menyiapkan dokumen spesifikasi lengkap terlebih dahulu. Cukup ceritakan masalah bisnis yang ingin diselesaikan melalui formulir brief di bawah atau chat WhatsApp, lalu kami bantu menyusun opsi solusi, arsitektur, dan estimasi pengerjaannya.',
  },
]

// SEO & Rich Structured Data (ProfessionalService + FAQPage + BreadcrumbList)
usePageSeo(() => {
  const canonical = currentCanonicalUrl('/perusahaan')
  return {
    title:
      'Jasa IT Solution, System Development & Arsitektur Sistem | PT Zyad Technovation Indonesia',
    description:
      'PT Zyad Technovation Indonesia (NIB 1707240085533) melayani jasa IT solution, pengembangan sistem custom, arsitektur sistem, integrasi API, DevOps, dan freelance fullstack engineer (Go, Vue 3, PostgreSQL).',
    canonical,
    ogImage: 'https://zyad.cloud/branding/og-perusahaan.png',
    ogImageAlt:
      'PT Zyad Technovation Indonesia - Jasa IT Solution, System Development, dan Arsitektur Sistem',
    siteName: 'PT Zyad Technovation Indonesia',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'ProfessionalService',
        '@id': 'https://zyad.cloud/perusahaan#service',
        name: 'PT Zyad Technovation Indonesia',
        alternateName: 'Zyad Technovation',
        url: canonical,
        image: 'https://zyad.cloud/branding/og-perusahaan.png',
        logo: 'https://zyad.cloud/branding/zyad-logo-dark.svg',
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

// Interactive state
const mobileMenuOpen = ref(false)
const activeTrackId = ref(HERO_TRACKS[0]!.id)
const openFaqIndex = ref<number | null>(0)
const pageRoot = ref<HTMLElement | null>(null)
let revealObserver: IntersectionObserver | null = null
let scrollRevealCleanup: (() => void) | null = null

const activeTrack = computed(
  () => HERO_TRACKS.find((t) => t.id === activeTrackId.value) ?? HERO_TRACKS[0]!,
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
  if (engagement) brief.engagement = engagement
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

function setupScrollReveal() {
  const root = pageRoot.value
  if (!root) return
  const targets = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'))
  if (!targets.length) return

  const reduceMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  if (reduceMotion || typeof IntersectionObserver === 'undefined') {
    targets.forEach((el) => el.classList.add('is-revealed'))
    return
  }

  root.classList.add('cp-motion-ready')

  const revealVisible = () => {
    let remaining = 0
    for (const el of targets) {
      if (el.classList.contains('is-revealed')) continue
      const rect = el.getBoundingClientRect()
      if (rect.top <= window.innerHeight + 60) {
        el.classList.add('is-revealed')
        revealObserver?.unobserve(el)
      } else {
        remaining += 1
      }
    }
    if (remaining === 0) {
      window.removeEventListener('scroll', revealVisible)
      revealObserver?.disconnect()
    }
  }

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
  revealVisible()
  window.addEventListener('scroll', revealVisible, { passive: true })
  scrollRevealCleanup = () => window.removeEventListener('scroll', revealVisible)
}

onMounted(async () => {
  emit('landing-header-mode', 'section')
  window.addEventListener('keydown', onKeydown)
  setupScrollReveal()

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
  scrollRevealCleanup?.()
  scrollRevealCleanup = null
  revealObserver?.disconnect()
  revealObserver = null
})
</script>

<template>
  <div ref="pageRoot" class="cp-page">
    <a href="#konten-utama" class="cp-skip">Lewati ke konten utama</a>

    <!-- FLOATING PILL NAVBAR -->
    <header class="cp-nav-wrap">
      <nav class="cp-nav" aria-label="Navigasi profil perusahaan">
        <a href="#konten-utama" class="cp-brand">
          <img
            src="/branding/zyad-logo-light.svg"
            alt="PT Zyad Technovation Indonesia"
            class="cp-brand__logo"
            width="30"
            height="30"
          />
          <span>Zyad Technovation</span>
        </a>

        <div class="cp-nav__links">
          <a v-for="item in NAV_ITEMS" :key="item.href" :href="item.href" class="cp-nav__link">
            {{ item.label }}
          </a>
          <RouterLink to="/" class="cp-nav__link cp-nav__product">Produk Zyad Cloud</RouterLink>
        </div>

        <div class="cp-nav__actions">
          <a href="#konsultasi" class="cp-nav__cta">Diskusikan Proyek</a>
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

      <div v-if="mobileMenuOpen" id="cp-mobile-menu" class="cp-mobile-drawer">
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
          Produk Zyad Cloud
        </RouterLink>
        <div class="cp-mobile-drawer__actions">
          <a
            href="#konsultasi"
            class="cp-btn cp-btn--primary cp-btn--full"
            @click="mobileMenuOpen = false"
          >
            Diskusikan Proyek
          </a>
          <a
            :href="buildWhatsAppHref()"
            target="_blank"
            rel="noopener noreferrer"
            class="cp-btn cp-btn--outline cp-btn--full"
          >
            Chat WhatsApp
          </a>
        </div>
      </div>
    </header>

    <main id="konten-utama">
      <!-- HERO: Asymmetric Split + Interactive Service & Architecture Scope Explorer -->
      <section class="cp-hero" aria-labelledby="cp-hero-title">
        <div class="cp-container cp-hero__grid">
          <div class="cp-hero__copy">
            <div class="cp-eyebrow">
              <span class="cp-node" aria-hidden="true"></span>
              <span>PT Zyad Technovation Indonesia · IT Solution &amp; Engineering</span>
            </div>

            <h1 id="cp-hero-title" class="cp-h1">
              Jasa <span class="cp-h1__accent">System Development</span>, Arsitektur Sistem, dan IT
              Solution langsung bersama engineer.
            </h1>

            <p class="cp-lead">
              Kami merancang, membangun, dan mengoperasikan software bisnis secara langsung:
              aplikasi web custom, SaaS multi-tenant, integrasi API, DevOps, hingga dukungan
              freelance senior fullstack engineer. Anda berbicara langsung dengan orang yang menulis
              kode dan mengelola server.
            </p>

            <div class="cp-hero__ctas">
              <a href="#konsultasi" class="cp-btn cp-btn--primary">Kirim Brief Proyek</a>
              <a
                :href="buildWhatsAppHref()"
                target="_blank"
                rel="noopener noreferrer"
                class="cp-btn cp-btn--outline"
              >
                Chat WhatsApp Langsung
              </a>
            </div>

            <ul class="cp-cred-bar" aria-label="Identitas dan fokus teknis">
              <li>Legalitas resmi PT (NIB 1707240085533)</li>
              <li>Pengalaman ±7 tahun (Telkom Starclick, SCONE, &amp; SaaS)</li>
              <li>Tersedia skema Project-Based, Freelance, maupun Retainer</li>
            </ul>
          </div>

          <!-- Interactive Service & Architecture Track Panel -->
          <div class="cp-track-card" aria-label="Eksplorasi cakupan layanan IT">
            <div class="cp-track-card__top">
              <span class="cp-track-card__label">Pilih kebutuhan IT Anda</span>
              <span class="cp-track-card__meta">Go · Vue 3 · PostgreSQL</span>
            </div>

            <div class="cp-track-tabs" role="tablist" aria-label="Kategori layanan IT">
              <button
                v-for="track in HERO_TRACKS"
                :key="track.id"
                type="button"
                role="tab"
                class="cp-track-tab"
                :aria-selected="activeTrackId === track.id"
                @click="activeTrackId = track.id"
              >
                {{ track.tab }}
              </button>
            </div>

            <Transition name="cp-panel" mode="out-in">
              <div :key="activeTrack.id" class="cp-track-body" role="tabpanel">
                <h2 class="cp-track-body__title">{{ activeTrack.title }}</h2>
                <p class="cp-track-body__summary">{{ activeTrack.summary }}</p>

                <ul class="cp-track-list">
                  <li v-for="item in activeTrack.deliverables" :key="item">{{ item }}</li>
                </ul>

                <div class="cp-track-proof">
                  <strong>Bukti nyata:</strong> {{ activeTrack.proof }}
                </div>

                <div class="cp-track-foot">
                  <span class="cp-track-stack">{{ activeTrack.stack }}</span>
                  <button
                    type="button"
                    class="cp-track-action"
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

      <!-- 4 LAYANAN INTI + BUKTI PRODUKSI NYATA -->
      <section id="layanan" class="cp-section cp-section--white" data-reveal>
        <div class="cp-container">
          <div class="cp-head-split">
            <div>
              <div class="cp-eyebrow">
                <span class="cp-node" aria-hidden="true"></span>
                <span>Layanan IT Solution</span>
              </div>
              <h2 class="cp-h2">Setiap layanan kami buktikan di sistem produksi sendiri</h2>
            </div>
            <p class="cp-sub">
              Kami tidak menjual daftar teknologi di atas kertas. Setiap layanan di bawah ini sudah
              kami rancang, uji, dan jalankan sendiri di server produksi yang menangani transaksi
              nyata.
            </p>
          </div>

          <div class="cp-service-grid">
            <article v-for="svc in SERVICES" :key="svc.num" class="cp-service-card">
              <div class="cp-service-card__head">
                <span class="cp-service-num">{{ svc.num }}</span>
                <h3 class="cp-h3">{{ svc.title }}</h3>
              </div>
              <p class="cp-service-summary">{{ svc.summary }}</p>
              <ul class="cp-check-list">
                <li v-for="point in svc.scope" :key="point">{{ point }}</li>
              </ul>
              <p class="cp-proof-box"><strong>Bukti di produksi:</strong> {{ svc.proof }}</p>
            </article>
          </div>
        </div>
      </section>

      <!-- SKEMA KERJA SAMA FLEKSIBEL (PROJECT, FREELANCE, ADVISORY, RETAINER) -->
      <section id="skema-kerja" class="cp-section cp-section--tint" data-reveal>
        <div class="cp-container">
          <div class="cp-head-center">
            <div class="cp-eyebrow">
              <span class="cp-node" aria-hidden="true"></span>
              <span>Skema Kerja Sama</span>
            </div>
            <h2 class="cp-h2">Pilih pola kerja yang sesuai dengan kondisi tim Anda</h2>
            <p class="cp-sub">
              Mulai dari proyek sistem menyeluruh, dukungan freelance per sprint untuk tim existing,
              konsultasi arsitektur, sampai maintenance server rutin.
            </p>
          </div>

          <div class="cp-engage-grid">
            <article v-for="model in ENGAGEMENT_MODELS" :key="model.id" class="cp-engage-card">
              <span class="cp-engage-badge">{{ model.badge }}</span>
              <h3 class="cp-h3">{{ model.title }}</h3>
              <p class="cp-engage-fit">{{ model.fit }}</p>
              <ul class="cp-check-list cp-engage-list">
                <li v-for="pt in model.points" :key="pt">{{ pt }}</li>
              </ul>
              <button
                type="button"
                class="cp-btn cp-btn--outline cp-btn--full"
                @click="selectForBrief(brief.serviceType, model.id)"
              >
                Pilih Skema Ini
              </button>
            </article>
          </div>
        </div>
      </section>

      <!-- BUKTI PRODUKSI NYATA: ZYAD CLOUD (DEEP NAVY CONTRAST BAND) -->
      <section id="portofolio" class="cp-section cp-section--navy" data-reveal>
        <div class="cp-container cp-prod-grid">
          <div>
            <div class="cp-eyebrow cp-eyebrow--light">
              <span class="cp-node" aria-hidden="true"></span>
              <span>Studi Kasus &amp; Produk Produksi</span>
            </div>
            <h2 class="cp-h2 cp-h2--light">
              Zyad Cloud: bukti nyata arsitektur multi-tenant yang hidup di produksi
            </h2>
            <p class="cp-sub cp-sub--light">
              Selain menerima proyek klien, PT Zyad Technovation Indonesia membangun dan
              mengoperasikan Zyad Cloud sebagai produk SaaS sendiri. Anda bisa melihat langsung
              kualitas antarmuka, kecepatan, dan kedalaman sistem yang kami bangun.
            </p>
            <div class="cp-prod-actions">
              <RouterLink to="/" class="cp-btn cp-btn--mint">Lihat Produk Zyad Cloud</RouterLink>
              <a href="#konsultasi" class="cp-btn cp-btn--ghost-dark">
                Bangun Sistem Serupa untuk Bisnis Anda
              </a>
            </div>
          </div>

          <dl class="cp-spec-list">
            <div class="cp-spec-row">
              <dt>Arsitektur Data</dt>
              <dd>
                Multi-tenant PostgreSQL dengan isolasi Row-Level Security (RLS) di tingkat database
                sehingga data antar organisasi terpisah ketat.
              </dd>
            </div>
            <div class="cp-spec-row">
              <dt>Modul Terintegrasi</dt>
              <dd>
                CRM &amp; pipeline, penawaran PDF, sales order, invoice berulang, landing page
                builder, kotak masuk email, WhatsApp, domain registrar, dan auto-isolir MikroTik.
              </dd>
            </div>
            <div class="cp-spec-row">
              <dt>Pembayaran &amp; API</dt>
              <dd>
                DOKU (Virtual Account, QRIS, kartu) dengan webhook terverifikasi, OAuth Gmail &amp;
                Microsoft 365, Cloudflare DNS, dan RouterOS v6/v7 via VPN.
              </dd>
            </div>
            <div class="cp-spec-row">
              <dt>Stack &amp; Operasional</dt>
              <dd>
                Go, Vue 3, TypeScript, PostgreSQL, Redis, MinIO S3, Nginx, lingkungan staging dan
                produksi terpisah, rilis bertag SemVer, serta backup database sebelum rilis.
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <!-- PENGALAMAN FOUNDER & ALUR PENGERJAAN -->
      <section id="pengalaman" class="cp-section cp-section--white" data-reveal>
        <div class="cp-container">
          <div class="cp-head-split">
            <div>
              <div class="cp-eyebrow">
                <span class="cp-node" aria-hidden="true"></span>
                <span>Rekam Jejak Teknis</span>
              </div>
              <h2 class="cp-h2">Sekitar 7 tahun di pengembangan aplikasi, DevOps, dan jaringan</h2>
            </div>
            <p class="cp-sub">
              Pengalaman menangani aplikasi operasional berskala besar di lingkungan Telkom,
              membangun infrastruktur UMKM RT/RW Net, hingga mengoperasikan produk SaaS produksi
              secara end-to-end.
            </p>
          </div>

          <div class="cp-table-wrap">
            <table class="cp-table">
              <thead>
                <tr>
                  <th scope="col">Sistem / Lingkungan</th>
                  <th scope="col">Peran</th>
                  <th scope="col">Fokus Pengerjaan</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in EXPERIENCE_ROWS" :key="`${row.system}-${row.role}`">
                  <th scope="row">{{ row.system }}</th>
                  <td class="cp-table__role">{{ row.role }}</td>
                  <td>{{ row.scope }}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- 4-Step Engineering Workflow -->
          <div class="cp-workflow">
            <div class="cp-workflow__head">
              <h3 class="cp-h3">Cara kami bekerja bersama klien</h3>
              <p>
                Proyek ditangani langsung oleh founder dan engineer pelaksana, dari analisis
                kebutuhan hingga maintenance pasca-rilis.
              </p>
            </div>
            <ol class="cp-workflow-grid">
              <li v-for="wf in WORKFLOW_STEPS" :key="wf.step" class="cp-wf-item">
                <span class="cp-wf-num">{{ wf.step }}</span>
                <h4>{{ wf.title }}</h4>
                <p>{{ wf.desc }}</p>
              </li>
            </ol>
          </div>
        </div>
      </section>

      <!-- FAQ KHUSUS KLIEN PROYEK IT -->
      <section id="faq" class="cp-section cp-section--tint" data-reveal>
        <div class="cp-container cp-faq-grid">
          <div class="cp-faq-aside">
            <div class="cp-eyebrow">
              <span class="cp-node" aria-hidden="true"></span>
              <span>Pertanyaan Umum</span>
            </div>
            <h2 class="cp-h2">Hal yang biasa ditanyakan sebelum memulai proyek IT</h2>
            <p class="cp-sub">
              Masih ada pertanyaan soal estimasi biaya, arsitektur, atau NDA? Tanyakan langsung
              lewat formulir brief atau WhatsApp.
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
                <span class="cp-faq-icon" aria-hidden="true">{{
                  openFaqIndex === idx ? '−' : '+'
                }}</span>
              </button>
              <div v-show="openFaqIndex === idx" :id="`cp-faq-panel-${idx}`" class="cp-faq-body">
                <p>{{ faq.a }}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- FORM BRIEF PROYEK (LIVE CRM + WA) & LEGALITAS RESMI -->
      <section id="konsultasi" class="cp-section cp-section--white" data-reveal>
        <div class="cp-container cp-contact-grid">
          <div class="cp-legal-aside">
            <div class="cp-eyebrow">
              <span class="cp-node" aria-hidden="true"></span>
              <span>Konsultasi &amp; Legalitas Resmi</span>
            </div>
            <h2 class="cp-h2">Ceritakan proyek atau kebutuhan engineer Anda</h2>
            <p class="cp-sub">
              Kirim gambaran singkat melalui formulir di samping atau chat langsung via WhatsApp.
              Kami akan merespons dengan opsi pendekatan teknis, estimasi tahapan, dan jadwal
              diskusi.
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
                class="cp-btn cp-btn--outline"
              >
                Chat WhatsApp Sekarang
              </a>
              <a :href="`mailto:${OFFICIAL_EMAIL}`" class="cp-btn cp-btn--outline">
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
                    ? 'Tim PT Zyad Technovation Indonesia akan menghubungi nomor WhatsApp atau email Anda untuk menjadwalkan diskusi teknis.'
                    : 'Ringkasan brief Anda sudah disiapkan di pesan WhatsApp. Klik tombol di bawah jika jendela WhatsApp belum terbuka.'
                }}
              </p>
              <div class="cp-success__actions">
                <a
                  :href="waFallbackUrl || buildWhatsAppHref()"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="cp-btn cp-btn--primary cp-btn--full"
                >
                  Konfirmasi Cepat via WhatsApp
                </a>
                <button
                  type="button"
                  class="cp-btn cp-btn--outline cp-btn--full"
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
                  <option value="Segera (< 1 bulan)">Segera (kurang dari 1 bulan)</option>
                  <option value="1 - 3 bulan">1 sampai 3 bulan</option>
                  <option value="3 - 6 bulan">3 sampai 6 bulan</option>
                  <option value="Kerja sama jangka panjang / retainer">
                    Kerja sama jangka panjang / retainer
                  </option>
                </select>
              </label>

              <label class="cp-field">
                <span>Ringkasan kebutuhan proyek *</span>
                <textarea
                  v-model="brief.details"
                  rows="4"
                  placeholder="Contoh: ingin membangun aplikasi billing & portal pelanggan, integrasi payment gateway, atau butuh freelance Go/Vue selama 2 bulan."
                  :aria-invalid="Boolean(briefErrors.details)"
                  required
                ></textarea>
                <span v-if="briefErrors.details" class="cp-err" role="alert">{{
                  briefErrors.details
                }}</span>
              </label>

              <label class="cp-consent">
                <input
                  v-model="brief.consent"
                  type="checkbox"
                  :aria-invalid="Boolean(briefErrors.consent)"
                />
                <span>
                  Saya menyetujui data brief di atas diproses untuk keperluan diskusi proyek sesuai
                  <RouterLink :to="{ name: 'legal-privacy' }">Kebijakan Privasi</RouterLink>.
                </span>
              </label>
              <span v-if="briefErrors.consent" class="cp-err" role="alert">{{
                briefErrors.consent
              }}</span>

              <div v-if="submitError" class="cp-alert" role="alert">
                <p>{{ submitError }}</p>
                <a
                  v-if="waFallbackUrl"
                  :href="waFallbackUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Lanjutkan lewat WhatsApp
                </a>
              </div>

              <button
                type="submit"
                class="cp-btn cp-btn--primary cp-btn--full"
                :disabled="submitting || loadingForm"
              >
                {{ submitting ? 'Mengirim brief proyek...' : 'Kirim Brief & Jadwalkan Diskusi' }}
              </button>
            </form>
          </div>
        </div>
      </section>
    </main>

    <!-- FOOTER (matching Zyad Cloud Deep Navy footer with contacts in left branding column) -->
    <footer class="cp-footer">
      <div class="cp-container cp-footer__grid">
        <div class="cp-footer__brand">
          <div class="cp-footer__logo-row">
            <img
              src="/branding/zyad-logo-dark.svg"
              alt="PT Zyad Technovation Indonesia"
              width="30"
              height="30"
              class="cp-footer__logo"
            />
            <span>PT Zyad Technovation Indonesia</span>
          </div>
          <p class="cp-footer__desc">
            Perusahaan jasa IT solution, system development, arsitektur sistem, integrasi API,
            DevOps, dan pengembang platform Zyad Cloud (NIB 1707240085533).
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
            <li><a href="#layanan">Layanan IT</a></li>
            <li><a href="#skema-kerja">Skema Kerja Sama</a></li>
            <li><a href="#portofolio">Bukti Produksi</a></li>
            <li><a href="#pengalaman">Pengalaman</a></li>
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
  background: #f7f9fb;
  color: #191c1e;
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
  border-radius: 10px;
  background: #0b1f3a;
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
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

.cp-tabular {
  font-variant-numeric: tabular-nums;
}

/* Navbar (single glass surface per R-10) */
.cp-nav-wrap {
  position: sticky;
  top: 0;
  z-index: 40;
  padding: 14px 20px 0;
}

.cp-nav {
  max-width: 1180px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 10px 14px 10px 20px;
  border-radius: 999px;
  border: 1px solid rgba(203, 213, 225, 0.85);
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(12px);
  box-shadow: 0 10px 28px -16px rgba(11, 31, 58, 0.2);
}

.cp-brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  text-decoration: none;
  color: #0b1f3a;
  font-size: 15.5px;
  font-weight: 700;
  letter-spacing: -0.02em;
  white-space: nowrap;
  flex-shrink: 0;
}

.cp-brand__logo {
  display: block;
  width: 30px;
  height: 30px;
  object-fit: contain;
}

.cp-nav__links {
  display: flex;
  align-items: center;
  gap: 4px;
}

.cp-nav__link {
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  padding: 6px 11px;
  border-radius: 999px;
  font-size: 13.5px;
  font-weight: 500;
  color: #475569;
  text-decoration: none;
  white-space: nowrap;
  transition:
    background-color 150ms ease,
    color 150ms ease;
}

.cp-nav__link:hover {
  background: #f1f5f9;
  color: #0b1f3a;
}

.cp-nav__product {
  color: #0058be;
  font-weight: 600;
}

.cp-nav__actions {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.cp-nav__cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 42px;
  padding: 8px 18px;
  border-radius: 999px;
  background: #0058be;
  color: #ffffff;
  font-size: 13.5px;
  font-weight: 600;
  text-decoration: none;
  white-space: nowrap;
  transition: background-color 150ms ease;
}

.cp-nav__cta:hover {
  background: #004799;
}

.cp-menu-btn {
  display: none;
  min-width: 72px;
  min-height: 44px;
  padding: 6px 16px;
  border-radius: 999px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0b1f3a;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

.cp-mobile-drawer {
  max-width: 1180px;
  margin: 10px auto 0;
  padding: 16px;
  border-radius: 16px;
  border: 1px solid #d5dde5;
  background: #ffffff;
  box-shadow: 0 20px 40px -20px rgba(11, 31, 58, 0.24);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.cp-mobile-drawer__link {
  display: flex;
  align-items: center;
  min-height: 44px;
  padding: 8px 12px;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 600;
  color: #0b1f3a;
  text-decoration: none;
}

.cp-mobile-drawer__link:hover {
  background: #f1f5f9;
}

.cp-mobile-drawer__actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 10px;
  padding-top: 12px;
  border-top: 1px solid #e6ebf0;
}

/* Hero */
.cp-hero {
  padding: 52px 0 80px;
  background:
    radial-gradient(60% 65% at 14% 12%, rgba(14, 165, 233, 0.12) 0%, transparent 65%),
    radial-gradient(50% 60% at 88% 20%, rgba(45, 212, 191, 0.11) 0%, transparent 65%), #f7f9fb;
}

.cp-hero__grid {
  display: grid;
  grid-template-columns: minmax(0, 1.02fr) minmax(0, 0.98fr);
  gap: 40px;
  align-items: start;
}

.cp-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  margin-bottom: 14px;
  font-size: 13px;
  font-weight: 700;
  color: #0058be;
}

.cp-eyebrow--light {
  color: #7dd3fc;
}

.cp-node {
  width: 9px;
  height: 9px;
  border-radius: 999px;
  background: #22d3ee;
  flex-shrink: 0;
}

.cp-h1 {
  margin: 0 0 18px;
  font-size: clamp(32px, 4.1vw, 50px);
  line-height: 1.1;
  font-weight: 800;
  letter-spacing: -0.025em;
  color: #0b1f3a;
}

.cp-h1__accent {
  color: #0058be;
}

.cp-lead {
  margin: 0 0 26px;
  font-size: 16.5px;
  line-height: 1.68;
  color: #475569;
  max-width: 56ch;
}

.cp-hero__ctas {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 24px;
}

.cp-cred-bar {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 13.5px;
  color: #334155;
}

.cp-cred-bar li {
  position: relative;
  padding-left: 20px;
}

.cp-cred-bar li::before {
  content: '\2713';
  position: absolute;
  left: 0;
  color: #0058be;
  font-weight: 700;
}

/* Interactive Track Card */
.cp-track-card {
  border-radius: 16px;
  border: 1px solid #d5dde5;
  background: #ffffff;
  box-shadow: 0 24px 48px -24px rgba(11, 31, 58, 0.2);
  overflow: hidden;
}

.cp-track-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 20px;
  background: #0b1f3a;
  color: #ffffff;
  font-size: 13px;
}

.cp-track-card__label {
  font-weight: 600;
}

.cp-track-card__meta {
  color: #7dd3fc;
  font-weight: 500;
}

.cp-track-tabs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  padding: 12px 14px;
  background: #f1f5f9;
  border-bottom: 1px solid #e2e8f0;
}

.cp-track-tab {
  min-height: 44px;
  padding: 8px 12px;
  border-radius: 10px;
  border: 1px solid transparent;
  background: transparent;
  color: #475569;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color 150ms ease,
    color 150ms ease,
    border-color 150ms ease;
}

.cp-track-tab:hover {
  color: #0b1f3a;
  background: rgba(255, 255, 255, 0.65);
}

.cp-track-tab[aria-selected='true'] {
  background: #ffffff;
  color: #0058be;
  border-color: #bfdbfe;
  box-shadow: 0 4px 12px -6px rgba(0, 88, 190, 0.25);
}

.cp-track-body {
  padding: 22px;
}

.cp-track-body__title {
  margin: 0 0 10px;
  font-size: 19px;
  line-height: 1.3;
  font-weight: 700;
  color: #0b1f3a;
}

.cp-track-body__summary {
  margin: 0 0 16px;
  font-size: 14.5px;
  line-height: 1.6;
  color: #475569;
}

.cp-track-list {
  margin: 0 0 16px;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 13.5px;
  color: #191c1e;
}

.cp-track-list li {
  position: relative;
  padding-left: 20px;
}

.cp-track-list li::before {
  content: '\2713';
  position: absolute;
  left: 0;
  color: #0058be;
  font-weight: 700;
}

.cp-track-proof {
  padding: 12px 14px;
  border-radius: 10px;
  background: #f0f9ff;
  border: 1px solid #bae6fd;
  font-size: 13px;
  line-height: 1.5;
  color: #0c4a6e;
  margin-bottom: 18px;
}

.cp-track-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 14px;
  border-top: 1px solid #e6ebf0;
}

.cp-track-stack {
  font-size: 12.5px;
  font-weight: 600;
  color: #475569;
}

.cp-track-action {
  min-height: 44px;
  padding: 9px 16px;
  border-radius: 10px;
  border: 1px solid #0058be;
  background: #0058be;
  color: #ffffff;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 150ms ease;
}

.cp-track-action:hover {
  background: #004799;
}

/* Transitions */
.cp-panel-enter-active,
.cp-panel-leave-active {
  transition:
    opacity 120ms ease,
    transform 120ms ease;
}

.cp-panel-enter-from {
  opacity: 0;
  transform: translateY(6px);
}

.cp-panel-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

/* Scroll reveal (MOTION 2) */
.cp-motion-ready [data-reveal] {
  opacity: 0;
  transform: translateY(18px);
  transition:
    opacity 420ms ease,
    transform 420ms ease;
}

.cp-motion-ready [data-reveal].is-revealed {
  opacity: 1;
  transform: translateY(0);
}

/* Shared Sections */
.cp-section {
  padding: 84px 0;
  scroll-margin-top: 90px;
}

.cp-section--white {
  background: #ffffff;
  border-top: 1px solid #e6ebf0;
  border-bottom: 1px solid #e6ebf0;
}

.cp-section--tint {
  background: #f7f9fb;
}

.cp-section--navy {
  background:
    radial-gradient(50% 60% at 88% 18%, rgba(14, 165, 233, 0.2) 0%, transparent 65%), #0b1f3a;
  color: #ffffff;
}

.cp-h2 {
  margin: 0 0 14px;
  font-size: clamp(26px, 3.2vw, 38px);
  line-height: 1.18;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: #0b1f3a;
}

.cp-h2--light {
  color: #ffffff;
}

.cp-h3 {
  margin: 0 0 8px;
  font-size: 18.5px;
  line-height: 1.3;
  font-weight: 700;
  color: #0b1f3a;
}

.cp-sub {
  margin: 0;
  font-size: 15.5px;
  line-height: 1.65;
  color: #475569;
  max-width: 60ch;
}

.cp-sub--light {
  color: #cbd5e1;
}

.cp-head-split {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 0.9fr);
  gap: 28px;
  align-items: end;
  margin-bottom: 36px;
}

.cp-head-center {
  text-align: center;
  margin-bottom: 36px;
}

.cp-head-center .cp-sub {
  margin: 0 auto;
}

/* Services */
.cp-service-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.cp-service-card {
  display: flex;
  flex-direction: column;
  padding: 28px;
  border-radius: 16px;
  border: 1px solid #d5dde5;
  background: #f8fafc;
  transition:
    border-color 180ms ease,
    transform 180ms ease;
}

.cp-service-card:hover {
  border-color: #93c5fd;
  transform: translateY(-2px);
}

.cp-service-card__head {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin-bottom: 10px;
}

.cp-service-num {
  font-size: 13px;
  font-weight: 800;
  color: #0058be;
  font-variant-numeric: tabular-nums;
}

.cp-service-summary {
  margin: 0 0 16px;
  font-size: 14.5px;
  line-height: 1.6;
  color: #475569;
}

.cp-check-list {
  margin: 0 0 18px;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 14px;
  line-height: 1.5;
  color: #191c1e;
}

.cp-check-list li {
  position: relative;
  padding-left: 20px;
}

.cp-check-list li::before {
  content: '\2713';
  position: absolute;
  left: 0;
  color: #0058be;
  font-weight: 700;
}

.cp-proof-box {
  margin: auto 0 0;
  padding: 12px 14px;
  border-radius: 10px;
  background: #ffffff;
  border: 1px solid #dce4ec;
  font-size: 13px;
  line-height: 1.55;
  color: #334155;
}

/* Engagement Models */
.cp-engage-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 18px;
}

.cp-engage-card {
  display: flex;
  flex-direction: column;
  padding: 24px 20px;
  border-radius: 16px;
  border: 1px solid #d5dde5;
  background: #ffffff;
}

.cp-engage-badge {
  align-self: flex-start;
  margin-bottom: 12px;
  padding: 4px 10px;
  border-radius: 999px;
  background: #e0f2fe;
  color: #0058be;
  font-size: 12px;
  font-weight: 600;
}

.cp-engage-fit {
  margin: 0 0 16px;
  font-size: 13.5px;
  line-height: 1.55;
  color: #475569;
}

.cp-engage-list {
  flex: 1;
  font-size: 13.5px;
}

/* Production Proof Band */
.cp-prod-grid {
  display: grid;
  grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr);
  gap: 40px;
  align-items: start;
}

.cp-prod-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 26px;
}

.cp-spec-list {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.cp-spec-row {
  padding: 18px 20px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.14);
}

.cp-spec-row dt {
  font-size: 13px;
  font-weight: 700;
  color: #7dd3fc;
  margin-bottom: 6px;
}

.cp-spec-row dd {
  margin: 0;
  font-size: 14.5px;
  line-height: 1.58;
  color: #e2e8f0;
}

/* Experience Table & Workflow */
.cp-table-wrap {
  overflow-x: auto;
  border-radius: 16px;
  border: 1px solid #d5dde5;
  background: #ffffff;
  margin-bottom: 44px;
}

.cp-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 14.5px;
}

.cp-table th,
.cp-table td {
  padding: 15px 18px;
  border-bottom: 1px solid #e6ebf0;
  vertical-align: top;
}

.cp-table thead th {
  background: #f8fafc;
  font-size: 13px;
  font-weight: 700;
  color: #475569;
}

.cp-table tbody th {
  font-weight: 700;
  color: #0b1f3a;
  white-space: nowrap;
}

.cp-table__role {
  font-weight: 600;
  color: #0058be;
}

.cp-table tbody tr:last-child th,
.cp-table tbody tr:last-child td {
  border-bottom: 0;
}

.cp-workflow {
  padding: 30px;
  border-radius: 16px;
  border: 1px solid #d5dde5;
  background: #f8fafc;
}

.cp-workflow__head {
  margin-bottom: 24px;
}

.cp-workflow__head p {
  margin: 0;
  font-size: 15px;
  color: #475569;
  max-width: 64ch;
}

.cp-workflow-grid {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 18px;
}

.cp-wf-item {
  padding: 18px;
  border-radius: 12px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
}

.cp-wf-num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: #0b1f3a;
  color: #22d3ee;
  font-size: 12px;
  font-weight: 700;
  margin-bottom: 12px;
}

.cp-wf-item h4 {
  margin: 0 0 8px;
  font-size: 15px;
  font-weight: 700;
  color: #0b1f3a;
}

.cp-wf-item p {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.55;
  color: #475569;
}

/* FAQ */
.cp-faq-grid {
  display: grid;
  grid-template-columns: minmax(0, 0.78fr) minmax(0, 1.22fr);
  gap: 36px;
  align-items: start;
}

.cp-faq-aside {
  position: sticky;
  top: 100px;
}

.cp-faq-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.cp-faq-item {
  border-radius: 14px;
  border: 1px solid #d5dde5;
  background: #ffffff;
}

.cp-faq-item.is-open {
  border-color: #0058be;
}

.cp-faq-btn {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  width: 100%;
  min-height: 54px;
  padding: 16px 20px;
  border: 0;
  background: transparent;
  color: #0b1f3a;
  font-size: 15px;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
}

.cp-faq-icon {
  font-size: 18px;
  font-weight: 700;
  color: #0058be;
  flex-shrink: 0;
}

.cp-faq-body {
  padding: 0 20px 18px;
}

.cp-faq-body p {
  margin: 0;
  font-size: 14.5px;
  line-height: 1.65;
  color: #475569;
}

/* Contact & Legal */
.cp-contact-grid {
  display: grid;
  grid-template-columns: minmax(0, 0.88fr) minmax(0, 1.12fr);
  gap: 36px;
  align-items: start;
}

.cp-legal-card {
  margin: 24px 0 20px;
  border-radius: 14px;
  border: 1px solid #d5dde5;
  background: #f8fafc;
  overflow: hidden;
}

.cp-legal-row {
  display: grid;
  grid-template-columns: 120px minmax(0, 1fr);
  gap: 12px;
  padding: 12px 16px;
  border-bottom: 1px solid #e6ebf0;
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
  color: #0b1f3a;
  font-weight: 500;
}

.cp-legal-row a {
  color: #0058be;
  text-decoration: none;
  font-weight: 600;
}

.cp-legal-row a:hover {
  text-decoration: underline;
}

.cp-legal-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

/* Brief Form Card */
.cp-form-card {
  padding: 28px;
  border-radius: 16px;
  border: 1px solid #d5dde5;
  background: #ffffff;
  box-shadow: 0 18px 36px -20px rgba(11, 31, 58, 0.14);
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
  min-width: 0;
  font-size: 13px;
  font-weight: 600;
  color: #0b1f3a;
}

.cp-field input,
.cp-field select,
.cp-field textarea {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  min-height: 44px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #191c1e;
  font: inherit;
  font-size: 14px;
  font-weight: 400;
}

.cp-field textarea {
  min-height: 100px;
  resize: vertical;
}

.cp-consent {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  font-size: 13px;
  line-height: 1.5;
  color: #475569;
  cursor: pointer;
}

.cp-consent input {
  width: 18px;
  height: 18px;
  margin-top: 2px;
  flex-shrink: 0;
}

.cp-consent a {
  color: #0058be;
  text-decoration: underline;
}

.cp-err {
  font-size: 12.5px;
  font-weight: 500;
  color: #b91c1c;
}

.cp-alert {
  padding: 12px 14px;
  border-radius: 10px;
  border: 1px solid #fecaca;
  background: #fef2f2;
  color: #b91c1c;
  font-size: 13.5px;
}

.cp-alert p {
  margin: 0 0 6px;
}

.cp-alert a {
  color: #0058be;
  font-weight: 600;
  text-decoration: underline;
}

.cp-success h3 {
  margin: 0 0 8px;
  font-size: 20px;
  color: #0b1f3a;
}

.cp-success p {
  margin: 0 0 18px;
  font-size: 14.5px;
  line-height: 1.6;
  color: #475569;
}

.cp-success__actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

/* Buttons */
.cp-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 46px;
  padding: 11px 20px;
  border-radius: 10px;
  font-size: 14.5px;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  transition:
    background-color 150ms ease,
    border-color 150ms ease;
}

.cp-btn--full {
  width: 100%;
}

.cp-btn--primary {
  border: 1px solid #0058be;
  background: #0058be;
  color: #ffffff;
}

.cp-btn--primary:hover:not(:disabled) {
  background: #004799;
}

.cp-btn--outline {
  border: 1px solid #0b1f3a;
  background: #ffffff;
  color: #0b1f3a;
}

.cp-btn--outline:hover:not(:disabled) {
  background: #edf2f7;
}

.cp-btn--mint {
  border: 1px solid #2dd4bf;
  background: #2dd4bf;
  color: #071529;
}

.cp-btn--mint:hover {
  background: #14b8a6;
}

.cp-btn--ghost-dark {
  border: 1px solid rgba(255, 255, 255, 0.35);
  background: transparent;
  color: #ffffff;
}

.cp-btn--ghost-dark:hover {
  background: rgba(255, 255, 255, 0.1);
}

.cp-btn:disabled {
  opacity: 0.6;
  cursor: wait;
}

/* Footer */
.cp-footer {
  background: #071529;
  color: #cbd5e1;
  padding: 56px 0;
}

.cp-footer__grid {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) repeat(2, minmax(0, 0.7fr));
  gap: 32px;
}

.cp-footer__logo-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
  font-size: 16px;
  font-weight: 700;
  color: #ffffff;
}

.cp-footer__logo {
  width: 30px;
  height: 30px;
  object-fit: contain;
}

.cp-footer__desc {
  margin: 0 0 14px;
  font-size: 14px;
  line-height: 1.6;
  color: #cbd5e1;
  max-width: 46ch;
}

.cp-footer__contacts {
  margin: 0 0 16px;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.cp-footer__contacts a {
  display: inline-flex;
  align-items: center;
  min-height: 28px;
  font-size: 14px;
  font-weight: 500;
  color: #e2e8f0;
  text-decoration: none;
}

.cp-footer__contacts a:hover {
  color: #ffffff;
  text-decoration: underline;
}

.cp-footer__copy {
  margin: 0;
  font-size: 13px;
  color: #94a3b8;
}

.cp-footer__col-title {
  margin: 0 0 10px;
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
  gap: 8px;
}

.cp-footer__col a {
  display: inline-flex;
  align-items: center;
  min-height: 32px;
  font-size: 14px;
  color: #cbd5e1;
  text-decoration: none;
}

.cp-footer__col a:hover {
  color: #ffffff;
  text-decoration: underline;
}

/* Focus rings (R-32) */
.cp-brand:focus-visible,
.cp-nav__link:focus-visible,
.cp-nav__cta:focus-visible,
.cp-menu-btn:focus-visible,
.cp-track-tab:focus-visible,
.cp-track-action:focus-visible,
.cp-faq-btn:focus-visible,
.cp-btn:focus-visible,
.cp-field input:focus-visible,
.cp-field select:focus-visible,
.cp-field textarea:focus-visible,
.cp-footer a:focus-visible {
  outline: 2px solid #0058be;
  outline-offset: 2px;
}

.cp-footer a:focus-visible,
.cp-btn--ghost-dark:focus-visible,
.cp-btn--mint:focus-visible {
  outline-color: #22d3ee;
}

/* Responsive */
@media (max-width: 1080px) {
  .cp-engage-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .cp-workflow-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 960px) {
  .cp-hero__grid,
  .cp-head-split,
  .cp-prod-grid,
  .cp-faq-grid,
  .cp-contact-grid {
    grid-template-columns: 1fr;
  }

  .cp-faq-aside {
    position: static;
  }

  .cp-service-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 880px) {
  .cp-nav__links,
  .cp-nav__actions {
    display: none;
  }

  .cp-menu-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
}

@media (max-width: 640px) {
  .cp-container {
    padding: 0 16px;
  }

  .cp-hero {
    padding: 36px 0 56px;
  }

  .cp-section {
    padding: 56px 0;
  }

  .cp-engage-grid,
  .cp-workflow-grid,
  .cp-form-row,
  .cp-footer__grid {
    grid-template-columns: 1fr;
  }

  .cp-legal-row {
    grid-template-columns: 1fr;
    gap: 4px;
  }

  .cp-form-card,
  .cp-workflow,
  .cp-service-card {
    padding: 20px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .cp-motion-ready [data-reveal] {
    opacity: 1;
    transform: none;
    transition: none;
  }

  .cp-panel-enter-active,
  .cp-panel-leave-active {
    transition: none;
  }
}
</style>
