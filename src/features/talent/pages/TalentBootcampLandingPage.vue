<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { ArrowDown, ArrowRight, CheckCircle2, ChevronDown, Menu, X } from 'lucide-vue-next'

import { currentCanonicalUrl, usePageSeo } from '@/composables/usePageSeo'
import { platformHost } from '@/config/env'
import { useGoogleSignIn } from '@/features/auth/composables/useGoogleSignIn'
import { canUsePlatformConsole } from '@/features/platform-console/access'
import { useAuthStore } from '@/stores/auth.store'

import { useActiveTalentBatchQuery } from '../api/talent.queries'
import { CURRICULUM_WEEKS } from '../constants'
import { formatDateShortWib } from '../utils/format'

const emit = defineEmits<{
  (event: 'landing-header-mode', mode: 'section' | 'layout'): void
}>()
emit('landing-header-mode', 'section')

const auth = useAuthStore()
const router = useRouter()

const mobileMenuOpen = ref(false)
const activeRoleIndex = ref(0)
const openFaqIndex = ref<number | null>(0)

const heroGoogleButton = ref<HTMLElement | null>(null)

const NAV_ITEMS = [
  { label: 'Alur Program', href: '#alur-seleksi' },
  { label: 'Peran Tim', href: '#peran-tim' },
  { label: 'Bagan Kurikulum', href: '#kurikulum' },
  { label: 'Tanya Jawab', href: '#tanya-jawab' },
] as const

const RECRUITMENT_STEPS = [
  {
    num: '1',
    title: 'Daftar dengan Akun Google',
    detail: 'Masuk memakai akun Google dan lengkapi formulir pendaftaran.',
  },
  {
    num: '2',
    title: 'Kerjakan Tugas Seleksi',
    detail:
      'Setelah pendaftaran ditutup, Anda diundang mengerjakan tugas mandiri. Semua peserta melewati tahap ini.',
  },
  {
    num: '3',
    title: 'Pengumuman Peserta',
    detail:
      'Peserta terpilih mendapat kursi. Sebagian masuk daftar cadangan dan dihubungi bila ada kursi kosong.',
  },
  {
    num: '4',
    title: 'Kelas, Minggu 1-4',
    detail:
      'Pelajari modul dan kerjakan tugas mandiri. Evaluasi di minggu 4 menentukan siapa yang masuk tim proyek.',
  },
  {
    num: '5',
    title: 'Proyek Tim, Minggu 5-8',
    detail:
      'Bangun satu studi kasus bersama tim. Yang belum lolos evaluasi tetap mengikuti materi sebagai pendengar.',
  },
  {
    num: '6',
    title: 'Asesmen Akhir dan Kelulusan',
    detail: 'Peserta yang lulus asesmen mendapat kesempatan mengerjakan proyek internal pertama.',
  },
] as const

const TEAM_ROLES = [
  {
    id: 'solution-engineer',
    badge: 'SA & Builder',
    name: 'Solution Engineer (SA & Builder)',
    summary:
      'Merangkap System Analyst dan Builder: memetakan kebutuhan bisnis, merancang alur & data, lalu membangun fitur aplikasi hingga siap diuji.',
    deliverables: [
      'Menyusun spesifikasi fitur, alur sistem, dan struktur data PostgreSQL',
      'Membangun halaman aplikasi Vue/Nuxt dan layanan TypeScript lewat pull request',
      'Memperbaiki temuan QA serta mampu menjelaskan kode secara mandiri',
    ],
  },
  {
    id: 'qa',
    badge: 'Ramah Non-IT',
    name: 'QA (Quality Assurance)',
    summary:
      'Menjaga standar kualitas hasil proyek lewat skenario uji, pengujian menyeluruh, dan verifikasi kelayakan sebelum sistem dipakai.',
    deliverables: [
      'Menyusun skenario uji end-to-end sesuai kebutuhan pengguna nyata',
      'Mencatat bug dengan langkah reproduksi yang jelas dan memverifikasi perbaikannya',
      'Memberikan penilaian QA sebagai dasar kelayakan penggunaan hasil proyek',
    ],
  },
] as const

const LEVEL_CARDS = [
  {
    code: 'L1',
    name: 'Asisten',
    detail: 'Penugasan QA modul, penyusunan konten, atau fitur terarah dengan pendampingan harian.',
  },
  {
    code: 'L2',
    name: 'Pelaksana',
    detail: 'Mengerjakan satu fitur utuh sesuai spesifikasi dengan review kode & uji QA.',
  },
  {
    code: 'L3',
    name: 'Penanggung Jawab Modul',
    detail: 'Dicapai setelah L2 sukses menuntaskan minimal 2 proyek dengan kualitas teruji.',
  },
] as const

const TECH_STACK = [
  'TypeScript',
  'Nuxt / Vue',
  'PostgreSQL',
  'Git & PR',
  'Docker',
  'VPS Linux',
] as const

const HERO_TOPICS = [
  'Analisis & Desain Sistem',
  'TypeScript & Vue / Nuxt',
  'PostgreSQL & SQL',
  'Git & Pull Request',
  'Quality Assurance',
  'Deploy VPS & Docker',
] as const

const HERO_CALLOUTS = ['8 Minggu Intensif', 'Modul & Asesmen', 'Proyek Internal Pertama'] as const

