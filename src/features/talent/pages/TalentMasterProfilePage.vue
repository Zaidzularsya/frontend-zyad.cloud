<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileBadge2,
  FileCheck2,
  FileText,
  IdCard,
  Lock,
  ShieldCheck,
  Trash2,
  UploadCloud,
  UserRound,
} from 'lucide-vue-next'

import { useAuthStore } from '@/stores/auth.store'

import { talentApi } from '../api/talent.api'
import {
  useDeleteMyTalentDocumentMutation,
  useMyTalentDocumentsQuery,
  useUpdateMyTalentApplicationMutation,
  useUploadMyTalentDocumentMutation,
} from '../api/talent.queries'
import CityCombobox from '../components/CityCombobox.vue'
import PhoneIDField from '../components/PhoneIDField.vue'
import { useTalentBatchContext } from '../composables/useTalentBatchContext'
import { BACKGROUND_OPTIONS } from '../constants'
import type {
  TalentBackground,
  TalentDocument,
  TalentDocumentType,
  TalentRoleInterest,
} from '../types'
import { formatDateShort } from '../utils/format'
import { extractIndonesianLocalDigits, toCanonicalIndonesianPhone } from '../utils/onboarding-draft'

const auth = useAuthStore()
const { portalQuery, masterProfile } = useTalentBatchContext()
const updateMutation = useUpdateMyTalentApplicationMutation()
const docsQuery = useMyTalentDocumentsQuery()
const uploadMutation = useUploadMyTalentDocumentMutation()
const deleteMutation = useDeleteMyTalentDocumentMutation()

const DOC_TYPE_OPTIONS: ReadonlyArray<{
  value: TalentDocumentType
  label: string
  hint: string
  badgeClass: string
}> = [
  {
    value: 'ktp',
    label: 'KTP / Identitas Diri',
    hint: 'Foto/scan KTP jelas (privat, untuk verifikasi kontrak proyek).',
    badgeClass: 'bg-sky-100 text-[#0369A1] dark:bg-sky-950 dark:text-sky-200',
  },
  {
    value: 'cv',
    label: 'CV / Resume',
    hint: 'Riwayat pendidikan, pengalaman kerja, atau proyek (PDF disarankan).',
    badgeClass: 'bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-200',
  },
  {
    value: 'certificate',
    label: 'Sertifikat',
    hint: 'Sertifikat kursus, bootcamp, pelatihan, atau keahlian teknis.',
    badgeClass: 'bg-indigo-100 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-200',
  },
  {
    value: 'portfolio',
    label: 'Portofolio',
    hint: 'Ringkasan studi kasus, screenshot proyek, atau presentasi PDF.',
    badgeClass: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  },
  {
    value: 'other',
    label: 'Dokumen Lainnya',
    hint: 'Surat referensi, NPWP, ijazah, atau dokumen pendukung lain.',
    badgeClass: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200',
  },
]

const form = reactive({
  full_name: '',
  whatsapp: '',
  city: '',
  background: 'non_tech' as TalentBackground,
  role_interest: 'solution_engineer' as TalentRoleInterest,
  device_specs: '',
  portfolio_url: '',
  experience_summary: '',
})

const fieldErrors = reactive<{
  full_name?: string
  whatsapp?: string
  city?: string
  portfolio_url?: string
}>({})
const savedMsg = ref('')
const apiError = ref('')

// Document upload state
const selectedDocType = ref<TalentDocumentType>('ktp')
const docTitle = ref('')
const docError = ref('')
const docSuccess = ref('')
const isDragging = ref(false)
const fileInputRef = ref<HTMLInputElement | null>(null)
const downloadingId = ref<string | null>(null)

watch(
  masterProfile,
  (mp) => {
    if (!mp) return
    form.full_name = mp.full_name
    form.whatsapp = toCanonicalIndonesianPhone(mp.whatsapp) || mp.whatsapp
    form.city = mp.city
    form.background = mp.background
    form.role_interest = mp.role_interest === 'qa' ? 'qa' : 'solution_engineer'
    form.device_specs = mp.device_specs
    form.portfolio_url = mp.portfolio_url
    form.experience_summary = mp.experience_summary
  },
  { immediate: true },
)

