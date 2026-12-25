<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { ExternalLink, Mail, MessageCircle, Trash2, X } from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import type { Tone } from '@/components/ui/tone'
import { landingApi } from '@/features/landing/shared/api/landing.api'
import type {
  CrmSyncStatus,
  LandingSubmission,
  LandingSubmissionNote,
} from '@/features/landing/shared/types/landing.types'
import { whatsappUrl } from '@/lib/contact-links'
import { formatDate } from '@/lib/utils'

const props = defineProps<{
  submission: LandingSubmission | null
  pageTitle: string
  showCrm: boolean
  canUpdate: boolean
  canDelete: boolean
  canOpenLead: boolean
  leadRouteName: string
  statusUpdating: boolean
  retrying: boolean
  deleting: boolean
}>()

const emit = defineEmits<{
  close: []
  'update-status': [status: string]
  retry: []
  delete: []
}>()

const closeButtonRef = ref<HTMLButtonElement | null>(null)
const notes = ref<LandingSubmissionNote[]>([])
const notesLoading = ref(false)
const notesError = ref('')
const noteDraft = ref('')
const noteSaving = ref(false)
const noteSaveError = ref('')

const fieldLabelMap: Record<string, string> = {
  name: 'Nama',
  full_name: 'Nama lengkap',
  email: 'Email',
  phone: 'No. WhatsApp / Telepon',
  whatsapp: 'No. WhatsApp',
  company: 'Perusahaan',
  organization: 'Organisasi',
  message: 'Pesan',
  pesan: 'Pesan',
  subject: 'Subjek',
  package: 'Paket',
  paket: 'Paket',
  service: 'Layanan',
  address: 'Alamat',
  alamat: 'Alamat',
  city: 'Kota',
  kota: 'Kota',
  notes: 'Catatan',
  consent: 'Persetujuan',
  page_url: 'URL halaman',
}

const inboxStatusMeta: Record<string, { label: string; tone: Tone }> = {
  new: { label: 'Baru', tone: 'warning' },
  contacted: { label: 'Sudah ditinjau', tone: 'info' },
  qualified: { label: 'Terverifikasi', tone: 'info' },
  converted: { label: 'Masuk CRM', tone: 'success' },
  rejected: { label: 'Ditolak', tone: 'neutral' },
  spam: { label: 'Spam', tone: 'danger' },
  archived: { label: 'Arsip', tone: 'neutral' },
}

const crmStatusMeta: Record<CrmSyncStatus, { label: string; tone: Tone }> = {
  created: { label: 'Lead dibuat', tone: 'success' },
  merged: { label: 'Digabung ke lead', tone: 'info' },
  skipped: { label: 'Tidak dikirim ke CRM', tone: 'neutral' },
  failed: { label: 'Gagal sinkron', tone: 'danger' },
}

const statusActions = [
  { value: 'contacted', label: 'Tandai ditinjau' },
  { value: 'archived', label: 'Arsipkan' },
  { value: 'spam', label: 'Spam' },
  { value: 'new', label: 'Tandai baru' },
] as const

function readString(key: string): string {
  const raw = props.submission?.submitted_data?.[key]
  return typeof raw === 'string' ? raw.trim() : ''
}

const senderTitle = computed(() => {
  if (!props.submission) return ''
  return (
    readString('name') ||
    readString('full_name') ||
    readString('email') ||
    readString('phone') ||
    (props.submission.reference ? `Kiriman #${props.submission.reference}` : 'Detail kiriman')
  )
})

const senderEmail = computed(() => readString('email'))
const senderPhone = computed(() => readString('phone') || readString('whatsapp'))
const waHref = computed(() => (senderPhone.value ? whatsappUrl(senderPhone.value) : ''))

const inboxBadge = computed(() => {
  const key = props.submission?.status ?? 'new'
  return inboxStatusMeta[key] ?? { label: key || 'Baru', tone: 'neutral' as Tone }
})

