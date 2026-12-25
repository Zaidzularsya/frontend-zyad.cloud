<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { computed, ref, watch, type Component } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import {
  BookOpen,
  CheckCircle2,
  CircleDollarSign,
  Clock,
  Compass,
  FileText,
  Handshake,
  Kanban,
  PhoneCall,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Table2,
  Trash2,
  Trophy,
  Waypoints,
  XCircle,
} from 'lucide-vue-next'

import PageHeader from '@/components/common/PageHeader.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import { useToast } from '@/components/ui/toast'
import { companiesApi } from '@/features/crm/companies/api/companies.api'
import { companyKeys } from '@/features/crm/companies/api/companies.queries'
import type { Deal, DealPayload, DealStatus } from '@/features/crm/deals/api/deals.api'
import {
  useCloseDealLostMutation,
  useCloseDealWonMutation,
  useCreateDealMutation,
  useDealsQuery,
  useDeleteDealMutation,
  useMoveDealStageMutation,
  useUpdateDealMutation,
} from '@/features/crm/deals/api/deals.queries'
import CrmTermTooltip from '@/features/crm/deals/components/CrmTermTooltip.vue'
import DealDetailDrawer from '@/features/crm/deals/components/DealDetailDrawer.vue'
import DealFormModal from '@/features/crm/deals/components/DealFormModal.vue'
import DealKanbanCard from '@/features/crm/deals/components/DealKanbanCard.vue'
import DealTableView from '@/features/crm/deals/components/DealTableView.vue'
import PipelineIllustrations from '@/features/crm/deals/components/PipelineIllustrations.vue'
import PipelineOnboardingBanner from '@/features/crm/deals/components/PipelineOnboardingBanner.vue'
import PipelineStageLegend from '@/features/crm/deals/components/PipelineStageLegend.vue'
import {
  computePipelineSummary,
  daysInCurrentStage,
  formatDaysInStage,
  formatDealCurrency,
  resolveStageTheme,
  type StageSemanticKind,
} from '@/features/crm/deals/utils/pipeline-ux'
import { usePipelinesQuery } from '@/features/crm/pipelines/api/pipelines.queries'
import QuotaActionButton from '@/features/entitlements/components/QuotaActionButton.vue'
import QuotaLimitBanner from '@/features/entitlements/components/QuotaLimitBanner.vue'
import {
  isQuotaExceededError,
  quotaExceededMessage,
} from '@/features/entitlements/utils/quota-error'
import { usersApi } from '@/features/users/api/users.api'
import { userKeys } from '@/features/users/api/users.queries'
import { useAuthStore } from '@/stores/auth.store'

const ONBOARDING_STORAGE_KEY = 'crm-pipeline-onboarding-dismissed'

const STAGE_ICONS: Record<StageSemanticKind, Component> = {
  prospect: Compass,
  contact: PhoneCall,
  proposal: FileText,
  negotiation: Handshake,
  won: CheckCircle2,
  lost: XCircle,
}

type SortKey = 'updated_desc' | 'value_desc' | 'value_asc' | 'oldest_stage' | 'close_asc'
type StatusFilter = 'open' | 'all' | 'won' | 'lost'

const route = useRoute()
const auth = useAuthStore()
const toast = useToast()

const dealDetailRouteName = computed(() =>
  String(route.name ?? 'crm-deals').replace(/-deals$/, '-deal-detail'),
)
const pipelinesRouteName = computed(() =>
  String(route.name ?? 'crm-deals').replace(/-deals$/, '-pipelines'),
)
const canManagePipelines = computed(() => auth.can('pipeline.read'))

