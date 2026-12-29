<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  AlertCircle,
  ArrowRight,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Lock,
  ShieldCheck,
  Sparkles,
  Wallet,
  X,
} from 'lucide-vue-next'

import { useSubmitMyTalentApplicationMutation } from '../api/talent.queries'
import { useTalentBatchContext } from '../composables/useTalentBatchContext'
import type { TalentRateUnit, TalentRoleInterest } from '../types'
import { formatDateShort } from '../utils/format'

const router = useRouter()
const { reenrollTargetEntry, masterProfile, latestHistoryEntry, selectBatch, closeReenroll } =
  useTalentBatchContext()

const submitMutation = useSubmitMyTalentApplicationMutation()

const IMPROVEMENT_CHECKLIST = [
  'Menyelesaikan modul materi inti sebelum tenggat tugas dan asesmen.',
  'Memastikan perangkat, koneksi internet, dan komitmen jam belajar per minggu stabil.',
  'Menerapkan standar kualitas QA pada proyek internal agar hasilnya layak digunakan.',
] as const

const step = ref<1 | 2 | 3 | 4>(1)
const checkedImprovements = ref<string[]>([])
const confirmSchedule = ref(false)
const confirmAgeAndConsent = ref(false)
const apiError = ref('')
const fieldError = ref('')

const form = reactive({
  role_interest: 'solution_engineer' as TalentRoleInterest,
  weekly_hours: 10,
  expected_rate_amount: '',
  expected_rate_unit: 'per_project' as TalentRateUnit,
  rate_notes: '',
  motivation: '',
  consent_client_sharing: false,
})

watch(
  () => reenrollTargetEntry.value,
  (target) => {
    if (!target) return
    step.value = 1
    apiError.value = ''
    fieldError.value = ''
    confirmSchedule.value = false
    confirmAgeAndConsent.value = false
    checkedImprovements.value = []

    const mp = masterProfile.value
    if (mp) {
      form.role_interest = mp.role_interest === 'qa' ? 'qa' : 'solution_engineer'
      form.weekly_hours = mp.weekly_hours || 10
      form.expected_rate_amount = String(mp.expected_rate_amount || '')
      form.expected_rate_unit = mp.expected_rate_unit || 'per_project'
      form.rate_notes = mp.rate_notes || ''
      form.motivation = mp.motivation || ''
      form.consent_client_sharing = mp.consent_client_sharing
    }
  },
  { immediate: true },
)

const parsedRate = computed(() => {
  const digits = String(form.expected_rate_amount).replace(/[^\d]/g, '')
  return digits ? Number(digits) : 0
})

const STEPS = [
  { id: 1, label: 'Periode Batch' },
  { id: 2, label: 'Evaluasi & Perbaikan' },
  { id: 3, label: 'Kesiapan & Rate' },
  { id: 4, label: 'Profil & Kirim' },
] as const

const progressPercent = computed(() => Math.round((step.value / 4) * 100))

function toggleChecklist(item: string) {
  if (checkedImprovements.value.includes(item)) {
    checkedImprovements.value = checkedImprovements.value.filter((v) => v !== item)
  } else {
    checkedImprovements.value = [...checkedImprovements.value, item]
  }
  fieldError.value = ''
}

function goNext() {
  fieldError.value = ''
  if (step.value === 1) {
    if (!confirmSchedule.value) {
      fieldError.value = 'Centang konfirmasi komitmen jadwal periode batch baru untuk melanjutkan.'
      return
    }
    step.value = 2
    return
  }
  if (step.value === 2) {
    if (checkedImprovements.value.length === 0) {
      fieldError.value = 'Pilih minimal 1 poin komitmen perbaikan sebelum mendaftar periode baru.'
      return
    }
    step.value = 3
    return
  }
  if (step.value === 3) {
    if (form.weekly_hours < 1 || form.weekly_hours > 80) {
      fieldError.value = 'Jam luang per minggu harus antara 1 sampai 80 jam.'
      return
    }
    if (parsedRate.value <= 0) {
      fieldError.value = 'Masukkan nominal harapan rate freelance dalam Rupiah (lebih dari 0).'
      return
    }
    step.value = 4
  }
}

function goPrev() {
  fieldError.value = ''
  apiError.value = ''
  if (step.value > 1) {
    step.value = (step.value - 1) as 1 | 2 | 3 | 4
  }
}