const crmBadge = computed(() => {
  const key = props.submission?.crm_sync_status ?? 'skipped'
  return crmStatusMeta[key] ?? crmStatusMeta.skipped
})

function humanizeKey(key: string): string {
  if (fieldLabelMap[key]) return fieldLabelMap[key]
  const spaced = key.replace(/[_-]+/g, ' ').trim()
  if (!spaced) return key
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

function formatFieldValue(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'boolean') return value ? 'Ya' : 'Tidak'
  if (Array.isArray(value)) {
    return value
      .map((item) => formatFieldValue(item))
      .filter((item) => item.trim().length > 0)
      .join(', ')
  }
  if (typeof value === 'object') {
    return JSON.stringify(value)
  }
  return String(value).trim()
}

const submittedFields = computed(() => {
  const data = props.submission?.submitted_data ?? {}
  return Object.entries(data)
    .filter(([key]) => key !== '_honey')
    .map(([key, value]) => ({
      key,
      label: humanizeKey(key),
      value: formatFieldValue(value),
    }))
    .filter((entry) => entry.value.length > 0)
})

const trackingEntries = computed(() => {
  const sub = props.submission
  if (!sub) return []
  return [
    { label: 'Referensi', value: sub.reference },
    { label: 'URL asal', value: sub.source_url },
    { label: 'Referrer', value: sub.referrer },
    { label: 'UTM Source', value: sub.utm_source },
    { label: 'UTM Medium', value: sub.utm_medium },
    { label: 'UTM Campaign', value: sub.utm_campaign },
    { label: 'UTM Term', value: sub.utm_term },
    { label: 'UTM Content', value: sub.utm_content },
  ].filter((item) => Boolean(item.value && item.value.trim()))
})

async function loadNotes(submissionId: string) {
  notesLoading.value = true
  notesError.value = ''
  try {
    notes.value = await landingApi.listSubmissionNotes(submissionId)
  } catch {
    notesError.value = 'Gagal memuat catatan.'
    notes.value = []
  } finally {
    notesLoading.value = false
  }
}

async function submitNote() {
  if (!props.submission) return
  const text = noteDraft.value.trim()
  if (!text) return
  noteSaving.value = true
  noteSaveError.value = ''
  try {
    await landingApi.addSubmissionNote(props.submission.id, text)
    noteDraft.value = ''
    await loadNotes(props.submission.id)
  } catch {
    noteSaveError.value = 'Gagal menyimpan catatan. Silakan coba lagi.'
  } finally {
    noteSaving.value = false
  }
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && props.submission) {
    emit('close')
  }
}

