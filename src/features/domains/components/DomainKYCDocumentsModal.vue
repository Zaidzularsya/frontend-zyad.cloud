<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  RefreshCw,
  Upload,
  X,
} from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import {
  domainStoreApi,
  type DomainDocType,
  type DomainKYCDocument,
  type RegistrationDocumentsResponse,
} from '@/features/domains/api/domain-store.api'

const props = defineProps<{
  open: boolean
  registrationId: string
  domainName?: string
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'updated'): void
}>()

const loading = ref(false)
const syncing = ref(false)
const uploadingCode = ref('')
const errorMsg = ref('')
const successMsg = ref('')
const data = ref<RegistrationDocumentsResponse | null>(null)

function extractErr(err: unknown) {
  if (typeof err === 'object' && err && 'response' in err) {
    const r = (err as { response?: { data?: { message?: string } } }).response
    if (r?.data?.message) return r.data.message
  }
  return err instanceof Error ? err.message : 'Permintaan gagal diproses.'
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function docStatusMeta(status?: string) {
  switch (status) {
    case 'approved':
      return {
        label: 'Disetujui',
        classes: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
      }
    case 'pending_verification':
      return {
        label: 'Menunggu Verifikasi',
        classes: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300',
      }
    case 'request_info':
      return {
        label: 'Perlu Revisi',
        classes: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300',
      }
    case 'rejected':
      return {
        label: 'Ditolak',
        classes: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300',
      }
    default:
      return {
        label: 'Belum Diunggah',
        classes: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
      }
  }
}

const latestDocByCode = computed(() => {
  const map: Record<string, DomainKYCDocument> = {}
  const docs = data.value?.documents ?? []
  for (const d of docs) {
    if (d.status === 'superseded') continue
    if (!map[d.doc_type]) {
      map[d.doc_type] = d
    }
  }
  return map
})

const approvedCount = computed(() => {
  const reqs = data.value?.required_doc_types ?? []
  return reqs.filter((rt) => latestDocByCode.value[rt.code]?.status === 'approved').length
})

const totalRequired = computed(() => data.value?.required_doc_types?.length ?? 0)

async function loadDocuments(sync = false) {
  if (!props.registrationId) return
  if (sync) {
    syncing.value = true
  } else {
    loading.value = true
  }
  errorMsg.value = ''
  try {
    data.value = await domainStoreApi.listRegistrationDocuments(props.registrationId, sync)
    if (sync) {
      successMsg.value = 'Status verifikasi dokumen berhasil disegarkan dari registrar.'
      emit('updated')
    }
  } catch (err) {
    errorMsg.value = extractErr(err)
  } finally {
    loading.value = false
    syncing.value = false
  }
}

async function handleFileSelect(docType: DomainDocType, event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || !props.registrationId) return

  const maxMB = docType.max_size_mb > 0 ? docType.max_size_mb : 10
  if (file.size > maxMB * 1024 * 1024) {
    errorMsg.value = `Ukuran file ${file.name} melebihi batas maksimal ${maxMB} MB.`
    return
  }

  const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png']
  if (file.type && !allowedTypes.includes(file.type)) {
    errorMsg.value = 'Format file harus berupa PDF, JPG, atau PNG.'
    return
  }

  uploadingCode.value = docType.code
  errorMsg.value = ''
  successMsg.value = ''
  try {
    await domainStoreApi.uploadRegistrationDocument(props.registrationId, docType.code, file)
    successMsg.value = `${docType.label} berhasil diunggah dan masuk antrean verifikasi registrar.`
    await loadDocuments(false)
    emit('updated')
  } catch (err) {
    errorMsg.value = extractErr(err)
  } finally {
    uploadingCode.value = ''
  }
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.open) {
    emit('close')
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))

watch(
  () => [props.open, props.registrationId] as const,
  ([isOpen, regId]) => {
    if (isOpen && regId) {
      errorMsg.value = ''
      successMsg.value = ''
      void loadDocuments(false)
    }
  },
  { immediate: true },
)
</script>

