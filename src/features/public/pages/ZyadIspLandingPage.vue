<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'

import { currentCanonicalUrl, usePageSeo } from '@/composables/usePageSeo'

import AutoIsolirSimulator from '../components/isp-landing/AutoIsolirSimulator.vue'
import IspConsultationSection from '../components/isp-landing/IspConsultationSection.vue'
import IspLivePricingSection from '../components/isp-landing/IspLivePricingSection.vue'
import IspWorkflowExplorer from '../components/isp-landing/IspWorkflowExplorer.vue'

const emit = defineEmits<{
  (event: 'landing-header-mode', mode: 'section' | 'layout'): void
}>()
emit('landing-header-mode', 'section')

const mobileMenuOpen = ref(false)
const openFaqIndex = ref<number | null>(0)
const selectedInterest = ref('')

const NAV_ITEMS = [
  { label: 'Alur Kerja', href: '#alur-kerja' },
  { label: 'Simulasi Isolir', href: '#simulasi-isolir' },
  { label: 'Perbandingan', href: '#perbandingan' },
  { label: 'Harga', href: '#harga' },
  { label: 'FAQ', href: '#faq' },
]

const PAIN_POINTS = [
  'Pencatatan iuran bulanan masih tersebar di beberapa catatan atau spreadsheet',
  'Rekonsiliasi transfer bank dan bukti bayar pelanggan menyita waktu tiap awal bulan',
  'Data permintaan pasang baru (PSB) dan status tindak lanjut belum terpantau rapi',
  'Penjadwalan isolir dan pembukaan kembali masih bergantung pada pengecekan manual',
  'Pemindahan ratusan akun PPPoE dari MikroTik butuh alat bantu agar tidak salah input',
  'Belum punya laporan piutang dan pertumbuhan penjualan sebagai dasar keputusan bisnis',
]

const COMPARISON_ROWS = [
  {
    capability: 'Website ISP & Form Pasang Baru (PSB)',
    billingOnly: 'Tidak tersedia (harus buat website terpisah)',
    zyad: 'Termasuk page builder, domain sendiri, dan form PSB langsung masuk CRM',
  },
  {
    capability: 'Manajemen Permintaan Pasang Baru',
    billingOnly: 'Dicatat manual di chat atau catatan terpisah',
    zyad: 'Pipeline visual dari prospek, survei, penawaran PDF, hingga sales order',
  },
  {
    capability: 'Import Akun PPPoE MikroTik',
    billingOnly: 'Sebagian hanya baca satu arah atau input manual',
    zyad: 'Import massal RouterOS v6 & v7 lewat VPN tanpa perlu IP Publik statis',
  },
  {
    capability: 'Tagihan Berulang WhatsApp & Pembayaran Online',
    billingOnly: 'Sering butuh langganan WA Gateway terpisah',
    zyad: 'Invoice berulang otomatis, notifikasi WA, dan pembayaran DOKU QRIS / VA',
  },
  {
    capability: 'Auto-Isolir & Halaman Isolir Custom',
    billingOnly: 'Tampilan isolir generik atau buka manual',
    zyad: 'Auto-isolir tepat waktu, halaman /isolir bermerek ISP, auto-buka saat lunas',
  },
  {
    capability: 'Kontrol Piutang & Saldo Pencairan',
    billingOnly: 'Laporan kas dasar tanpa pipeline penjualan',
    zyad: 'Ringkasan piutang, invoice jatuh tempo, saldo DOKU, dan pencairan rekening',
  },
]

const FAQS = [
  {
    q: 'Apakah Zyad Cloud mendukung RouterOS v6 dan RouterOS v7?',
    a: 'Ya. Integrasi MikroTik di Zyad Cloud mendukung RouterOS v6 melalui API maupun RouterOS v7 melalui REST API, sehingga Anda dapat menghubungkan router lama maupun perangkat baru dalam satu workspace.',
  },
  {
    q: 'Bagaimana jika router MikroTik saya tidak memiliki IP Publik statis?',
    a: 'Anda tidak membutuhkan IP Publik statis. Zyad Cloud menyediakan konfigurasi jalur VPN khusus agar router di lapangan terhubung aman ke server billing tanpa membuka port manajemen ke internet publik.',
  },
  {
    q: 'Apakah pelanggan PPPoE yang sudah aktif bisa dipindahkan tanpa input satu per satu?',
    a: 'Bisa. Setelah router terhubung, gunakan fitur import akun PPPoE untuk menarik daftar secret yang sudah berjalan ke database Zyad Cloud, lalu pasangkan dengan paket tagihan bulanannya.',
  },
  {
    q: 'Bagaimana proses isolir otomatis dan pembukaan kembali setelah pelanggan bayar?',
    a: 'Ketika invoice melewati jatuh tempo, sistem otomatis memindahkan profil PPPoE pelanggan ke profil isolir dan menampilkan halaman /isolir milik ISP Anda. Begitu pelanggan melunasi lewat tautan QRIS atau Virtual Account DOKU, profil PPPoE langsung dikembalikan ke paket normal secara otomatis.',
  },
  {
    q: 'Apakah saya harus menyewa VPS atau mengelola server sendiri?',
    a: 'Tidak perlu. Seluruh infrastruktur aplikasi, database, penjadwalan tagihan, hingga pemantauan isolir berjalan di cloud Zyad yang siap pakai. Anda cukup mendaftar, menghubungkan MikroTik, dan mulai menagih.',
  },
  {
    q: 'Apakah saya bisa memiliki website jualan paket internet dengan domain sendiri?',
    a: 'Bisa. Setiap workspace dilengkapi landing page untuk menampilkan paket internet dan menerima pendaftaran pasang baru. Anda dapat memakai subdomain zyad.cloud atau menghubungkan domain milik usaha ISP Anda sendiri.',
  },
]