watch(
  () => props.submission?.id,
  (id) => {
    noteDraft.value = ''
    noteSaveError.value = ''
    if (id) {
      window.addEventListener('keydown', onKeydown)
      void loadNotes(id)
      void nextTick(() => closeButtonRef.value?.focus())
    } else {
      window.removeEventListener('keydown', onKeydown)
      notes.value = []
      notesError.value = ''
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="submission"
      class="fixed inset-0 z-50 flex justify-end bg-gray-950/45"
      @click.self="emit('close')"
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="submission-drawer-title"
        class="flex h-full w-full max-w-xl flex-col bg-white shadow-xl dark:bg-gray-900"
      >
        <header
          class="flex items-start justify-between gap-4 border-b border-gray-200 px-6 py-4 dark:border-gray-800"
        >
          <div class="min-w-0 space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <h2
                id="submission-drawer-title"
                class="truncate text-lg font-semibold text-gray-900 dark:text-white"
              >
                {{ senderTitle }}
              </h2>
              <StatusBadge :tone="inboxBadge.tone" :label="inboxBadge.label" />
            </div>
            <p class="text-xs text-gray-500 dark:text-gray-400">
              {{ pageTitle }} · {{ formatDate(submission.submitted_at) }}
            </p>
          </div>
          <button
            ref="closeButtonRef"
            type="button"
            class="grid size-11 shrink-0 place-items-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white"
            aria-label="Tutup detail kiriman"
            @click="emit('close')"
          >
            <X class="size-5" />
          </button>
        </header>

        <div class="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          <!-- Aksi kontak cepat -->
          <div v-if="waHref || senderEmail" class="flex flex-wrap gap-2">
            <a
              v-if="waHref"
              :href="waHref"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex min-h-10 items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-sm font-medium text-emerald-800 hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200 dark:hover:bg-emerald-900/60"
            >
              <MessageCircle class="size-4" />
              Hubungi via WhatsApp
            </a>
            <a
              v-if="senderEmail"
              :href="`mailto:${senderEmail}`"
              class="inline-flex min-h-10 items-center gap-2 rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-200 dark:hover:bg-gray-800"
            >
              <Mail class="size-4" />
              Kirim Email
            </a>
          </div>

          <!-- Status tindak lanjut kotak masuk -->
          <section v-if="canUpdate" class="space-y-2.5">
            <h3
              class="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400"
            >
              Status kotak masuk
            </h3>
            <div class="flex flex-wrap gap-2">
              <BaseButton
                v-for="action in statusActions"
                :key="action.value"
                class="!px-3 !py-1.5 !text-xs"
                :variant="submission.status === action.value ? 'primary' : 'outline'"
                :disabled="statusUpdating || submission.status === action.value"
                @click="emit('update-status', action.value)"
              >
                {{ action.label }}
              </BaseButton>
            </div>
          </section>

          <!-- Sinkron CRM (hanya tampil jika modul CRM aktif / platform) -->
          <section
            v-if="showCrm"
            class="rounded-xl border border-gray-200 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-950/60"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="space-y-1">
                <h3
                  class="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400"
                >
                  Sinkron CRM
                </h3>
                <StatusBadge :tone="crmBadge.tone" :label="crmBadge.label" />
              </div>

              <RouterLink
                v-if="
                  canOpenLead &&
                  submission.crm_lead_id &&
                  (submission.crm_sync_status === 'created' ||
                    submission.crm_sync_status === 'merged')
                "
                :to="{ name: leadRouteName, params: { id: submission.crm_lead_id } }"
                class="inline-flex items-center gap-1.5 rounded-lg border border-brand-200 bg-white px-3 py-1.5 text-xs font-medium text-brand-700 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-brand-900 dark:bg-gray-900 dark:text-brand-300 dark:hover:bg-brand-950"
              >
                Buka di Leads
                <ExternalLink class="size-3.5" />
              </RouterLink>

              <BaseButton
                v-else-if="submission.crm_sync_status === 'failed' && canUpdate"
                class="!px-3 !py-1.5 !text-xs"
                variant="outline"
                :disabled="retrying"
                @click="emit('retry')"
              >
                {{ retrying ? 'Mengirim ulang...' : 'Kirim ulang ke CRM' }}
              </BaseButton>
            </div>

            <p
              v-if="submission.crm_sync_status === 'failed' && submission.crm_sync_error"
              class="mt-2.5 text-xs text-red-700 dark:text-red-400"
            >
              {{ submission.crm_sync_error }}
            </p>
          </section>

          <!-- Seluruh isian formulir -->
          <section class="space-y-3">
            <h3
              class="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400"
            >
              Isian formulir
            </h3>
            <p v-if="submittedFields.length === 0" class="text-sm text-gray-500 dark:text-gray-400">
              Tidak ada data isian yang tercatat pada kiriman ini.
            </p>
            <dl
              v-else
              class="divide-y divide-gray-100 rounded-xl border border-gray-200 dark:divide-gray-800 dark:border-gray-800"
            >
              <div
                v-for="item in submittedFields"
                :key="item.key"
                class="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-3 sm:gap-3"
              >
                <dt class="text-xs font-medium text-gray-500 dark:text-gray-400">
                  {{ item.label }}
                </dt>
                <dd
                  class="whitespace-pre-wrap break-words text-sm text-gray-900 sm:col-span-2 dark:text-gray-100"
                >
                  {{ item.value }}
                </dd>
              </div>
            </dl>
          </section>

          <!-- Asal & Pelacakan -->
          <section v-if="trackingEntries.length > 0" class="space-y-3">
            <h3
              class="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400"
            >
              Asal &amp; pelacakan
            </h3>
            <dl
              class="divide-y divide-gray-100 rounded-xl border border-gray-200 dark:divide-gray-800 dark:border-gray-800"
            >
              <div
                v-for="entry in trackingEntries"
                :key="entry.label"
                class="grid grid-cols-1 gap-1 px-4 py-2.5 sm:grid-cols-3 sm:gap-3"
              >
                <dt class="text-xs font-medium text-gray-500 dark:text-gray-400">
                  {{ entry.label }}
                </dt>
                <dd class="break-all text-xs text-gray-700 sm:col-span-2 dark:text-gray-300">
                  {{ entry.value }}
                </dd>
              </div>
            </dl>
          </section>

          <!-- Catatan internal -->
          <section class="space-y-3">
            <h3
              class="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400"
            >
              Catatan internal
            </h3>

            <form v-if="canUpdate" class="space-y-2" @submit.prevent="submitNote">
              <label class="sr-only" for="submission-note-input">Tambah catatan</label>
              <textarea
                id="submission-note-input"
                v-model="noteDraft"
                rows="2"
                placeholder="Tulis catatan tindak lanjut untuk tim Anda..."
                class="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100"
              />
              <p v-if="noteSaveError" role="alert" class="text-xs text-red-700 dark:text-red-400">
                {{ noteSaveError }}
              </p>
              <div class="flex justify-end">
                <BaseButton
                  type="submit"
                  class="!px-3 !py-1.5 !text-xs"
                  variant="secondary"
                  :disabled="noteSaving || !noteDraft.trim()"
                >
                  {{ noteSaving ? 'Menyimpan...' : 'Simpan catatan' }}
                </BaseButton>
              </div>
            </form>

            <p v-if="notesLoading" role="status" class="text-xs text-gray-500 dark:text-gray-400">
              Memuat catatan...
            </p>
            <div
              v-else-if="notesError"
              role="alert"
              class="flex items-center gap-2 text-xs text-red-700 dark:text-red-400"
            >
              <span>{{ notesError }}</span>
              <button type="button" class="font-medium underline" @click="loadNotes(submission.id)">
                Coba lagi
              </button>
            </div>
            <p v-else-if="notes.length === 0" class="text-xs text-gray-500 dark:text-gray-400">
              Belum ada catatan internal.
            </p>
            <ul v-else class="space-y-2">
              <li
                v-for="item in notes"
                :key="item.id"
                class="rounded-xl border border-gray-200 bg-gray-50/70 px-3.5 py-2.5 dark:border-gray-800 dark:bg-gray-950/60"
              >
                <p class="whitespace-pre-wrap break-words text-sm text-gray-800 dark:text-gray-200">
                  {{ item.note }}
                </p>
                <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  {{ formatDate(item.created_at) }}
                </p>
              </li>
            </ul>
          </section>
        </div>

        <footer
          v-if="canDelete"
          class="flex items-center justify-between border-t border-gray-200 px-6 py-3.5 dark:border-gray-800"
        >
          <span class="text-xs text-gray-500 dark:text-gray-400">
            Hapus permanen dari kotak masuk
          </span>
          <BaseButton
            class="!px-3 !py-1.5 !text-xs"
            variant="danger"
            :disabled="deleting"
            @click="emit('delete')"
          >
            <Trash2 class="size-4" />
            {{ deleting ? 'Menghapus...' : 'Hapus kiriman' }}
          </BaseButton>
        </footer>
      </aside>
    </div>
  </Teleport>
</template>