<template>
  <div
    v-if="open"
    class="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/60 p-4"
    role="dialog"
    aria-modal="true"
    aria-labelledby="kyc-modal-title"
  >
    <div
      class="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl dark:border-gray-800 dark:bg-gray-900"
    >
      <div
        class="flex items-center justify-between gap-3 border-b border-gray-200 px-6 py-4 dark:border-gray-800"
      >
        <div class="min-w-0">
          <h2
            id="kyc-modal-title"
            class="truncate text-lg font-semibold text-gray-900 dark:text-white"
          >
            Dokumen KYC Domain {{ data?.domain_name || domainName }}
          </h2>
          <p class="text-xs text-gray-500 dark:text-gray-400">
            Unggah syarat identitas dan legalitas sesuai ketentuan PANDI. Domain otomatis aktif
            begitu seluruh dokumen disetujui.
          </p>
        </div>
        <button
          type="button"
          class="grid size-11 shrink-0 place-items-center rounded-lg text-gray-500 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-brand-500 dark:hover:bg-gray-800"
          aria-label="Tutup modal dokumen KYC"
          @click="emit('close')"
        >
          <X class="h-5 w-5" />
        </button>
      </div>

      <div class="flex-1 space-y-4 overflow-y-auto px-6 py-5">
        <div
          v-if="errorMsg"
          class="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          <AlertCircle class="mt-0.5 h-4 w-4 shrink-0" />
          <span>{{ errorMsg }}</span>
        </div>

        <div
          v-if="successMsg"
          class="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          <CheckCircle2 class="mt-0.5 h-4 w-4 shrink-0" />
          <span>{{ successMsg }}</span>
        </div>

        <div
          v-if="loading"
          class="flex items-center justify-center gap-2 py-10 text-sm text-gray-500"
        >
          <Loader2 class="h-4 w-4 animate-spin" />
          Memuat daftar syarat dokumen KYC...
        </div>

        <template v-else-if="data">
          <div
            class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm dark:border-gray-800 dark:bg-gray-800/60"
          >
            <div class="flex items-center gap-2.5">
              <Clock
                v-if="data.status === 'pending_docs'"
                class="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
              />
              <CheckCircle2
                v-else-if="data.status === 'active'"
                class="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
              />
              <div>
                <p class="font-medium text-gray-900 dark:text-white">
                  Progres Verifikasi: {{ approvedCount }} dari {{ totalRequired }} dokumen disetujui
                </p>
                <p class="text-xs text-gray-500 dark:text-gray-400">
                  Format yang diterima: PDF, JPG, atau PNG (maksimal 10 MB per file).
                </p>
              </div>
            </div>
            <BaseButton
              size="sm"
              variant="outline"
              :disabled="syncing"
              class="min-h-[40px]"
              @click="loadDocuments(true)"
            >
              <Loader2 v-if="syncing" class="h-4 w-4 animate-spin" />
              <RefreshCw v-else class="h-4 w-4" />
              Segarkan Status
            </BaseButton>
          </div>

          <div v-if="data.required_doc_types.length > 0" class="space-y-3">
            <div
              v-for="docType in data.required_doc_types"
              :key="docType.code"
              class="rounded-xl border border-gray-200 p-4 dark:border-gray-800"
            >
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div class="min-w-0 flex-1 space-y-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <FileText class="h-4 w-4 shrink-0 text-brand-600" />
                    <h3 class="text-sm font-semibold text-gray-900 dark:text-white">
                      {{ docType.label }}
                    </h3>
                    <span
                      class="rounded-full px-2.5 py-0.5 text-xs font-medium"
                      :class="docStatusMeta(latestDocByCode[docType.code]?.status).classes"
                    >
                      {{ docStatusMeta(latestDocByCode[docType.code]?.status).label }}
                    </span>
                  </div>
                  <p class="text-xs text-gray-500 dark:text-gray-400">
                    Kode syarat: {{ docType.code }} · Maksimal {{ docType.max_size_mb || 10 }} MB
                  </p>

                  <div
                    v-if="latestDocByCode[docType.code]"
                    class="mt-2 rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-700 dark:bg-gray-800/70 dark:text-gray-300"
                  >
                    <p class="truncate font-medium">
                      File terakhir: {{ latestDocByCode[docType.code]!.filename }} ({{
                        formatBytes(latestDocByCode[docType.code]!.size_bytes)
                      }})
                    </p>
                    <p
                      v-if="latestDocByCode[docType.code]!.reject_reason"
                      class="mt-1 text-red-700 dark:text-red-300"
                    >
                      Catatan verifier: {{ latestDocByCode[docType.code]!.reject_reason }}
                    </p>
                  </div>
                </div>

                <div class="shrink-0">
                  <label
                    v-if="latestDocByCode[docType.code]?.status !== 'approved'"
                    class="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-brand-600 bg-brand-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-brand-700 focus-within:ring-2 focus-within:ring-brand-500 focus-within:ring-offset-2"
                    :class="uploadingCode === docType.code ? 'pointer-events-none opacity-60' : ''"
                  >
                    <Loader2 v-if="uploadingCode === docType.code" class="h-4 w-4 animate-spin" />
                    <Upload v-else class="h-4 w-4" />
                    <span>
                      {{
                        uploadingCode === docType.code
                          ? 'Mengunggah...'
                          : latestDocByCode[docType.code]
                            ? 'Unggah Ulang'
                            : 'Unggah Dokumen'
                      }}
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                      class="sr-only"
                      :disabled="uploadingCode !== ''"
                      @change="handleFileSelect(docType, $event)"
                    />
                  </label>
                  <span
                    v-else
                    class="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                  >
                    <CheckCircle2 class="h-4 w-4" />
                    Terverifikasi
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div
            v-else
            class="rounded-xl border border-dashed border-gray-300 px-4 py-6 text-center text-sm text-gray-500 dark:border-gray-700 dark:text-gray-400"
          >
            Ekstensi {{ data.tld }} tidak memerlukan unggahan dokumen KYC tambahan.
          </div>
        </template>
      </div>

      <div class="flex justify-end border-t border-gray-200 px-6 py-4 dark:border-gray-800">
        <BaseButton variant="outline" class="min-h-[44px]" @click="emit('close')">
          Tutup
        </BaseButton>
      </div>
    </div>
  </div>
</template>