const YEAR = new Date().getFullYear()
const pageRoot = ref<HTMLElement | null>(null)
let revealObserver: IntersectionObserver | null = null

usePageSeo(() => ({
  title: 'Zyad Cloud | Platform Manajemen Bisnis ISP & RT/RW Net Indonesia',
  description:
    'Kelola bisnis ISP dan RT/RW Net dalam satu sistem: website pasang baru (PSB), CRM pelanggan, import PPPoE MikroTik RouterOS v6/v7, tagihan WhatsApp & DOKU, hingga auto-isolir otomatis.',
  canonical: currentCanonicalUrl('/'),
  ogImage: 'https://zyad.cloud/branding/og-image.png',
  ogImageAlt: 'Zyad Cloud - Platform Manajemen Bisnis ISP dan RT/RW Net Indonesia',
  jsonLd: [
    {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'Zyad Cloud',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      inLanguage: 'id-ID',
      url: 'https://zyad.cloud/',
      image: 'https://zyad.cloud/branding/og-image.png',
      description:
        'Platform manajemen bisnis ISP dan RT/RW Net end-to-end: website PSB, CRM, import PPPoE MikroTik RouterOS v6/v7, tagihan WhatsApp & DOKU, dan auto-isolir otomatis.',
      offers: {
        '@type': 'AggregateOffer',
        priceCurrency: 'IDR',
        lowPrice: '0',
        highPrice: '299000',
        offerCount: 4,
      },
      featureList: [
        'Website ISP & Form Pasang Baru (PSB)',
        'Tema Pro Non-Editor & Custom Domain SSL',
        'Import Akun PPPoE MikroTik RouterOS v6 & v7 via VPN',
        'Tagihan Berulang Otomatis via WhatsApp & DOKU QRIS/VA',
        'Auto-Isolir Tunggakan & Halaman /isolir Custom',
      ],
      publisher: {
        '@type': 'Organization',
        name: 'PT Zyad Technovation Indonesia',
        url: 'https://zyad.cloud/',
        email: 'yulianto@zyad.cloud',
        telephone: '+62-896-5614-4397',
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
  ],
}))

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

  root.classList.add('isp-motion-ready')
  revealObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed')
          revealObserver?.unobserve(entry.target)
        }
      }
    },
    { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
  )

  targets.forEach((el) => {
    const rect = el.getBoundingClientRect()
    if (rect.top < window.innerHeight * 0.92) {
      el.classList.add('is-revealed')
    } else {
      revealObserver?.observe(el)
    }
  })
}

function toggleFaq(index: number) {
  openFaqIndex.value = openFaqIndex.value === index ? null : index
}

function handleSelectContact(interest: string) {
  selectedInterest.value = interest
  const target = document.getElementById('konsultasi')
  target?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && mobileMenuOpen.value) {
    mobileMenuOpen.value = false
  }
}

onMounted(() => {
  emit('landing-header-mode', 'section')
  window.addEventListener('keydown', onKeydown)
  setupScrollReveal()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  revealObserver?.disconnect()
  revealObserver = null
})
</script>

