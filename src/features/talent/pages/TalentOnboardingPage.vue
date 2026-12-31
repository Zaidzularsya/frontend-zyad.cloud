<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Info,
  Lock,
  RotateCcw,
  Save,
  ShieldCheck,
  UserRound,
  Wallet,
} from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import { useAuthStore } from '@/stores/auth.store'

import {
  useMyTalentPortalQuery,
  useSubmitMyTalentApplicationMutation,
  useUpdateMyTalentApplicationMutation,
} from '../api/talent.queries'
import CityCombobox from '../components/CityCombobox.vue'
import PhoneIDField from '../components/PhoneIDField.vue'
import { BACKGROUND_OPTIONS, RATE_UNIT_OPTIONS, ROLE_INTEREST_OPTIONS } from '../constants'
import type { TalentBackground, TalentRateUnit, TalentRoleInterest } from '../types'
import { backgroundLabel, formatExpectedRate, roleInterestLabel } from '../utils/format'
import {
  clearOnboardingDraft,
  extractIndonesianLocalDigits,
  formatIndonesianPhoneDisplay,
  loadOnboardingDraft,
  saveOnboardingDraft,
  toCanonicalIndonesianPhone,
  type TalentOnboardingFormValues,
} from '../utils/onboarding-draft'

const auth = useAuthStore()
const router = useRouter()

const portalQuery = useMyTalentPortalQuery()
const submitMutation = useSubmitMyTalentApplicationMutation()
const updateMutation = useUpdateMyTalentApplicationMutation()

const WIZARD_STEPS = [
  {
    id: 1,
    short: 'Identitas',
    title: 'Identitas & Kontak',
    subtitle: 'Nama, WhatsApp aktif (+62), dan kota domisili.',
    nextHint: 'Latar & Kesiapan',
    icon: UserRound,
  },
  {
    id: 2,
    short: 'Kesiapan',
    title: 'Latar & Kesiapan Belajar',
    subtitle: 'Pilihan peran tim, perangkat, dan komitmen waktu.',
    nextHint: 'Rate Freelance',
    icon: Briefcase,
  },
  {
    id: 3,
    short: 'Rate',
    title: 'Harapan Rate Freelance',
    subtitle: 'Ekspektasi tarif privat dan preferensi proyek.',
    nextHint: 'Tinjau & Kirim',
    icon: Wallet,
  },
  {
    id: 4,
    short: 'Konfirmasi',
    title: 'Tinjau & Persetujuan',
    subtitle: 'Periksa ringkasan isian dan konfirmasi data.',
    nextHint: 'Selesai',
    icon: ClipboardCheck,
  },
] as const

const RATE_NOTE_EXAMPLES = [
  'Tertarik membangun aplikasi web internal, dashboard operasional, atau landing page bisnis. Kurang berminat pada desain grafis murni.',
  'Fokus mengerjakan pengujian QA (manual & dokumentasi bug), UAT bersama klien, serta validasi rilis sebelum tayang.',
  'Terbuka untuk proyek integrasi API (WhatsApp, payment gateway) dan perbaikan bug sistem yang sudah berjalan, kerja remote paruh waktu.',
] as const

const currentStep = ref(1)
const draftRestored = ref(false)
const draftSavedAt = ref('')
const hydratedFromServerOrDraft = ref(false)

const form = reactive<TalentOnboardingFormValues>({
  full_name: auth.user?.name ?? '',
  whatsapp: '',
  city: '',
  background: 'non_tech' as TalentBackground,
  role_interest: 'solution_engineer' as TalentRoleInterest,
  experience_summary: '',
  device_specs: '',
  weekly_hours: 10,
  motivation: '',
  portfolio_url: '',
  expected_rate_amount: '',
  expected_rate_unit: 'per_project' as TalentRateUnit,
  rate_notes: '',
  is_age_18_plus: false,
  consent_selection_data: false,
  consent_client_sharing: false,
})

interface FieldErrors {
  full_name?: string
  whatsapp?: string
  city?: string
  weekly_hours?: string
  device_specs?: string
  motivation?: string
  portfolio_url?: string
  expected_rate_amount?: string
  consents?: string
}

const fieldErrors = reactive<FieldErrors>({})
const apiError = ref('')
const submitSuccess = ref('')

const userDraftKey = computed(() => auth.user?.id || auth.user?.email || 'anonymous')
const activeBatch = computed(() => portalQuery.data.value?.active_batch ?? null)
const existingApp = computed(() => portalQuery.data.value?.application ?? null)
const isEditingExisting = computed(() => Boolean(existingApp.value))
const isLockedForResubmit = computed(() =>
  Boolean(existingApp.value && existingApp.value.status !== 'registered'),
)
const activeStepMeta = computed(() => WIZARD_STEPS[currentStep.value - 1] ?? WIZARD_STEPS[0])

const parsedRateAmount = computed(() => {
  const digits = String(form.expected_rate_amount).replace(/[^\d]/g, '')
  return digits ? Number.parseInt(digits, 10) : 0
})

const ratePreview = computed(() =>
  parsedRateAmount.value > 0
    ? formatExpectedRate(parsedRateAmount.value, form.expected_rate_unit)
    : '',
)

const isStep1Complete = computed(() => {
  const phoneLen = extractIndonesianLocalDigits(form.whatsapp).length
  return Boolean(form.full_name.trim() && phoneLen >= 9 && phoneLen <= 13 && form.city.trim())
})

const isStep2Complete = computed(() => {
  return Boolean(
    form.background &&
    form.role_interest &&
    form.weekly_hours >= 1 &&
    form.weekly_hours <= 80 &&
    form.device_specs.trim() &&
    form.motivation.trim(),
  )
})

const isStep3Complete = computed(
  () => parsedRateAmount.value > 0 && Boolean(form.expected_rate_unit),
)

const isStep4Complete = computed(
  () => isEditingExisting.value || (form.is_age_18_plus && form.consent_selection_data),
)

function stepIsDone(stepId: number): boolean {
  if (stepId === 1) return isStep1Complete.value
  if (stepId === 2) return isStep2Complete.value
  if (stepId === 3) return isStep3Complete.value
  return isStep4Complete.value
}

// Honest progress percentage derived strictly from completed required items (1:1 with progress bar width).
const progressPercent = computed(() => {
  const phoneLen = extractIndonesianLocalDigits(form.whatsapp).length
  const checks = [
    Boolean(form.full_name.trim()),
    phoneLen >= 9 && phoneLen <= 13,
    Boolean(form.city.trim()),
    Boolean(form.device_specs.trim()),
    Boolean(form.motivation.trim()),
    parsedRateAmount.value > 0,
    isEditingExisting.value || form.is_age_18_plus,
    isEditingExisting.value || form.consent_selection_data,
  ]
  const filled = checks.filter(Boolean).length
  return Math.round((filled / checks.length) * 100)
})

