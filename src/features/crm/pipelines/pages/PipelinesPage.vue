<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import {
  Archive,
  ChevronRight,
  Layers,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Star,
  Trash2,
  Waypoints,
} from 'lucide-vue-next'

import PageHeader from '@/components/common/PageHeader.vue'
import TextField from '@/components/form/TextField.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import { useToast } from '@/components/ui/toast'
import CrmTermTooltip from '@/features/crm/deals/components/CrmTermTooltip.vue'
import PipelineIllustrations from '@/features/crm/deals/components/PipelineIllustrations.vue'
import { defaultBeginnerStages, resolveStageTheme } from '@/features/crm/deals/utils/pipeline-ux'
import type { Pipeline, StageInput } from '@/features/crm/pipelines/api/pipelines.api'
import {
  useArchivePipelineMutation,
  useCreatePipelineMutation,
  useDeletePipelineMutation,
  usePipelinesQuery,
  useReplaceStagesMutation,
  useRestorePipelineMutation,
} from '@/features/crm/pipelines/api/pipelines.queries'
import QuotaActionButton from '@/features/entitlements/components/QuotaActionButton.vue'
import QuotaLimitBanner from '@/features/entitlements/components/QuotaLimitBanner.vue'
import {
  isQuotaExceededError,
  quotaExceededMessage,
} from '@/features/entitlements/utils/quota-error'

const toast = useToast()
const params = computed(() => ({ page: 1, per_page: 50, include_archived: true }))
const pipelinesQuery = usePipelinesQuery(params)
const createMutation = useCreatePipelineMutation()
const deleteMutation = useDeletePipelineMutation()
const restoreMutation = useRestorePipelineMutation()
const archiveMutation = useArchivePipelineMutation()
const replaceStagesMutation = useReplaceStagesMutation()

const pipelines = computed(() => pipelinesQuery.data.value?.data ?? [])

const activePipelines = computed(() => pipelines.value.filter((p) => !p.deleted_at))
const archivedCount = computed(() => activePipelines.value.filter((p) => p.archived_at).length)
const defaultPipelineName = computed(
  () => activePipelines.value.find((p) => p.is_default)?.name ?? '-',
)
const totalStages = computed(() =>
  activePipelines.value.reduce((total, p) => total + p.stages.length, 0),
)

function extractError(error: unknown): string {
  if (error && typeof error === 'object' && 'response' in error) {
    const response = (error as { response?: { data?: { message?: string } } }).response
    if (response?.data?.message) return response.data.message
  }
  return 'Terjadi kesalahan, silakan coba lagi.'
}

// --- Create pipeline modal ---
const isCreateModalOpen = ref(false)
const createErrorMessage = ref('')
const createForm = reactive({ name: '' })
const createStages = ref<StageInput[]>(defaultBeginnerStages())

function openCreateModal() {
  createForm.name = ''
  createStages.value = defaultBeginnerStages()
  createErrorMessage.value = ''
  isCreateModalOpen.value = true
}

function addCreateStage() {
  createStages.value.push({
    name: '',
    position: createStages.value.length,
    probability: '50',
    is_won: false,
    is_lost: false,
  })
}

function removeCreateStage(index: number) {
  createStages.value.splice(index, 1)
}

async function submitCreate() {
  createErrorMessage.value = ''
  if (!createForm.name.trim()) {
    createErrorMessage.value = 'Nama alur penjualan (pipeline) wajib diisi.'
    return
  }
  try {
    await createMutation.mutateAsync({
      name: createForm.name.trim(),
      stages: createStages.value.map((stage, index) => ({ ...stage, position: index })),
    })
    toast.success(`Pipeline "${createForm.name.trim()}" berhasil dibuat.`)
    isCreateModalOpen.value = false
  } catch (error) {
    createErrorMessage.value = isQuotaExceededError(error)
      ? quotaExceededMessage('pipeline')
      : extractError(error)
  }
}

// --- Stage editor modal (existing pipeline) ---
const isStageModalOpen = ref(false)
const editingPipeline = ref<Pipeline | null>(null)
const stageErrorMessage = ref('')
const editStages = ref<StageInput[]>([])