<template>
  <div ref="pageRoot" class="isp-page">
    <a href="#konten-utama" class="skip-link">Lewati ke konten utama</a>

    <header class="isp-nav-wrap">
      <nav class="isp-nav" aria-label="Navigasi utama">
        <a href="#konten-utama" class="isp-brand">
          <img
            src="/branding/zyad-logo-light.svg"
            alt="Zyad Cloud"
            class="isp-brand__logo"
            width="32"
            height="32"
          />
          <span>Zyad Cloud</span>
        </a>

        <div class="isp-nav__links">
          <a v-for="item in NAV_ITEMS" :key="item.href" :href="item.href" class="isp-nav__link">
            {{ item.label }}
          </a>
        </div>

        <div class="isp-nav__actions">
          <RouterLink :to="{ name: 'login' }" class="isp-nav__login">Masuk</RouterLink>
          <RouterLink :to="{ name: 'register' }" class="isp-nav__cta">Mulai Gratis</RouterLink>
        </div>

        <button
          type="button"
          class="isp-menu-btn"
          :aria-expanded="mobileMenuOpen"
          aria-controls="isp-mobile-drawer"
          @click="mobileMenuOpen = !mobileMenuOpen"
        >
          <span>{{ mobileMenuOpen ? 'Tutup' : 'Menu' }}</span>
        </button>
      </nav>

      <div v-if="mobileMenuOpen" id="isp-mobile-drawer" class="isp-mobile-drawer">
        <a
          v-for="item in NAV_ITEMS"
          :key="item.href"
          :href="item.href"
          class="isp-mobile-drawer__link"
          @click="mobileMenuOpen = false"
        >
          {{ item.label }}
        </a>
        <div class="isp-mobile-drawer__actions">
          <RouterLink
            :to="{ name: 'login' }"
            class="isp-btn isp-btn--outline"
            @click="mobileMenuOpen = false"
          >
            Masuk
          </RouterLink>
          <RouterLink
            :to="{ name: 'register' }"
            class="isp-btn isp-btn--primary"
            @click="mobileMenuOpen = false"
          >
            Mulai Gratis
          </RouterLink>
        </div>
      </div>
    </header>

    <main id="konten-utama">
      <!-- HERO: Asymmetric 2-column with live Auto-Isolir simulator breaking the band edge -->
      <section id="simulasi-isolir" class="isp-hero">
        <div class="isp-hero__wash" aria-hidden="true"></div>
        <div class="isp-container isp-hero__grid">
          <div class="isp-hero__copy">
            <div class="isp-eyebrow">
              <span class="isp-node" aria-hidden="true"></span>
              <span>Platform Manajemen Bisnis ISP &amp; RT/RW Net</span>
            </div>

            <h1 class="isp-h1">
              Kelola pasang baru, tagihan WA, dan
              <span class="isp-gradient-word">isolir MikroTik</span>
              dalam satu sistem.
            </h1>

            <p class="isp-lead">
              Dari calon pelanggan mendaftar di website ISP Anda, import akun PPPoE RouterOS v6
              &amp; v7, kirim invoice berulang via WhatsApp dan DOKU, hingga auto-isolir dan
              auto-buka saat lunas.
            </p>

            <div class="isp-hero__ctas">
              <RouterLink :to="{ name: 'register' }" class="isp-btn isp-btn--primary">
                Mulai Gratis Sekarang
              </RouterLink>
              <a href="#alur-kerja" class="isp-btn isp-btn--outline">Lihat Alur Kerja Lengkap</a>
            </div>

            <ul class="isp-facts" aria-label="Ringkasan kesiapan platform">
              <li>RouterOS v6 &amp; v7 via VPN tanpa IP Publik</li>
              <li>Pembayaran otomatis DOKU QRIS &amp; VA</li>
              <li>Termasuk website ISP &amp; domain sendiri</li>
            </ul>
          </div>

          <div class="isp-hero__sim">
            <AutoIsolirSimulator />
          </div>
        </div>
      </section>

      <!-- NAIK KELAS OPERASIONAL: Pencatatan rapi, pemantauan penjualan & data keputusan -->
      <section class="isp-section isp-section--white">
        <div class="isp-container isp-problem-grid">
          <div class="isp-problem__left" data-reveal>
            <div class="isp-eyebrow">
              <span class="isp-node" aria-hidden="true"></span>
              <span>Naik Kelas Operasional</span>
            </div>
            <h2 class="isp-h2">Saat jaringan tumbuh, pencatatan dan data perlu ikut rapi</h2>
            <p class="isp-sub">
              Banyak usaha RT/RW Net tetap berkembang baik tanpa sistem informasi. Zyad Cloud hadir
              saat Anda siap naik kelas: merapikan pencatatan pelanggan dan tagihan, memantau
              penjualan pasang baru, serta menyiapkan data akurat untuk pengambilan keputusan.
            </p>

            <ul class="isp-pain-list">
              <li v-for="pain in PAIN_POINTS" :key="pain" class="isp-pain-chip">
                <span class="isp-pain-mark" aria-hidden="true">•</span>
                <span>{{ pain }}</span>
              </li>
            </ul>
          </div>

          <aside class="isp-resolve-card" data-reveal data-reveal-delay="1">
            <p class="isp-resolve-card__kicker">Saat pencatatan, penjualan, dan router menyatu</p>
            <h3 class="isp-resolve-card__title">
              Satu sumber data untuk operasional harian dan keputusan ekspansi jaringan.
            </h3>
            <ul class="isp-resolve-list">
              <li>
                <strong>Pencatatan pelanggan &amp; tagihan rapi</strong> dari formulir pasang baru
                sampai riwayat pembayaran setiap periode.
              </li>
              <li>
                <strong>Pemantauan penjualan terukur</strong> melalui pipeline prospek, survei
                lokasi, penawaran PDF, dan aktivasi pelanggan baru.
              </li>
              <li>
                <strong>Otomasi penagihan &amp; MikroTik</strong> lewat import PPPoE, invoice
                WhatsApp + DOKU, auto-isolir, dan auto-buka saat lunas.
              </li>
              <li>
                <strong>Data bantu pengambilan keputusan</strong> lewat ringkasan piutang,
                pendapatan bulanan, dan status pelanggan aktif secara real-time.
              </li>
            </ul>
            <a href="#konsultasi" class="isp-resolve-cta">Jadwalkan Demo untuk ISP Anda</a>
          </aside>
        </div>
      </section>

      <!-- WORKFLOW EXPLORER: Interactive 6-stage stepper with real screenshots & live UI mocks -->
      <section id="alur-kerja" class="isp-section isp-section--tint">
        <div class="isp-container" data-reveal>
          <div class="isp-head-left">
            <div class="isp-eyebrow">
              <span class="isp-node" aria-hidden="true"></span>
              <span>Alur Kerja End-to-End</span>
            </div>
            <h2 class="isp-h2">Enam tahap operasional ISP dalam satu workspace</h2>
            <p class="isp-sub">
              Klik tiap tahap di bawah untuk melihat bagaimana data mengalir dari pendaftaran
              pelanggan baru sampai pembayaran otomatis dan pemulihan PPPoE.
            </p>
          </div>

          <IspWorkflowExplorer />
        </div>
      </section>

      <!-- COMPARISON TABLE: Honest editorial table comparing billing-only tools vs Zyad full cycle -->
      <section id="perbandingan" class="isp-section isp-section--white">
        <div class="isp-container" data-reveal>
          <div class="isp-head-split">
            <div>
              <div class="isp-eyebrow">
                <span class="isp-node" aria-hidden="true"></span>
                <span>Lebih dari Sekadar Billing</span>
              </div>
              <h2 class="isp-h2">Mengapa pemilik ISP memilih satu platform terpadu</h2>
            </div>
            <p class="isp-sub">
              Aplikasi billing biasa umumnya berhenti di pencatatan iuran. Zyad Cloud menggabungkan
              akuisisi pelanggan, manajemen pemasangan, penagihan otomatis, dan kendali MikroTik.
            </p>
          </div>

          <div class="isp-table-wrap">
            <table class="isp-comp-table">
              <thead>
                <tr>
                  <th scope="col">Kebutuhan Bisnis RT/RW Net</th>
                  <th scope="col">Aplikasi Billing Biasa</th>
                  <th scope="col" class="isp-comp-table__zyad">Zyad Cloud</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in COMPARISON_ROWS" :key="row.capability">
                  <th scope="row">{{ row.capability }}</th>
                  <td>{{ row.billingOnly }}</td>
                  <td class="isp-comp-table__zyad-cell">{{ row.zyad }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- PRICING: 100% live from publicCatalogApi.listListings() -->
      <section id="harga" class="isp-section isp-section--tint">
        <div class="isp-container" data-reveal>
          <div class="isp-head-center">
            <div class="isp-eyebrow">
              <span class="isp-node" aria-hidden="true"></span>
              <span>Harga Transparan</span>
            </div>
            <h2 class="isp-h2">Pilih paket sesuai skala jaringan Anda</h2>
            <p class="isp-sub">
              Mulai dari paket gratis untuk mencoba alur kerja, lalu tingkatkan kapan saja saat
              jumlah pelanggan PPPoE dan tim operasional bertumbuh.
            </p>
          </div>

          <IspLivePricingSection @select-contact="handleSelectContact" />
        </div>
      </section>

      <!-- FAQ: Asymmetric 1/3 sticky heading + 2/3 accordion -->
      <section id="faq" class="isp-section isp-section--white">
        <div class="isp-container isp-faq-grid" data-reveal>
          <div class="isp-faq__head">
            <div class="isp-eyebrow">
              <span class="isp-node" aria-hidden="true"></span>
              <span>Pertanyaan Umum</span>
            </div>
            <h2 class="isp-h2">Hal yang sering ditanyakan pengelola RT/RW Net</h2>
            <p class="isp-sub">
              Masih ada pertanyaan teknis mengenai topologi router atau migrasi data? Hubungi tim
              kami lewat formulir di bawah.
            </p>
          </div>

          <div class="isp-faq__list">
            <div
              v-for="(item, idx) in FAQS"
              :key="item.q"
              class="isp-faq-item"
              :class="{ 'is-open': openFaqIndex === idx }"
            >
              <h3 class="isp-faq-item__heading">
                <button
                  type="button"
                  class="isp-faq-btn"
                  :aria-expanded="openFaqIndex === idx"
                  :aria-controls="`isp-faq-panel-${idx}`"
                  @click="toggleFaq(idx)"
                >
                  <span>{{ item.q }}</span>
                  <span class="isp-faq-icon" aria-hidden="true">
                    {{ openFaqIndex === idx ? '−' : '+' }}
                  </span>
                </button>
              </h3>
              <div v-show="openFaqIndex === idx" :id="`isp-faq-panel-${idx}`" class="isp-faq-panel">
                <p>{{ item.a }}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- CONSULTATION FORM: Live connected to platform landing_form + WA fallback -->
      <section id="konsultasi" class="isp-section isp-section--tint">
        <div class="isp-container" data-reveal>
          <IspConsultationSection :selected-interest="selectedInterest" />
        </div>
      </section>

      <!-- CLOSING NAVY CTA BAND -->
      <section class="isp-closing">
        <div class="isp-container isp-closing__inner" data-reveal>
          <span class="isp-node" aria-hidden="true"></span>
          <h2 class="isp-closing__title">
            Rapikan pemasangan, penagihan, dan isolir MikroTik mulai hari ini.
          </h2>
          <p class="isp-closing__copy">
            Buat workspace Zyad Cloud Anda dalam hitungan menit dan uji alur bisnis RT/RW Net tanpa
            menyiapkan server sendiri.
          </p>
          <div class="isp-closing__actions">
            <RouterLink :to="{ name: 'register' }" class="isp-btn isp-btn--mint">
              Daftar Akun Gratis
            </RouterLink>
            <a href="#konsultasi" class="isp-btn isp-btn--ghost-dark">Jadwalkan Demo Tim</a>
          </div>
        </div>
      </section>
    </main>

    <!-- FOOTER: 2 clean link groups matching real destinations only -->
    <footer class="isp-footer">
      <div class="isp-container isp-footer__grid">
        <div class="isp-footer__brand">
          <div class="isp-footer__logo-row">
            <img
              src="/branding/zyad-logo-dark.svg"
              alt="Zyad Cloud"
              width="30"
              height="30"
              class="isp-footer__logo"
            />
            <span>Zyad Cloud</span>
          </div>
          <p class="isp-footer__desc">
            Platform manajemen bisnis ISP, RT/RW Net, CRM, penagihan berulang, dan landing page
            multi-tenant oleh PT Zyad Technovation Indonesia.
          </p>
          <ul class="isp-footer__contacts">
            <li><a href="mailto:yulianto@zyad.cloud">yulianto@zyad.cloud</a></li>
            <li>
              <a href="https://wa.me/6289656144397" target="_blank" rel="noopener noreferrer">
                WhatsApp: +62 89656144397
              </a>
            </li>
          </ul>
          <p class="isp-footer__copy">© {{ YEAR }} PT Zyad Technovation Indonesia.</p>
        </div>

        <div class="isp-footer__col">
          <p class="isp-footer__col-title">Navigasi</p>
          <ul>
            <li><a href="#alur-kerja">Alur Kerja</a></li>
            <li><a href="#simulasi-isolir">Simulasi Isolir</a></li>
            <li><a href="#perbandingan">Perbandingan</a></li>
            <li><a href="#harga">Harga Paket</a></li>
            <li><RouterLink :to="{ name: 'company-profile' }">Profil &amp; Jasa IT</RouterLink></li>
            <li><RouterLink :to="{ name: 'login' }">Masuk Workspace</RouterLink></li>
          </ul>
        </div>

        <div class="isp-footer__col">
          <p class="isp-footer__col-title">Legal</p>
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
.isp-page {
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

.skip-link {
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

.skip-link:focus {
  left: 16px;
}

.isp-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 24px;
}

/* Floating Pill Navbar (1 of 2 allowed glass accents per R-10) */
.isp-nav-wrap {
  position: sticky;
  top: 0;
  z-index: 40;
  padding: 14px 20px 0;
}

.isp-nav {
  max-width: 1180px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 14px 10px 20px;
  border-radius: 999px;
  border: 1px solid rgba(203, 213, 225, 0.85);
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(12px);
  box-shadow: 0 10px 28px -16px rgba(11, 31, 58, 0.2);
}

.isp-brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  text-decoration: none;
  color: #0b1f3a;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: -0.02em;
  flex-shrink: 0;
}

.isp-brand__logo {
  display: block;
  width: 30px;
  height: 30px;
  object-fit: contain;
}

.isp-nav__links {
  display: flex;
  align-items: center;
  gap: 6px;
}

.isp-nav__link {
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 14px;
  font-weight: 500;
  color: #475569;
  text-decoration: none;
  transition:
    background-color 150ms ease,
    color 150ms ease;
}

.isp-nav__link:hover {
  background: #f1f5f9;
  color: #0b1f3a;
}

.isp-nav__actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.isp-nav__login {
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  padding: 6px 14px;
  border-radius: 999px;
  font-size: 14px;
  font-weight: 600;
  color: #0b1f3a;
  text-decoration: none;
}

.isp-nav__login:hover {
  background: #f1f5f9;
}

.isp-nav__cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 40px;
  padding: 8px 18px;
  border-radius: 999px;
  background: #0058be;
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
  transition: background-color 150ms ease;
}

