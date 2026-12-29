<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  CalendarClock,
  CalendarRange,
  CheckSquare,
  ClipboardList,
  CreditCard,
  Download,
  FolderKanban,
  HelpCircle,
  History,
  LifeBuoy,
  List,
  Lock,
  MessageSquare,
  Pin,
  Sparkles,
  Video,
  Wrench,
} from 'lucide-vue-next'

import { talentApi } from '../api/talent.api'
import { useMyBatchContentQuery } from '../api/talent.queries'
import BatchScheduleGantt from '../components/BatchScheduleGantt.vue'
import MaterialThumbnail from '../components/MaterialThumbnail.vue'
import { useTalentBatchContext } from '../composables/useTalentBatchContext'
import type { BatchMaterial, BatchRoleScope, BatchTaskKind } from '../types'
import {
  formatDateShort,
  formatDateShortWib,
  scheduleDisplayLabel,
  schedulePhaseMeta,
} from '../utils/format'

interface ModuleSpec {
  title: string
  subtitle: string
  category: 'program' | 'career' | 'profile' | 'support'
  icon: unknown
  highlights: string[]
}

const MODULE_MAP: Record<string, ModuleSpec> = {
  'talent-curriculum': {
    title: 'Kurikulum & Materi',
    subtitle: 'Modul pembelajaran mandiri (PDF & tautan video) untuk batch yang sedang dipilih.',
    category: 'program',
    icon: BookOpen,
    highlights: [
      'Minggu 1-2: Pemetaan proses bisnis, alur data, dan peran Solution Engineer (SA & Builder) serta QA.',
      'Minggu 3-4: Pembangunan fitur bertahap, dokumentasi spesifikasi, dan skenario uji QA.',
      'Minggu 5-8: Simulasi sprint proyek internal pertama dengan standar kelayakan QA.',
    ],
  },
  'talent-schedule': {
    title: 'Jadwal & Sesi Live',
    subtitle: 'Agenda sesi mentoring, review progres mingguan, dan jadwal asesmen praktik.',
    category: 'program',
    icon: CalendarClock,
    highlights: [
      'Sesi tatap muka daring terjadwal 2 kali per minggu bersama mentor.',
      'Klinik tanya-jawab teknis dan review arsitektur bersama Solution Engineer senior.',
      'Jadwal demo hasil kerja dan evaluasi kualitas QA di akhir fase.',
    ],
  },
  'talent-tasks': {
    title: 'Tugas & Proyek',
    subtitle: 'Pengumpulan tugas modul, kuesioner asesmen, dan requirement proyek internal.',
    category: 'program',
    icon: ClipboardList,
    highlights: [
      'Tugas disusun bertahap mengikuti modul materi yang telah disediakan.',
      'Peserta yang lolos asesmen berkesempatan mengerjakan proyek internal pertama.',
      'Kompensasi proyek berlaku untuk hasil kerja yang mendapat nilai QA baik dan layak digunakan.',
    ],
  },
  'talent-attendance': {
    title: 'Presensi',
    subtitle: 'Rekap kehadiran sesi live dan progres penyelesaian modul mingguan.',
    category: 'program',
    icon: CheckSquare,
    highlights: [
      'Kehadiran sesi live tercatat otomatis per periode batch.',
      'Riwayat presensi pada batch yang sudah ditutup tetap tersimpan sebagai arsip read-only.',
    ],
  },
  'talent-forum': {
    title: 'Forum & Pengumuman',
    subtitle: 'Pengumuman resmi batch, jadwal terbaru, dan koordinasi tim proyek.',
    category: 'program',
    icon: MessageSquare,
    highlights: [
      'Pengumuman jadwal asesmen dan pembagian kelompok proyek tim.',
      'Diskusi kendala modul dan klarifikasi kebutuhan bersama mentor.',
    ],
  },
  'talent-portfolio': {
    title: 'Portofolio Talent',
    subtitle: 'Kumpulan studi kasus dan artefak proyek yang telah lulus evaluasi QA.',
    category: 'career',
    icon: FolderKanban,
    highlights: [
      'Menampilkan bukti kerja nyata yang siap ditunjukkan saat penugasan proyek.',
      'Ringkasan profil kompetensi terpisah dari rate privat dan kontak pribadi Anda.',
    ],
  },
  'talent-projects': {
    title: 'Proyek Tersedia',
    subtitle: 'Daftar kesempatan proyek internal dan proyek klien untuk lulusan Talent Pool.',
    category: 'career',
    icon: Briefcase,
    highlights: [
      'Terbuka bagi peserta yang lolos asesmen bootcamp dan masuk Talent Pool.',
      'Setiap proyek mencantumkan lingkup kerja, tenggat, dan kriteria kelayakan QA.',
    ],
  },
  'talent-contracts': {
    title: 'Riwayat Proyek & Kontrak',
    subtitle: 'Catatan penugasan freelance, hasil penilaian QA, dan status penyelesaian kontrak.',
    category: 'career',
    icon: History,
    highlights: [
      'Seluruh proyek yang pernah dikerjakan tercatat rapi beserta status verifikasi QA.',
    ],
  },
  'talent-certificates': {
    title: 'Sertifikat Kelulusan',
    subtitle: 'Sertifikat resmi penyelesaian Bootcamp Zero to Project dari PT Zyad Technovation.',
    category: 'career',
    icon: Award,
    highlights: ['Diterbitkan setelah seluruh modul, asesmen, dan proyek tim dinyatakan lulus.'],
  },
  'talent-skills': {
    title: 'Keahlian & Tools',
    subtitle: 'Profil kompetensi global untuk peran Solution Engineer (SA & Builder) dan QA.',
    category: 'profile',
    icon: Wrench,
    highlights: [
      'Data keahlian bersifat global dan ikut dipakai ulang saat mendaftar periode batch baru.',
      'Pembaruan daftar stack & tools teknis dapat dilakukan kapan saja.',
    ],
  },
  'talent-payout': {
    title: 'Rekening & Pembayaran',
    subtitle: 'Pengaturan rekening penerima kompensasi proyek freelance (Profil Global).',
    category: 'profile',
    icon: CreditCard,
    highlights: [
      'Digunakan saat Anda menerima pencairan proyek yang telah dinyatakan lulus QA.',
      'Data rekening tersimpan aman dan bersifat privat khusus admin keuangan.',
    ],
  },
  'talent-help': {
    title: 'Pusat Bantuan / FAQ',
    subtitle: 'Panduan lengkap pendaftaran multi-batch, penilaian QA, dan tata cara bootcamp.',
    category: 'support',
    icon: HelpCircle,
    highlights: [
      'Jika belum lolos pada satu batch, riwayat tetap tersimpan dan Anda bisa daftar batch baru tanpa registrasi ulang.',
      'Proyek dibayar jika mendapatkan penilaian QA baik dan hasilnya dapat digunakan.',
    ],
  },
  'talent-support': {
    title: 'Hubungi Support / Mentor',
    subtitle: 'Saluran bantuan teknis portal dan koordinasi tim mentor Bootcamp Zero to Project.',
    category: 'support',
    icon: LifeBuoy,
    highlights: [
      'Tim mentor merespons kendala akses modul, jadwal sesi, maupun pertanyaan seleksi.',
    ],
  },
}

