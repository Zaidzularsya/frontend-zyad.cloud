<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  FileCheck2,
  Lock,
  ShieldCheck,
  UserRound,
} from 'lucide-vue-next'

import { useToast } from '@/components/ui/toast'

import {
  useMyTalentDocumentsQuery,
  useSubmitMyTalentApplicationMutation,
} from '../api/talent.queries'
import { useTalentBatchContext } from '../composables/useTalentBatchContext'
import type { TalentRateUnit, TalentRoleInterest } from '../types'
import { formatDateShort, formatExpectedRate } from '../utils/format'

const route = useRoute()
const router = useRouter()
const toast = useToast()

const { entries, eligibleOpenBatch, masterProfile, latestHistoryEntry, selectBatch } =
  useTalentBatchContext()

const submitMutation = useSubmitMyTalentApplicationMutation()
const documentsQuery = useMyTalentDocumentsQuery()
const documents = computed(() => documentsQuery.data.value ?? [])

const targetEntry = computed(() => {
  const paramId = String(route.params.batchId ?? '')
  return entries.value.find((e) => e.batch.id === paramId) ?? eligibleOpenBatch.value ?? null
})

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
  weekly_hours: 12,
  expected_rate_amount: '',
  expected_rate_unit: 'per_project' as TalentRateUnit,
  rate_notes: '',
  motivation: '',
  consent_client_sharing: false,
})

watch(
  [targetEntry, masterProfile],
  ([, mp]) => {
    if (!mp) return
    form.role_interest = mp.role_interest === 'qa' ? 'qa' : 'solution_engineer'
    form.weekly_hours = mp.weekly_hours || 12
    form.expected_rate_amount = String(mp.expected_rate_amount || '')
    form.expected_rate_unit = mp.expected_rate_unit || 'per_project'
    form.rate_notes = mp.rate_notes || ''
    form.motivation = mp.motivation || ''
    form.consent_client_sharing = mp.consent_client_sharing
  },
  { immediate: true },
)

const parsedRate = computed(() => {
  const digits = String(form.expected_rate_amount).replace(/[^\d]/g, '')
  return digits ? Number(digits) : 0
})

const STEPS = [
  { id: 1 as const, label: 'Periode & Komitmen' },
  { id: 2 as const, label: 'Evaluasi & Perbaikan' },
  { id: 3 as const, label: 'Kesiapan & Rate' },
  { id: 4 as const, label: 'Tinjau Profil & Kirim' },
] as const

function toggleChecklist(item: string) {
  if (checkedImprovements.value.includes(item)) {
    checkedImprovements.value = checkedImprovements.value.filter((v) => v !== item)
  } else {
    checkedImprovements.value = [...checkedImprovements.value, item]
  }
  fieldError.value = ''
}

function goToStep(target: 1 | 2 | 3 | 4) {
  if (target <= step.value) {
    fieldError.value = ''
    step.value = target
  }
}

function goPrev() {
  fieldError.value = ''
  apiError.value = ''
  if (step.value > 1) {
    step.value = (step.value - 1) as 1 | 2 | 3 | 4
  }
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

async function handleSubmit() {
  fieldError.value = ''
  apiError.value = ''
  const target = targetEntry.value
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
    toast.success(
      `Pendaftaran ${target.shortLabel} berhasil dikirim menggunakan Profil Master Anda.`,
    )
    await router.push({ name: 'talent-status' })
  } catch (err) {
    const maybe = err as { response?: { data?: { message?: string } } }
    apiError.value =
      maybe?.response?.data?.message || 'Gagal mengirim pendaftaran batch baru. Silakan coba lagi.'
  }
}
</script>