.isp-nav__cta:hover {
  background: #004799;
}

.isp-menu-btn {
  display: none;
  align-items: center;
  justify-content: center;
  min-width: 72px;
  min-height: 44px;
  padding: 8px 14px;
  border-radius: 999px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0b1f3a;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

.isp-mobile-drawer {
  max-width: 1180px;
  margin: 10px auto 0;
  padding: 16px;
  border-radius: 16px;
  border: 1px solid #d5dde5;
  background: #ffffff;
  box-shadow: 0 20px 40px -20px rgba(11, 31, 58, 0.25);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.isp-mobile-drawer__link {
  display: flex;
  align-items: center;
  min-height: 46px;
  padding: 8px 12px;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 600;
  color: #0b1f3a;
  text-decoration: none;
}

.isp-mobile-drawer__link:hover {
  background: #f1f5f9;
}

.isp-mobile-drawer__actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 10px;
  padding-top: 12px;
  border-top: 1px solid #e0e3e5;
}

.isp-brand:focus-visible,
.isp-nav__link:focus-visible,
.isp-nav__login:focus-visible,
.isp-nav__cta:focus-visible,
.isp-menu-btn:focus-visible,
.isp-mobile-drawer__link:focus-visible {
  outline: 2px solid #0058be;
  outline-offset: 2px;
}

/* HERO */
.isp-hero {
  position: relative;
  padding: 56px 0 88px;
  scroll-margin-top: 96px;
}

.isp-hero__wash {
  position: absolute;
  inset: -80px 0 64px 0;
  background:
    radial-gradient(60% 70% at 15% 15%, rgba(14, 165, 233, 0.14) 0%, transparent 65%),
    radial-gradient(50% 60% at 85% 20%, rgba(45, 212, 191, 0.14) 0%, transparent 65%);
  pointer-events: none;
}

.isp-hero__grid {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr);
  gap: 40px;
  align-items: center;
}