function goEditMasterProfile() {
  closeReenroll()
  void router.push({ name: 'talent-profile' })
}

async function handleSubmit() {
  fieldError.value = ''
  apiError.value = ''
  const target = reenrollTargetEntry.value
  const mp = masterProfile.value
  if (!target || !mp) return

  if (!confirmAgeAndConsent.value) {
    fieldError.value = 'Centang pernyataan persetujuan pendaftaran periode ini terlebih dahulu.'
    return
  }

  try {
    await submitMutation.mutateAsync({
      batch_id: target.batch.id,
      full_name: mp.full_name,
      whatsapp: mp.whatsapp,
      city: mp.city,
      background: mp.background,
      role_interest: form.role_interest,
      experience_summary: mp.experience_summary,
      device_specs: mp.device_specs || 'Perangkat siap mengikuti sesi bootcamp',
      weekly_hours: Number(form.weekly_hours),
      motivation:
        form.motivation.trim() ||
        `Re-enrollment ${target.shortLabel}: ${checkedImprovements.value.join('; ')}`,
      portfolio_url: mp.portfolio_url,
      expected_rate_amount: parsedRate.value,
      expected_rate_unit: form.expected_rate_unit,
      rate_notes: form.rate_notes.trim(),
      is_age_18_plus: true,
      consent_selection_data: true,
      consent_client_sharing: form.consent_client_sharing,
    })
    selectBatch(target.batch.id)
    closeReenroll()
    await router.push({ name: 'talent-status' })
  } catch (err) {
    const maybe = err as { response?: { data?: { message?: string } } }
    apiError.value =
      maybe?.response?.data?.message || 'Gagal memproses pendaftaran batch baru. Coba lagi.'
  }
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="reenrollTargetEntry"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reenroll-modal-title"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      @click.self="closeReenroll"
    >
      <div
        class="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-2xl dark:border-gray-800 dark:bg-gray-950"
      >
        <!-- Header Banner -->
        <div
          class="bg-gradient-to-r from-[#0B2B6B] via-[#0369A1] to-[#0F766E] px-6 py-5 text-white"
        >
          <div class="flex items-start justify-between gap-4">
            <div>
              <span
                class="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-bold text-sky-100"
              >
                <Sparkles class="size-3" aria-hidden="true" />
                Pendaftaran Cepat Tanpa Daftar Ulang
              </span>
              <h2 id="reenroll-modal-title" class="mt-2 text-lg font-extrabold sm:text-xl">
                Daftar {{ reenrollTargetEntry.shortLabel }}
              </h2>
              <p class="mt-0.5 text-xs text-sky-100">
                {{ reenrollTargetEntry.batch.title }}
              </p>
            </div>
            <button
              type="button"
              aria-label="Tutup dialog pendaftaran batch"
              class="grid size-9 shrink-0 place-items-center rounded-xl bg-white/15 text-white hover:bg-white/25"
              @click="closeReenroll"
            >
              <X class="size-4" aria-hidden="true" />
            </button>
          </div>

          <!-- Step Indicator + Honest Progress Bar -->
          <div class="mt-4">
            <div class="grid grid-cols-4 gap-2 text-[11px] font-semibold">
              <div
                v-for="s in STEPS"
                :key="s.id"
                class="truncate rounded-lg px-2 py-1 text-center"
                :class="
                  step === s.id
                    ? 'bg-white text-[#0B2B6B] font-bold'
                    : step > s.id
                      ? 'bg-[#2DD4BF]/25 text-white'
                      : 'bg-white/10 text-sky-100/80'
                "
              >
                {{ s.id }}. {{ s.label }}
              </div>
            </div>
            <div
              class="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/20"
              role="progressbar"
              :aria-valuenow="progressPercent"
              aria-valuemin="0"
              aria-valuemax="100"
            >
              <div
                class="h-full rounded-full bg-gradient-to-r from-[#7DD3FC] to-[#2DD4BF] transition-all duration-300"
                :style="{ width: `${progressPercent}%` }"
              />
            </div>
          </div>
        </div>

        <!-- Body -->
        <div class="flex-1 overflow-y-auto p-6">
          <!-- Step 1: Review Batch Period & Schedule -->
          <div v-if="step === 1" class="space-y-4">
            <div class="flex items-start gap-3">
              <span
                class="grid size-10 shrink-0 place-items-center rounded-xl bg-sky-50 text-[#0369A1] dark:bg-sky-950/60 dark:text-sky-300"
              >
                <CalendarRange class="size-5" aria-hidden="true" />
              </span>
              <div>
                <h3 class="text-base font-extrabold text-gray-900 dark:text-white">
                  Konfirmasi Periode &amp; Komitmen Batch Baru
                </h3>
                <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                  Data identitas global Anda dipakai ulang otomatis. Riwayat batch sebelumnya tetap
                  tersimpan sebagai arsip.
                </p>
              </div>
            </div>

            <div
              class="rounded-2xl border border-gray-200 bg-gray-50/80 p-4 text-sm dark:border-gray-800 dark:bg-gray-900"
            >
              <p class="font-bold text-gray-900 dark:text-white">
                {{ reenrollTargetEntry.batch.title }}
              </p>
              <p class="mt-1 text-xs leading-relaxed text-gray-600 dark:text-gray-300">
                {{
                  reenrollTargetEntry.batch.description ||
                  'Program 8 minggu berbasis modul pembelajaran, tugas & asesmen, menuju kesempatan proyek internal pertama.'
                }}
              </p>
              <div
                class="mt-3 flex flex-wrap gap-3 text-xs font-semibold text-gray-700 dark:text-gray-200"
              >
                <span
                  class="rounded-lg bg-white px-2.5 py-1 border dark:bg-gray-950 dark:border-gray-800"
                >
                  Kuota: {{ reenrollTargetEntry.batch.capacity }} kursi
                </span>
                <span
                  v-if="reenrollTargetEntry.batch.starts_at"
                  class="rounded-lg bg-white px-2.5 py-1 border dark:bg-gray-950 dark:border-gray-800"
                >
                  Mulai: {{ formatDateShort(reenrollTargetEntry.batch.starts_at) }}
                </span>
              </div>
            </div>

            <label
              class="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-3.5 text-sm hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-900"
            >
              <input
                v-model="confirmSchedule"
                type="checkbox"
                class="mt-0.5 size-4 shrink-0 rounded accent-[#0369A1]"
                @change="fieldError = ''"
              />
              <span class="text-gray-700 dark:text-gray-200">
                Saya siap mengikuti jadwal, modul pembelajaran, dan asesmen pada periode
                <strong>{{ reenrollTargetEntry.shortLabel }}</strong> ini.
              </span>
            </label>
          </div>

          <!-- Step 2: Previous Batch Feedback & Improvement Checklist -->
          <div v-else-if="step === 2" class="space-y-4">
            <div class="flex items-start gap-3">
              <span
                class="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-[#0F766E] dark:bg-teal-950/60 dark:text-teal-300"
              >
                <ClipboardCheck class="size-5" aria-hidden="true" />
              </span>
              <div>
                <h3 class="text-base font-extrabold text-gray-900 dark:text-white">
                  Review Riwayat &amp; Checklist Perbaikan
                </h3>
                <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                  Gunakan pembelajaran dari periode sebelumnya untuk meningkatkan kesiapan Anda.
                </p>
              </div>
            </div>

            <div
              v-if="latestHistoryEntry"
              class="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 text-xs dark:border-rose-900/50 dark:bg-rose-950/30"
            >
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="font-bold text-rose-950 dark:text-rose-100">
                  {{ latestHistoryEntry.batch.title }}
                </span>
                <span
                  class="rounded-full bg-rose-100 px-2.5 py-0.5 font-bold text-rose-800 dark:bg-rose-900/60 dark:text-rose-200"
                >
                  {{ latestHistoryEntry.badgeLabel }}
                </span>
              </div>
              <p class="mt-1.5 leading-relaxed text-rose-900/90 dark:text-rose-200/90">
                Riwayat batch sebelumnya tersimpan permanen (read-only) di menu Riwayat &amp;
                Evaluasi Batch dan tidak akan tertimpa oleh pendaftaran baru ini.
              </p>
            </div>

            <div class="space-y-2.5">
              <p
                class="text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-400"
              >
                Checklist Komitmen Perbaikan
              </p>
              <label
                v-for="item in IMPROVEMENT_CHECKLIST"
                :key="item"
                class="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-3 text-sm hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-900"
              >
                <input
                  type="checkbox"
                  :checked="checkedImprovements.includes(item)"
                  class="mt-0.5 size-4 shrink-0 rounded accent-[#0F766E]"
                  @change="toggleChecklist(item)"
                />
                <span class="text-gray-700 dark:text-gray-200">{{ item }}</span>
              </label>
            </div>
          </div>

          <!-- Step 3: Pre-filled Readiness & Freelance Rate -->
          <div v-else-if="step === 3" class="space-y-4">
            <div class="flex items-start gap-3">
              <span
                class="grid size-10 shrink-0 place-items-center rounded-xl bg-sky-50 text-[#0369A1] dark:bg-sky-950/60 dark:text-sky-300"
              >
                <Wallet class="size-5" aria-hidden="true" />
              </span>
              <div>
                <h3 class="text-base font-extrabold text-gray-900 dark:text-white">
                  Konfirmasi Kesiapan &amp; Rate Freelance
                </h3>
                <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                  Terisi otomatis dari Profil Master Anda. Anda dapat menyesuaikan bila ada
                  perubahan.
                </p>
              </div>
            </div>

            <div class="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  for="reenroll-role"
                  class="block text-xs font-bold text-gray-700 dark:text-gray-200"
                >
                  Fokus Peran Utama
                </label>
                <select
                  id="reenroll-role"
                  v-model="form.role_interest"
                  class="mt-1.5 min-h-11 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm outline-none focus:border-[#0369A1] focus:ring-4 focus:ring-[#0369A1]/15 dark:border-gray-700 dark:bg-gray-900"
                >
                  <option value="solution_engineer">Solution Engineer (SA &amp; Builder)</option>
                  <option value="qa">QA (Quality Assurance)</option>
                </select>
              </div>
              <div>
                <label
                  for="reenroll-hours"
                  class="block text-xs font-bold text-gray-700 dark:text-gray-200"
                >
                  Jam Luang per Minggu
                </label>
                <input
                  id="reenroll-hours"
                  v-model.number="form.weekly_hours"
                  type="number"
                  min="1"
                  max="80"
                  class="mt-1.5 min-h-11 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm tabular-nums outline-none focus:border-[#0369A1] focus:ring-4 focus:ring-[#0369A1]/15 dark:border-gray-700 dark:bg-gray-900"
                  @input="fieldError = ''"
                />
              </div>
            </div>

            <div class="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  for="reenroll-unit"
                  class="block text-xs font-bold text-gray-700 dark:text-gray-200"
                >
                  Satuan Harapan Rate
                </label>
                <select
                  id="reenroll-unit"
                  v-model="form.expected_rate_unit"
                  class="mt-1.5 min-h-11 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm outline-none focus:border-[#0369A1] focus:ring-4 focus:ring-[#0369A1]/15 dark:border-gray-700 dark:bg-gray-900"
                >
                  <option value="per_project">Per Proyek</option>
                  <option value="per_week">Per Minggu</option>
                  <option value="per_month">Per Bulan</option>
                </select>
              </div>
              <div>
                <label
                  for="reenroll-rate"
                  class="block text-xs font-bold text-gray-700 dark:text-gray-200"
                >
                  Nominal Harapan Rate (Rp)
                </label>
                <input
                  id="reenroll-rate"
                  v-model="form.expected_rate_amount"
                  type="text"
                  inputmode="numeric"
                  placeholder="2500000"
                  class="mt-1.5 min-h-11 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm tabular-nums outline-none focus:border-[#0369A1] focus:ring-4 focus:ring-[#0369A1]/15 dark:border-gray-700 dark:bg-gray-900"
                  @input="fieldError = ''"
                />
              </div>
            </div>
          </div>

          <!-- Step 4: Read-Only Master Identity Review + Submit -->
          <div v-else class="space-y-4">
            <div class="flex items-start justify-between gap-3">
              <div>
                <h3 class="text-base font-extrabold text-gray-900 dark:text-white">
                  Identitas &amp; Kontak (Profil Master)
                </h3>
                <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                  Data di bawah terhubung dengan Profil Talent global Anda dan tidak perlu diisi
                  ulang.
                </p>
              </div>
              <button
                type="button"
                class="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[#0369A1] hover:underline dark:text-sky-300"
                @click="goEditMasterProfile"
              >
                <span>Ubah di Data Diri &amp; Kontak</span>
                <ExternalLink class="size-3.5" aria-hidden="true" />
              </button>
            </div>

            <div
              v-if="masterProfile"
              class="grid gap-3 rounded-2xl border border-gray-200 bg-gray-50/80 p-4 text-sm dark:border-gray-800 dark:bg-gray-900 sm:grid-cols-2"
            >
              <div>
                <div class="flex items-center gap-1.5 text-xs text-gray-500">
                  <Lock class="size-3" aria-hidden="true" />
                  <span>Nama Lengkap</span>
                </div>
                <p class="mt-0.5 font-bold text-gray-900 dark:text-white">
                  {{ masterProfile.full_name }}
                </p>
              </div>
              <div>
                <div class="flex items-center gap-1.5 text-xs text-gray-500">
                  <ShieldCheck class="size-3 text-teal-600" aria-hidden="true" />
                  <span>Email Google Terverifikasi</span>
                </div>
                <p class="mt-0.5 truncate font-semibold text-gray-800 dark:text-gray-200">
                  {{ masterProfile.email }}
                </p>
              </div>
              <div>
                <div class="flex items-center gap-1.5 text-xs text-gray-500">
                  <Lock class="size-3" aria-hidden="true" />
                  <span>WhatsApp Aktif</span>
                </div>
                <p class="mt-0.5 font-semibold tabular-nums text-gray-900 dark:text-white">
                  {{ masterProfile.whatsapp }}
                </p>
              </div>
              <div>
                <div class="flex items-center gap-1.5 text-xs text-gray-500">
                  <Lock class="size-3" aria-hidden="true" />
                  <span>Domisili</span>
                </div>
                <p class="mt-0.5 font-semibold text-gray-900 dark:text-white">
                  {{ masterProfile.city }}
                </p>
              </div>
            </div>

            <label
              class="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-3.5 text-sm hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-900"
            >
              <input
                v-model="confirmAgeAndConsent"
                type="checkbox"
                class="mt-0.5 size-4 shrink-0 rounded accent-[#0F766E]"
                @change="fieldError = ''"
              />
              <span class="text-gray-700 dark:text-gray-200">
                Saya mengonfirmasi keakuratan Profil Master saya dan mendaftar untuk mengikuti
                seleksi <strong>{{ reenrollTargetEntry.shortLabel }}</strong
                >.
              </span>
            </label>
          </div>

          <!-- Single Inline Validation Error or Server Error -->
          <p
            v-if="fieldError || apiError"
            role="alert"
            class="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200"
          >
            <AlertCircle class="size-4 shrink-0" aria-hidden="true" />
            <span>{{ fieldError || apiError }}</span>
          </p>
        </div>

        <!-- Footer CTA -->
        <div
          class="flex items-center justify-between gap-3 border-t border-gray-100 px-6 py-4 dark:border-gray-800"
        >
          <button
            v-if="step > 1"
            type="button"
            class="inline-flex min-h-11 items-center rounded-xl border border-gray-300 px-4 text-sm font-bold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-900"
            @click="goPrev"
          >
            Sebelumnya
          </button>
          <button
            v-else
            type="button"
            class="inline-flex min-h-11 items-center rounded-xl border border-gray-300 px-4 text-sm font-bold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-900"
            @click="closeReenroll"
          >
            Batal
          </button>

          <button
            v-if="step < 4"
            type="button"
            class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0369A1] px-5 text-sm font-bold text-white shadow-xs hover:bg-[#075985]"
            @click="goNext"
          >
            <span>Lanjut</span>
            <ArrowRight class="size-4" aria-hidden="true" />
          </button>
          <button
            v-else
            type="button"
            :disabled="submitMutation.isPending.value"
            class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0F766E] px-5 text-sm font-bold text-white shadow-xs hover:bg-[#115E59] disabled:opacity-60"
            @click="handleSubmit"
          >
            <CheckCircle2 class="size-4" aria-hidden="true" />
            <span>
              {{
                submitMutation.isPending.value
                  ? 'Mengirim...'
                  : `Kirim Pendaftaran ${reenrollTargetEntry.shortLabel}`
              }}
            </span>
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