<template>
  <div class="w-full space-y-6 pb-14" data-testid="talent-reenroll-page">
    <div class="flex items-center justify-between gap-3">
      <RouterLink
        :to="{ name: 'talent-history' }"
        class="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
      >
        <ArrowLeft class="size-4" aria-hidden="true" />
        <span>Kembali ke Riwayat &amp; Evaluasi</span>
      </RouterLink>
    </div>

    <!-- LIGHT ARCHITECTURAL SKY-MINT HERO -->
    <section
      class="rounded-2xl border border-sky-200/70 bg-gradient-to-br from-[#F0F9FF] via-[#F8FCFE] to-[#ECFDF5] p-6 shadow-2xs sm:p-7 dark:border-sky-900/50 dark:from-[#0F1D32] dark:via-[#102238] dark:to-[#0D252C]"
    >
      <p class="text-xs font-bold tracking-wide text-[#0A5378] uppercase dark:text-sky-300">
        Pendaftaran Periode Baru Tanpa Registrasi Ulang
      </p>
      <h1
        class="mt-1.5 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white"
      >
        Daftar {{ targetEntry?.shortLabel || 'Batch Baru' }}
      </h1>
      <p class="mt-1.5 max-w-2xl text-sm text-slate-600 dark:text-slate-300">
        {{
          targetEntry?.batch.title ||
          'Pilih periode batch yang dibuka untuk melanjutkan perjalanan bootcamp Anda.'
        }}
      </p>
    </section>

    <section
      v-if="!targetEntry || !masterProfile"
      class="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-950"
    >
      <p class="text-base font-bold text-slate-950 dark:text-white">
        Belum ada periode batch baru yang dapat didaftarkan ulang
      </p>
      <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">
        Lengkapi onboarding awal terlebih dahulu atau kembali ke halaman Riwayat &amp; Evaluasi
        Batch.
      </p>
      <RouterLink
        :to="{ name: 'talent-onboarding' }"
        class="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0A5378] px-5 text-sm font-semibold text-white hover:bg-[#084260]"
      >
        <span>Ke Formulir Onboarding</span>
      </RouterLink>
    </section>

    <!-- WIDE 2-COLUMN FULL-PAGE RE-ENROLLMENT WIZARD -->
    <div v-else class="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
      <!-- LEFT STEPPER + REUSED MASTER DATA SUMMARY (4 COLS) -->
      <aside class="space-y-5 xl:col-span-4">
        <div
          class="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-950"
        >
          <p class="text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
            Langkah Re-Enrollment
          </p>
          <ol class="mt-3 space-y-2">
            <li v-for="s in STEPS" :key="s.id">
              <button
                type="button"
                class="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition"
                :class="
                  step === s.id
                    ? 'bg-[#F0F9FF] font-bold text-[#0A5378] dark:bg-sky-950/50 dark:text-sky-300'
                    : step > s.id
                      ? 'font-semibold text-[#0D7A70] dark:text-teal-300'
                      : 'text-slate-500 dark:text-slate-400'
                "
                @click="goToStep(s.id)"
              >
                <span
                  class="grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold tabular-nums"
                  :class="
                    step > s.id
                      ? 'bg-[#0D7A70] text-white'
                      : step === s.id
                        ? 'bg-[#0A5378] text-white'
                        : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  "
                >
                  <Check v-if="step > s.id" class="size-3.5" aria-hidden="true" />
                  <span v-else>{{ s.id }}</span>
                </span>
                <span>{{ s.label }}</span>
              </button>
            </li>
          </ol>
        </div>

        <div
          class="rounded-2xl border border-slate-200/80 bg-slate-50/75 p-5 dark:border-slate-800 dark:bg-slate-900/60"
        >
          <div class="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
            <ShieldCheck class="size-4 text-[#0D7A70]" aria-hidden="true" />
            <span>Data Dipakai Ulang Otomatis</span>
          </div>
          <ul class="mt-3 space-y-2 text-xs text-slate-600 dark:text-slate-300">
            <li class="flex items-center gap-2">
              <UserRound class="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span>{{ masterProfile.full_name }} · {{ masterProfile.city }}</span>
            </li>
            <li class="flex items-center gap-2">
              <FileCheck2 class="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span>{{ documents.length }} dokumen tersimpan (KTP/CV/Sertifikat)</span>
            </li>
            <li class="flex items-center gap-2">
              <Lock class="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span>Akun Google: {{ masterProfile.email }}</span>
            </li>
          </ul>
          <RouterLink
            :to="{ name: 'talent-profile' }"
            class="mt-3 inline-flex text-xs font-semibold text-[#0284C7] hover:underline dark:text-sky-300"
          >
            Ubah di Data Diri &amp; Kontak
          </RouterLink>
        </div>
      </aside>

      <!-- RIGHT STEP FORM CONTENT (8 COLS) -->
      <section
        class="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-7 xl:col-span-8 dark:border-slate-800 dark:bg-slate-950"
      >
        <div
          v-if="fieldError || apiError"
          role="alert"
          class="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
        >
          <AlertCircle class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{{ fieldError || apiError }}</span>
        </div>

        <!-- STEP 1 -->
        <div v-if="step === 1" class="space-y-4">
          <h2 class="text-lg font-bold text-slate-950 dark:text-white">
            1. Konfirmasi Periode &amp; Komitmen {{ targetEntry.shortLabel }}
          </h2>
          <div
            class="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-sm dark:border-slate-800 dark:bg-slate-900/60"
          >
            <p class="font-bold text-slate-950 dark:text-white">{{ targetEntry.batch.title }}</p>
            <p class="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {{ targetEntry.batch.description }}
            </p>
            <p class="mt-2.5 text-xs font-semibold text-slate-700 tabular-nums dark:text-slate-200">
              Kuota {{ targetEntry.batch.capacity }} peserta
              <template v-if="targetEntry.batch.starts_at">
                · Mulai {{ formatDateShort(targetEntry.batch.starts_at) }}
              </template>
            </p>
          </div>

          <label
            class="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4 text-sm text-slate-700 dark:border-slate-800 dark:text-slate-200"
          >
            <input
              v-model="confirmSchedule"
              type="checkbox"
              class="mt-0.5 size-4 accent-[#0A5378]"
            />
            <span>
              Saya siap mengikuti jadwal, modul pembelajaran, presensi sesi live, dan asesmen QA
              pada periode
              <strong>{{ targetEntry.shortLabel }}</strong> ini.
            </span>
          </label>
        </div>

        <!-- STEP 2 -->
        <div v-else-if="step === 2" class="space-y-4">
          <h2 class="text-lg font-bold text-slate-950 dark:text-white">
            2. Tinjau Evaluasi Sebelumnya &amp; Checklist Perbaikan
          </h2>
          <p v-if="latestHistoryEntry" class="text-sm text-slate-600 dark:text-slate-300">
            Periode sebelumnya: <strong>{{ latestHistoryEntry.batch.title }}</strong> ({{
              latestHistoryEntry.badgeLabel
            }}). Pilih komitmen perbaikan yang akan Anda jalankan pada {{ targetEntry.shortLabel }}:
          </p>
          <div class="space-y-2.5">
            <label
              v-for="item in IMPROVEMENT_CHECKLIST"
              :key="item"
              class="flex cursor-pointer items-start gap-3 rounded-xl border p-4 text-sm transition"
              :class="
                checkedImprovements.includes(item)
                  ? 'border-teal-300 bg-teal-50/50 text-slate-950 dark:border-teal-800 dark:bg-teal-950/30 dark:text-white'
                  : 'border-slate-200 text-slate-700 dark:border-slate-800 dark:text-slate-200'
              "
            >
              <input
                type="checkbox"
                :checked="checkedImprovements.includes(item)"
                class="mt-0.5 size-4 accent-[#0D7A70]"
                @change="toggleChecklist(item)"
              />
              <span>{{ item }}</span>
            </label>
          </div>
        </div>

        <!-- STEP 3 -->
        <div v-else-if="step === 3" class="space-y-4">
          <h2 class="text-lg font-bold text-slate-950 dark:text-white">
            3. Konfirmasi Fokus Peran, Kesiapan &amp; Harapan Rate
          </h2>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Terisi otomatis dari Profil Master Anda. Sesuaikan bila ada perubahan untuk periode ini.
          </p>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div class="space-y-1.5">
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >Fokus Peran</label
              >
              <select
                v-model="form.role_interest"
                class="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                <option value="solution_engineer">Solution Engineer (SA &amp; Builder)</option>
                <option value="qa">QA (Quality Assurance)</option>
              </select>
            </div>
            <div class="space-y-1.5">
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >Komitmen Jam / Minggu</label
              >
              <input
                v-model.number="form.weekly_hours"
                type="number"
                min="1"
                max="80"
                class="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div class="space-y-1.5">
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >Satuan Rate Freelance</label
              >
              <select
                v-model="form.expected_rate_unit"
                class="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                <option value="per_project">Per Proyek</option>
                <option value="per_week">Per Minggu</option>
                <option value="per_month">Per Bulan</option>
              </select>
            </div>
            <div class="space-y-1.5">
              <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >Nominal Harapan Rate (Rp)</label
              >
              <input
                v-model="form.expected_rate_amount"
                type="text"
                inputmode="numeric"
                class="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
          </div>
        </div>

        <!-- STEP 4 -->
        <div v-else class="space-y-4">
          <h2 class="text-lg font-bold text-slate-950 dark:text-white">
            4. Tinjau Ringkasan &amp; Kirim Pendaftaran {{ targetEntry.shortLabel }}
          </h2>
          <dl
            class="grid grid-cols-1 gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-sm sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-900/60"
          >
            <div>
              <dt class="text-xs text-slate-500">Nama &amp; Domisili</dt>
              <dd class="mt-0.5 font-semibold text-slate-950 dark:text-white">
                {{ masterProfile.full_name }} · {{ masterProfile.city }}
              </dd>
            </div>
            <div>
              <dt class="text-xs text-slate-500">Fokus Peran</dt>
              <dd class="mt-0.5 font-semibold text-slate-950 dark:text-white">
                {{
                  form.role_interest === 'qa'
                    ? 'QA (Quality Assurance)'
                    : 'Solution Engineer (SA & Builder)'
                }}
              </dd>
            </div>
            <div>
              <dt class="text-xs text-slate-500">Harapan Rate Freelance</dt>
              <dd class="mt-0.5 font-semibold text-[#0D7A70] tabular-nums dark:text-teal-300">
                {{ formatExpectedRate(parsedRate, form.expected_rate_unit) }}
              </dd>
            </div>
            <div>
              <dt class="text-xs text-slate-500">Komitmen Perbaikan</dt>
              <dd class="mt-0.5 font-semibold text-slate-950 tabular-nums dark:text-white">
                {{ checkedImprovements.length }} poin dipilih
              </dd>
            </div>
          </dl>

          <label
            class="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4 text-sm text-slate-700 dark:border-slate-800 dark:text-slate-200"
          >
            <input
              v-model="confirmAgeAndConsent"
              type="checkbox"
              class="mt-0.5 size-4 accent-[#0A5378]"
            />
            <span>
              Saya menyatakan data di atas benar dan menyetujui penggunaan data Profil Master untuk
              seleksi {{ targetEntry.shortLabel }}.
            </span>
          </label>
        </div>

        <!-- NAVIGATION FOOTER -->
        <div
          class="mt-6 flex items-center justify-between gap-3 border-t border-slate-100 pt-5 dark:border-slate-800"
        >
          <button
            v-if="step > 1"
            type="button"
            class="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            @click="goPrev"
          >
            <ArrowLeft class="size-4" aria-hidden="true" />
            <span>Sebelumnya</span>
          </button>
          <span v-else />

          <button
            v-if="step < 4"
            type="button"
            class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0A5378] px-5 text-sm font-semibold text-white transition hover:bg-[#084260]"
            @click="goNext"
          >
            <span>Lanjut</span>
            <ArrowRight class="size-4" aria-hidden="true" />
          </button>
          <button
            v-else
            type="button"
            :disabled="submitMutation.isPending.value"
            class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0D7A70] px-5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
            @click="handleSubmit"
          >
            <CheckCircle2 class="size-4" aria-hidden="true" />
            <span>{{
              submitMutation.isPending.value
                ? 'Mengirim...'
                : `Kirim Pendaftaran ${targetEntry.shortLabel}`
            }}</span>
          </button>
        </div>
      </section>
    </div>
  </div>
</template>