.isp-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
  font-size: 13.5px;
  font-weight: 700;
  color: #0058be;
}

.isp-node {
  display: inline-block;
  width: 9px;
  height: 9px;
  border-radius: 999px;
  background: #22d3ee;
  flex-shrink: 0;
}

.isp-h1 {
  margin: 0 0 18px;
  font-size: clamp(34px, 4.4vw, 56px);
  line-height: 1.09;
  font-weight: 800;
  letter-spacing: -0.03em;
  color: #0b1f3a;
}

.isp-gradient-word {
  background: linear-gradient(100deg, #0058be 0%, #0ea5e9 52%, #14b8a6 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.isp-lead {
  margin: 0 0 26px;
  font-size: clamp(16px, 1.6vw, 18px);
  line-height: 1.65;
  color: #475569;
  max-width: 54ch;
}

.isp-hero__ctas {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 24px;
}

.isp-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 48px;
  padding: 12px 22px;
  border-radius: 10px;
  font-size: 15px;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  transition:
    background-color 150ms ease,
    border-color 150ms ease,
    transform 150ms ease;
}

.isp-btn--primary {
  border: 1px solid #0058be;
  background: #0058be;
  color: #ffffff;
}

.isp-btn--primary:hover {
  background: #004799;
}

.isp-btn--outline {
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0b1f3a;
}