function openStageModal(pipeline: Pipeline) {
  editingPipeline.value = pipeline
  editStages.value = pipeline.stages.map((stage) => ({ ...stage }))
  stageErrorMessage.value = ''
  isStageModalOpen.value = true
}

function addEditStage() {
  editStages.value.push({
    name: '',
    position: editStages.value.length,
    probability: '50',
    is_won: false,
    is_lost: false,
  })
}

function removeEditStage(index: number) {
  editStages.value.splice(index, 1)
}

async function submitStages() {
  if (!editingPipeline.value) return
  stageErrorMessage.value = ''
  try {
    await replaceStagesMutation.mutateAsync({
      id: editingPipeline.value.id,
      stages: editStages.value.map((stage, index) => ({ ...stage, position: index })),
    })
    toast.success(`Tahapan untuk "${editingPipeline.value.name}" berhasil disimpan.`)
    isStageModalOpen.value = false
  } catch (error) {
    stageErrorMessage.value = extractError(error)
  }
}

const deleteTarget = ref<Pipeline | null>(null)

function handleDelete(pipeline: Pipeline) {
  deleteTarget.value = pipeline
}

async function confirmDelete() {
  if (!deleteTarget.value) return
  const target = deleteTarget.value
  try {
    await deleteMutation.mutateAsync(target.id)
    toast.success(`Pipeline "${target.name}" berhasil dihapus.`)
  } catch (error) {
    toast.error(extractError(error))
  } finally {
    deleteTarget.value = null
  }
}

async function handleRestore(pipeline: Pipeline) {
  try {
    await restoreMutation.mutateAsync(pipeline.id)
    toast.success(`Pipeline "${pipeline.name}" dipulihkan.`)
  } catch (error) {
    toast.error(extractError(error))
  }
}