// --- Onboarding banner visibility ---
function readOnboardingDismissed(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

const showOnboarding = ref(!readOnboardingDismissed())
function dismissOnboarding() {
  showOnboarding.value = false
  try {
    localStorage.setItem(ONBOARDING_STORAGE_KEY, '1')
  } catch {
    // Abaikan bila localStorage tidak tersedia.
  }
}
function openOnboarding() {
  showOnboarding.value = true
  try {
    localStorage.removeItem(ONBOARDING_STORAGE_KEY)
  } catch {
    // Abaikan.
  }
}

// --- Pipelines & Stages ---
const pipelinesParams = computed(() => ({ page: 1, per_page: 50 }))
const pipelinesQuery = usePipelinesQuery(pipelinesParams)
const pipelines = computed(() =>
  (pipelinesQuery.data.value?.data ?? []).filter((p) => !p.deleted_at && !p.archived_at),
)

const selectedPipelineId = ref('')
watch(
  pipelines,
  (list) => {
    if (!selectedPipelineId.value && list.length > 0) {
      selectedPipelineId.value = list.find((p) => p.is_default)?.id ?? list[0]?.id ?? ''
    }
  },
  { immediate: true },
)

const selectedPipeline = computed(() =>
  pipelines.value.find((p) => p.id === selectedPipelineId.value),
)
const stages = computed(() =>
  [...(selectedPipeline.value?.stages ?? [])].sort((a, b) => a.position - b.position),
)

// --- Companies & Owners lookup (hanya query bila punya izin, tanpa 403) ---
const canReadCompanies = computed(() => auth.can('company.read'))
const canReadUsers = computed(() => auth.can('user.read'))
const companiesQuery = useQuery({
  queryKey: companyKeys.list({ page: 1, per_page: 100 }),
  queryFn: () => companiesApi.list({ page: 1, per_page: 100 }),
  enabled: canReadCompanies,
  staleTime: 60_000,
})
const usersQuery = useQuery({
  queryKey: userKeys.list({ page: 1, per_page: 100 }),
  queryFn: () => usersApi.list({ page: 1, per_page: 100 }),
  enabled: canReadUsers,
  staleTime: 60_000,
})

const companyOptions = computed(() =>
  canReadCompanies.value
    ? (companiesQuery.data.value?.data ?? []).map((c) => ({ id: c.id, label: c.name }))
    : [],
)
const companyNameMap = computed<Record<string, string>>(() => {
  const out: Record<string, string> = {}
  for (const c of companyOptions.value) out[c.id] = c.label
  return out
})

const ownerOptions = computed(() =>
  canReadUsers.value
    ? (usersQuery.data.value?.data ?? []).map((u) => ({ id: u.id, label: u.name }))
    : [],
)
const ownerNameMap = computed<Record<string, string>>(() => {
  const out: Record<string, string> = {}
  if (auth.user?.id && auth.user?.name) out[auth.user.id] = auth.user.name
  for (const u of ownerOptions.value) out[u.id] = u.label
  return out
})

// --- Deals queries ---
const viewMode = ref<'board' | 'table'>('board')
const search = ref('')
const statusFilter = ref<StatusFilter>('open')
const stageFilter = ref('')
const ownerFilter = ref('')
const sortBy = ref<SortKey>('updated_desc')

const openDealsQuery = useDealsQuery(
  computed(() => ({
    page: 1,
    per_page: 100,
    pipeline_id: selectedPipelineId.value || undefined,
    status: 'open' as const,
  })),
)
const wonDealsQuery = useDealsQuery(
  computed(() => ({
    page: 1,
    per_page: 100,
    pipeline_id: selectedPipelineId.value || undefined,
    status: 'won' as const,
  })),
)
const lostDealsQuery = useDealsQuery(
  computed(() => ({
    page: 1,
    per_page: 100,
    pipeline_id: selectedPipelineId.value || undefined,
    status: 'lost' as const,
  })),
)

// Optimistic stage overrides while move-stage mutation settles
const optimisticStages = ref<Record<string, string>>({})

function applyOptimistic(list: Deal[]): Deal[] {
  const map = optimisticStages.value
  if (Object.keys(map).length === 0) return list
  return list.map((d) => (map[d.id] ? { ...d, stage_id: map[d.id]! } : d))
}

const openDeals = computed(() => applyOptimistic(openDealsQuery.data.value?.data ?? []))
const wonDeals = computed(() => wonDealsQuery.data.value?.data ?? [])
const lostDeals = computed(() => lostDealsQuery.data.value?.data ?? [])

const summary = computed(() =>
  computePipelineSummary({
    openDeals: openDeals.value,
    openTotal: openDealsQuery.data.value?.meta.total ?? openDeals.value.length,
    wonDeals: wonDeals.value,
    wonTotal: wonDealsQuery.data.value?.meta.total ?? wonDeals.value.length,
    lostTotal: lostDealsQuery.data.value?.meta.total ?? lostDeals.value.length,
  }),
)

const poolDeals = computed<Deal[]>(() => {
  if (statusFilter.value === 'open') return openDeals.value
  if (statusFilter.value === 'won') return wonDeals.value
  if (statusFilter.value === 'lost') return lostDeals.value
  return [...openDeals.value, ...wonDeals.value, ...lostDeals.value]
})

const hasActiveFilter = computed(
  () =>
    search.value.trim().length > 0 ||
    stageFilter.value !== '' ||
    ownerFilter.value !== '' ||
    statusFilter.value !== 'open',
)

const filteredDeals = computed<Deal[]>(() => {
  const q = search.value.trim().toLowerCase()
  const filtered = poolDeals.value.filter((deal) => {
    if (stageFilter.value && deal.stage_id !== stageFilter.value) return false
    if (ownerFilter.value && deal.owner_user_id !== ownerFilter.value) return false
    if (!q) return true
    const company = deal.company_id ? (companyNameMap.value[deal.company_id] ?? '') : ''
    const haystack = [deal.title, deal.description ?? '', deal.decision_maker ?? '', company]
      .join(' ')
      .toLowerCase()
    return haystack.includes(q)
  })

  return [...filtered].sort((a, b) => {
    if (sortBy.value === 'value_desc') return (Number(b.value) || 0) - (Number(a.value) || 0)
    if (sortBy.value === 'value_asc') return (Number(a.value) || 0) - (Number(b.value) || 0)
    if (sortBy.value === 'oldest_stage') return daysInCurrentStage(b) - daysInCurrentStage(a)
    if (sortBy.value === 'close_asc') {
      const da = a.expected_close_date || '9999-12-31'
      const db = b.expected_close_date || '9999-12-31'
      return da.localeCompare(db)
    }
    return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
  })
})

const visibleStages = computed(() => {
  if (stageFilter.value) return stages.value.filter((s) => s.id === stageFilter.value)
  return stages.value
})

function dealsForStage(stageId: string): Deal[] {
  return filteredDeals.value.filter((deal) => deal.stage_id === stageId)
}

function stageTotalValue(stageId: string): number {
  return dealsForStage(stageId).reduce((sum, d) => sum + (Number(d.value) || 0), 0)
}

const totalFilteredValue = computed(() =>
  filteredDeals.value.reduce((sum, d) => sum + (Number(d.value) || 0), 0),
)

function stageSharePercent(stageId: string): number {
  if (totalFilteredValue.value <= 0) return 0
  return Math.round((stageTotalValue(stageId) / totalFilteredValue.value) * 100)
}

function resetFilters() {
  search.value = ''
  stageFilter.value = ''
  ownerFilter.value = ''
  statusFilter.value = 'open'
  sortBy.value = 'updated_desc'
}

const isLoading = computed(
  () =>
    pipelinesQuery.isPending.value ||
    (Boolean(selectedPipelineId.value) && openDealsQuery.isPending.value),
)
const isError = computed(() => pipelinesQuery.isError.value || openDealsQuery.isError.value)

function retryAll() {
  void pipelinesQuery.refetch()
  void openDealsQuery.refetch()
  void wonDealsQuery.refetch()
  void lostDealsQuery.refetch()
}

// --- Mutations ---
const createMutation = useCreateDealMutation()
const updateMutation = useUpdateDealMutation()
const moveStageMutation = useMoveDealStageMutation()
const closeWonMutation = useCloseDealWonMutation()
const closeLostMutation = useCloseDealLostMutation()
const deleteMutation = useDeleteDealMutation()

function extractError(error: unknown): string {
  if (error && typeof error === 'object' && 'response' in error) {
    const response = (error as { response?: { data?: { message?: string } } }).response
    if (response?.data?.message) return response.data.message
  }
  return 'Terjadi kesalahan, silakan coba lagi.'
}

// --- Create / Edit modal ---
const isFormModalOpen = ref(false)
const formMode = ref<'create' | 'edit'>('create')
const editingDeal = ref<Deal | null>(null)
const formError = ref('')

function openCreateModal() {
  formMode.value = 'create'
  editingDeal.value = null
  formError.value = ''
  isFormModalOpen.value = true
}

function openEditModal(deal: Deal) {
  formMode.value = 'edit'
  editingDeal.value = deal
  formError.value = ''
  isFormModalOpen.value = true
}

async function handleFormSubmit(payload: DealPayload) {
  formError.value = ''
  try {
    if (formMode.value === 'edit' && editingDeal.value) {
      const updated = await updateMutation.mutateAsync({ id: editingDeal.value.id, payload })
      if (drawerDealId.value === updated.id) drawerDealSnapshot.value = updated
      toast.success(`Peluang "${payload.title}" berhasil diperbarui.`)
    } else {
      await createMutation.mutateAsync(payload)
      toast.success(`Peluang "${payload.title}" berhasil ditambahkan ke pipeline.`)
    }
    isFormModalOpen.value = false
  } catch (error) {
    formError.value = isQuotaExceededError(error)
      ? quotaExceededMessage('deal')
      : extractError(error)
  }
}

// --- Side Drawer ---
const drawerDealId = ref<string | null>(null)
const drawerDealSnapshot = ref<Deal | null>(null)
const drawerDeal = computed<Deal | null>(() => {
  if (!drawerDealId.value) return null
  return (
    [...openDeals.value, ...wonDeals.value, ...lostDeals.value].find(
      (d) => d.id === drawerDealId.value,
    ) ?? drawerDealSnapshot.value
  )
})

function openDrawer(deal: Deal) {
  drawerDealId.value = deal.id
  drawerDealSnapshot.value = deal
}

function closeDrawer() {
  drawerDealId.value = null
  drawerDealSnapshot.value = null
}

// --- Move stage with Optimistic UI & Undo ---
async function executeMoveStage(deal: Deal, targetStageId: string, allowUndo = true) {
  if (targetStageId === deal.stage_id) return
  const targetStage = stages.value.find((s) => s.id === targetStageId)
  if (!targetStage) return

  if (targetStage.is_won) {
    promptCloseWon(deal)
    return
  }
  if (targetStage.is_lost) {
    promptCloseLost(deal)
    return
  }

  const previousStageId = deal.stage_id
  const previousStageName = stages.value.find((s) => s.id === previousStageId)?.name ?? 'sebelumnya'

  optimisticStages.value = { ...optimisticStages.value, [deal.id]: targetStageId }
  try {
    await moveStageMutation.mutateAsync({ id: deal.id, stageId: targetStageId })
    if (allowUndo) {
      toast.success(`"${deal.title}" dipindah ke tahap ${targetStage.name}.`, {
        label: 'Urungkan',
        run: () => {
          void executeMoveStage({ ...deal, stage_id: targetStageId }, previousStageId, false)
        },
      })
    } else {
      toast.success(`Perpindahan "${deal.title}" dikembalikan ke tahap ${targetStage.name}.`)
    }
  } catch (error) {
    const next = { ...optimisticStages.value }
    delete next[deal.id]
    optimisticStages.value = next
    toast.error(
      `Gagal memindah "${deal.title}" ke ${targetStage.name} (tetap di ${previousStageName}): ${extractError(error)}`,
    )
  } finally {
    const next = { ...optimisticStages.value }
    delete next[deal.id]
    optimisticStages.value = next
  }
}

// --- Drag and drop handlers ---
const draggingDealId = ref<string | null>(null)
const dragOverStageId = ref<string | null>(null)

function onDragStart(deal: Deal, event: DragEvent) {
  if (deal.status !== 'open') return
  draggingDealId.value = deal.id
  event.dataTransfer?.setData('text/plain', deal.id)
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
}

function onDragOverStage(stageId: string, event: DragEvent) {
  if (!draggingDealId.value) return
  event.preventDefault()
  dragOverStageId.value = stageId
}

function onDragLeaveStage(stageId: string) {
  if (dragOverStageId.value === stageId) dragOverStageId.value = null
}

function onDropStage(stageId: string, event: DragEvent) {
  event.preventDefault()
  const dealId = draggingDealId.value || event.dataTransfer?.getData('text/plain')
  draggingDealId.value = null
  dragOverStageId.value = null
  if (!dealId) return
  const deal = openDeals.value.find((d) => d.id === dealId)
  if (!deal) return
  void executeMoveStage(deal, stageId, true)
}

function onDragEnd() {
  draggingDealId.value = null
  dragOverStageId.value = null
}

// --- Close Won / Close Lost / Delete dialogs (zero window.confirm/prompt) ---
const wonTarget = ref<Deal | null>(null)
const lostTarget = ref<Deal | null>(null)
const lostReasonInput = ref('')
const deleteTarget = ref<Deal | null>(null)
const bulkActionDialog = ref<'won' | 'lost' | 'delete' | null>(null)
const bulkLostReason = ref('')
const isBulkActing = ref(false)

function promptCloseWon(deal: Deal) {
  wonTarget.value = deal
}

async function confirmCloseWon() {
  if (!wonTarget.value) return
  const target = wonTarget.value
  try {
    await closeWonMutation.mutateAsync(target.id)
    toast.success(`Selamat! Peluang "${target.title}" ditandai sebagai Menang.`)
    if (drawerDealId.value === target.id) closeDrawer()
  } catch (error) {
    toast.error(extractError(error))
  } finally {
    wonTarget.value = null
  }
}

function promptCloseLost(deal: Deal) {
  lostTarget.value = deal
  lostReasonInput.value = ''
}

async function confirmCloseLost() {
  if (!lostTarget.value) return
  const target = lostTarget.value
  try {
    await closeLostMutation.mutateAsync({
      id: target.id,
      lostReason: lostReasonInput.value.trim() || undefined,
    })
    toast.success(`Peluang "${target.title}" ditandai sebagai Kalah.`)
    if (drawerDealId.value === target.id) closeDrawer()
  } catch (error) {
    toast.error(extractError(error))
  } finally {
    lostTarget.value = null
    lostReasonInput.value = ''
  }
}

function promptDelete(deal: Deal) {
  deleteTarget.value = deal
}

async function confirmDelete() {
  if (!deleteTarget.value) return
  const target = deleteTarget.value
  try {
    await deleteMutation.mutateAsync(target.id)
    toast.success(`Peluang "${target.title}" berhasil dihapus.`)
    if (drawerDealId.value === target.id) closeDrawer()
  } catch (error) {
    toast.error(extractError(error))
  } finally {
    deleteTarget.value = null
  }
}

// --- Bulk selection ---
const selectedIds = ref<Set<string>>(new Set())
watch([selectedPipelineId, statusFilter], () => {
  selectedIds.value = new Set()
})

function toggleSelectDeal(id: string) {
  const next = new Set(selectedIds.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  selectedIds.value = next
}

const selectedDeals = computed(() =>
  filteredDeals.value.filter((deal) => selectedIds.value.has(deal.id)),
)

async function confirmBulkAction() {
  if (!bulkActionDialog.value || selectedDeals.value.length === 0) return
  const kind = bulkActionDialog.value
  const list = [...selectedDeals.value]
  isBulkActing.value = true
  try {
    if (kind === 'won') {
      for (const deal of list) await closeWonMutation.mutateAsync(deal.id)
      toast.success(`${list.length} peluang ditandai sebagai Menang.`)
    } else if (kind === 'lost') {
      const reason = bulkLostReason.value.trim() || undefined
      for (const deal of list)
        await closeLostMutation.mutateAsync({ id: deal.id, lostReason: reason })
      toast.success(`${list.length} peluang ditandai sebagai Kalah.`)
    } else if (kind === 'delete') {
      for (const deal of list) await deleteMutation.mutateAsync(deal.id)
      toast.success(`${list.length} peluang berhasil dihapus.`)
    }
    selectedIds.value = new Set()
  } catch (error) {
    toast.error(extractError(error))
  } finally {
    isBulkActing.value = false
    bulkActionDialog.value = null
    bulkLostReason.value = ''
  }
}

function ownerOptionLabel(ownerId: string): string {
  return ownerNameMap.value[ownerId] || ownerId
}

const availableOwnerIds = computed(() => {
  const ids = new Set<string>()
  for (const d of [...openDeals.value, ...wonDeals.value, ...lostDeals.value]) {
    if (d.owner_user_id) ids.add(d.owner_user_id)
  }
  for (const o of ownerOptions.value) ids.add(o.id)
  return Array.from(ids)
})

const statusTabs: { value: StatusFilter; label: string }[] = [
  { value: 'open', label: 'Aktif' },
  { value: 'all', label: 'Semua' },
  { value: 'won', label: 'Menang' },
  { value: 'lost', label: 'Kalah' },
]

function isValidStatus(v: string): v is DealStatus {
  return v === 'open' || v === 'won' || v === 'lost'
}

watch(
  () => route.query.status,
  (q) => {
    const raw = Array.isArray(q) ? q[0] : q
    if (typeof raw === 'string' && isValidStatus(raw)) {
      statusFilter.value = raw
    }
  },
  { immediate: true },
)
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Peluang Penjualan (Sales Pipeline)"
      description="Pantau calon pembeli dari tahap awal hingga deal berhasil dalam satu papan visual."
    >
      <div class="flex flex-wrap items-center gap-2">
        <BaseButton
          v-if="!showOnboarding"
          variant="outline"
          aria-label="Tampilkan panduan Sales Pipeline"
          @click="openOnboarding"
        >
          <BookOpen class="size-4" aria-hidden="true" />
          Panduan
        </BaseButton>
        <RouterLink
          v-if="canManagePipelines"
          :to="{ name: pipelinesRouteName }"
          class="inline-flex min-h-10 items-center gap-2 rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-sm font-medium text-gray-700 outline-none transition-colors hover:bg-gray-50 focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800"
        >
          <SlidersHorizontal class="size-4" aria-hidden="true" />
          Atur Tahap
        </RouterLink>
        <QuotaActionButton
          feature-key="crm.max_deals"
          label="Peluang Baru"
          upgrade-label="Upgrade untuk tambah peluang"
          :disabled="!selectedPipelineId"
          @click="openCreateModal"
        >
          <template #icon><Plus class="size-4" aria-hidden="true" /></template>
        </QuotaActionButton>
      </div>
    </PageHeader>

    <QuotaLimitBanner feature-key="crm.max_deals" noun="deal" />

    <PipelineOnboardingBanner
      v-if="showOnboarding"
      :has-deals="summary.totalDeals > 0"
      :can-create="Boolean(selectedPipelineId)"
      @dismiss="dismissOnboarding"
      @create-first="openCreateModal"
    />

    <!-- Summary Cards -->
    <div v-if="isLoading" class="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" aria-busy="true">
      <div
        v-for="n in 5"
        :key="n"
        class="h-24 animate-pulse rounded-2xl border border-gray-200 bg-gray-100/80 dark:border-gray-800 dark:bg-gray-900/60"
      />
    </div>
    <div v-else class="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <BaseCard class="!p-4">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-medium text-gray-600 dark:text-gray-400">Total Peluang</span>
          <Waypoints class="size-4 text-gray-400" aria-hidden="true" />
        </div>
        <p class="mt-2 text-2xl font-bold tabular-nums text-gray-900 dark:text-white">
          {{ summary.totalDeals }}
        </p>
        <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">Aktif, menang, dan kalah</p>
      </BaseCard>

      <BaseCard class="!p-4">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-medium text-gray-600 dark:text-gray-400">Nilai Pipeline</span>
          <CircleDollarSign class="size-4 text-brand-500" aria-hidden="true" />
        </div>
        <p class="mt-2 truncate text-xl font-bold tabular-nums text-gray-900 dark:text-white">
          {{ formatDealCurrency(summary.openPipelineValue) }}
        </p>
        <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">Potensi dari peluang aktif</p>
      </BaseCard>

      <BaseCard class="!p-4">
        <div class="flex items-center justify-between gap-2">
          <span
            class="inline-flex items-center gap-1 text-xs font-medium text-gray-600 dark:text-gray-400"
          >
            Deal Aktif
            <CrmTermTooltip term="deal" />
          </span>
          <Compass class="size-4 text-sky-500" aria-hidden="true" />
        </div>
        <p class="mt-2 text-2xl font-bold tabular-nums text-gray-900 dark:text-white">
          {{ summary.openCount }}
        </p>
        <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">Sedang berjalan saat ini</p>
      </BaseCard>

      <BaseCard class="!p-4">
        <div class="flex items-center justify-between gap-2">
          <span
            class="inline-flex items-center gap-1 text-xs font-medium text-gray-600 dark:text-gray-400"
          >
            Menang Bulan Ini
            <CrmTermTooltip term="winRate" align="right" />
          </span>
          <Trophy class="size-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
        </div>
        <p class="mt-2 text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
          {{ summary.wonThisMonthCount }}
        </p>
        <p class="mt-0.5 truncate text-xs text-gray-500 dark:text-gray-400">
          {{
            summary.winRatePercent !== null
              ? `${formatDealCurrency(summary.wonThisMonthValue)} · Win rate ${summary.winRatePercent}%`
              : formatDealCurrency(summary.wonThisMonthValue)
          }}
        </p>
      </BaseCard>

      <BaseCard class="!p-4">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-medium text-gray-600 dark:text-gray-400">
            Rata-rata di Tahap
          </span>
          <Clock class="size-4 text-amber-500" aria-hidden="true" />
        </div>
        <p class="mt-2 text-2xl font-bold tabular-nums text-gray-900 dark:text-white">
          {{ summary.avgDaysInStage !== null ? formatDaysInStage(summary.avgDaysInStage) : '-' }}
        </p>
        <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">Rata-rata usia tahap aktif</p>
      </BaseCard>
    </div>

    <!-- Filter, Search, Sort, & View Mode Toolbar -->
    <div
      class="flex flex-col gap-3 rounded-2xl border border-gray-200/80 bg-white p-3.5 dark:border-gray-800 dark:bg-gray-900"
    >
      <div class="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <label class="relative flex-1 lg:max-w-sm">
          <Search
            class="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400"
            aria-hidden="true"
          />
          <input
            v-model="search"
            type="search"
            aria-label="Cari peluang penjualan"
            placeholder="Cari nama peluang, perusahaan, atau catatan..."
            class="w-full rounded-lg border border-gray-200 bg-gray-50 py-2 pl-9 pr-3 text-sm outline-none transition-colors focus:border-brand-500 focus:bg-white focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-gray-700 dark:bg-gray-950"
          />
        </label>

        <div class="flex flex-wrap items-center gap-2">
          <!-- Status tabs -->
          <div
            role="group"
            aria-label="Filter status peluang"
            class="inline-flex rounded-lg border border-gray-200 bg-gray-50 p-0.5 dark:border-gray-700 dark:bg-gray-950"
          >
            <button
              v-for="tab in statusTabs"
              :key="tab.value"
              type="button"
              :aria-pressed="statusFilter === tab.value"
              class="rounded-md px-2.5 py-1.5 text-xs font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand-500"
              :class="
                statusFilter === tab.value
                  ? 'bg-white text-gray-900 shadow-xs dark:bg-gray-800 dark:text-white'
                  : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
              "
              @click="statusFilter = tab.value"
            >
              {{ tab.label }}
            </button>
          </div>

          <!-- Board / Table toggle -->
          <div
            role="group"
            aria-label="Pilih tampilan papan atau tabel"
            class="inline-flex rounded-lg border border-gray-200 bg-gray-50 p-0.5 dark:border-gray-700 dark:bg-gray-950"
          >
            <button
              type="button"
              :aria-pressed="viewMode === 'board'"
              class="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand-500"
              :class="
                viewMode === 'board'
                  ? 'bg-white text-brand-700 shadow-xs dark:bg-gray-800 dark:text-brand-300'
                  : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
              "
              @click="viewMode = 'board'"
            >
              <Kanban class="size-3.5" aria-hidden="true" />
              Papan
            </button>
            <button
              type="button"
              :aria-pressed="viewMode === 'table'"
              class="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand-500"
              :class="
                viewMode === 'table'
                  ? 'bg-white text-brand-700 shadow-xs dark:bg-gray-800 dark:text-brand-300'
                  : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
              "
              @click="viewMode = 'table'"
            >
              <Table2 class="size-3.5" aria-hidden="true" />
              Tabel
            </button>
          </div>
        </div>
      </div>

      <div
        class="flex flex-wrap items-center gap-2 border-t border-gray-100 pt-2.5 dark:border-gray-800"
      >
        <select
          v-if="pipelines.length > 1"
          v-model="selectedPipelineId"
          aria-label="Pilih alur pipeline"
          class="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 outline-none focus:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-200"
        >
          <option v-for="pipeline in pipelines" :key="pipeline.id" :value="pipeline.id">
            Pipeline: {{ pipeline.name }}
          </option>
        </select>

        <select
          v-model="stageFilter"
          aria-label="Filter tahap"
          class="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 outline-none focus:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-200"
        >
          <option value="">Semua tahap</option>
          <option v-for="s in stages" :key="s.id" :value="s.id">{{ s.name }}</option>
        </select>

        <select
          v-if="availableOwnerIds.length > 0"
          v-model="ownerFilter"
          aria-label="Filter penanggung jawab"
          class="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 outline-none focus:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-200"
        >
          <option value="">Semua penanggung jawab</option>
          <option v-for="id in availableOwnerIds" :key="id" :value="id">
            {{ ownerOptionLabel(id) }}
          </option>
        </select>

        <select
          v-model="sortBy"
          aria-label="Urutkan peluang"
          class="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 outline-none focus:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-200"
        >
          <option value="updated_desc">Urut: Terbaru diperbarui</option>
          <option value="value_desc">Urut: Nilai tertinggi</option>
          <option value="value_asc">Urut: Nilai terendah</option>
          <option value="oldest_stage">Urut: Terlama di tahap</option>
          <option value="close_asc">Urut: Target tutup terdekat</option>
        </select>

        <button
          v-if="hasActiveFilter"
          type="button"
          class="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50 focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-300 dark:hover:bg-brand-950/40"
          @click="resetFilters"
        >
          <RotateCcw class="size-3.5" aria-hidden="true" />
          Reset filter
        </button>
      </div>
    </div>

    <PipelineStageLegend
      v-if="!isLoading && !isError && selectedPipelineId"
      :stages="stages"
      :view-mode="viewMode"
    />

    <!-- Main states: Error / Empty Pipeline / Loading / Empty Deals / Empty Filter / Data -->
    <BaseCard v-if="isError" class="py-12 text-center" role="alert">
      <PipelineIllustrations variant="error" />
      <h2 class="mt-4 text-base font-semibold text-gray-900 dark:text-white">
        Gagal memuat papan Sales Pipeline
      </h2>
      <p class="mx-auto mt-1 max-w-md text-sm text-gray-600 dark:text-gray-400">
        Terjadi gangguan saat mengambil data peluang penjualan. Periksa koneksi lalu coba muat
        ulang.
      </p>
      <div class="mt-5">
        <BaseButton variant="secondary" @click="retryAll">Coba lagi</BaseButton>
      </div>
    </BaseCard>

    <div v-else-if="isLoading" class="grid gap-4 md:grid-cols-3 lg:grid-cols-4" aria-busy="true">
      <div
        v-for="n in 4"
        :key="n"
        class="h-72 animate-pulse rounded-2xl border border-gray-200 bg-gray-100/80 dark:border-gray-800 dark:bg-gray-900/60"
      />
    </div>

    <BaseCard v-else-if="!selectedPipelineId" class="py-12 text-center">
      <PipelineIllustrations variant="empty-pipeline" />
      <h2 class="mt-4 text-base font-semibold text-gray-900 dark:text-white">
        Belum ada alur penjualan (Pipeline)
      </h2>
      <p class="mx-auto mt-1 max-w-md text-sm text-gray-600 dark:text-gray-400">
        Buat minimal satu pipeline berisi tahapan seperti Prospek, Proposal, dan Menang agar Anda
        bisa mulai mencatat peluang penjualan.
      </p>
      <div v-if="canManagePipelines" class="mt-5">
        <RouterLink
          :to="{ name: pipelinesRouteName }"
          class="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <Plus class="size-4" aria-hidden="true" />
          Buat Pipeline Pertama
        </RouterLink>
      </div>
    </BaseCard>

    <BaseCard v-else-if="summary.totalDeals === 0" class="py-12 text-center">
      <PipelineIllustrations variant="empty-deals" />
      <h2 class="mt-4 text-base font-semibold text-gray-900 dark:text-white">
        Belum ada peluang penjualan di pipeline ini
      </h2>
      <p class="mx-auto mt-1 max-w-md text-sm text-gray-600 dark:text-gray-400">
        Mulai catat calon pelanggan pertama Anda lengkap dengan estimasi nilai dan rencana
        follow-up, lalu geser kartunya saat progres berjalan.
      </p>
      <div class="mt-5">
        <BaseButton @click="openCreateModal">
          <Plus class="size-4" aria-hidden="true" />
          Buat Peluang Pertama
        </BaseButton>
      </div>
    </BaseCard>

    <BaseCard v-else-if="filteredDeals.length === 0" class="py-12 text-center">
      <PipelineIllustrations variant="empty-filter" />
      <h2 class="mt-4 text-base font-semibold text-gray-900 dark:text-white">
        Tidak ada peluang yang cocok dengan filter
      </h2>
      <p class="mx-auto mt-1 max-w-md text-sm text-gray-600 dark:text-gray-400">
        Coba ubah kata kunci pencarian, ganti filter status (Aktif/Menang/Kalah), atau reset semua
        filter.
      </p>
      <div class="mt-5">
        <BaseButton variant="secondary" @click="resetFilters">
          <RotateCcw class="size-4" aria-hidden="true" />
          Reset Semua Filter
        </BaseButton>
      </div>
    </BaseCard>

    <!-- Board View (Desktop horizontal Kanban, Mobile stacked sections) -->
    <div
      v-else-if="viewMode === 'board'"
      class="flex flex-col gap-4 md:flex-row md:overflow-x-auto md:pb-4"
    >
      <section
        v-for="(stage, idx) in visibleStages"
        :key="stage.id"
        :aria-label="`Kolom tahap ${stage.name}`"
        class="w-full md:w-80 md:shrink-0"
        @dragover="onDragOverStage(stage.id, $event)"
        @dragleave="onDragLeaveStage(stage.id)"
        @drop="onDropStage(stage.id, $event)"
      >
        <BaseCard
          class="overflow-hidden border-t-4 !p-0 transition-shadow"
          :class="[
            resolveStageTheme(stage, idx).borderClass,
            dragOverStageId === stage.id
              ? 'ring-2 ring-brand-500 ring-offset-2 dark:ring-offset-gray-950'
              : '',
          ]"
        >
          <div
            class="border-b border-gray-100 bg-white px-3.5 py-3 dark:border-gray-800 dark:bg-gray-950"
          >
            <div class="flex items-center justify-between gap-2">
              <div class="flex min-w-0 items-center gap-2">
                <component
                  :is="STAGE_ICONS[resolveStageTheme(stage, idx).kind]"
                  class="size-4 shrink-0 text-gray-500 dark:text-gray-400"
                  aria-hidden="true"
                />
                <h3 class="truncate text-sm font-semibold text-gray-900 dark:text-white">
                  {{ stage.name }}
                </h3>
              </div>
              <span
                class="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-gray-700 dark:bg-gray-800 dark:text-gray-200"
              >
                {{ dealsForStage(stage.id).length }}
              </span>
            </div>

            <div
              class="mt-2 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400"
            >
              <span class="font-semibold tabular-nums text-gray-700 dark:text-gray-200">
                {{ formatDealCurrency(stageTotalValue(stage.id)) }}
              </span>
              <span class="tabular-nums">Peluang {{ stage.probability || '0' }}%</span>
            </div>

            <!-- Visual progress bar: porsi nilai tahap ini dari total pipeline terlihat -->
            <div
              class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800"
              role="progressbar"
              :aria-valuenow="stageSharePercent(stage.id)"
              aria-valuemin="0"
              aria-valuemax="100"
              :aria-label="`Porsi nilai tahap ${stage.name}: ${stageSharePercent(stage.id)}%`"
            >
              <div
                class="h-full rounded-full transition-all"
                :class="resolveStageTheme(stage, idx).barClass"
                :style="{ width: `${stageSharePercent(stage.id)}%` }"
              />
            </div>
          </div>

          <div
            class="min-h-[160px] space-y-2.5 bg-gray-50/70 p-3 dark:bg-gray-900/40 md:min-h-[260px]"
          >
            <p
              v-if="dealsForStage(stage.id).length === 0"
              class="flex min-h-24 items-center justify-center rounded-xl border border-dashed border-gray-200 px-3 text-center text-xs text-gray-500 dark:border-gray-800 dark:text-gray-400 md:min-h-40"
            >
              {{
                dragOverStageId === stage.id
                  ? `Lepaskan kartu di sini untuk memindah ke ${stage.name}`
                  : 'Belum ada peluang di tahap ini'
              }}
            </p>

            <DealKanbanCard
              v-for="deal in dealsForStage(stage.id)"
              :key="deal.id"
              :deal="deal"
              :stages="stages"
              :stage="stage"
              :company-name="deal.company_id ? companyNameMap[deal.company_id] : undefined"
              :owner-name="deal.owner_user_id ? ownerNameMap[deal.owner_user_id] : undefined"
              :selected="selectedIds.has(deal.id)"
              :is-dragging="draggingDealId === deal.id"
              @toggle-select="toggleSelectDeal"
              @open-detail="openDrawer"
              @edit="openEditModal"
              @move-stage="(d, sId) => executeMoveStage(d, sId, true)"
              @close-won="promptCloseWon"
              @close-lost="promptCloseLost"
              @delete="promptDelete"
              @drag-start="onDragStart"
              @drag-end="onDragEnd"
            />
          </div>
        </BaseCard>
      </section>
    </div>

    <!-- Table View -->
    <DealTableView
      v-else
      :deals="filteredDeals"
      :stages="stages"
      :company-names="companyNameMap"
      :owner-names="ownerNameMap"
      :selected-ids="selectedIds"
      @toggle-select="toggleSelectDeal"
      @open-detail="openDrawer"
      @edit="openEditModal"
      @move-stage="(d, sId) => executeMoveStage(d, sId, true)"
      @close-won="promptCloseWon"
      @close-lost="promptCloseLost"
      @delete="promptDelete"
    />

    <!-- Bulk Action Bar -->
    <div
      v-if="selectedIds.size > 0"
      class="fixed inset-x-0 bottom-5 z-40 mx-auto flex w-fit max-w-[95vw] flex-wrap items-center gap-2 rounded-2xl bg-gray-900 px-4 py-3 text-sm text-white shadow-xl dark:bg-black"
    >
      <span class="pr-2 font-medium">{{ selectedIds.size }} peluang dipilih</span>
      <BaseButton variant="secondary" :disabled="isBulkActing" @click="bulkActionDialog = 'won'">
        Tandai Menang
      </BaseButton>
      <BaseButton variant="secondary" :disabled="isBulkActing" @click="bulkActionDialog = 'lost'">
        Tandai Kalah
      </BaseButton>
      <BaseButton variant="danger" :disabled="isBulkActing" @click="bulkActionDialog = 'delete'">
        <Trash2 class="size-4" aria-hidden="true" />
        Hapus
      </BaseButton>
    </div>

    <!-- Side Detail Drawer -->
    <DealDetailDrawer
      :deal="drawerDeal"
      :stages="stages"
      :company-name="drawerDeal?.company_id ? companyNameMap[drawerDeal.company_id] : undefined"
      :owner-name="drawerDeal?.owner_user_id ? ownerNameMap[drawerDeal.owner_user_id] : undefined"
      :detail-route-name="dealDetailRouteName"
      @close="closeDrawer"
      @edit="openEditModal"
      @move-stage="(d, sId) => executeMoveStage(d, sId, true)"
      @close-won="promptCloseWon"
      @close-lost="promptCloseLost"
      @delete="promptDelete"
    />

    <!-- Create / Edit Deal Modal -->
    <DealFormModal
      :open="isFormModalOpen"
      :mode="formMode"
      :pipeline-id="selectedPipelineId"
      :stages="stages"
      :companies="companyOptions"
      :owners="ownerOptions"
      :initial-deal="editingDeal"
      :submitting="createMutation.isPending.value || updateMutation.isPending.value"
      :error-message="formError"
      @close="isFormModalOpen = false"
      @submit="handleFormSubmit"
    />

    <!-- Confirm Close Won -->
    <ConfirmDialog
      :open="!!wonTarget"
      title="Tandai peluang sebagai Menang?"
      :message="`Peluang &quot;${wonTarget?.title ?? ''}&quot; akan dicatat sebagai transaksi berhasil (Menang).`"
      confirm-label="Ya, Tandai Menang"
      :loading="closeWonMutation.isPending.value"
      @confirm="confirmCloseWon"
      @cancel="wonTarget = null"
    />

    <!-- Modal Close Lost (with optional reason) -->
    <BaseModal :open="!!lostTarget" title="Tandai peluang sebagai Kalah" @close="lostTarget = null">
      <form class="space-y-4" @submit.prevent="confirmCloseLost">
        <p class="text-sm text-gray-600 dark:text-gray-300">
          Peluang <strong>{{ lostTarget?.title }}</strong> akan ditutup sebagai Kalah. Catat alasan
          singkat agar tim bisa belajar dari peluang ini.
        </p>
        <label class="block">
          <span class="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
            Alasan Kalah (Opsional)
          </span>
          <textarea
            v-model="lostReasonInput"
            rows="3"
            placeholder="Contoh: Anggaran pelanggan ditunda ke kuartal depan, atau memilih kompetitor."
            class="w-full rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-gray-700 dark:bg-gray-950"
          />
        </label>
        <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <BaseButton type="button" variant="secondary" @click="lostTarget = null">
            Batal
          </BaseButton>
          <BaseButton type="submit" variant="danger" :disabled="closeLostMutation.isPending.value">
            {{ closeLostMutation.isPending.value ? 'Menyimpan...' : 'Tandai Kalah' }}
          </BaseButton>
        </div>
      </form>
    </BaseModal>

    <!-- Confirm Delete Deal -->
    <ConfirmDialog
      :open="!!deleteTarget"
      title="Hapus peluang penjualan?"
      :message="`Peluang &quot;${deleteTarget?.title ?? ''}&quot; akan dihapus dari pipeline Anda.`"
      confirm-label="Hapus Peluang"
      tone="danger"
      :loading="deleteMutation.isPending.value"
      @confirm="confirmDelete"
      @cancel="deleteTarget = null"
    />

    <!-- Confirm Bulk Actions -->
    <ConfirmDialog
      :open="bulkActionDialog === 'won' || bulkActionDialog === 'delete'"
      :title="
        bulkActionDialog === 'delete'
          ? 'Hapus peluang terpilih?'
          : 'Tandai peluang terpilih sebagai Menang?'
      "
      :message="
        bulkActionDialog === 'delete'
          ? `${selectedDeals.length} peluang yang Anda pilih akan dihapus dari pipeline.`
          : `${selectedDeals.length} peluang yang Anda pilih akan ditandai sebagai transaksi berhasil (Menang).`
      "
      :confirm-label="bulkActionDialog === 'delete' ? 'Hapus Semua' : 'Tandai Menang'"
      :tone="bulkActionDialog === 'delete' ? 'danger' : 'default'"
      :loading="isBulkActing"
      @confirm="confirmBulkAction"
      @cancel="bulkActionDialog = null"
    />

    <BaseModal
      :open="bulkActionDialog === 'lost'"
      title="Tandai peluang terpilih sebagai Kalah"
      @close="bulkActionDialog = null"
    >
      <form class="space-y-4" @submit.prevent="confirmBulkAction">
        <p class="text-sm text-gray-600 dark:text-gray-300">
          {{ selectedDeals.length }} peluang terpilih akan ditandai sebagai Kalah.
        </p>
        <label class="block">
          <span class="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
            Alasan Kalah (Opsional)
          </span>
          <textarea
            v-model="bulkLostReason"
            rows="3"
            placeholder="Contoh: Belum sesuai anggaran saat ini."
            class="w-full rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-gray-700 dark:bg-gray-950"
          />
        </label>
        <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <BaseButton type="button" variant="secondary" @click="bulkActionDialog = null">
            Batal
          </BaseButton>
          <BaseButton type="submit" variant="danger" :disabled="isBulkActing">
            {{ isBulkActing ? 'Memproses...' : 'Tandai Kalah' }}
          </BaseButton>
        </div>
      </form>
    </BaseModal>
  </div>
</template>