.isp-btn--outline:hover {
  background: #f1f5f9;
  border-color: #94a3b8;
}

.isp-btn--mint {
  border: 1px solid transparent;
  background: linear-gradient(100deg, #38bdf8 0%, #2dd4bf 100%);
  color: #0b1f3a;
  font-weight: 700;
}

.isp-btn--mint:hover {
  filter: brightness(1.04);
}

.isp-btn--ghost-dark {
  border: 1px solid rgba(255, 255, 255, 0.34);
  background: transparent;
  color: #ffffff;
}

.isp-btn--ghost-dark:hover {
  background: rgba(255, 255, 255, 0.1);
}

.isp-btn:focus-visible {
  outline: 2px solid #0058be;
  outline-offset: 2px;
}

.isp-facts {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 10px 20px;
  font-size: 13.5px;
  font-weight: 500;
  color: #475569;
}

.isp-facts li {
  position: relative;
  padding-left: 18px;
}

.isp-facts li::before {
  content: '\2713';
  position: absolute;
  left: 0;
  color: #0058be;
  font-weight: 700;
}

.isp-hero__sim {
  transform: translateY(16px);
  animation: ispHeroSlide 680ms cubic-bezier(0.22, 1, 0.36, 1) 140ms both;
}

.isp-hero__copy > * {
  animation: ispHeroUp 600ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

.isp-hero__copy > :nth-child(2) {
  animation-delay: 70ms;
}

.isp-hero__copy > :nth-child(3) {
  animation-delay: 140ms;
}

.isp-hero__copy > :nth-child(4) {
  animation-delay: 200ms;
}

.isp-hero__copy > :nth-child(5) {
  animation-delay: 260ms;
}

@keyframes ispHeroUp {
  from {
    opacity: 0;
    transform: translateY(18px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes ispHeroSlide {
  from {
    opacity: 0;
    transform: translateY(28px);
  }
  to {
    opacity: 1;
    transform: translateY(16px);
  }
}

.isp-motion-ready [data-reveal] {
  opacity: 0;
  transform: translateY(24px);
  transition:
    opacity 620ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 620ms cubic-bezier(0.22, 1, 0.36, 1);
}

.isp-motion-ready [data-reveal][data-reveal-delay='1'] {
  transition-delay: 110ms;
}

.isp-motion-ready [data-reveal].is-revealed {
  opacity: 1;
  transform: translateY(0);
}

/* SECTIONS */
.isp-section {
  padding: 88px 0;
  scroll-margin-top: 96px;
}

.isp-section--white {
  background: #ffffff;
  border-top: 1px solid #e6ebf0;
  border-bottom: 1px solid #e6ebf0;
}

.isp-section--tint {
  background: #f7f9fb;
}

.isp-h2 {
  margin: 0 0 14px;
  font-size: clamp(28px, 3.4vw, 42px);
  line-height: 1.18;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: #0b1f3a;
}

.isp-sub {
  margin: 0;
  font-size: 16px;
  line-height: 1.65;
  color: #475569;
  max-width: 62ch;
}

.isp-head-left {
  margin-bottom: 36px;
}

.isp-head-center {
  text-align: center;
  margin-bottom: 36px;
}

.isp-head-center .isp-sub {
  margin: 0 auto;
}

.isp-head-split {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 0.9fr);
  gap: 28px;
  align-items: end;
  margin-bottom: 32px;
}

/* PAIN POINTS & RESOLUTION */
.isp-problem-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
  gap: 36px;
  align-items: start;
}

.isp-pain-list {
  margin: 26px 0 0;
  padding: 0;
  list-style: none;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.isp-pain-chip {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 14px;
  border-radius: 12px;
  border: 1px solid #e6ebf0;
  background: #f7f9fb;
  font-size: 14px;
  line-height: 1.45;
  color: #191c1e;
  transition:
    transform 180ms ease,
    border-color 180ms ease,
    box-shadow 180ms ease;
}

.isp-pain-chip:hover {
  transform: translateY(-2px);
  border-color: #bae6fd;
  box-shadow: 0 10px 24px -16px rgba(11, 31, 58, 0.16);
}

.isp-pain-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 999px;
  background: #e0f2fe;
  color: #0058be;
  font-size: 16px;
  font-weight: 700;
  flex-shrink: 0;
}

.isp-resolve-card {
  padding: 32px;
  border-radius: 16px;
  background: #0b1f3a;
  color: #ffffff;
}

.isp-resolve-card__kicker {
  margin: 0 0 10px;
  font-size: 13px;
  font-weight: 700;
  color: #22d3ee;
}

.isp-resolve-card__title {
  margin: 0 0 20px;
  font-size: 24px;
  line-height: 1.28;
  font-weight: 700;
  color: #ffffff;
}

.isp-resolve-list {
  margin: 0 0 24px;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 14px;
  font-size: 14.5px;
  line-height: 1.55;
  color: #cbd5e1;
}

.isp-resolve-list strong {
  color: #ffffff;
}

.isp-resolve-cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 46px;
  padding: 11px 20px;
  border-radius: 10px;
  background: #ffffff;
  color: #0b1f3a;
  font-size: 14.5px;
  font-weight: 700;
  text-decoration: none;
}

.isp-resolve-cta:hover {
  background: #e2e8f0;
}

.isp-resolve-cta:focus-visible {
  outline: 2px solid #22d3ee;
  outline-offset: 2px;
}

/* COMPARISON TABLE */
.isp-table-wrap {
  border-radius: 16px;
  border: 1px solid #d5dde5;
  background: #ffffff;
  overflow-x: auto;
}

.isp-comp-table {
  width: 100%;
  border-collapse: collapse;
  min-width: 640px;
  text-align: left;
  font-size: 14.5px;
}

.isp-comp-table th,
.isp-comp-table td {
  padding: 16px 20px;
  border-bottom: 1px solid #e6ebf0;
  vertical-align: top;
  line-height: 1.5;
}

.isp-comp-table thead th {
  background: #f7f9fb;
  font-size: 13.5px;
  font-weight: 700;
  color: #0b1f3a;
}

.isp-comp-table tbody th {
  font-weight: 600;
  color: #0b1f3a;
  width: 28%;
}

.isp-comp-table tbody td {
  color: #475569;
  width: 34%;
}

.isp-comp-table__zyad {
  background: #0b1f3a !important;
  color: #ffffff !important;
}

.isp-comp-table__zyad-cell {
  background: #f0f9ff;
  color: #0b1f3a !important;
  font-weight: 600;
  width: 38%;
}

.isp-comp-table tbody tr:last-child th,
.isp-comp-table tbody tr:last-child td {
  border-bottom: 0;
}

/* FAQ */
.isp-faq-grid {
  display: grid;
  grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
  gap: 36px;
  align-items: start;
}

.isp-faq__head {
  position: sticky;
  top: 96px;
}

.isp-faq__list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.isp-faq-item {
  border-radius: 14px;
  border: 1px solid #d5dde5;
  background: #ffffff;
  overflow: hidden;
}

.isp-faq-item.is-open {
  border-color: #0058be;
}

.isp-faq-item__heading {
  margin: 0;
}

.isp-faq-btn {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  width: 100%;
  min-height: 56px;
  padding: 16px 20px;
  border: 0;
  background: transparent;
  color: #0b1f3a;
  font-size: 15.5px;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
}

.isp-faq-btn:focus-visible {
  outline: 2px solid #0058be;
  outline-offset: -2px;
}

.isp-faq-icon {
  font-size: 20px;
  font-weight: 500;
  color: #0058be;
  flex-shrink: 0;
}

.isp-faq-panel {
  padding: 0 20px 18px;
}

.isp-faq-panel p {
  margin: 0;
  font-size: 14.5px;
  line-height: 1.65;
  color: #475569;
}

/* CLOSING CTA */
.isp-closing {
  background: #0b1f3a;
  color: #ffffff;
  padding: 84px 0;
}

.isp-closing__inner {
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}

.isp-closing__title {
  margin: 0;
  max-width: 22ch;
  font-size: clamp(28px, 3.6vw, 44px);
  line-height: 1.15;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: #ffffff;
}

.isp-closing__copy {
  margin: 0;
  max-width: 54ch;
  font-size: 16px;
  line-height: 1.6;
  color: #cbd5e1;
}

.isp-closing__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px;
  margin-top: 8px;
}

/* FOOTER */
.isp-footer {
  background: #071529;
  color: #cbd5e1;
  padding: 56px 0 48px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.isp-footer__grid {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) repeat(2, minmax(0, 0.8fr));
  gap: 32px;
}

.isp-footer__logo-row {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-size: 17px;
  font-weight: 700;
  color: #ffffff;
  margin-bottom: 12px;
}

.isp-footer__logo {
  display: block;
  width: 28px;
  height: 28px;
  object-fit: contain;
}

.isp-footer__desc {
  margin: 0 0 16px;
  max-width: 44ch;
  font-size: 14px;
  line-height: 1.6;
  color: #cbd5e1;
}

.isp-footer__copy {
  margin: 0;
  font-size: 13px;
  color: #94a3b8;
}

.isp-footer__col-title {
  margin: 0 0 12px;
  font-size: 13.5px;
  font-weight: 700;
  color: #ffffff;
}

.isp-footer__contacts {
  margin: 0 0 16px;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.isp-footer__contacts a {
  display: inline-flex;
  align-items: center;
  min-height: 28px;
  font-size: 14px;
  font-weight: 500;
  color: #e2e8f0;
  text-decoration: none;
}

.isp-footer__contacts a:hover {
  color: #ffffff;
  text-decoration: underline;
}

.isp-footer__contacts a:focus-visible {
  outline: 2px solid #22d3ee;
  outline-offset: 2px;
}

.isp-footer__col ul {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.isp-footer__col a {
  display: inline-flex;
  align-items: center;
  min-height: 32px;
  font-size: 14px;
  color: #cbd5e1;
  text-decoration: none;
}

.isp-footer__col a:hover {
  color: #ffffff;
  text-decoration: underline;
}

.isp-footer__col a:focus-visible {
  outline: 2px solid #22d3ee;
  outline-offset: 2px;
}

/* RESPONSIVE REFLOW */
@media (max-width: 1024px) {
  .isp-hero__grid,
  .isp-problem-grid,
  .isp-head-split,
  .isp-faq-grid {
    grid-template-columns: 1fr;
  }

  .isp-hero__sim {
    transform: none;
  }

  .isp-faq__head {
    position: static;
  }
}

@media (max-width: 860px) {
  .isp-nav__links,
  .isp-nav__actions {
    display: none;
  }

  .isp-menu-btn {
    display: inline-flex;
  }

  .isp-nav-wrap {
    padding: 10px 14px 0;
  }

  .isp-nav {
    padding: 8px 10px 8px 16px;
  }
}

@media (max-width: 640px) {
  .isp-container {
    padding: 0 16px;
  }

  .isp-hero {
    padding: 36px 0 56px;
  }

  .isp-section {
    padding: 56px 0;
  }

  .isp-pain-list {
    grid-template-columns: 1fr;
  }

  .isp-resolve-card {
    padding: 24px 20px;
  }

  .isp-closing {
    padding: 60px 0;
  }

  .isp-footer__grid {
    grid-template-columns: 1fr;
    gap: 28px;
  }
}

@media (prefers-reduced-motion: reduce) {
  * {
    scroll-behavior: auto !important;
    animation: none !important;
    transition-duration: 0.01ms !important;
  }

  .isp-motion-ready [data-reveal] {
    opacity: 1;
    transform: none;
  }
}
</style>