const FAQS = [
  {
    q: 'Apakah peserta non-IT tanpa pengalaman coding boleh mendaftar?',
    a: 'Boleh. Seleksi menilai kemauan belajar dari modul yang disediakan serta kejujuran menjelaskan hasil praktik Anda, bukan gelar. Peran QA juga terbuka luas bagi peserta non-IT yang teliti.',
  },
  {
    q: 'Bagaimana tahapan dari belajar sampai mendapat proyek pertama?',
    a: 'Anda mendaftar, mengerjakan tugas seleksi, lalu peserta terpilih masuk kelas selama 4 minggu. Setelah evaluasi minggu 4, peserta yang lolos mengerjakan proyek tim sampai minggu 8 dan mengikuti asesmen akhir. Peserta yang lulus mendapat kesempatan mengerjakan proyek internal pertama.',
  },
  {
    q: 'Bagaimana kalau saya tidak lolos evaluasi atau belum lulus?',
    a: 'Bila tidak lolos evaluasi minggu 4, Anda tetap mengikuti materi dan forum sampai selesai sebagai pendengar, tanpa tugas proyek tim. Peserta yang selesai tetapi belum lulus menjadi alumni dan boleh mengulang di batch berikutnya.',
  },
  {
    q: 'Kapan proyek internal pertama dibayar?',
    a: 'Proyek dibayar apabila mendapatkan nilai QA baik dan hasilnya benar-benar dapat digunakan. Dengan begitu standar mutu terjaga, sementara peserta tetap memperoleh manfaat pengalaman praktik proyek nyata.',
  },
  {
    q: 'Apa perbedaan peran Solution Engineer (SA & Builder) dan QA?',
    a: 'Solution Engineer merangkap System Analyst dan Builder yang merancang kebutuhan sekaligus membangun fitur aplikasinya. QA bertugas menyusun skenario uji, melaporkan bug, dan memverifikasi bahwa hasilnya layak dipakai.',
  },
  {
    q: 'Apa syarat minimal untuk mengikuti Bootcamp Zero to Project?',
    a: 'Berusia 18 tahun ke atas, memiliki laptop atau PC dengan koneksi internet stabil, serta siap meluangkan waktu belajar rutin setiap minggu.',
  },
] as const

const isSuperAdmin = computed(() => canUsePlatformConsole(auth.user))
const activeRole = computed(() => TEAM_ROLES[activeRoleIndex.value] ?? TEAM_ROLES[0])

const activeBatchQuery = useActiveTalentBatchQuery()
const activeBatch = computed(() => activeBatchQuery.data.value ?? null)
const registrationState = computed(
  () => activeBatch.value?.registration_state ?? (activeBatch.value ? 'open' : 'closed'),
)
const isRegistrationClosed = computed(
  () =>
    !activeBatchQuery.isPending.value &&
    (!activeBatch.value || activeBatch.value.is_registration_open === false),
)
const closedHeadline = computed(() =>
  registrationState.value === 'upcoming' ? 'Pendaftaran Belum Dibuka' : 'Pendaftaran Telah Ditutup',
)
const closedDetail = computed(() => {
  if (registrationState.value === 'upcoming' && activeBatch.value?.registration_opens_at) {
    return `Periode pendaftaran untuk ${activeBatch.value.title} akan dibuka pada ${formatDateShortWib(activeBatch.value.registration_opens_at)} WIB. Silakan kembali saat jadwal pendaftaran dimulai.`
  }
  if (registrationState.value === 'expired' && activeBatch.value?.registration_closes_at) {
    return `Periode pendaftaran untuk ${activeBatch.value.title} telah berakhir pada ${formatDateShortWib(activeBatch.value.registration_closes_at)} WIB. Pendaftaran peserta baru sudah ditutup, nantikan informasi pembukaan batch berikutnya.`
  }
  return 'Periode pendaftaran saat ini telah ditutup. Bagi peserta yang sudah terdaftar sebelumnya, silakan masuk menggunakan akun Google Anda untuk memantau jadwal dan progres.'
})

const mainPlatformUrl = computed(() => {
  const protocol = typeof window !== 'undefined' ? window.location.protocol : 'https:'
  return `${protocol}//${platformHost}`
})

const portalDestination = computed(() =>
  isSuperAdmin.value ? '/platform/talent/applications' : '/app/talent/status',
)

const heroGoogle = useGoogleSignIn({
  buttonRef: heroGoogleButton,
  text: 'continue_with',
  intent: () => 'social',
  redirectPath: () => '/app/talent/status',
})

function toggleFaq(index: number) {
  openFaqIndex.value = openFaqIndex.value === index ? null : index
}

function goToPortal() {
  void router.push(portalDestination.value)
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && mobileMenuOpen.value) {
    mobileMenuOpen.value = false
  }
}

usePageSeo(() => ({
  title: 'Bootcamp Zero to Project: Freelance Solution Engineer | PT Zyad Technovation',
  description:
    'Dapatkan proyek pertama kamu di sini. Pelajari materi dari modul yang disediakan, ikuti tugas dan asesmen, lalu raih kesempatan proyek internal pertama bersama PT Zyad Technovation Indonesia.',
  canonical: currentCanonicalUrl('/'),
}))