const documents = computed(() => docsQuery.data.value ?? [])
const hasKTP = computed(() => documents.value.some((d) => d.doc_type === 'ktp'))
const hasCV = computed(() => documents.value.some((d) => d.doc_type === 'cv'))
const hasCertificate = computed(() => documents.value.some((d) => d.doc_type === 'certificate'))

const profileCompleteness = computed(() => {
  const checks = [
    Boolean(form.full_name.trim()),
    extractIndonesianLocalDigits(form.whatsapp).length >= 9,
    Boolean(form.city.trim()),
    Boolean(form.device_specs.trim()),
    Boolean(form.experience_summary.trim() || form.portfolio_url.trim()),
    hasKTP.value,
    hasCV.value,
  ]
  return Math.round((checks.filter(Boolean).length / checks.length) * 100)
})

const DEFAULT_DOC_TYPE_META = {
  value: 'other' as TalentDocumentType,
  label: 'Dokumen Lainnya',
  hint: 'Surat referensi, NPWP, ijazah, atau dokumen pendukung lain.',
  badgeClass: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200',
}

function docTypeMeta(type: TalentDocumentType) {
  return DOC_TYPE_OPTIONS.find((o) => o.value === type) ?? DEFAULT_DOC_TYPE_META
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

async function handleSaveProfile() {
  savedMsg.value = ''
  apiError.value = ''
  fieldErrors.full_name = undefined
  fieldErrors.whatsapp = undefined
  fieldErrors.city = undefined
  fieldErrors.portfolio_url = undefined

  if (!form.full_name.trim()) fieldErrors.full_name = 'Nama lengkap wajib diisi.'
  const digits = extractIndonesianLocalDigits(form.whatsapp)
  if (digits.length < 9 || digits.length > 13) {
    fieldErrors.whatsapp = 'Masukkan 9-13 digit nomor WhatsApp Indonesia setelah +62.'
  }
  if (!form.city.trim()) fieldErrors.city = 'Pilih kota atau kabupaten domisili Anda.'
  if (form.portfolio_url.trim() && !/^https?:\/\/.+/i.test(form.portfolio_url.trim())) {
    fieldErrors.portfolio_url = 'Tautan portofolio harus diawali https:// atau http://'
  }
  if (
    fieldErrors.full_name ||
    fieldErrors.whatsapp ||
    fieldErrors.city ||
    fieldErrors.portfolio_url
  ) {
    return
  }

  try {
    await updateMutation.mutateAsync({
      full_name: form.full_name.trim(),
      whatsapp: toCanonicalIndonesianPhone(form.whatsapp) || form.whatsapp.trim(),
      city: form.city.trim(),
      background: form.background,
      role_interest: form.role_interest,
      device_specs: form.device_specs.trim(),
      portfolio_url: form.portfolio_url.trim(),
      experience_summary: form.experience_summary.trim(),
    })
    savedMsg.value = 'Profil Master (Data Diri & Kontak) berhasil diperbarui.'
  } catch {
    apiError.value = 'Gagal memperbarui Profil Master. Coba lagi beberapa saat.'
  }
}

async function processFileUpload(file: File | null | undefined) {
  if (!file) return
  docError.value = ''
  docSuccess.value = ''

  const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
  if (!allowedTypes.includes(file.type)) {
    docError.value = 'Format file harus PDF, JPG, PNG, atau WEBP.'
    return
  }
  if (file.size > 5 * 1024 * 1024) {
    docError.value = 'Ukuran file maksimal 5 MB.'
    return
  }

  try {
    await uploadMutation.mutateAsync({
      file,
      docType: selectedDocType.value,
      title: docTitle.value.trim() || undefined,
    })
    docTitle.value = ''
    if (fileInputRef.value) fileInputRef.value.value = ''
    docSuccess.value = `Dokumen "${file.name}" berhasil diunggah ke penyimpanan privat.`
  } catch (err) {
    const maybe = err as { response?: { data?: { message?: string } } }
    docError.value = maybe?.response?.data?.message || 'Gagal mengunggah dokumen. Coba lagi.'
  }
}

function onFileSelected(event: Event) {
  const input = event.target as HTMLInputElement
  void processFileUpload(input.files?.[0])
}

function onDropFile(event: DragEvent) {
  isDragging.value = false
  void processFileUpload(event.dataTransfer?.files?.[0])
}

async function handlePreviewDocument(doc: TalentDocument) {
  downloadingId.value = doc.id
  docError.value = ''
  try {
    const blob = await talentApi.downloadMyDocument(doc.id)
    const url = URL.createObjectURL(blob)
    window.open(url, '_blank', 'noopener,noreferrer')
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  } catch {
    docError.value = 'Gagal membuka file dokumen. Coba lagi.'
  } finally {
    downloadingId.value = null
  }
}

async function handleDeleteDocument(doc: TalentDocument) {
  docError.value = ''
  docSuccess.value = ''
  try {
    await deleteMutation.mutateAsync(doc.id)
    docSuccess.value = `Dokumen "${doc.title || doc.file_name}" berhasil dihapus.`
  } catch {
    docError.value = 'Gagal menghapus dokumen. Coba lagi.'
  }
}
</script>

<template>
  <div class="w-full space-y-6 pb-14" data-testid="talent-profile-page">
    <!-- LIGHT ARCHITECTURAL SKY-MINT HERO + COMPLETENESS METER -->
    <section
      class="rounded-2xl border border-sky-200/70 bg-gradient-to-br from-[#F0F9FF] via-[#F8FCFE] to-[#ECFDF5] p-6 shadow-2xs sm:p-7 dark:border-sky-900/50 dark:from-[#0E1E36] dark:via-[#0F2335] dark:to-[#0C292A]"
    >
      <div class="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div class="min-w-0 space-y-2">
          <p
            class="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#0A5378] uppercase dark:text-sky-300"
          >
            <UserRound class="size-3.5" aria-hidden="true" />
            <span>Profil Talent Global · Pusat Dokumen Privat</span>
          </p>
          <h1 class="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white">
            Data Diri &amp; Kontak
          </h1>
          <p class="max-w-2xl text-sm text-slate-600 dark:text-slate-300">
            Lengkapi identitas master dan unggah dokumen verifikasi (KTP, CV, sertifikat) satu kali.
            Data ini dipakai ulang otomatis di seluruh periode batch dan penugasan proyek.
          </p>
        </div>

        <div
          class="shrink-0 rounded-2xl border border-sky-200/70 bg-white/90 px-5 py-3.5 sm:min-w-56 dark:border-slate-700/80 dark:bg-slate-900/80"
        >
          <div
            class="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400"
          >
            <span>Kelengkapan Profil</span>
            <span class="font-bold text-[#0A5378] tabular-nums dark:text-sky-300">
              {{ profileCompleteness }}%
            </span>
          </div>
          <div
            class="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
            role="progressbar"
            :aria-valuenow="profileCompleteness"
            aria-valuemin="0"
            aria-valuemax="100"
          >
            <div
              class="h-full rounded-full bg-gradient-to-r from-[#0A5378] to-[#0D7A70] transition-all duration-300"
              :style="{ width: `${profileCompleteness}%` }"
            />
          </div>
        </div>
      </div>
    </section>

    <div
      v-if="portalQuery.isPending.value"
      class="rounded-3xl border bg-white p-8 text-center text-sm text-gray-500 dark:border-gray-800 dark:bg-gray-950"
    >
      Memuat Profil Master dan dokumen Anda...
    </div>

    <div v-else class="grid items-start gap-6 lg:grid-cols-12">
      <!-- LEFT (7 cols): Identitas, Kontak, Domisili & Kompetensi -->
      <div class="min-w-0 lg:col-span-7">
        <div
          v-if="!masterProfile"
          class="rounded-3xl border border-sky-200 bg-sky-50/70 p-6 text-sm dark:border-sky-900 dark:bg-sky-950/30"
        >
          <p class="font-extrabold text-gray-900 dark:text-white">
            Lengkapi Onboarding untuk Mengaktifkan Edit Profil Master
          </p>
          <p class="mt-1 text-xs leading-relaxed text-gray-600 dark:text-gray-300">
            Anda sudah bisa langsung mengunggah dokumen KTP, CV, atau sertifikat di panel kanan.
            Untuk melengkapi data pendaftaran batch, buka menu Status &amp; Tahapan.
          </p>
          <RouterLink
            :to="{ name: 'talent-status' }"
            class="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[#0369A1] px-4 text-xs font-bold text-white hover:bg-[#075985]"
          >
            Buka Status &amp; Tahapan
          </RouterLink>
        </div>

        <form
          v-else
          novalidate
          class="space-y-5 rounded-3xl border border-gray-200 bg-white p-6 shadow-xs dark:border-gray-800 dark:bg-gray-950 sm:p-7"
          @submit.prevent="handleSaveProfile"
        >
          <div class="border-b border-gray-100 pb-4 dark:border-gray-800">
            <h2 class="text-base font-extrabold text-gray-900 dark:text-white">
              Identitas, Kontak &amp; Kesiapan Global
            </h2>
            <p class="mt-0.5 text-xs text-gray-500">
              Perubahan pada kartu ini otomatis berlaku di seluruh periode batch dan profil talent.
            </p>
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <div class="flex items-center justify-between gap-2">
                <label class="text-sm font-semibold text-gray-800 dark:text-gray-100">
                  Email Akun Google
                </label>
                <span
                  class="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800 dark:bg-teal-950/60 dark:text-teal-200"
                >
                  <ShieldCheck class="size-3" aria-hidden="true" />
                  Terverifikasi
                </span>
              </div>
              <div
                class="mt-1.5 flex min-h-11 items-center gap-2.5 rounded-xl border border-gray-200 bg-gray-50 px-3.5 text-sm text-gray-600 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300"
              >
                <Lock class="size-4 shrink-0 text-gray-400" aria-hidden="true" />
                <span class="truncate font-medium">
                  {{ masterProfile.email || auth.user?.email }}
                </span>
              </div>
            </div>

            <div>
              <label
                for="master-full-name"
                class="block text-sm font-semibold text-gray-800 dark:text-gray-100"
              >
                Nama Lengkap <span class="text-red-600">*</span>
              </label>
              <input
                id="master-full-name"
                v-model="form.full_name"
                type="text"
                class="mt-1.5 min-h-11 w-full rounded-xl border px-3.5 text-sm outline-none focus:ring-4 dark:bg-gray-900"
                :class="
                  fieldErrors.full_name
                    ? 'border-red-500 focus:ring-red-500/15'
                    : 'border-gray-300 focus:border-[#0369A1] focus:ring-[#0369A1]/15 dark:border-gray-700'
                "
                @input="fieldErrors.full_name = undefined"
              />
              <p
                v-if="fieldErrors.full_name"
                role="alert"
                class="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-700"
              >
                <AlertCircle class="size-3.5 shrink-0" aria-hidden="true" />
                <span>{{ fieldErrors.full_name }}</span>
              </p>
            </div>
          </div>

          <PhoneIDField
            id="master-whatsapp"
            v-model="form.whatsapp"
            :error="fieldErrors.whatsapp"
            @update:model-value="fieldErrors.whatsapp = undefined"
          />

          <CityCombobox
            id="master-city"
            v-model="form.city"
            :error="fieldErrors.city"
            @update:model-value="fieldErrors.city = undefined"
          />

          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                for="master-role"
                class="block text-sm font-semibold text-gray-800 dark:text-gray-100"
              >
                Fokus Peran Utama
              </label>
              <select
                id="master-role"
                v-model="form.role_interest"
                class="mt-1.5 min-h-11 w-full rounded-xl border border-gray-300 bg-white px-3.5 text-sm outline-none focus:border-[#0369A1] focus:ring-4 focus:ring-[#0369A1]/15 dark:border-gray-700 dark:bg-gray-900"
              >
                <option value="solution_engineer">Solution Engineer (SA &amp; Builder)</option>
                <option value="qa">QA (Quality Assurance)</option>
              </select>
            </div>
            <div>
              <label
                for="master-bg"
                class="block text-sm font-semibold text-gray-800 dark:text-gray-100"
              >
                Latar Belakang Saat Ini
              </label>
              <select
                id="master-bg"
                v-model="form.background"
                class="mt-1.5 min-h-11 w-full rounded-xl border border-gray-300 bg-white px-3.5 text-sm outline-none focus:border-[#0369A1] focus:ring-4 focus:ring-[#0369A1]/15 dark:border-gray-700 dark:bg-gray-900"
              >
                <option v-for="opt in BACKGROUND_OPTIONS" :key="opt.value" :value="opt.value">
                  {{ opt.label }}
                </option>
              </select>
            </div>
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                for="master-device"
                class="block text-sm font-semibold text-gray-800 dark:text-gray-100"
              >
                Perangkat &amp; Koneksi
              </label>
              <input
                id="master-device"
                v-model="form.device_specs"
                type="text"
                placeholder="Laptop i5 16GB RAM, WiFi Fiber"
                class="mt-1.5 min-h-11 w-full rounded-xl border border-gray-300 px-3.5 text-sm outline-none focus:border-[#0369A1] focus:ring-4 focus:ring-[#0369A1]/15 dark:border-gray-700 dark:bg-gray-900"
              />
            </div>
            <div>
              <label
                for="master-portfolio"
                class="block text-sm font-semibold text-gray-800 dark:text-gray-100"
              >
                Tautan GitHub / LinkedIn / Portofolio
              </label>
              <input
                id="master-portfolio"
                v-model="form.portfolio_url"
                type="url"
                placeholder="https://github.com/username"
                class="mt-1.5 min-h-11 w-full rounded-xl border px-3.5 text-sm outline-none focus:ring-4 dark:bg-gray-900"
                :class="
                  fieldErrors.portfolio_url
                    ? 'border-red-500 focus:ring-red-500/15'
                    : 'border-gray-300 focus:border-[#0369A1] focus:ring-[#0369A1]/15 dark:border-gray-700'
                "
                @input="fieldErrors.portfolio_url = undefined"
              />
              <p
                v-if="fieldErrors.portfolio_url"
                role="alert"
                class="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-700"
              >
                <AlertCircle class="size-3.5 shrink-0" aria-hidden="true" />
                <span>{{ fieldErrors.portfolio_url }}</span>
              </p>
            </div>
          </div>

          <div>
            <label
              for="master-exp"
              class="block text-sm font-semibold text-gray-800 dark:text-gray-100"
            >
              Ringkasan Pengalaman &amp; Keahlian Singkat
            </label>
            <textarea
              id="master-exp"
              v-model="form.experience_summary"
              rows="3"
              placeholder="Tuliskan pengalaman kerja, proyek yang pernah dibuat, atau tools yang dikuasai."
              class="mt-1.5 w-full rounded-xl border border-gray-300 p-3.5 text-sm outline-none focus:border-[#0369A1] focus:ring-4 focus:ring-[#0369A1]/15 dark:border-gray-700 dark:bg-gray-900"
            />
          </div>

          <p
            v-if="apiError"
            role="alert"
            class="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
          >
            <AlertCircle class="size-4 shrink-0" aria-hidden="true" />
            <span>{{ apiError }}</span>
          </p>
          <p
            v-if="savedMsg"
            role="status"
            class="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900"
          >
            <CheckCircle2 class="size-4 shrink-0" aria-hidden="true" />
            <span>{{ savedMsg }}</span>
          </p>

          <div class="flex justify-end border-t border-gray-100 pt-5 dark:border-gray-800">
            <button
              type="submit"
              :disabled="updateMutation.isPending.value"
              class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0369A1] px-6 text-sm font-bold text-white shadow-xs hover:bg-[#075985] disabled:opacity-60"
            >
              <span>{{
                updateMutation.isPending.value ? 'Menyimpan...' : 'Simpan Data Diri'
              }}</span>
            </button>
          </div>
        </form>
      </div>

      <!-- RIGHT (5 cols): PUSAT DOKUMEN TALENT (KTP, CV, SERTIFIKAT, LAINNYA) -->
      <aside class="min-w-0 space-y-5 lg:col-span-5">
        <section
          data-testid="talent-documents-card"
          class="rounded-3xl border border-gray-200 bg-white p-6 shadow-xs dark:border-gray-800 dark:bg-gray-950"
        >
          <div class="flex items-start justify-between gap-3">
            <div>
              <h2 class="text-base font-extrabold text-gray-900 dark:text-white">
                Dokumen Verifikasi &amp; Portofolio
              </h2>
              <p class="mt-0.5 text-xs text-gray-500">
                Unggah KTP, CV, sertifikat, atau dokumen pendukung lain (PDF/JPG/PNG/WEBP, maks 5
                MB).
              </p>
            </div>
            <span
              class="inline-flex shrink-0 items-center gap-1 rounded-full bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-[#0369A1] dark:bg-sky-950/60 dark:text-sky-300"
            >
              <Lock class="size-3" aria-hidden="true" />
              Privat
            </span>
          </div>

          <!-- Quick Status Pills for Core Documents -->
          <div class="mt-4 grid grid-cols-3 gap-2 text-center text-[11px] font-bold">
            <button
              type="button"
              class="flex flex-col items-center gap-1 rounded-xl border p-2.5 transition"
              :class="
                hasKTP
                  ? 'border-teal-200 bg-teal-50/70 text-teal-900 dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-200'
                  : 'border-gray-200 bg-gray-50 text-gray-600 hover:border-[#0369A1] dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300'
              "
              @click="selectedDocType = 'ktp'"
            >
              <IdCard class="size-4" aria-hidden="true" />
              <span>KTP</span>
              <span class="text-[10px] font-semibold">
                {{ hasKTP ? 'Terunggah' : 'Belum Ada' }}
              </span>
            </button>

            <button
              type="button"
              class="flex flex-col items-center gap-1 rounded-xl border p-2.5 transition"
              :class="
                hasCV
                  ? 'border-teal-200 bg-teal-50/70 text-teal-900 dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-200'
                  : 'border-gray-200 bg-gray-50 text-gray-600 hover:border-[#0369A1] dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300'
              "
              @click="selectedDocType = 'cv'"
            >
              <FileText class="size-4" aria-hidden="true" />
              <span>CV / Resume</span>
              <span class="text-[10px] font-semibold">
                {{ hasCV ? 'Terunggah' : 'Belum Ada' }}
              </span>
            </button>

            <button
              type="button"
              class="flex flex-col items-center gap-1 rounded-xl border p-2.5 transition"
              :class="
                hasCertificate
                  ? 'border-teal-200 bg-teal-50/70 text-teal-900 dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-200'
                  : 'border-gray-200 bg-gray-50 text-gray-600 hover:border-[#0369A1] dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300'
              "
              @click="selectedDocType = 'certificate'"
            >
              <FileBadge2 class="size-4" aria-hidden="true" />
              <span>Sertifikat</span>
              <span class="text-[10px] font-semibold">
                {{ hasCertificate ? 'Terunggah' : 'Opsional' }}
              </span>
            </button>
          </div>

          <!-- Upload Controls -->
          <div class="mt-4 space-y-3">
            <div>
              <label
                for="doc-type-select"
                class="block text-xs font-bold text-gray-700 dark:text-gray-200"
              >
                Jenis Dokumen
              </label>
              <select
                id="doc-type-select"
                v-model="selectedDocType"
                class="mt-1 min-h-10 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm outline-none focus:border-[#0369A1] focus:ring-4 focus:ring-[#0369A1]/15 dark:border-gray-700 dark:bg-gray-900"
              >
                <option v-for="opt in DOC_TYPE_OPTIONS" :key="opt.value" :value="opt.value">
                  {{ opt.label }}
                </option>
              </select>
              <p class="mt-1 text-[11px] text-gray-500">
                {{ docTypeMeta(selectedDocType).hint }}
              </p>
            </div>

            <div>
              <label
                for="doc-title-input"
                class="block text-xs font-bold text-gray-700 dark:text-gray-200"
              >
                Nama / Keterangan Dokumen (opsional)
              </label>
              <input
                id="doc-title-input"
                v-model="docTitle"
                type="text"
                maxlength="150"
                placeholder="Mis. KTP Asli, CV 2026, Sertifikat Web Dev"
                class="mt-1 min-h-10 w-full rounded-xl border border-gray-300 px-3 text-sm outline-none focus:border-[#0369A1] focus:ring-4 focus:ring-[#0369A1]/15 dark:border-gray-700 dark:bg-gray-900"
              />
            </div>

            <!-- Drag & Drop / File Picker -->
            <div
              class="rounded-2xl border-2 border-dashed p-5 text-center transition"
              :class="
                isDragging
                  ? 'border-[#0369A1] bg-sky-50/70 dark:bg-sky-950/40'
                  : 'border-gray-300 bg-gray-50/70 hover:border-[#0369A1]/60 dark:border-gray-700 dark:bg-gray-900/60'
              "
              @dragover.prevent="isDragging = true"
              @dragleave.prevent="isDragging = false"
              @drop.prevent="onDropFile"
            >
              <UploadCloud
                class="mx-auto size-7 text-[#0369A1] dark:text-sky-400"
                aria-hidden="true"
              />
              <p class="mt-2 text-xs font-bold text-gray-800 dark:text-gray-100">
                Tarik file ke sini atau pilih dari perangkat Anda
              </p>
              <p class="mt-0.5 text-[11px] text-gray-500">PDF, JPG, PNG, atau WEBP · Maks 5 MB</p>
              <input
                ref="fileInputRef"
                type="file"
                accept=".pdf,image/jpeg,image/png,image/webp"
                class="sr-only"
                data-testid="talent-doc-file-input"
                @change="onFileSelected"
              />
              <button
                type="button"
                :disabled="uploadMutation.isPending.value"
                class="mt-3 inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#0369A1] px-4 text-xs font-bold text-white shadow-2xs hover:bg-[#075985] disabled:opacity-60"
                @click="fileInputRef?.click()"
              >
                <UploadCloud class="size-3.5" aria-hidden="true" />
                <span>
                  {{
                    uploadMutation.isPending.value
                      ? 'Mengunggah...'
                      : `Unggah ${docTypeMeta(selectedDocType).label}`
                  }}
                </span>
              </button>
            </div>

            <p
              v-if="docError"
              role="alert"
              class="flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700"
            >
              <AlertCircle class="size-3.5 shrink-0" aria-hidden="true" />
              <span>{{ docError }}</span>
            </p>
            <p
              v-if="docSuccess"
              role="status"
              class="flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-900"
            >
              <FileCheck2 class="size-3.5 shrink-0" aria-hidden="true" />
              <span>{{ docSuccess }}</span>
            </p>
          </div>

          <!-- Uploaded Document List -->
          <div class="mt-6 border-t border-gray-100 pt-4 dark:border-gray-800">
            <div class="flex items-center justify-between">
              <p class="text-xs font-extrabold uppercase tracking-wider text-gray-500">
                Dokumen Tersimpan ({{ documents.length }})
              </p>
            </div>

            <div v-if="docsQuery.isPending.value" class="py-5 text-center text-xs text-gray-500">
              Memuat daftar dokumen...
            </div>
            <p
              v-else-if="documents.length === 0"
              class="mt-3 rounded-2xl bg-gray-50 p-4 text-center text-xs text-gray-500 dark:bg-gray-900"
            >
              Belum ada dokumen yang diunggah. Mulai dari KTP dan CV terbaru Anda.
            </p>
            <ul v-else class="mt-3 space-y-2.5">
              <li
                v-for="doc in documents"
                :key="doc.id"
                data-testid="talent-doc-item"
                class="flex items-start justify-between gap-2.5 rounded-2xl border border-gray-200 bg-gray-50/50 p-3 dark:border-gray-800 dark:bg-gray-900"
              >
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span
                      class="rounded-full px-2 py-0.5 text-[10px] font-bold"
                      :class="docTypeMeta(doc.doc_type).badgeClass"
                    >
                      {{ docTypeMeta(doc.doc_type).label }}
                    </span>
                    <span class="text-[11px] tabular-nums text-gray-400">
                      {{ formatFileSize(doc.file_size) }}
                    </span>
                  </div>
                  <p class="mt-1 truncate text-xs font-bold text-gray-900 dark:text-white">
                    {{ doc.title || doc.file_name }}
                  </p>
                  <p class="truncate text-[11px] text-gray-500">
                    {{ doc.file_name }} · {{ formatDateShort(doc.created_at) }}
                  </p>
                </div>

                <div class="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    :disabled="downloadingId === doc.id"
                    aria-label="Lihat atau unduh dokumen"
                    class="grid size-8 place-items-center rounded-lg border border-gray-200 bg-white text-gray-600 hover:border-[#0369A1] hover:text-[#0369A1] dark:border-gray-700 dark:bg-gray-950 dark:text-gray-300"
                    @click="handlePreviewDocument(doc)"
                  >
                    <Download class="size-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    :disabled="deleteMutation.isPending.value"
                    aria-label="Hapus dokumen"
                    class="grid size-8 place-items-center rounded-lg border border-gray-200 bg-white text-gray-500 hover:border-red-300 hover:bg-red-50 hover:text-red-600 dark:border-gray-700 dark:bg-gray-950"
                    @click="handleDeleteDocument(doc)"
                  >
                    <Trash2 class="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            </ul>
          </div>
        </section>
      </aside>
    </div>
  </div>
</template>