const route = useRoute()
const router = useRouter()
const { selectedEntry, masterProfile, openReenroll, selectBatch } = useTalentBatchContext()
const batchContentQuery = useMyBatchContentQuery(() => selectedEntry.value?.batch.id ?? '')

const liveMaterials = computed(() => batchContentQuery.data.value?.materials ?? [])
const liveTasks = computed(() => batchContentQuery.data.value?.tasks ?? [])
const liveAnnouncements = computed(() => batchContentQuery.data.value?.announcements ?? [])
const liveSchedules = computed(() => batchContentQuery.data.value?.schedules ?? [])
const talentScheduleView = ref<'gantt' | 'list'>('gantt')
const downloadingPdfId = ref<string | null>(null)

const routeKey = computed(() => String(route.name || ''))

const spec = computed<ModuleSpec>(() => {
  return (
    MODULE_MAP[routeKey.value] ?? {
      title: String(route.meta.title || 'Portal Talent'),
      subtitle: 'Ruang kerja Bootcamp Zero to Project.',
      category: 'program',
      icon: BookOpen,
      highlights: [],
    }
  )
})

const isLocked = computed(
  () => spec.value.category === 'program' && Boolean(selectedEntry.value?.isProgramLocked),
)
const isReadOnlyHistory = computed(
  () => spec.value.category === 'program' && Boolean(selectedEntry.value?.isHistory),
)