// Clear inline errors immediately when the user edits the field.
watch(
  () => form.full_name,
  () => {
    fieldErrors.full_name = undefined
  },
)
watch(
  () => form.whatsapp,
  () => {
    fieldErrors.whatsapp = undefined
  },
)
watch(
  () => form.city,
  () => {
    fieldErrors.city = undefined
  },
)
watch(
  () => form.weekly_hours,
  () => {
    fieldErrors.weekly_hours = undefined
  },
)
watch(
  () => form.device_specs,
  () => {
    fieldErrors.device_specs = undefined
  },
)
watch(
  () => form.motivation,
  () => {
    fieldErrors.motivation = undefined
  },
)
watch(
  () => form.portfolio_url,
  () => {
    fieldErrors.portfolio_url = undefined
  },
)
watch(
  () => form.expected_rate_amount,
  () => {
    fieldErrors.expected_rate_amount = undefined
  },
)
watch([() => form.is_age_18_plus, () => form.consent_selection_data], () => {
  fieldErrors.consents = undefined
})

// Hydrate from server application (if already registered) or localStorage draft (if unfinished).
watch(
  () => portalQuery.data.value,
  (data) => {
    if (!data || hydratedFromServerOrDraft.value) return
    hydratedFromServerOrDraft.value = true

    const app = data.application
    if (app) {
      form.full_name = app.full_name
      form.whatsapp = toCanonicalIndonesianPhone(app.whatsapp) || app.whatsapp
      form.city = app.city
      form.background = app.background
      form.role_interest = app.role_interest === 'qa' ? 'qa' : 'solution_engineer'
      form.experience_summary = app.experience_summary
      form.device_specs = app.device_specs
      form.weekly_hours = app.weekly_hours
      form.motivation = app.motivation
      form.portfolio_url = app.portfolio_url
      form.expected_rate_amount = String(app.expected_rate_amount)
      form.expected_rate_unit = app.expected_rate_unit
      form.rate_notes = app.rate_notes
      form.is_age_18_plus = app.is_age_18_plus
      form.consent_selection_data = app.consent_selection_data
      form.consent_client_sharing = app.consent_client_sharing
      return
    }

    const saved = loadOnboardingDraft(userDraftKey.value)
    if (saved) {
      Object.assign(form, saved.values)
      if (!form.full_name && auth.user?.name) form.full_name = auth.user.name
      currentStep.value = saved.step
      draftRestored.value = true
      draftSavedAt.value = saved.updatedAt
    } else if (!form.full_name && auth.user?.name) {
      form.full_name = auth.user.name
    }
  },
  { immediate: true },
)

watch(
  [() => ({ ...form }), currentStep],
  () => {
    if (!hydratedFromServerOrDraft.value || isEditingExisting.value) return
    const saved = saveOnboardingDraft(userDraftKey.value, currentStep.value, form)
    draftSavedAt.value = saved.updatedAt
  },
  { deep: true },
)

function clearFieldErrors() {
  fieldErrors.full_name = undefined
  fieldErrors.whatsapp = undefined
  fieldErrors.city = undefined
  fieldErrors.weekly_hours = undefined
  fieldErrors.device_specs = undefined
  fieldErrors.motivation = undefined
  fieldErrors.portfolio_url = undefined
  fieldErrors.expected_rate_amount = undefined
  fieldErrors.consents = undefined
  apiError.value = ''
}

function resetDraft() {
  clearOnboardingDraft(userDraftKey.value)
  form.full_name = auth.user?.name ?? ''
  form.whatsapp = ''
  form.city = ''
  form.background = 'non_tech'
  form.role_interest = 'solution_engineer'
  form.experience_summary = ''
  form.device_specs = ''
  form.weekly_hours = 10
  form.motivation = ''
  form.portfolio_url = ''
  form.expected_rate_amount = ''
  form.expected_rate_unit = 'per_project'
  form.rate_notes = ''
  form.is_age_18_plus = false
  form.consent_selection_data = false
  form.consent_client_sharing = false
  currentStep.value = 1
  draftRestored.value = false
  draftSavedAt.value = ''
  clearFieldErrors()
}

function validateStep(stepId: number): boolean {
  clearFieldErrors()

  if (stepId === 1) {
    let valid = true
    if (!form.full_name.trim()) {
      fieldErrors.full_name = 'Nama lengkap wajib diisi.'
      valid = false
    }
    const localDigits = extractIndonesianLocalDigits(form.whatsapp)
    if (localDigits.length < 9 || localDigits.length > 13) {
      fieldErrors.whatsapp = 'Masukkan 9-13 digit nomor WhatsApp Indonesia setelah +62.'
      valid = false
    }
    if (!form.city.trim()) {
      fieldErrors.city = 'Pilih kota atau kabupaten domisili Anda.'
      valid = false
    }
    return valid
  }

  if (stepId === 2) {
    let valid = true
    if (!form.weekly_hours || form.weekly_hours < 1 || form.weekly_hours > 80) {
      fieldErrors.weekly_hours = 'Isi antara 1 sampai 80 jam per minggu.'
      valid = false
    }
    if (!form.device_specs.trim()) {
      fieldErrors.device_specs = 'Spesifikasi perangkat dan koneksi internet wajib diisi.'
      valid = false
    }
    if (!form.motivation.trim()) {
      fieldErrors.motivation = 'Tuliskan alasan Anda mengikuti Bootcamp Zero to Project.'
      valid = false
    }
    if (form.portfolio_url.trim() && !/^https?:\/\/.+/i.test(form.portfolio_url.trim())) {
      fieldErrors.portfolio_url = 'Tautan portofolio harus diawali https:// atau http://'
      valid = false
    }
    return valid
  }

  if (stepId === 3) {
    if (parsedRateAmount.value <= 0) {
      fieldErrors.expected_rate_amount =
        'Masukkan nominal harapan rate dalam Rupiah (lebih dari 0).'
      return false
    }
    return true
  }

  if (stepId === 4) {
    if (!isEditingExisting.value && (!form.is_age_18_plus || !form.consent_selection_data)) {
      fieldErrors.consents =
        'Centang pernyataan usia 18+ dan persetujuan pemrosesan data seleksi untuk melanjutkan.'
      return false
    }
    return true
  }

  return true
}