async function handleArchive(pipeline: Pipeline) {
  try {
    await archiveMutation.mutateAsync(pipeline.id)
    toast.success(`Pipeline "${pipeline.name}" diarsipkan.`)
  } catch (error) {
    toast.error(extractError(error))
  }
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="Alur Penjualan (Sales Pipeline)"
      description="Atur urutan tahapan penjualan yang dipakai tim Anda di papan Peluang Penjualan."
    >
      <QuotaActionButton
        feature-key="crm.max_pipelines"
        label="Pipeline Baru"
        upgrade-label="Upgrade untuk tambah pipeline"
        @click="openCreateModal"
      >
        <template #icon><Plus class="size-4" aria-hidden="true" /></template>
      </QuotaActionButton>
    </PageHeader>
    <QuotaLimitBanner feature-key="crm.max_pipelines" noun="pipeline" />

    <!-- Helper inline untuk pengguna baru -->
    <div
      class="flex flex-wrap items-center gap-2 rounded-xl border border-gray-200/80 bg-white px-4 py-3 text-xs text-gray-600 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300"
    >
      <span class="inline-flex items-center gap-1 font-semibold text-gray-800 dark:text-gray-100">
        Panduan singkat:
        <CrmTermTooltip term="pipeline" />
      </span>
      <span>
        Setiap pipeline berisi langkah bertahap (misalnya Prospek, Kontak, Proposal, Negosiasi,
        Menang, Kalah) beserta persentase peluang berhasil.
      </span>
      <CrmTermTooltip term="probabilitas" align="right" />
    </div>

    <div v-if="!pipelinesQuery.isPending.value" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <BaseCard class="!p-4">
        <div class="flex items-center gap-3">
          <span
            class="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-950/50 dark:text-brand-400"
          >
            <Waypoints class="size-5" aria-hidden="true" />
          </span>
          <div class="min-w-0">
            <p class="text-xs font-medium text-gray-500 dark:text-gray-400">Total Pipeline</p>
            <p class="text-2xl font-bold tabular-nums text-gray-900 dark:text-white">
              {{ activePipelines.length }}
            </p>
          </div>
        </div>
      </BaseCard>
      <BaseCard class="!p-4">
        <div class="flex items-center gap-3">
          <span
            class="grid size-11 shrink-0 place-items-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300"
          >
            <Star class="size-5" aria-hidden="true" />
          </span>
          <div class="min-w-0">
            <p class="text-xs font-medium text-gray-500 dark:text-gray-400">Pipeline Utama</p>
            <p class="truncate text-2xl font-bold text-gray-900 dark:text-white">
              {{ defaultPipelineName }}
            </p>
          </div>
        </div>
      </BaseCard>
      <BaseCard class="!p-4">
        <div class="flex items-center gap-3">
          <span
            class="grid size-11 shrink-0 place-items-center rounded-2xl bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300"
          >
            <Archive class="size-5" aria-hidden="true" />
          </span>
          <div class="min-w-0">
            <p class="text-xs font-medium text-gray-500 dark:text-gray-400">Diarsipkan</p>
            <p class="text-2xl font-bold tabular-nums text-gray-900 dark:text-white">
              {{ archivedCount }}
            </p>
          </div>
        </div>
      </BaseCard>
      <BaseCard class="!p-4">
        <div class="flex items-center gap-3">
          <span
            class="grid size-11 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300"
          >
            <Layers class="size-5" aria-hidden="true" />
          </span>
          <div class="min-w-0">
            <p class="text-xs font-medium text-gray-500 dark:text-gray-400">Total Tahap (Stage)</p>
            <p class="text-2xl font-bold tabular-nums text-gray-900 dark:text-white">
              {{ totalStages }}
            </p>
          </div>
        </div>
      </BaseCard>
    </div>

    <div v-if="pipelinesQuery.isPending.value" class="space-y-4" aria-busy="true">
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div
          v-for="n in 4"
          :key="n"
          class="h-20 animate-pulse rounded-2xl border bg-gray-100/80 dark:border-gray-800 dark:bg-gray-900/60"
        />
      </div>
      <div class="grid gap-4 md:grid-cols-2">
        <div
          v-for="n in 2"
          :key="n"
          class="h-44 animate-pulse rounded-2xl border bg-gray-100/80 dark:border-gray-800 dark:bg-gray-900/60"
        />
      </div>
    </div>
    <BaseCard v-else-if="pipelinesQuery.isError.value" class="py-10 text-center" role="alert">
      <PipelineIllustrations variant="error" />
      <p class="mt-4 font-semibold text-red-700 dark:text-red-300">
        Data alur penjualan tidak dapat dimuat.
      </p>
      <div class="mt-4">
        <BaseButton variant="secondary" @click="pipelinesQuery.refetch()">Coba lagi</BaseButton>
      </div>
    </BaseCard>
    <BaseCard v-else-if="pipelines.length === 0" class="py-12 text-center">
      <PipelineIllustrations variant="empty-pipeline" />
      <p class="mt-4 font-semibold text-gray-900 dark:text-white">Belum ada alur penjualan.</p>
      <p class="mx-auto mt-1 max-w-md text-xs text-gray-600 dark:text-gray-400">
        Buat pipeline pertama (sudah dilengkapi contoh tahapan Prospek hingga Menang/Kalah) untuk
        mulai mengelola peluang penjualan.
      </p>
      <div class="mt-5">
        <BaseButton @click="openCreateModal">
          <Plus class="size-4" aria-hidden="true" />
          Buat Pipeline Pertama
        </BaseButton>
      </div>
    </BaseCard>
    <div v-else class="grid gap-4 md:grid-cols-2">
      <BaseCard
        v-for="pipeline in pipelines"
        :key="pipeline.id"
        class="flex flex-col justify-between gap-4"
      >
        <div class="space-y-4">
          <div class="flex items-start justify-between gap-3">
            <div class="flex min-w-0 items-center gap-3">
              <span
                class="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950/50 dark:text-brand-400"
              >
                <Waypoints class="size-5" aria-hidden="true" />
              </span>
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <h3 class="truncate text-base font-semibold text-gray-900 dark:text-white">
                    {{ pipeline.name }}
                  </h3>
                  <span
                    v-if="pipeline.is_default"
                    class="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700 ring-1 ring-brand-200/70 ring-inset dark:bg-brand-950 dark:text-brand-300 dark:ring-brand-800"
                  >
                    Utama
                  </span>
                  <span
                    v-if="pipeline.archived_at"
                    class="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300"
                  >
                    Diarsipkan
                  </span>
                  <span
                    v-if="pipeline.deleted_at"
                    class="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-600 dark:bg-red-950/50 dark:text-red-300"
                  >
                    Terhapus
                  </span>
                </div>
                <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                  {{ pipeline.stages.length }} tahapan penjualan
                </p>
              </div>
            </div>
          </div>

          <div
            class="flex flex-wrap items-center gap-1.5 rounded-xl border border-gray-100 bg-gray-50/70 p-3 dark:border-gray-800 dark:bg-gray-900/50"
          >
            <template v-for="(stage, idx) in pipeline.stages" :key="stage.id">
              <span
                class="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium"
                :class="resolveStageTheme(stage, idx).badgeClass"
                :title="resolveStageTheme(stage, idx).shortMeaning"
              >
                <span class="text-[10px] font-semibold opacity-70">{{ idx + 1 }}</span>
                <span>{{ stage.name }}</span>
                <span class="text-[10px] opacity-75">({{ stage.probability || '0' }}%)</span>
              </span>
              <ChevronRight
                v-if="idx < pipeline.stages.length - 1"
                class="size-3.5 shrink-0 text-gray-300 dark:text-gray-600"
                aria-hidden="true"
              />
            </template>
          </div>
        </div>

        <div
          class="flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3.5 dark:border-gray-800"
        >
          <template v-if="!pipeline.deleted_at">
            <BaseButton variant="outline" @click="openStageModal(pipeline)">
              <SlidersHorizontal class="size-4" aria-hidden="true" />
              Kelola Tahap
            </BaseButton>
            <BaseButton
              v-if="!pipeline.archived_at"
              variant="secondary"
              @click="handleArchive(pipeline)"
            >
              <Archive class="size-4" aria-hidden="true" />
              Arsipkan
            </BaseButton>
            <button
              type="button"
              :aria-label="`Hapus pipeline ${pipeline.name}`"
              title="Hapus pipeline"
              class="ml-auto inline-flex size-9 items-center justify-center rounded-lg border border-gray-200 text-gray-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-gray-700 dark:text-gray-400 dark:hover:border-red-900 dark:hover:bg-red-950/40 dark:hover:text-red-400"
              @click="handleDelete(pipeline)"
            >
              <Trash2 class="size-4" aria-hidden="true" />
            </button>
          </template>
          <BaseButton v-else variant="secondary" @click="handleRestore(pipeline)">
            <RotateCcw class="size-4" aria-hidden="true" />
            Pulihkan
          </BaseButton>
        </div>
      </BaseCard>
    </div>

    <ConfirmDialog
      :open="!!deleteTarget"
      title="Hapus alur penjualan?"
      :message="`Pipeline &quot;${deleteTarget?.name ?? ''}&quot; akan dihapus.`"
      confirm-label="Hapus"
      tone="danger"
      :loading="deleteMutation.isPending.value"
      @confirm="confirmDelete"
      @cancel="deleteTarget = null"
    />

    <BaseModal
      :open="isCreateModalOpen"
      title="Buat Pipeline Penjualan Baru"
      width-class="max-w-xl"
      @close="isCreateModalOpen = false"
    >
      <form class="space-y-4" @submit.prevent="submitCreate">
        <TextField
          v-model="createForm.name"
          name="name"
          label="Nama Pipeline"
          placeholder="Contoh: Penjualan Internet Bisnis"
        />

        <div class="space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span
              class="inline-flex items-center gap-1.5 text-sm font-medium text-gray-700 dark:text-gray-300"
            >
              Urutan Tahap (Stage)
              <CrmTermTooltip term="stage" />
            </span>
            <span class="text-xs text-gray-500 dark:text-gray-400">
              Peluang (%) menunjukkan perkiraan berhasil
            </span>
          </div>
          <div
            v-for="(stage, index) in createStages"
            :key="index"
            class="flex flex-wrap items-center gap-2"
          >
            <input
              v-model="stage.name"
              type="text"
              :aria-label="`Nama tahap ${index + 1}`"
              placeholder="Nama tahap"
              class="min-w-[140px] flex-1 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-950"
            />
            <input
              v-model="stage.probability"
              type="text"
              :aria-label="`Persentase peluang tahap ${index + 1}`"
              placeholder="%"
              class="w-16 rounded-lg border border-gray-200 bg-white px-2 py-2 text-sm tabular-nums outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-950"
            />
            <label class="flex items-center gap-1 text-xs text-gray-600 dark:text-gray-300">
              <input v-model="stage.is_won" type="checkbox" class="accent-emerald-600" />
              Menang
            </label>
            <label class="flex items-center gap-1 text-xs text-gray-600 dark:text-gray-300">
              <input v-model="stage.is_lost" type="checkbox" class="accent-red-600" />
              Kalah
            </label>
            <button
              type="button"
              :aria-label="`Hapus tahap ${stage.name || index + 1}`"
              class="rounded-md p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
              @click="removeCreateStage(index)"
            >
              <Trash2 class="size-4" aria-hidden="true" />
            </button>
          </div>
          <BaseButton type="button" variant="outline" @click="addCreateStage">
            <Plus class="size-4" aria-hidden="true" />
            Tambah Tahap
          </BaseButton>
        </div>

        <p v-if="createErrorMessage" role="alert" class="text-sm text-red-600 dark:text-red-400">
          {{ createErrorMessage }}
        </p>

        <div class="flex justify-end gap-3 pt-2">
          <BaseButton type="button" variant="secondary" @click="isCreateModalOpen = false">
            Batal
          </BaseButton>
          <BaseButton type="submit" :disabled="createMutation.isPending.value">
            {{ createMutation.isPending.value ? 'Menyimpan...' : 'Simpan Pipeline' }}
          </BaseButton>
        </div>
      </form>
    </BaseModal>

    <BaseModal
      :open="isStageModalOpen"
      :title="`Kelola Tahap: ${editingPipeline?.name ?? ''}`"
      width-class="max-w-xl"
      @close="isStageModalOpen = false"
    >
      <form class="space-y-4" @submit.prevent="submitStages">
        <div class="space-y-2">
          <div
            v-for="(stage, index) in editStages"
            :key="index"
            class="flex flex-wrap items-center gap-2"
          >
            <input
              v-model="stage.name"
              type="text"
              :aria-label="`Nama tahap ${index + 1}`"
              placeholder="Nama tahap"
              class="min-w-[140px] flex-1 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-950"
            />
            <input
              v-model="stage.probability"
              type="text"
              :aria-label="`Persentase peluang tahap ${index + 1}`"
              placeholder="%"
              class="w-16 rounded-lg border border-gray-200 bg-white px-2 py-2 text-sm tabular-nums outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-950"
            />
            <label class="flex items-center gap-1 text-xs text-gray-600 dark:text-gray-300">
              <input v-model="stage.is_won" type="checkbox" class="accent-emerald-600" />
              Menang
            </label>
            <label class="flex items-center gap-1 text-xs text-gray-600 dark:text-gray-300">
              <input v-model="stage.is_lost" type="checkbox" class="accent-red-600" />
              Kalah
            </label>
            <button
              type="button"
              :aria-label="`Hapus tahap ${stage.name || index + 1}`"
              class="rounded-md p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
              @click="removeEditStage(index)"
            >
              <Trash2 class="size-4" aria-hidden="true" />
            </button>
          </div>
          <BaseButton type="button" variant="outline" @click="addEditStage">
            <Plus class="size-4" aria-hidden="true" />
            Tambah Tahap
          </BaseButton>
        </div>

        <p v-if="stageErrorMessage" role="alert" class="text-sm text-red-600 dark:text-red-400">
          {{ stageErrorMessage }}
        </p>
        <p class="text-xs text-gray-500 dark:text-gray-400">
          Tahap yang dihapus akan disembunyikan secara aman (soft delete), sehingga peluang yang
          masih berada di tahap tersebut tidak akan hilang.
        </p>

        <div class="flex justify-end gap-3 pt-2">
          <BaseButton type="button" variant="secondary" @click="isStageModalOpen = false">
            Batal
          </BaseButton>
          <BaseButton type="submit" :disabled="replaceStagesMutation.isPending.value">
            {{ replaceStagesMutation.isPending.value ? 'Menyimpan...' : 'Simpan Tahapan' }}
          </BaseButton>
        </div>
      </form>
    </BaseModal>
  </div>
</template>