function roleScopeText(scope: BatchRoleScope): string {
  if (scope === 'solution_engineer') return 'Solution Engineer (SA & Builder)'
  if (scope === 'qa') return 'QA (Quality Assurance)'
  return 'Semua Peran'
}

function taskKindLabel(kind: BatchTaskKind): string {
  if (kind === 'questionnaire') return 'Kuesioner'
  if (kind === 'project_requirement') return 'Requirement Proyek'
  return 'Tugas Praktik'
}

async function handleDownloadPdf(mat: BatchMaterial) {
  downloadingPdfId.value = mat.id
  try {
    const blob = await talentApi.downloadMyMaterialPdf(mat.id)
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = mat.pdf_file_name || 'materi.pdf'
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
  } finally {
    downloadingPdfId.value = null
  }
}

function handleEnroll() {
  const target = selectedEntry.value
  if (!target) return
  selectBatch(target.batch.id)
  if (masterProfile.value) {
    openReenroll(target.batch.id)
  } else {
    void router.push({ name: 'talent-onboarding' })
  }
}
</script>

<template>
  <div class="mx-auto max-w-5xl space-y-6 pb-12">
    <section
      class="rounded-3xl bg-gradient-to-r from-[#0B2B6B] via-[#0369A1] to-[#0F766E] p-6 text-white sm:p-7"
    >
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span
            class="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-sky-100"
          >
            {{
              spec.category === 'program'
                ? selectedEntry?.batch.title || 'Program Bootcamp'
                : spec.category === 'profile'
                  ? 'Profil Talent Global'
                  : spec.category === 'career'
                    ? 'Karier & Proyek Freelance'
                    : 'Dukungan Portal Talent'
            }}
          </span>
          <h1 class="mt-2.5 text-2xl font-extrabold tracking-tight">{{ spec.title }}</h1>
          <p class="mt-1 max-w-2xl text-sm text-sky-100">{{ spec.subtitle }}</p>
        </div>
        <span
          v-if="isLocked"
          class="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-3 py-1 text-xs font-bold text-amber-100"
        >
          <Lock class="size-3.5" aria-hidden="true" />
          Terkunci Sebelum Enroll
        </span>
        <span
          v-else-if="isReadOnlyHistory"
          class="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-sky-50"
        >
          <History class="size-3.5" aria-hidden="true" />
          Mode Arsip (Read-Only)
        </span>
      </div>
    </section>

    <!-- Locked State for Unenrolled Batch -->
    <div
      v-if="isLocked && selectedEntry"
      data-testid="module-locked-state"
      class="rounded-3xl border border-dashed border-gray-300 bg-white p-8 text-center dark:border-gray-700 dark:bg-gray-950"
    >
      <div
        class="mx-auto grid size-14 place-items-center rounded-2xl bg-sky-50 text-[#0369A1] dark:bg-sky-950/60 dark:text-sky-300"
      >
        <Lock class="size-6" aria-hidden="true" />
      </div>
      <h2 class="mt-4 text-lg font-extrabold text-gray-900 dark:text-white">
        Daftar {{ selectedEntry.shortLabel }} untuk Membuka {{ spec.title }}
      </h2>
      <p class="mx-auto mt-1.5 max-w-lg text-sm text-gray-600 dark:text-gray-400">
        Periode {{ selectedEntry.batch.title }} belum aktif di akun Anda. Selesaikan konfirmasi
        singkat untuk membuka akses penuh tanpa perlu registrasi ulang.
      </p>
      <button
        type="button"
        class="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0369A1] px-6 text-sm font-bold text-white shadow-xs hover:bg-[#075985]"
        @click="handleEnroll"
      >
        <Sparkles class="size-4" aria-hidden="true" />
        <span>Daftar {{ selectedEntry.shortLabel }}</span>
        <ArrowRight class="size-4" aria-hidden="true" />
      </button>
    </div>

    <div v-else class="space-y-4">
      <div
        v-if="isReadOnlyHistory && selectedEntry"
        class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50/70 px-4 py-3 text-xs font-semibold text-rose-900 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200"
      >
        <span>
          Anda sedang melihat riwayat {{ selectedEntry.shortLabel }} ({{
            selectedEntry.badgeLabel
          }}). Aktivitas pembelajaran tidak lagi dibuka pada periode ini.
        </span>
      </div>

      <!-- LIVE: KURIKULUM & MATERI (PDF + THUMBNAIL + VIDEO) -->
      <div
        v-if="routeKey === 'talent-curriculum' && liveMaterials.length > 0"
        class="grid gap-5 sm:grid-cols-2"
      >
        <article
          v-for="mat in liveMaterials"
          :key="mat.id"
          class="flex flex-col overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-xs dark:border-gray-800 dark:bg-gray-950"
        >
          <MaterialThumbnail
            :material-id="mat.id"
            :has-thumbnail="mat.has_thumbnail"
            :title="mat.title"
            :week-label="mat.week_label"
            :updated-at="mat.updated_at"
            scope="talent"
          />
          <div class="flex flex-1 flex-col justify-between p-5">
            <div>
              <div class="flex flex-wrap items-center gap-2 text-xs text-gray-500">
                <span v-if="mat.duration_label">{{ mat.duration_label }}</span>
                <span class="font-semibold text-[#0369A1] dark:text-sky-300">
                  {{ roleScopeText(mat.role_scope) }}
                </span>
              </div>
              <h2 class="mt-1.5 text-base font-extrabold text-gray-900 dark:text-white">
                {{ mat.title }}
              </h2>
              <p
                v-if="mat.description"
                class="mt-1.5 text-xs leading-relaxed text-gray-600 dark:text-gray-300"
              >
                {{ mat.description }}
              </p>
            </div>
            <div
              class="mt-4 flex flex-wrap gap-2 border-t border-gray-100 pt-3 dark:border-gray-800"
            >
              <button
                v-if="mat.has_pdf"
                type="button"
                :disabled="downloadingPdfId === mat.id"
                class="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#0369A1] px-4 text-xs font-bold text-white hover:bg-[#075985] disabled:opacity-60"
                @click="handleDownloadPdf(mat)"
              >
                <Download class="size-3.5" aria-hidden="true" />
                <span>{{ downloadingPdfId === mat.id ? 'Mengunduh...' : 'Unduh PDF' }}</span>
              </button>
              <a
                v-if="mat.video_url"
                :href="mat.video_url"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-4 text-xs font-bold text-indigo-800 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-200"
              >
                <Video class="size-3.5" aria-hidden="true" />
                <span>Tonton Video</span>
              </a>
            </div>
          </div>
        </article>
      </div>

      <!-- LIVE: TUGAS, KUESIONER & REQUIREMENT PROYEK -->
      <div v-else-if="routeKey === 'talent-tasks' && liveTasks.length > 0" class="space-y-4">
        <article
          v-for="task in liveTasks"
          :key="task.id"
          class="rounded-3xl border border-gray-200 bg-white p-6 shadow-xs dark:border-gray-800 dark:bg-gray-950"
        >
          <div class="flex flex-wrap items-center gap-2">
            <span class="rounded-full bg-teal-100 px-2.5 py-0.5 text-xs font-bold text-teal-900">
              {{ taskKindLabel(task.kind) }}
            </span>
            <span
              v-if="task.stage_label"
              class="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-semibold text-gray-700"
            >
              {{ task.stage_label }}
            </span>
            <span class="text-xs font-semibold text-gray-500">{{
              roleScopeText(task.role_scope)
            }}</span>
            <span v-if="task.weight_percent > 0" class="text-xs font-bold text-[#0369A1]">
              Bobot {{ task.weight_percent }}%
            </span>
            <span v-if="task.due_at" class="text-xs text-gray-500">
              Tenggat {{ formatDateShort(task.due_at) }}
            </span>
          </div>
          <h2 class="mt-2 text-base font-extrabold text-gray-900 dark:text-white">
            {{ task.title }}
          </h2>
          <p
            v-if="task.description"
            class="mt-1.5 text-sm leading-relaxed text-gray-600 dark:text-gray-300"
          >
            {{ task.description }}
          </p>
          <div
            v-if="task.deliverable || task.qa_criteria"
            class="mt-4 grid gap-3 text-xs sm:grid-cols-2"
          >
            <div v-if="task.deliverable" class="rounded-2xl bg-gray-50 p-3.5 dark:bg-gray-900">
              <p class="font-bold text-gray-500">Output / Deliverable</p>
              <p class="mt-1 text-gray-800 dark:text-gray-200">{{ task.deliverable }}</p>
            </div>
            <div
              v-if="task.qa_criteria"
              class="rounded-2xl bg-teal-50/70 p-3.5 dark:bg-teal-950/30"
            >
              <p class="font-bold text-teal-800 dark:text-teal-300">Kriteria QA / Kelayakan</p>
              <p class="mt-1 text-gray-800 dark:text-gray-200">{{ task.qa_criteria }}</p>
            </div>
          </div>
          <div
            v-if="task.kind === 'questionnaire' && task.questions.length > 0"
            class="mt-4 rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 text-xs dark:border-indigo-900/50 dark:bg-indigo-950/20"
          >
            <p class="font-bold text-indigo-900 dark:text-indigo-200">
              Pertanyaan Kuesioner ({{ task.questions.length }})
            </p>
            <ol class="mt-2 list-decimal space-y-1 pl-4 text-gray-700 dark:text-gray-300">
              <li v-for="(q, idx) in task.questions" :key="idx">{{ q.question }}</li>
            </ol>
          </div>
        </article>
      </div>

      <!-- LIVE: PENGUMUMAN BATCH -->
      <div
        v-else-if="routeKey === 'talent-forum' && liveAnnouncements.length > 0"
        class="space-y-4"
      >
        <article
          v-for="ann in liveAnnouncements"
          :key="ann.id"
          class="rounded-3xl border p-6 shadow-xs"
          :class="
            ann.is_pinned
              ? 'border-amber-200 bg-amber-50/40 dark:border-amber-900/50 dark:bg-amber-950/20'
              : 'border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-950'
          "
        >
          <div class="flex flex-wrap items-center gap-2 text-xs">
            <span
              v-if="ann.is_pinned"
              class="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 font-bold text-amber-900"
            >
              <Pin class="size-3" aria-hidden="true" /> Disematkan
            </span>
            <span class="text-gray-500">{{ formatDateShort(ann.created_at) }}</span>
          </div>
          <h2 class="mt-2 text-base font-extrabold text-gray-900 dark:text-white">
            {{ ann.title }}
          </h2>
          <p
            class="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-gray-700 dark:text-gray-300"
          >
            {{ ann.body }}
          </p>
        </article>
      </div>

      <!-- LIVE: JADWAL & GANTT TIMELINE -->
      <div v-else-if="routeKey === 'talent-schedule' && liveSchedules.length > 0" class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <p class="text-xs font-semibold text-gray-600 dark:text-gray-300">
            {{ liveSchedules.length }} periode jadwal aktif untuk batch ini
          </p>
          <div
            role="group"
            aria-label="Mode tampilan jadwal"
            class="inline-flex rounded-xl border border-gray-200 bg-gray-100/80 p-1 dark:border-gray-700 dark:bg-gray-900"
          >
            <button
              type="button"
              :aria-pressed="talentScheduleView === 'gantt'"
              class="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors"
              :class="
                talentScheduleView === 'gantt'
                  ? 'bg-white text-[#0369A1] shadow-xs dark:bg-gray-800 dark:text-sky-300'
                  : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'
              "
              @click="talentScheduleView = 'gantt'"
            >
              <CalendarRange class="size-3.5" aria-hidden="true" />
              <span>Diagram Gantt</span>
            </button>
            <button
              type="button"
              :aria-pressed="talentScheduleView === 'list'"
              class="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors"
              :class="
                talentScheduleView === 'list'
                  ? 'bg-white text-[#0369A1] shadow-xs dark:bg-gray-800 dark:text-sky-300'
                  : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'
              "
              @click="talentScheduleView = 'list'"
            >
              <List class="size-3.5" aria-hidden="true" />
              <span>Daftar Jadwal</span>
            </button>
          </div>
        </div>

        <BatchScheduleGantt v-if="talentScheduleView === 'gantt'" :schedules="liveSchedules" />
        <div v-else class="space-y-3">
          <article
            v-for="item in liveSchedules"
            :key="item.id"
            class="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs dark:border-gray-800 dark:bg-gray-950"
          >
            <div class="flex flex-wrap items-center gap-2 text-xs">
              <span
                class="rounded-full border px-2.5 py-0.5 font-bold"
                :class="schedulePhaseMeta(item.phase_kind).badgeClass"
              >
                {{ scheduleDisplayLabel(item) }}
              </span>
              <span class="font-medium text-gray-500 tabular-nums dark:text-gray-400">
                {{ formatDateShortWib(item.starts_at) }} -
                {{ formatDateShortWib(item.ends_at) }} WIB
              </span>
            </div>
            <h2 class="mt-2 text-base font-extrabold text-gray-900 dark:text-white">
              {{ item.title }}
            </h2>
            <p
              v-if="item.description"
              class="mt-1 text-sm leading-relaxed text-gray-600 dark:text-gray-300"
            >
              {{ item.description }}
            </p>
          </article>
        </div>
      </div>

      <!-- Fallback Overview Card -->
      <div
        v-else
        class="rounded-3xl border border-gray-200 bg-white p-6 shadow-xs dark:border-gray-800 dark:bg-gray-950"
      >
        <div class="flex items-center gap-3">
          <span
            class="grid size-10 shrink-0 place-items-center rounded-xl bg-sky-50 text-[#0369A1] dark:bg-sky-950/60 dark:text-sky-300"
          >
            <component :is="spec.icon" class="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 class="text-base font-extrabold text-gray-900 dark:text-white">
              Informasi {{ spec.title }}
            </h2>
            <p class="text-xs text-gray-500">
              Terhubung dengan status periode dan konten yang dikelola mentor pada Batch Bootcamp.
            </p>
          </div>
        </div>

        <ul class="mt-5 space-y-2.5 text-sm text-gray-700 dark:text-gray-300">
          <li
            v-for="item in spec.highlights"
            :key="item"
            class="flex items-start gap-2.5 rounded-2xl bg-gray-50 px-4 py-3 dark:bg-gray-900"
          >
            <span class="mt-1.5 size-2 shrink-0 rounded-full bg-[#0F766E]" aria-hidden="true" />
            <span>{{ item }}</span>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>