function goNext() {
  if (!validateStep(currentStep.value)) return
  if (currentStep.value < 4) {
    currentStep.value += 1
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

function goPrev() {
  clearFieldErrors()
  if (currentStep.value > 1) {
    currentStep.value -= 1
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

function jumpToStep(target: number) {
  clearFieldErrors()
  if (target <= currentStep.value) {
    currentStep.value = target
    return
  }
  for (let s = currentStep.value; s < target; s += 1) {
    if (!validateStep(s)) {
      currentStep.value = s
      return
    }
  }
  currentStep.value = target
}

function applyRateNoteExample(example: string) {
  form.rate_notes = example
}

const isSaving = computed(() => submitMutation.isPending.value || updateMutation.isPending.value)

const isRegistrationClosedForNew = computed(
  () =>
    !portalQuery.isPending.value &&
    !isEditingExisting.value &&
    activeBatch.value?.is_registration_open === false,
)

function extractApiError(err: unknown): string {
  const maybe = err as { response?: { data?: { message?: string } } }
  return maybe?.response?.data?.message || 'Gagal menyimpan formulir. Coba lagi beberapa saat.'
}

async function handleSubmit() {
  submitSuccess.value = ''
  apiError.value = ''
  for (const s of [1, 2, 3, 4]) {
    if (!validateStep(s)) {
      currentStep.value = s
      return
    }
  }

  const canonicalPhone = toCanonicalIndonesianPhone(form.whatsapp) || form.whatsapp.trim()

  try {
    if (isLockedForResubmit.value) {
      await updateMutation.mutateAsync({
        full_name: form.full_name.trim(),
        whatsapp: canonicalPhone,
        city: form.city.trim(),
        background: form.background,
        role_interest: form.role_interest,
        experience_summary: form.experience_summary.trim(),
        device_specs: form.device_specs.trim(),
        weekly_hours: Number(form.weekly_hours),
        motivation: form.motivation.trim(),
        portfolio_url: form.portfolio_url.trim(),
        expected_rate_amount: parsedRateAmount.value,
        expected_rate_unit: form.expected_rate_unit,
        rate_notes: form.rate_notes.trim(),
        consent_client_sharing: form.consent_client_sharing,
      })
      submitSuccess.value = 'Profil pendaftaran dan harapan rate freelance berhasil diperbarui.'
      return
    }

    await submitMutation.mutateAsync({
      batch_id: activeBatch.value?.id,
      full_name: form.full_name.trim(),
      whatsapp: canonicalPhone,
      city: form.city.trim(),
      background: form.background,
      role_interest: form.role_interest,
      experience_summary: form.experience_summary.trim(),
      device_specs: form.device_specs.trim(),
      weekly_hours: Number(form.weekly_hours),
      motivation: form.motivation.trim(),
      portfolio_url: form.portfolio_url.trim(),
      expected_rate_amount: parsedRateAmount.value,
      expected_rate_unit: form.expected_rate_unit,
      rate_notes: form.rate_notes.trim(),
      is_age_18_plus: form.is_age_18_plus,
      consent_selection_data: form.consent_selection_data,
      consent_client_sharing: form.consent_client_sharing,
    })
    clearOnboardingDraft(userDraftKey.value)
    draftRestored.value = false
    submitSuccess.value = 'Pendaftaran onboarding talent Anda berhasil tersimpan.'
    await router.push({ name: 'talent-status' })
  } catch (err) {
    apiError.value = extractApiError(err)
  }
}
</script>

<template>
  <div class="mx-auto max-w-6xl space-y-6 pb-12">
    <!-- Brand-Cohesive Hero Banner with 100% Honest Progress Bar -->
    <section
      class="rounded-3xl bg-gradient-to-r from-[#0B2B6B] via-[#0369A1] to-[#0F766E] p-6 text-white shadow-lg shadow-sky-950/15 sm:p-7"
    >
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="max-w-2xl">
          <span
            class="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-sky-50"
          >
            <span class="size-1.5 rounded-full bg-[#2DD4BF]" aria-hidden="true" />
            {{ activeBatch?.title || 'Bootcamp Zero to Project: Batch 1' }}
          </span>
          <h1 class="mt-3 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Onboarding Registrasi Talent
          </h1>
          <p class="mt-1.5 text-sm leading-relaxed text-sky-100">
            Lengkapi profil, kesiapan belajar, dan ekspektasi rate freelance dalam 4 langkah
            singkat. Isian tersimpan otomatis sehingga bisa dilanjutkan kapan saja.
          </p>
        </div>

        <div class="flex flex-col items-end gap-2">
          <div
            class="rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 text-right backdrop-blur-xs"
          >
            <p class="text-[11px] font-semibold uppercase tracking-wider text-sky-100">
              Kelengkapan Data
            </p>
            <p class="text-2xl font-extrabold tabular-nums text-white">{{ progressPercent }}%</p>
          </div>
          <span
            v-if="draftSavedAt && !isEditingExisting"
            class="inline-flex items-center gap-1.5 text-xs font-medium text-teal-100"
          >
            <Save class="size-3.5" aria-hidden="true" />
            Draf tersimpan otomatis
          </span>
        </div>
      </div>

      <!-- Honest 1:1 Progress Bar in Luminous Sky-Mint Brand Palette -->
      <div class="mt-5">
        <div
          class="h-2 w-full overflow-hidden rounded-full bg-white/20"
          role="progressbar"
          :aria-valuenow="progressPercent"
          aria-valuemin="0"
          aria-valuemax="100"
          aria-label="Persentase kelengkapan formulir onboarding"
        >
          <div
            class="h-full rounded-full bg-gradient-to-r from-[#7DD3FC] to-[#2DD4BF] transition-all duration-300"
            :style="{ width: `${progressPercent}%` }"
          />
        </div>
      </div>
    </section>

    <!-- Registration Closed Guard for New Applicants -->
    <section
      v-if="isRegistrationClosedForNew"
      data-testid="onboarding-registration-closed"
      class="rounded-3xl border border-rose-200 bg-white p-8 text-center shadow-xs dark:border-rose-900/60 dark:bg-gray-950"
    >
      <div
        class="mx-auto grid size-14 place-items-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300"
      >
        <Lock class="size-6" aria-hidden="true" />
      </div>
      <h2 class="mt-4 text-lg font-extrabold text-gray-950 dark:text-white">
        Pendaftaran Batch Ini Telah Ditutup
      </h2>
      <p class="mx-auto mt-1.5 max-w-lg text-sm text-gray-600 dark:text-gray-300">
        Periode pendaftaran untuk {{ activeBatch?.title || 'batch aktif' }} sudah tidak menerima
        pendaftaran baru. Nantikan pembukaan batch berikutnya di halaman status Anda.
      </p>
      <RouterLink
        :to="{ name: 'talent-status' }"
        class="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0369A1] px-6 text-sm font-bold text-white hover:bg-[#075985]"
      >
        <span>Kembali ke Status &amp; Tahapan</span>
        <ArrowRight class="size-4" aria-hidden="true" />
      </RouterLink>
    </section>

    <template v-else>
      <!-- Restored Draft / Existing Registration Notices -->
      <div
        v-if="draftRestored && !isEditingExisting"
        class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-200 bg-sky-50/80 px-4 py-3 text-sm text-sky-950 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-100"
      >
        <p class="font-medium">
          Draf isian sebelumnya dipulihkan otomatis pada tahap
          <strong>{{ activeStepMeta.title }}</strong
          >.
        </p>
        <button
          type="button"
          class="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-sky-300 bg-white px-3 text-xs font-bold text-[#0369A1] hover:bg-sky-50 dark:border-sky-800 dark:bg-gray-950 dark:text-sky-300"
          @click="resetDraft"
        >
          <RotateCcw class="size-3.5" aria-hidden="true" />
          Mulai Ulang Draf
        </button>
      </div>

      <div
        v-if="existingApp"
        class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal-200 bg-teal-50/80 p-4 text-sm text-teal-950 dark:border-teal-900/50 dark:bg-teal-950/30 dark:text-teal-100"
      >
        <div class="flex items-start gap-2.5">
          <CheckCircle2
            class="mt-0.5 size-5 shrink-0 text-teal-700 dark:text-teal-300"
            aria-hidden="true"
          />
          <div>
            <p class="font-bold">Anda sudah terdaftar di {{ existingApp.batch_title }}</p>
            <p class="mt-0.5 text-xs">
              Perubahan data kontak, domisili, atau harapan rate freelance akan langsung diperbarui.
            </p>
          </div>
        </div>
        <RouterLink
          :to="{ name: 'talent-status' }"
          class="inline-flex min-h-10 items-center rounded-xl border border-teal-300 bg-white px-3.5 text-xs font-bold text-teal-900 hover:bg-teal-50 dark:border-teal-800 dark:bg-gray-950 dark:text-teal-200"
        >
          Lihat Status &amp; Tahapan
        </RouterLink>
      </div>

      <!-- Loading / Error / Closed Batch States -->
      <div
        v-if="portalQuery.isPending.value"
        class="rounded-2xl border bg-white p-8 text-center text-sm text-gray-600 dark:bg-gray-950 dark:text-gray-300"
      >
        Memuat data batch dan formulir onboarding Anda...
      </div>

      <div
        v-else-if="portalQuery.isError.value"
        role="alert"
        class="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200"
      >
        <p class="font-bold">Gagal memuat data pendaftaran</p>
        <p class="mt-1">Periksa koneksi internet Anda lalu muat ulang halaman ini.</p>
        <BaseButton class="mt-3" variant="secondary" @click="portalQuery.refetch()">
          Muat Ulang
        </BaseButton>
      </div>

      <div
        v-else-if="!activeBatch && !existingApp"
        class="rounded-2xl border bg-white p-6 dark:bg-gray-950"
      >
        <h2 class="text-base font-bold text-gray-900 dark:text-white">
          Belum ada batch pendaftaran yang dibuka saat ini
        </h2>
        <p class="mt-1 text-sm text-gray-600 dark:text-gray-400">
          Akun Anda sudah tercatat. Kembali lagi saat pendaftaran batch berikutnya dibuka.
        </p>
      </div>

      <!-- Proportional 2-Column Desktop Layout: Left Sticky Stepper Rail + Right Wide Form Canvas -->
      <div v-else class="grid items-start gap-6 lg:grid-cols-12">
        <!-- Mobile Adaptive Horizontal Stepper (< lg) -->
        <nav aria-label="Tahapan formulir" class="min-w-0 lg:hidden">
          <ol class="grid grid-cols-4 gap-1.5 sm:gap-2">
            <li v-for="step in WIZARD_STEPS" :key="step.id" class="min-w-0">
              <button
                type="button"
                class="flex w-full min-w-0 flex-col items-center gap-1 rounded-2xl border px-1.5 py-2.5 text-center transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#0369A1]"
                :class="
                  currentStep === step.id
                    ? 'border-[#0369A1] bg-sky-50 text-[#0369A1] dark:border-sky-400 dark:bg-sky-950/50 dark:text-sky-200'
                    : stepIsDone(step.id)
                      ? 'border-teal-200 bg-teal-50/70 text-teal-800 dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-200'
                      : 'border-gray-200 bg-white text-gray-500 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-400'
                "
                :aria-current="currentStep === step.id ? 'step' : undefined"
                @click="jumpToStep(step.id)"
              >
                <span
                  class="grid size-7 place-items-center rounded-full text-xs font-extrabold tabular-nums"
                  :class="
                    currentStep === step.id
                      ? 'bg-[#0369A1] text-white'
                      : stepIsDone(step.id)
                        ? 'bg-[#0F766E] text-white'
                        : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'
                  "
                >
                  <Check
                    v-if="stepIsDone(step.id) && currentStep !== step.id"
                    class="size-3.5"
                    aria-hidden="true"
                  />
                  <span v-else>{{ step.id }}</span>
                </span>
                <span class="max-w-full truncate text-[11px] font-bold">{{ step.short }}</span>
              </button>
            </li>
          </ol>
        </nav>

        <!-- Desktop Sticky Context & Vertical Stepper Rail (4 cols) -->
        <aside class="hidden lg:sticky lg:top-24 lg:col-span-4 lg:block">
          <nav
            aria-label="Navigasi langkah onboarding"
            class="rounded-3xl border border-gray-200 bg-white p-5 shadow-xs dark:border-gray-800 dark:bg-gray-950"
          >
            <p
              class="px-2 text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400"
            >
              Tahap Pendaftaran
            </p>

            <ol class="mt-4 space-y-2">
              <li v-for="step in WIZARD_STEPS" :key="step.id">
                <button
                  type="button"
                  class="relative flex w-full items-start gap-3.5 rounded-2xl border p-3.5 text-left transition-all outline-none focus-visible:ring-2 focus-visible:ring-[#0369A1]"
                  :class="
                    currentStep === step.id
                      ? 'border-[#0369A1]/40 bg-sky-50/80 shadow-xs before:absolute before:top-3 before:bottom-3 before:left-0 before:w-1 before:rounded-r-full before:bg-[#0369A1] dark:border-sky-500/40 dark:bg-sky-950/40 dark:before:bg-sky-400'
                      : stepIsDone(step.id)
                        ? 'border-teal-200/80 bg-teal-50/40 hover:bg-teal-50/80 dark:border-teal-900/50 dark:bg-teal-950/20'
                        : 'border-transparent hover:bg-gray-50 dark:hover:bg-gray-900'
                  "
                  :aria-current="currentStep === step.id ? 'step' : undefined"
                  @click="jumpToStep(step.id)"
                >
                  <span
                    class="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl text-xs font-extrabold tabular-nums"
                    :class="
                      currentStep === step.id
                        ? 'bg-[#0369A1] text-white'
                        : stepIsDone(step.id)
                          ? 'bg-[#0F766E] text-white'
                          : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'
                    "
                  >
                    <Check
                      v-if="stepIsDone(step.id) && currentStep !== step.id"
                      class="size-4"
                      aria-hidden="true"
                    />
                    <span v-else>{{ step.id }}</span>
                  </span>
                  <span class="min-w-0">
                    <span
                      class="block text-sm font-bold"
                      :class="
                        currentStep === step.id
                          ? 'text-[#0B2B6B] dark:text-sky-200'
                          : 'text-gray-900 dark:text-white'
                      "
                    >
                      {{ step.title }}
                    </span>
                    <span
                      class="mt-0.5 block text-xs leading-relaxed text-gray-500 dark:text-gray-400"
                    >
                      {{ step.subtitle }}
                    </span>
                  </span>
                </button>
              </li>
            </ol>

            <div
              class="mt-5 rounded-2xl border border-gray-100 bg-gray-50 p-3.5 text-xs leading-relaxed text-gray-600 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300"
            >
              <p class="font-bold text-gray-900 dark:text-white">Privasi Terjaga</p>
              <p class="mt-1">
                Data pendaftaran dan harapan rate freelance Anda bersifat privat dan tidak pernah
                ditampilkan ke peserta lain.
              </p>
            </div>
          </nav>
        </aside>

        <!-- Main Form Card (8 cols) -->
        <form
          class="min-w-0 rounded-3xl border border-gray-200 bg-white p-5 shadow-xs dark:border-gray-800 dark:bg-gray-950 sm:p-8 lg:col-span-8"
          novalidate
          @submit.prevent="currentStep === 4 ? handleSubmit() : goNext()"
        >
          <!-- Single Clean Card Header (No duplicate CTA, No repeated step counters) -->
          <div class="flex items-center gap-3.5 border-b border-gray-100 pb-5 dark:border-gray-800">
            <span
              class="grid size-11 shrink-0 place-items-center rounded-2xl bg-sky-50 text-[#0369A1] dark:bg-sky-950/60 dark:text-sky-300"
            >
              <component :is="activeStepMeta.icon" class="size-5" aria-hidden="true" />
            </span>
            <div>
              <h2 class="text-lg font-extrabold text-gray-900 dark:text-white sm:text-xl">
                {{ activeStepMeta.title }}
              </h2>
              <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                {{ activeStepMeta.subtitle }}
              </p>
            </div>
          </div>

          <!-- STEP 1: IDENTITAS & KONTAK -->
          <div v-if="currentStep === 1" class="mt-6 space-y-5">
            <div class="grid gap-5 sm:grid-cols-2">
              <!-- Locked Google Email with Verified Badge & Lock Icon -->
              <div>
                <div class="flex items-center justify-between gap-2">
                  <label
                    for="talent-email"
                    class="block text-sm font-semibold text-gray-800 dark:text-gray-100"
                  >
                    Email Akun Google
                  </label>
                  <span
                    class="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800 dark:bg-teal-950/60 dark:text-teal-200"
                  >
                    <ShieldCheck class="size-3" aria-hidden="true" />
                    Terverifikasi
                  </span>
                </div>
                <div class="relative mt-1.5">
                  <Lock
                    class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-gray-400"
                    aria-hidden="true"
                  />
                  <input
                    id="talent-email"
                    type="email"
                    :value="auth.user?.email || existingApp?.email || ''"
                    readonly
                    aria-readonly="true"
                    class="min-h-11 w-full cursor-not-allowed rounded-xl border border-gray-200 bg-gray-50 py-2.5 pr-3.5 pl-10 text-sm text-gray-600 outline-none dark:border-gray-800 dark:bg-gray-900 dark:text-gray-400"
                  />
                </div>
                <p class="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
                  Terisi otomatis dari akun Google Anda.
                </p>
              </div>

              <div>
                <label
                  for="talent-full-name"
                  class="block text-sm font-semibold text-gray-800 dark:text-gray-100"
                >
                  Nama Lengkap <span class="text-red-600">*</span>
                </label>
                <input
                  id="talent-full-name"
                  v-model="form.full_name"
                  type="text"
                  maxlength="150"
                  placeholder="Nama sesuai identitas"
                  :aria-invalid="fieldErrors.full_name ? 'true' : undefined"
                  class="mt-1.5 min-h-11 w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm outline-none focus:ring-4 dark:bg-gray-900"
                  :class="
                    fieldErrors.full_name
                      ? 'border-red-500 focus:border-red-600 focus:ring-red-500/15'
                      : 'border-gray-300 focus:border-[#0369A1] focus:ring-[#0369A1]/15 dark:border-gray-700'
                  "
                />
                <p
                  v-if="fieldErrors.full_name"
                  role="alert"
                  class="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-300"
                >
                  <AlertCircle class="size-3.5 shrink-0" aria-hidden="true" />
                  <span>{{ fieldErrors.full_name }}</span>
                </p>
              </div>
            </div>

            <PhoneIDField
              id="talent-whatsapp"
              v-model="form.whatsapp"
              :error="fieldErrors.whatsapp"
            />

            <CityCombobox id="talent-city" v-model="form.city" :error="fieldErrors.city" />
          </div>

          <!-- STEP 2: LATAR BELAKANG & KESIAPAN -->
          <div v-else-if="currentStep === 2" class="mt-6 space-y-5">
            <div>
              <span class="block text-sm font-semibold text-gray-800 dark:text-gray-100">
                Pilih Fokus Peran Utama <span class="text-red-600">*</span>
              </span>
              <div class="mt-2 grid gap-3 sm:grid-cols-2">
                <label
                  v-for="opt in ROLE_INTEREST_OPTIONS"
                  :key="opt.value"
                  class="flex cursor-pointer flex-col rounded-2xl border-2 p-4 transition-all"
                  :class="
                    form.role_interest === opt.value
                      ? 'border-[#0369A1] bg-sky-50/70 dark:border-sky-400 dark:bg-sky-950/40'
                      : 'border-gray-200 hover:border-sky-300 dark:border-gray-800 dark:hover:border-sky-800'
                  "
                >
                  <div class="flex items-center gap-2.5">
                    <input
                      v-model="form.role_interest"
                      type="radio"
                      name="role_interest"
                      :value="opt.value"
                      class="size-4 accent-[#0369A1]"
                    />
                    <span class="text-sm font-bold text-gray-900 dark:text-white">
                      {{ opt.label }}
                    </span>
                  </div>
                  <span class="mt-1.5 text-xs leading-relaxed text-gray-600 dark:text-gray-300">
                    {{ opt.summary }}
                  </span>
                </label>
              </div>
            </div>

            <div class="grid gap-5 sm:grid-cols-2">
              <div>
                <label
                  for="talent-bg"
                  class="block text-sm font-semibold text-gray-800 dark:text-gray-100"
                >
                  Latar Belakang Saat Ini <span class="text-red-600">*</span>
                </label>
                <select
                  id="talent-bg"
                  v-model="form.background"
                  class="mt-1.5 min-h-11 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0369A1] focus:ring-4 focus:ring-[#0369A1]/15 dark:border-gray-700 dark:bg-gray-900"
                >
                  <option v-for="opt in BACKGROUND_OPTIONS" :key="opt.value" :value="opt.value">
                    {{ opt.label }}
                  </option>
                </select>
              </div>

              <div>
                <label
                  for="talent-hours"
                  class="block text-sm font-semibold text-gray-800 dark:text-gray-100"
                >
                  Jam Luang per Minggu <span class="text-red-600">*</span>
                </label>
                <input
                  id="talent-hours"
                  v-model.number="form.weekly_hours"
                  type="number"
                  min="1"
                  max="80"
                  :aria-invalid="fieldErrors.weekly_hours ? 'true' : undefined"
                  class="mt-1.5 min-h-11 w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm font-semibold tabular-nums outline-none focus:ring-4 dark:bg-gray-900"
                  :class="
                    fieldErrors.weekly_hours
                      ? 'border-red-500 focus:border-red-600 focus:ring-red-500/15'
                      : 'border-gray-300 focus:border-[#0369A1] focus:ring-[#0369A1]/15 dark:border-gray-700'
                  "
                />
                <p
                  v-if="fieldErrors.weekly_hours"
                  role="alert"
                  class="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-300"
                >
                  <AlertCircle class="size-3.5 shrink-0" aria-hidden="true" />
                  <span>{{ fieldErrors.weekly_hours }}</span>
                </p>
                <p v-else class="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
                  Disarankan minimal 10 jam/minggu (5 jam tatap muka + 5 jam praktik).
                </p>
              </div>
            </div>

            <div class="grid gap-5 sm:grid-cols-2">
              <div>
                <label
                  for="talent-device"
                  class="block text-sm font-semibold text-gray-800 dark:text-gray-100"
                >
                  Perangkat &amp; Koneksi <span class="text-red-600">*</span>
                </label>
                <input
                  id="talent-device"
                  v-model="form.device_specs"
                  type="text"
                  maxlength="500"
                  placeholder="Contoh: Laptop i5 RAM 8GB, Windows 11, WiFi rumah"
                  :aria-invalid="fieldErrors.device_specs ? 'true' : undefined"
                  class="mt-1.5 min-h-11 w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm outline-none focus:ring-4 dark:bg-gray-900"
                  :class="
                    fieldErrors.device_specs
                      ? 'border-red-500 focus:border-red-600 focus:ring-red-500/15'
                      : 'border-gray-300 focus:border-[#0369A1] focus:ring-[#0369A1]/15 dark:border-gray-700'
                  "
                />
                <p
                  v-if="fieldErrors.device_specs"
                  role="alert"
                  class="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-300"
                >
                  <AlertCircle class="size-3.5 shrink-0" aria-hidden="true" />
                  <span>{{ fieldErrors.device_specs }}</span>
                </p>
              </div>

              <div>
                <label
                  for="talent-portfolio"
                  class="block text-sm font-semibold text-gray-800 dark:text-gray-100"
                >
                  Tautan GitHub / Portofolio (opsional)
                </label>
                <input
                  id="talent-portfolio"
                  v-model="form.portfolio_url"
                  type="url"
                  maxlength="500"
                  placeholder="https://github.com/username"
                  :aria-invalid="fieldErrors.portfolio_url ? 'true' : undefined"
                  class="mt-1.5 min-h-11 w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm outline-none focus:ring-4 dark:bg-gray-900"
                  :class="
                    fieldErrors.portfolio_url
                      ? 'border-red-500 focus:border-red-600 focus:ring-red-500/15'
                      : 'border-gray-300 focus:border-[#0369A1] focus:ring-[#0369A1]/15 dark:border-gray-700'
                  "
                />
                <p
                  v-if="fieldErrors.portfolio_url"
                  role="alert"
                  class="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-300"
                >
                  <AlertCircle class="size-3.5 shrink-0" aria-hidden="true" />
                  <span>{{ fieldErrors.portfolio_url }}</span>
                </p>
              </div>
            </div>

            <div>
              <label
                for="talent-exp"
                class="block text-sm font-semibold text-gray-800 dark:text-gray-100"
              >
                Pengalaman Terkait (opsional)
              </label>
              <textarea
                id="talent-exp"
                v-model="form.experience_summary"
                rows="2"
                maxlength="2000"
                placeholder="Ceritakan singkat pengalaman kerja, proyek kecil, atau tools yang pernah Anda gunakan."
                class="mt-1.5 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0369A1] focus:ring-4 focus:ring-[#0369A1]/15 dark:border-gray-700 dark:bg-gray-900"
              />
            </div>

            <div>
              <label
                for="talent-motivation"
                class="block text-sm font-semibold text-gray-800 dark:text-gray-100"
              >
                Alasan Mengikuti Bootcamp Zero to Project <span class="text-red-600">*</span>
              </label>
              <textarea
                id="talent-motivation"
                v-model="form.motivation"
                rows="3"
                maxlength="3000"
                placeholder="Apa target yang ingin Anda capai setelah menuntaskan modul, asesmen, dan proyek internal pertama?"
                :aria-invalid="fieldErrors.motivation ? 'true' : undefined"
                class="mt-1.5 w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm outline-none focus:ring-4 dark:bg-gray-900"
                :class="
                  fieldErrors.motivation
                    ? 'border-red-500 focus:border-red-600 focus:ring-red-500/15'
                    : 'border-gray-300 focus:border-[#0369A1] focus:ring-[#0369A1]/15 dark:border-gray-700'
                "
              />
              <p
                v-if="fieldErrors.motivation"
                role="alert"
                class="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-300"
              >
                <AlertCircle class="size-3.5 shrink-0" aria-hidden="true" />
                <span>{{ fieldErrors.motivation }}</span>
              </p>
            </div>
          </div>

          <!-- STEP 3: HARAPAN RATE FREELANCE -->
          <div v-else-if="currentStep === 3" class="mt-6 space-y-5">
            <div
              class="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-sky-200 bg-sky-50/70 p-4 text-xs leading-relaxed text-[#075985] dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-200"
            >
              <div class="flex items-start gap-2.5">
                <Info class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <p>
                  Angka ini <strong>tidak mengurangi nilai seleksi</strong> dan tidak dipakai
                  mencari tarif termurah. Data ini membantu tim menyusun kartu tarif proyek
                  freelance yang adil sesuai level.
                </p>
              </div>
              <span
                class="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-gray-700 shadow-xs dark:bg-gray-900 dark:text-gray-200"
              >
                <Lock class="size-3" aria-hidden="true" />
                Privat (Hanya Admin)
              </span>
            </div>

            <div>
              <span class="block text-sm font-semibold text-gray-800 dark:text-gray-100">
                Satuan Harapan Rate Freelance <span class="text-red-600">*</span>
              </span>
              <div class="mt-2 grid gap-3 sm:grid-cols-3">
                <label
                  v-for="opt in RATE_UNIT_OPTIONS"
                  :key="opt.value"
                  class="flex cursor-pointer flex-col rounded-2xl border-2 p-4 transition-all"
                  :class="
                    form.expected_rate_unit === opt.value
                      ? 'border-[#0369A1] bg-sky-50/70 dark:border-sky-400 dark:bg-sky-950/40'
                      : 'border-gray-200 hover:border-sky-300 dark:border-gray-800 dark:hover:border-sky-800'
                  "
                >
                  <div class="flex items-center gap-2">
                    <input
                      v-model="form.expected_rate_unit"
                      type="radio"
                      name="expected_rate_unit"
                      :value="opt.value"
                      class="size-4 accent-[#0369A1]"
                    />
                    <span class="text-sm font-bold text-gray-900 dark:text-white">
                      {{ opt.label }}
                    </span>
                  </div>
                  <span class="mt-1.5 text-xs leading-relaxed text-gray-600 dark:text-gray-300">
                    {{ opt.hint }}
                  </span>
                </label>
              </div>
            </div>

            <div>
              <label
                for="talent-rate-amount"
                class="block text-sm font-semibold text-gray-800 dark:text-gray-100"
              >
                Nominal Harapan Rate (Rupiah) <span class="text-red-600">*</span>
              </label>
              <div class="relative mt-1.5 max-w-md">
                <span
                  class="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm font-extrabold text-[#0369A1] dark:text-sky-300"
                >
                  Rp
                </span>
                <input
                  id="talent-rate-amount"
                  v-model="form.expected_rate_amount"
                  type="text"
                  inputmode="numeric"
                  placeholder="2500000"
                  :aria-invalid="fieldErrors.expected_rate_amount ? 'true' : undefined"
                  class="min-h-12 w-full rounded-xl border bg-white py-2.5 pr-4 pl-10 text-base font-bold tabular-nums outline-none focus:ring-4 dark:bg-gray-900"
                  :class="
                    fieldErrors.expected_rate_amount
                      ? 'border-red-500 focus:border-red-600 focus:ring-red-500/15'
                      : 'border-gray-300 focus:border-[#0369A1] focus:ring-[#0369A1]/15 dark:border-gray-700'
                  "
                />
              </div>
              <p
                v-if="fieldErrors.expected_rate_amount"
                role="alert"
                class="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-300"
              >
                <AlertCircle class="size-3.5 shrink-0" aria-hidden="true" />
                <span>{{ fieldErrors.expected_rate_amount }}</span>
              </p>
              <p
                v-else-if="ratePreview"
                class="mt-2 inline-flex items-center rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-[#0F766E] dark:bg-teal-950/50 dark:text-teal-200"
              >
                Ringkasan: {{ ratePreview }}
              </p>
            </div>

            <div>
              <label
                for="talent-rate-notes"
                class="block text-sm font-semibold text-gray-800 dark:text-gray-100"
              >
                Catatan Preferensi Proyek yang Diminati (opsional)
              </label>
              <textarea
                id="talent-rate-notes"
                v-model="form.rate_notes"
                rows="4"
                maxlength="1000"
                placeholder="Contoh: Saya tertarik mengerjakan aplikasi web operasional, dashboard admin, atau integrasi API secara remote. Kurang berminat pada proyek desain grafis murni atau pekerjaan onsite penuh waktu."
                class="mt-1.5 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed outline-none focus:border-[#0369A1] focus:ring-4 focus:ring-[#0369A1]/15 dark:border-gray-700 dark:bg-gray-900"
              />
              <div class="mt-2.5 space-y-1.5">
                <p class="text-xs font-semibold text-gray-600 dark:text-gray-400">
                  Klik contoh cepat untuk mengisi lalu sesuaikan dengan preferensi Anda:
                </p>
                <div class="flex flex-wrap gap-2">
                  <button
                    v-for="(sample, idx) in RATE_NOTE_EXAMPLES"
                    :key="idx"
                    type="button"
                    class="rounded-lg border border-sky-200 bg-sky-50/70 px-3 py-1.5 text-left text-xs font-semibold text-[#0369A1] hover:bg-sky-100 dark:border-sky-900/50 dark:bg-sky-950/40 dark:text-sky-200"
                    @click="applyRateNoteExample(sample)"
                  >
                    Contoh {{ idx + 1 }}:
                    {{
                      idx === 0
                        ? 'Web & Dashboard'
                        : idx === 1
                          ? 'Fokus QA & UAT'
                          : 'Integrasi API Remote'
                    }}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- STEP 4: TINJAU & PERSETUJUAN -->
          <div v-else class="mt-6 space-y-6">
            <div
              class="grid gap-4 rounded-2xl border border-gray-200 bg-gray-50/80 p-5 text-sm dark:border-gray-800 dark:bg-gray-900/60 sm:grid-cols-3"
            >
              <div>
                <div class="flex items-center justify-between">
                  <p
                    class="text-xs font-bold uppercase tracking-wider text-[#0369A1] dark:text-sky-300"
                  >
                    Identitas
                  </p>
                  <button
                    type="button"
                    class="text-xs font-bold text-[#0369A1] hover:underline dark:text-sky-300"
                    @click="currentStep = 1"
                  >
                    Ubah
                  </button>
                </div>
                <p class="mt-1.5 font-bold text-gray-900 dark:text-white">{{ form.full_name }}</p>
                <p class="text-xs text-gray-600 dark:text-gray-300">
                  {{ formatIndonesianPhoneDisplay(form.whatsapp) || form.whatsapp }}
                </p>
                <p class="text-xs text-gray-600 dark:text-gray-300">{{ form.city }}</p>
              </div>

              <div>
                <div class="flex items-center justify-between">
                  <p
                    class="text-xs font-bold uppercase tracking-wider text-[#0F766E] dark:text-teal-300"
                  >
                    Peran &amp; Waktu
                  </p>
                  <button
                    type="button"
                    class="text-xs font-bold text-[#0F766E] hover:underline dark:text-teal-300"
                    @click="currentStep = 2"
                  >
                    Ubah
                  </button>
                </div>
                <p class="mt-1.5 font-bold text-gray-900 dark:text-white">
                  {{ roleInterestLabel(form.role_interest) }}
                </p>
                <p class="text-xs text-gray-600 dark:text-gray-300">
                  {{ backgroundLabel(form.background) }}
                </p>
                <p class="text-xs font-semibold tabular-nums text-gray-700 dark:text-gray-200">
                  {{ form.weekly_hours }} jam / minggu
                </p>
              </div>

              <div>
                <div class="flex items-center justify-between">
                  <p
                    class="text-xs font-bold uppercase tracking-wider text-[#0369A1] dark:text-sky-300"
                  >
                    Harapan Rate
                  </p>
                  <button
                    type="button"
                    class="text-xs font-bold text-[#0369A1] hover:underline dark:text-sky-300"
                    @click="currentStep = 3"
                  >
                    Ubah
                  </button>
                </div>
                <p class="mt-1.5 font-extrabold tabular-nums text-gray-900 dark:text-white">
                  {{ ratePreview || '-' }}
                </p>
                <p
                  v-if="form.rate_notes"
                  class="mt-0.5 line-clamp-2 text-xs text-gray-600 dark:text-gray-300"
                >
                  {{ form.rate_notes }}
                </p>
              </div>
            </div>

            <div class="space-y-3.5 text-sm text-gray-700 dark:text-gray-300">
              <label
                class="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-3.5 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-900"
              >
                <input
                  v-model="form.is_age_18_plus"
                  type="checkbox"
                  :disabled="isEditingExisting"
                  class="mt-0.5 size-4 shrink-0 rounded accent-[#0F766E]"
                />
                <span>
                  Saya menyatakan berusia <strong>18 tahun ke atas</strong> dan siap mengikuti
                  aturan seleksi Bootcamp Zero to Project. <span class="text-red-600">*</span>
                </span>
              </label>

              <label
                class="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-3.5 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-900"
              >
                <input
                  v-model="form.consent_selection_data"
                  type="checkbox"
                  :disabled="isEditingExisting"
                  class="mt-0.5 size-4 shrink-0 rounded accent-[#0F766E]"
                />
                <span>
                  Saya menyetujui data pendaftaran di atas diproses oleh PT Zyad Technovation
                  Indonesia untuk keperluan seleksi dan pelaksanaan bootcamp.
                  <span class="text-red-600">*</span>
                </span>
              </label>

              <label
                class="flex cursor-pointer items-start gap-3 rounded-xl border border-dashed border-teal-300 bg-teal-50/40 p-4 dark:border-teal-800 dark:bg-teal-950/20"
              >
                <input
                  v-model="form.consent_client_sharing"
                  type="checkbox"
                  class="mt-0.5 size-4 shrink-0 rounded accent-[#0F766E]"
                />
                <span>
                  <strong class="text-gray-900 dark:text-white">Opsional (terpisah):</strong> Jika
                  saya lulus masuk Talent Pool, saya menyetujui ringkasan profil kompetensi saya
                  (tanpa rate privat atau kontak pribadi) ditawarkan ke klien proyek Zyad Cloud.
                  <span class="mt-1 block text-xs text-gray-600 dark:text-gray-400">
                    Tidak wajib dicentang untuk ikut bootcamp; nomor WhatsApp, email, dan rate Anda
                    tetap dirahasiakan dari klien.
                  </span>
                </span>
              </label>

              <p
                v-if="fieldErrors.consents"
                role="alert"
                class="flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-300"
              >
                <AlertCircle class="size-3.5 shrink-0" aria-hidden="true" />
                <span>{{ fieldErrors.consents }}</span>
              </p>
            </div>
          </div>

          <!-- Server-only API error / Success feedback (never duplicates inline field validation) -->
          <p
            v-if="apiError"
            role="alert"
            class="mt-5 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200"
          >
            <AlertCircle class="size-4 shrink-0" aria-hidden="true" />
            <span>{{ apiError }}</span>
          </p>
          <p
            v-if="submitSuccess"
            role="status"
            class="mt-5 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900 dark:border-teal-900/50 dark:bg-teal-950/40 dark:text-teal-200"
          >
            {{ submitSuccess }}
          </p>

          <!-- Single Clean Primary CTA Footer -->
          <div
            class="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-5 dark:border-gray-800"
          >
            <button
              v-if="currentStep > 1"
              type="button"
              class="inline-flex min-h-11 items-center gap-2 rounded-xl border border-gray-300 bg-white px-4 text-sm font-bold text-gray-700 outline-none hover:bg-gray-50 focus-visible:ring-2 focus-visible:ring-[#0369A1] dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800"
              @click="goPrev"
            >
              <ArrowLeft class="size-4" aria-hidden="true" />
              <span>Sebelumnya</span>
            </button>
            <div v-else />

            <button
              v-if="currentStep < 4"
              type="submit"
              class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0369A1] px-6 text-sm font-bold text-white shadow-sm outline-none hover:bg-[#075985] focus-visible:ring-2 focus-visible:ring-[#0369A1] focus-visible:ring-offset-2"
            >
              <span>Lanjut: {{ activeStepMeta.nextHint }}</span>
              <ArrowRight class="size-4" aria-hidden="true" />
            </button>

            <button
              v-else
              type="submit"
              :disabled="isSaving"
              class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0F766E] px-6 text-sm font-bold text-white shadow-sm outline-none hover:bg-[#115E59] focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2 disabled:opacity-60"
            >
              <CheckCircle2 class="size-4" aria-hidden="true" />
              <span>
                {{
                  isSaving
                    ? 'Menyimpan...'
                    : isEditingExisting
                      ? 'Simpan Perubahan Profil'
                      : 'Kirim Pendaftaran Talent'
                }}
              </span>
            </button>
          </div>
        </form>
      </div>
    </template>
  </div>
</template>