onMounted(() => {
  document.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <div class="min-h-screen overflow-x-clip bg-white text-[#0F172A]">
    <!-- Clean White Navbar with /perusahaan Brand Header Lockup -->
    <header class="sticky top-0 z-40 border-b border-slate-100 bg-white/95 backdrop-blur-md">
      <div
        class="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-5 py-3.5 lg:px-8"
      >
        <a
          href="#top"
          class="inline-flex min-h-11 shrink-0 items-center gap-3 rounded-xl px-1 outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
        >
          <img
            src="/branding/zyad-logo-light.svg"
            alt="PT Zyad Technovation Indonesia"
            class="block h-7 w-7 object-contain"
            width="28"
            height="28"
          />
          <span class="flex flex-col leading-[1.15]">
            <strong class="text-[15px] font-bold tracking-[-0.02em] text-[#0F172A]">
              PT Zyad Technovation
            </strong>
            <small class="text-[11.5px] font-medium text-slate-500">
              IT Solution &amp; Engineering
            </small>
          </span>
        </a>

        <nav aria-label="Navigasi halaman bootcamp" class="hidden items-center gap-8 md:flex">
          <a
            v-for="item in NAV_ITEMS"
            :key="item.href"
            :href="item.href"
            class="inline-flex min-h-11 items-center text-sm font-semibold text-slate-700 outline-none hover:text-[#1D4ED8] focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            {{ item.label }}
          </a>
        </nav>

        <div class="hidden items-center gap-3 md:flex">
          <button
            v-if="auth.isAuthenticated"
            type="button"
            class="inline-flex min-h-11 items-center rounded-xl bg-[#2563EB] px-5 text-sm font-bold text-white shadow-sm outline-none hover:bg-[#1D4ED8] focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
            @click="goToPortal"
          >
            {{ isSuperAdmin ? 'Panel Admin' : 'Portal Talent' }}
          </button>
          <RouterLink
            v-else
            :to="{ name: 'login' }"
            class="inline-flex min-h-11 items-center rounded-xl bg-[#2563EB] px-5 text-sm font-bold text-white shadow-sm outline-none hover:bg-[#1D4ED8] focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
          >
            Sign In
          </RouterLink>
        </div>

        <button
          type="button"
          class="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-800 outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] md:hidden"
          :aria-expanded="mobileMenuOpen"
          aria-controls="talent-mobile-nav"
          @click="mobileMenuOpen = !mobileMenuOpen"
        >
          <X v-if="mobileMenuOpen" class="size-4" aria-hidden="true" />
          <Menu v-else class="size-4" aria-hidden="true" />
          <span>Menu</span>
        </button>
      </div>

      <div
        v-if="mobileMenuOpen"
        id="talent-mobile-nav"
        class="border-t border-slate-100 bg-white px-5 py-4 shadow-lg md:hidden"
      >
        <div class="flex flex-col gap-1">
          <a
            v-for="item in NAV_ITEMS"
            :key="item.href"
            :href="item.href"
            class="flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            @click="mobileMenuOpen = false"
          >
            {{ item.label }}
          </a>
          <button
            v-if="auth.isAuthenticated"
            type="button"
            class="mt-2 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#2563EB] px-4 text-sm font-bold text-white"
            @click="
              () => {
                mobileMenuOpen = false
                goToPortal()
              }
            "
          >
            {{ isSuperAdmin ? 'Panel Admin' : 'Portal Talent' }}
          </button>
          <RouterLink
            v-else
            :to="{ name: 'login' }"
            class="mt-2 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#2563EB] px-4 text-sm font-bold text-white"
            @click="mobileMenuOpen = false"
          >
            Sign In
          </RouterLink>
        </div>
      </div>
    </header>

    <main id="top">
      <!-- 1. WIDE BILLBOARD HERO (No Box Cards + Highlighted Topic Strip + Large Natural Talent Duo with Half-Body Blur Gradient) -->
      <section
        class="hero-academy-grid relative overflow-hidden bg-white pt-8 pb-8 sm:pt-12 sm:pb-10 lg:pt-14 lg:pb-0"
      >
        <div
          class="mx-auto grid max-w-[1340px] items-end gap-8 px-5 lg:grid-cols-12 lg:gap-4 lg:px-10"
        >
          <!-- Left: Wide Expansive Billboard Headline + Highlighted Pills + Borderless Inline CTA -->
          <div class="pb-4 lg:col-span-7 lg:pb-16">
            <p
              class="text-xs font-extrabold uppercase tracking-[0.14em] sm:text-sm"
              :class="isRegistrationClosed ? 'text-rose-700' : 'text-[#C2410C]'"
            >
              <template v-if="isRegistrationClosed">
                {{ closedHeadline }} · {{ activeBatch?.title || 'Bootcamp Zero to Project' }}
              </template>
              <template v-else> Batch 1 Segera Dibuka · Program Intensif Gratis </template>
            </p>

            <h1
              class="mt-3 font-black tracking-[-0.03em] text-[#0F172A]"
              style="font-size: clamp(2.15rem, 4.35vw, 3.65rem); line-height: 1.07"
            >
              Bootcamp Zero to Project:
              <span class="block text-[#1D4ED8]">Freelance Solution Engineer</span>
            </h1>

            <p class="mt-4 text-lg font-extrabold text-[#0F172A] sm:text-2xl">
              Dapatkan proyek pertama kamu di sini.
            </p>
            <p class="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              Pelajari materi dari modul yang telah disediakan, tuntaskan tugas praktik dan asesmen,
              lalu raih kesempatan mengerjakan proyek internal pertama bersama tim.
            </p>

            <!-- Academy-style Highlighted Topic Strip -->
            <ul
              aria-label="Materi utama bootcamp"
              class="mt-6 flex flex-wrap items-center gap-x-2.5 gap-y-2.5"
            >
              <li
                v-for="(topic, idx) in HERO_TOPICS"
                :key="topic"
                class="inline-flex items-center gap-2.5"
              >
                <span
                  v-if="idx > 0"
                  class="hidden size-1.5 rounded-full bg-[#0F172A] sm:inline-block"
                  aria-hidden="true"
                />
                <span
                  class="rounded-md bg-[#FDE68A] px-3 py-1 text-xs font-bold text-[#0F172A] sm:text-[13px]"
                >
                  {{ topic }}
                </span>
              </li>
            </ul>

            <!-- Borderless Clean Inline CTA Row (No Box Card) -->
            <div id="daftar-google" class="mt-8">
              <div v-if="auth.isAuthenticated" class="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  class="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#C2410C] px-6 text-sm font-bold text-white shadow-sm outline-none hover:bg-[#9A3412] focus-visible:ring-2 focus-visible:ring-[#C2410C] focus-visible:ring-offset-2"
                  @click="goToPortal"
                >
                  <span>{{
                    isSuperAdmin
                      ? 'Buka Panel Pendaftar (Super Admin)'
                      : 'Lanjut ke Formulir Onboarding'
                  }}</span>
                  <ArrowRight class="size-4" aria-hidden="true" />
                </button>
                <span class="text-xs font-medium text-slate-600">
                  Masuk sebagai <strong class="text-slate-900">{{ auth.user?.email }}</strong>
                </span>
              </div>

              <div v-else class="space-y-3">
                <!-- Always keep Google button mounted (v-show, not v-if) so GIS attaches in onMounted -->
                <div v-show="!isRegistrationClosed" class="space-y-3">
                  <div class="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
                    <div
                      v-if="heroGoogle.googleEnabled"
                      ref="heroGoogleButton"
                      class="flex min-h-11 w-full items-center justify-start overflow-hidden sm:w-[270px]"
                      :class="{
                        'pointer-events-none opacity-60': heroGoogle.isGoogleSubmitting.value,
                      }"
                    />
                    <RouterLink
                      v-else
                      :to="{ name: 'login', query: { redirect: '/app/talent/status' } }"
                      class="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-6 text-sm font-bold text-white shadow-sm hover:bg-[#1D4ED8]"
                    >
                      Daftar dengan Google
                    </RouterLink>

                    <a
                      href="#alur-seleksi"
                      class="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#C2410C] px-6 text-sm font-bold text-white shadow-sm outline-none hover:bg-[#9A3412] focus-visible:ring-2 focus-visible:ring-[#C2410C] focus-visible:ring-offset-2"
                    >
                      <span>Pelajari Alur Program</span>
                      <ArrowRight class="size-4" aria-hidden="true" />
                    </a>
                  </div>

                  <p
                    v-if="heroGoogle.googleError.value"
                    role="alert"
                    class="text-xs font-semibold text-red-700"
                  >
                    {{ heroGoogle.googleError.value }}
                  </p>

                  <p class="text-xs text-slate-500">
                    Masuk dengan akun Google untuk langsung mengisi formulir onboarding peserta.
                    Khusus usia 18+.
                    <span v-if="activeBatch?.registration_closes_at">
                      Pendaftaran ditutup
                      <strong class="text-slate-700">{{
                        formatDateShortWib(activeBatch.registration_closes_at)
                      }}</strong>
                      WIB.
                    </span>
                  </p>
                </div>

                <!-- Automatic Registration Closed / Upcoming Notice -->
                <div
                  v-if="isRegistrationClosed"
                  data-testid="landing-registration-closed"
                  role="status"
                  class="max-w-2xl rounded-2xl border p-5 shadow-xs"
                  :class="
                    registrationState === 'upcoming'
                      ? 'border-sky-200 bg-sky-50 text-sky-950'
                      : 'border-rose-200 bg-rose-50 text-rose-950'
                  "
                >
                  <div class="flex flex-wrap items-center gap-2">
                    <span
                      class="rounded-full px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-white"
                      :class="registrationState === 'upcoming' ? 'bg-[#0369A1]' : 'bg-rose-600'"
                    >
                      {{
                        registrationState === 'upcoming' ? 'Segera Dibuka' : 'Pendaftaran Ditutup'
                      }}
                    </span>
                    <h2 class="text-base font-extrabold">{{ closedHeadline }}</h2>
                  </div>
                  <p class="mt-2 text-sm leading-relaxed opacity-90">
                    {{ closedDetail }}
                  </p>
                  <div class="mt-4 flex flex-wrap items-center gap-3">
                    <RouterLink
                      :to="{ name: 'login', query: { redirect: '/app/talent/status' } }"
                      class="inline-flex min-h-11 items-center justify-center rounded-xl bg-slate-900 px-5 text-sm font-bold text-white hover:bg-slate-800"
                    >
                      Sudah Terdaftar? Sign In
                    </RouterLink>
                    <a
                      href="#alur-seleksi"
                      class="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 text-sm font-bold text-slate-800 hover:bg-slate-50"
                    >
                      <span>Pelajari Alur Program</span>
                      <ArrowRight class="size-4" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Right: Large Natural Realistic Indonesian Talent Duo with Half-Body Blur Gradient Fade -->
          <div class="relative lg:col-span-5">
            <div class="mb-2 flex flex-wrap justify-center gap-2 lg:mb-0 lg:justify-end">
              <span
                v-for="tag in HERO_CALLOUTS"
                :key="tag"
                class="rounded-full border-2 border-[#F59E0B] bg-white/95 px-3.5 py-1 text-xs font-bold text-[#0F172A]"
              >
                {{ tag }}
              </span>
            </div>

            <div class="relative mx-auto w-full max-w-[680px] overflow-hidden lg:w-[114%] lg:-ml-6">
              <img
                src="/talent/hero-talent-duo.webp"
                alt="Talent muda Indonesia peserta Bootcamp Zero to Project Freelance Solution Engineer"
                width="1400"
                height="1050"
                class="block w-full object-cover object-top"
              />
              <!-- Half-body soft blur dissolve layer -->
              <img
                src="/talent/hero-talent-duo.webp"
                alt=""
                aria-hidden="true"
                class="hero-half-blur pointer-events-none absolute inset-0 block h-full w-full object-cover object-top"
              />
              <!-- Silky white gradient melt on bottom half and outer edges -->
              <div
                class="hero-bottom-fade pointer-events-none absolute inset-0"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>
      </section>

      <!-- 2. RECRUITMENT & LEARNING FLOW (Pure White + Seamless Recruitment Vector) -->
      <section id="alur-seleksi" class="border-t border-slate-100 bg-white py-16 sm:py-24">
        <div class="mx-auto grid max-w-[1200px] items-center gap-12 px-5 lg:grid-cols-12 lg:px-8">
          <div class="lg:col-span-6">
            <img
              src="/talent/recruitment-flow.webp"
              alt="Ilustrasi proses seleksi dan pembelajaran berbasis bukti kerja"
              loading="lazy"
              width="1200"
              height="900"
              class="mx-auto w-full max-w-[540px] object-contain"
            />
          </div>

          <div class="lg:col-span-6">
            <p class="text-sm font-bold text-[#C2410C]">Alur Pembelajaran &amp; Seleksi</p>
            <h2
              class="mt-2 font-extrabold tracking-tight text-[#0F172A]"
              style="font-size: clamp(1.8rem, 3.4vw, 2.55rem); line-height: 1.15"
            >
              Proses Rekrutmen &amp; Seleksi Berbasis Bukti Kerja
            </h2>
            <p class="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
              Semua peserta mulai dari tugas seleksi. Yang terpilih belajar di kelas, mengerjakan
              proyek tim, lalu mengikuti asesmen akhir.
            </p>

            <ol class="mt-7 space-y-4">
              <li v-for="step in RECRUITMENT_STEPS" :key="step.num" class="flex items-start gap-4">
                <span
                  class="grid size-8 shrink-0 place-items-center rounded-full bg-[#EFF6FF] text-sm font-extrabold tabular-nums text-[#1D4ED8]"
                >
                  {{ step.num }}
                </span>
                <div>
                  <h3 class="text-base font-bold text-slate-900">{{ step.title }}</h3>
                  <p class="mt-0.5 text-sm leading-relaxed text-slate-600">{{ step.detail }}</p>
                </div>
              </li>
            </ol>

            <!-- Clear transparent quality-based payment rule -->
            <div class="mt-6 rounded-2xl border border-teal-200 bg-[#F0FDFA] p-4">
              <p class="text-xs font-extrabold uppercase tracking-wider text-[#0F766E]">
                Standar Kualitas &amp; Pembayaran Proyek
              </p>
              <p class="mt-1.5 text-sm leading-relaxed text-slate-700">
                Proyek yang dibayar adalah proyek yang
                <strong>mendapatkan nilai QA baik dan benar-benar dapat digunakan</strong>. Setiap
                peserta tetap memperoleh manfaat pengalaman praktik langsung, sementara kompensasi
                diberikan untuk hasil proyek yang memenuhi standar mutu pakai.
              </p>
            </div>

            <div class="mt-7">
              <span
                v-if="isRegistrationClosed && !auth.isAuthenticated"
                class="inline-flex min-h-12 items-center gap-2 rounded-full border border-rose-200 bg-rose-50 px-7 text-sm font-bold text-rose-800"
              >
                {{ closedHeadline }}
              </span>
              <a
                v-else
                href="#daftar-google"
                class="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#0F766E] px-7 text-sm font-bold text-white shadow-sm outline-none hover:bg-[#115E59] focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2"
              >
                <span>Daftar dengan Google</span>
                <ArrowRight class="size-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </section>

      <!-- 3. ONLY TWO ROLES: Solution Engineer (SA & Builder) & QA -->
      <section id="peran-tim" class="bg-[#F8FAFC] py-16 sm:py-24">
        <div class="mx-auto max-w-[1200px] px-5 lg:px-8">
          <div class="grid items-center gap-12 lg:grid-cols-12">
            <div class="lg:col-span-6">
              <p class="text-sm font-bold text-[#0F766E]">Dua Peran Utama di Tim</p>
              <h2
                class="mt-2 font-extrabold tracking-tight text-[#0F172A]"
                style="font-size: clamp(1.75rem, 3.2vw, 2.45rem); line-height: 1.15"
              >
                Pilih Fokus Peranmu: Solution Engineer atau QA
              </h2>
              <p class="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
                Struktur tim dibuat ringkas dan realistis seperti proyek freelance sungguhan:
                Solution Engineer merancang sekaligus membangun, QA menguji dan memastikan hasil
                layak digunakan.
              </p>

              <!-- 2 Role Tabs -->
              <div class="mt-6 flex flex-wrap gap-2.5" role="tablist" aria-label="Pilih peran tim">
                <button
                  v-for="(role, idx) in TEAM_ROLES"
                  :key="role.id"
                  type="button"
                  role="tab"
                  :aria-selected="activeRoleIndex === idx"
                  class="min-h-11 rounded-full px-5 text-sm font-bold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                  :class="
                    activeRoleIndex === idx
                      ? 'bg-[#2563EB] text-white shadow-sm'
                      : 'border border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  "
                  @click="activeRoleIndex = idx"
                >
                  {{ role.name }}
                </button>
              </div>

              <article class="mt-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div class="flex flex-wrap items-center gap-2.5">
                  <h3 class="text-lg font-extrabold text-slate-900">{{ activeRole.name }}</h3>
                  <span
                    class="rounded-full bg-[#FFF7ED] px-3 py-0.5 text-xs font-bold text-[#C2410C]"
                  >
                    {{ activeRole.badge }}
                  </span>
                </div>
                <p class="mt-2 text-sm leading-relaxed text-slate-600">{{ activeRole.summary }}</p>
                <ul class="mt-4 space-y-2.5">
                  <li
                    v-for="item in activeRole.deliverables"
                    :key="item"
                    class="flex items-start gap-2.5 text-sm text-slate-700"
                  >
                    <CheckCircle2
                      class="mt-0.5 size-4 shrink-0 text-[#0F766E]"
                      aria-hidden="true"
                    />
                    <span>{{ item }}</span>
                  </li>
                </ul>
              </article>

              <div class="mt-5 flex flex-wrap items-center gap-2">
                <span class="text-xs font-bold text-slate-600">Teknologi utama:</span>
                <span
                  v-for="tech in TECH_STACK"
                  :key="tech"
                  class="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700"
                >
                  {{ tech }}
                </span>
              </div>
            </div>

            <div class="lg:col-span-6">
              <div class="rounded-3xl border border-slate-100 bg-white p-4 shadow-sm sm:p-6">
                <img
                  src="/talent/career-projects.webp"
                  alt="Ilustrasi kolaborasi tim Solution Engineer dan QA membangun serta menguji proyek nyata"
                  loading="lazy"
                  width="1200"
                  height="900"
                  class="w-full object-contain"
                />
              </div>

              <div class="mt-4 grid gap-3 sm:grid-cols-3">
                <div
                  v-for="lvl in LEVEL_CARDS"
                  :key="lvl.code"
                  class="rounded-2xl border border-slate-200 bg-white p-4"
                >
                  <span
                    class="inline-block rounded-lg bg-[#EFF6FF] px-2.5 py-0.5 text-xs font-extrabold text-[#1D4ED8]"
                  >
                    {{ lvl.code }} · {{ lvl.name }}
                  </span>
                  <p class="mt-2 text-xs leading-relaxed text-slate-600">{{ lvl.detail }}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 4. VISUAL BAGAN KURIKULUM 8 MINGGU (Connected Flowchart Diagram) -->
      <section id="kurikulum" class="bg-white py-16 sm:py-24">
        <div class="mx-auto max-w-[1200px] px-5 lg:px-8">
          <div class="max-w-2xl">
            <p class="text-sm font-bold text-[#1D4ED8]">Bagan Kurikulum 8 Minggu</p>
            <h2
              class="mt-2 font-extrabold tracking-tight text-[#0F172A]"
              style="font-size: clamp(1.75rem, 3.2vw, 2.4rem); line-height: 1.15"
            >
              Peta Alur Belajar dari Modul hingga Proyek Internal Pertama
            </h2>
            <p class="mt-2 text-sm text-slate-600 sm:text-base">
              Setiap minggu menghasilkan bukti kerja terukur dan terhubung ke gerbang evaluasi
              berikutnya.
            </p>
          </div>

          <!-- Flowchart Phase 1: Minggu 1 -> 2 -> 3 -> 4 -->
          <div class="mt-10 rounded-3xl border border-blue-100 bg-[#F8FAFC] p-5 sm:p-7">
            <div class="mb-5 flex flex-wrap items-center justify-between gap-2">
              <span
                class="inline-flex items-center gap-2 rounded-full bg-[#1D4ED8] px-3.5 py-1 text-xs font-bold text-white"
              >
                Kelas: Modul &amp; Fondasi Individu (Minggu 1-4)
              </span>
              <span class="text-xs font-semibold text-slate-600">
                Pelajari modul → selesaikan latihan &amp; tugas mandiri
              </span>
            </div>

            <div class="grid gap-4 lg:grid-cols-4">
              <div
                v-for="(row, idx) in CURRICULUM_WEEKS.foundation"
                :key="row.week"
                class="relative flex flex-col"
              >
                <article
                  class="flex h-full flex-col justify-between rounded-2xl border border-blue-200/80 bg-white p-4 shadow-sm"
                >
                  <div>
                    <div class="flex items-center justify-between gap-2">
                      <span
                        class="rounded-lg bg-[#EFF6FF] px-2.5 py-1 text-xs font-extrabold text-[#1D4ED8]"
                      >
                        {{ row.week }}
                      </span>
                      <span class="text-xs font-bold tabular-nums text-slate-400"
                        >0{{ idx + 1 }}</span
                      >
                    </div>
                    <h3 class="mt-3 text-sm font-extrabold text-slate-900">{{ row.theme }}</h3>
                    <p class="mt-1.5 text-xs leading-relaxed text-slate-600">{{ row.topics }}</p>
                  </div>
                  <div class="mt-3.5 border-t border-slate-100 pt-2.5">
                    <p class="text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
                      Output
                    </p>
                    <p class="mt-0.5 text-xs font-semibold text-slate-800">{{ row.proof }}</p>
                  </div>
                </article>

                <!-- Horizontal arrow connector on desktop, vertical arrow on mobile -->
                <div
                  v-if="idx < CURRICULUM_WEEKS.foundation.length - 1"
                  class="flex items-center justify-center py-1 text-[#2563EB] lg:pointer-events-none lg:absolute lg:top-1/2 lg:-right-3.5 lg:z-10 lg:-translate-y-1/2 lg:rounded-full lg:bg-white lg:p-1 lg:shadow-sm lg:ring-1 lg:ring-blue-200"
                  aria-hidden="true"
                >
                  <ArrowRight class="hidden size-3.5 lg:block" />
                  <ArrowDown class="size-4 lg:hidden" />
                </div>
              </div>
            </div>
          </div>

          <!-- Connector & Gerbang Minggu 4 Decision Node -->
          <div class="flex flex-col items-center py-3">
            <div class="h-5 w-0.5 bg-slate-300" aria-hidden="true" />
            <div
              class="flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-[#EA580C] bg-[#FFF7ED] px-5 py-3 text-center shadow-sm"
            >
              <span
                class="rounded-full bg-[#C2410C] px-2.5 py-0.5 text-xs font-extrabold text-white"
              >
                Gerbang Minggu 4
              </span>
              <span class="text-sm font-bold text-slate-900">
                Presentasi 10 menit jelaskan aplikasi sendiri tanpa AI → Lolos lanjut ke Proyek Tim
              </span>
            </div>
            <ArrowDown class="mt-1.5 size-5 text-[#0F766E]" aria-hidden="true" />
          </div>

          <!-- Flowchart Phase 2: Minggu 5 -> 6 -> 7 -> 8 -->
          <div class="rounded-3xl border border-teal-200/80 bg-[#F0FDFA]/50 p-5 sm:p-7">
            <div class="mb-5 flex flex-wrap items-center justify-between gap-2">
              <span
                class="inline-flex items-center gap-2 rounded-full bg-[#0F766E] px-3.5 py-1 text-xs font-bold text-white"
              >
                Proyek Tim &amp; Verifikasi QA (Minggu 5-8)
              </span>
              <span class="text-xs font-semibold text-slate-700">
                Solution Engineer (SA &amp; Builder) + QA berkolaborasi di satu studi kasus nyata
              </span>
            </div>

            <div class="grid gap-4 lg:grid-cols-4">
              <div
                v-for="(row, idx) in CURRICULUM_WEEKS.project"
                :key="row.week"
                class="relative flex flex-col"
              >
                <article
                  class="flex h-full flex-col justify-between rounded-2xl border border-teal-200 bg-white p-4 shadow-sm"
                >
                  <div>
                    <div class="flex items-center justify-between gap-2">
                      <span
                        class="rounded-lg bg-[#F0FDFA] px-2.5 py-1 text-xs font-extrabold text-[#0F766E]"
                      >
                        {{ row.week }}
                      </span>
                      <span class="text-xs font-bold tabular-nums text-slate-400"
                        >0{{ idx + 5 }}</span
                      >
                    </div>
                    <h3 class="mt-3 text-sm font-extrabold text-slate-900">{{ row.theme }}</h3>
                    <p class="mt-1.5 text-xs leading-relaxed text-slate-600">{{ row.topics }}</p>
                  </div>
                  <div class="mt-3.5 border-t border-slate-100 pt-2.5">
                    <p class="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                      Output
                    </p>
                    <p class="mt-0.5 text-xs font-semibold text-slate-800">{{ row.proof }}</p>
                  </div>
                </article>

                <div
                  v-if="idx < CURRICULUM_WEEKS.project.length - 1"
                  class="flex items-center justify-center py-1 text-[#0F766E] lg:pointer-events-none lg:absolute lg:top-1/2 lg:-right-3.5 lg:z-10 lg:-translate-y-1/2 lg:rounded-full lg:bg-white lg:p-1 lg:shadow-sm lg:ring-1 lg:ring-teal-200"
                  aria-hidden="true"
                >
                  <ArrowRight class="hidden size-3.5 lg:block" />
                  <ArrowDown class="size-4 lg:hidden" />
                </div>
              </div>
            </div>
          </div>

          <!-- Connector & Final Outcome Node -->
          <div class="flex flex-col items-center pt-3">
            <ArrowDown class="mb-1.5 size-5 text-[#1D4ED8]" aria-hidden="true" />
            <div
              class="w-full max-w-3xl rounded-2xl border-2 border-[#1D4ED8] bg-[#EFF6FF] px-6 py-4 text-center"
            >
              <p class="text-xs font-extrabold uppercase tracking-wider text-[#1D4ED8]">
                Asesmen Akhir &amp; Proyek Internal Pertama
              </p>
              <p class="mt-1 text-sm font-bold text-slate-900">
                Lolos asesmen → kesempatan proyek internal pertama. Proyek dibayar bila mendapat
                nilai QA baik dan benar-benar dapat digunakan.
              </p>
            </div>
          </div>
        </div>
      </section>

      <!-- 5. CLEAN FAQ + BRIGHT ROYAL BLUE CLOSING BANNER -->
      <section id="tanya-jawab" class="border-t border-slate-100 bg-[#F8FAFC] py-16 sm:py-24">
        <div class="mx-auto max-w-3xl px-5 lg:px-8">
          <p class="text-sm font-bold text-[#C2410C]">Tanya Jawab</p>
          <h2
            class="mt-2 font-extrabold tracking-tight text-[#0F172A]"
            style="font-size: clamp(1.65rem, 3vw, 2.25rem); line-height: 1.2"
          >
            Pertanyaan yang paling sering diajukan
          </h2>

          <div
            class="mt-7 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white px-6"
          >
            <div v-for="(item, idx) in FAQS" :key="item.q">
              <button
                type="button"
                class="flex min-h-14 w-full items-center justify-between gap-4 py-4 text-left text-base font-bold text-slate-900 outline-none hover:text-[#1D4ED8] focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                :aria-expanded="openFaqIndex === idx"
                @click="toggleFaq(idx)"
              >
                <span>{{ item.q }}</span>
                <ChevronDown
                  class="size-5 shrink-0 text-slate-500 transition-transform"
                  :class="openFaqIndex === idx ? 'rotate-180' : ''"
                  aria-hidden="true"
                />
              </button>
              <div v-if="openFaqIndex === idx" class="pb-5 text-sm leading-relaxed text-slate-600">
                {{ item.a }}
              </div>
            </div>
          </div>

          <div class="mt-12 rounded-3xl bg-[#1D4ED8] p-7 text-white shadow-lg sm:p-10">
            <div class="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
              <div>
                <p class="text-xs font-bold uppercase tracking-wider text-blue-100">
                  {{ activeBatch?.title || 'Bootcamp Zero to Project · Batch 1' }}
                </p>
                <h2 class="mt-2 text-2xl font-extrabold tracking-tight text-white">
                  {{
                    isRegistrationClosed && !auth.isAuthenticated
                      ? closedHeadline
                      : 'Dapatkan proyek pertama kamu di sini'
                  }}
                </h2>
                <p class="mt-1.5 text-sm text-blue-100">
                  {{
                    isRegistrationClosed && !auth.isAuthenticated
                      ? 'Peserta yang sudah terdaftar tetap dapat masuk ke Portal Talent untuk memantau jadwal dan progres.'
                      : 'Masuk pakai akun Google dan lengkapi formulir onboarding peserta sekarang.'
                  }}
                </p>
              </div>
              <button
                v-if="auth.isAuthenticated"
                type="button"
                class="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-6 text-sm font-extrabold text-[#1D4ED8] shadow-sm outline-none hover:bg-blue-50 focus-visible:ring-2 focus-visible:ring-white"
                @click="goToPortal"
              >
                <span>{{ isSuperAdmin ? 'Panel Admin' : 'Buka Onboarding' }}</span>
                <ArrowRight class="size-4" aria-hidden="true" />
              </button>
              <RouterLink
                v-else-if="isRegistrationClosed"
                :to="{ name: 'login', query: { redirect: '/app/talent/status' } }"
                class="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-6 text-sm font-extrabold text-[#1D4ED8] shadow-sm outline-none hover:bg-blue-50 focus-visible:ring-2 focus-visible:ring-white"
              >
                <span>Sign In Peserta Terdaftar</span>
                <ArrowRight class="size-4" aria-hidden="true" />
              </RouterLink>
              <a
                v-else
                href="#daftar-google"
                class="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-6 text-sm font-extrabold text-[#1D4ED8] shadow-sm outline-none hover:bg-blue-50 focus-visible:ring-2 focus-visible:ring-white"
              >
                <span>Daftar dengan Google</span>
                <ArrowRight class="size-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </section>
    </main>

    <!-- Minimal Clean White Footer -->
    <footer class="border-t border-slate-200 bg-white py-9 text-slate-600">
      <div
        class="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-5 px-5 sm:flex-row sm:items-center lg:px-8"
      >
        <div>
          <p class="text-sm font-extrabold text-[#0F172A]">PT Zyad Technovation Indonesia</p>
          <p class="mt-0.5 text-xs text-slate-500">
            Bootcamp Zero to Project: Freelance Solution Engineer
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-medium">
          <a :href="mainPlatformUrl" class="inline-flex min-h-11 items-center hover:text-[#1D4ED8]">
            Zyad Cloud
          </a>
          <RouterLink
            :to="{ name: 'legal-privacy' }"
            class="inline-flex min-h-11 items-center hover:text-[#1D4ED8]"
          >
            Kebijakan Privasi
          </RouterLink>
          <RouterLink
            :to="{ name: 'legal-terms' }"
            class="inline-flex min-h-11 items-center hover:text-[#1D4ED8]"
          >
            Syarat &amp; Ketentuan
          </RouterLink>
        </div>
      </div>
    </footer>
  </div>
</template>

<style scoped>
/* Subtle academy notebook grid directly echoing the Gramedia Academy bootcamp billboard reference */
.hero-academy-grid {
  background-image:
    linear-gradient(to right, rgba(15, 23, 42, 0.045) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(15, 23, 42, 0.045) 1px, transparent 1px);
  background-size: 28px 28px;
}

.hero-half-blur {
  filter: blur(8px);
  -webkit-mask-image: linear-gradient(
    to bottom,
    transparent 46%,
    rgba(0, 0, 0, 0.85) 82%,
    black 100%
  );
  mask-image: linear-gradient(to bottom, transparent 46%, rgba(0, 0, 0, 0.85) 82%, black 100%);
}

.hero-bottom-fade {
  background:
    linear-gradient(
      to top,
      #ffffff 0%,
      rgba(255, 255, 255, 0.94) 16%,
      rgba(255, 255, 255, 0.55) 36%,
      rgba(255, 255, 255, 0) 58%
    ),
    linear-gradient(
      to right,
      rgba(255, 255, 255, 0.85) 0%,
      rgba(255, 255, 255, 0) 14%,
      rgba(255, 255, 255, 0) 88%,
      rgba(255, 255, 255, 0.85) 100%
    );
}
</style>
