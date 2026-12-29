<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CalendarRange,
  CheckCircle2,
  ClipboardList,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  GraduationCap,
  Image as ImageIcon,
  List,
  Megaphone,
  Pin,
  Plus,
  RefreshCw,
  Settings2,
  Trash2,
  UploadCloud,
  Video,
  X,
} from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import { useAuthStore } from '@/stores/auth.store'

import { talentApi } from '../api/talent.api'
import {
  useAdminBatchControlQuery,
  useCreateAdminBatchAnnouncementMutation,
  useCreateAdminBatchMaterialMutation,
  useCreateAdminBatchScheduleMutation,
  useCreateAdminBatchTaskMutation,
  useDeleteAdminBatchAnnouncementMutation,
  useDeleteAdminBatchMaterialMutation,
  useDeleteAdminBatchScheduleMutation,
  useDeleteAdminBatchTaskMutation,
  useUpdateAdminBatchAnnouncementMutation,
  useUpdateAdminBatchMaterialMutation,
  useUpdateAdminBatchScheduleMutation,
  useUpdateAdminBatchTaskMutation,
  useUpdateAdminTalentBatchMutation,
} from '../api/talent.queries'
import { BATCH_STATUS_META } from '../constants'
import type {
  BatchAnnouncement,
  BatchMaterial,
  BatchRoleScope,
  BatchSchedule,
  BatchSchedulePhaseKind,
  BatchTask,
  BatchTaskKind,
  QuestionnaireQuestion,
  TalentBatchStatus,
} from '../types'
import {
  formatDateShort,
  formatDateShortWib,
  isoToWibDateInput,
  SCHEDULE_PHASE_OPTIONS,
  scheduleDisplayLabel,
  schedulePhaseMeta,
  wibDateToEndISO,
  wibDateToStartISO,
} from '../utils/format'
import BatchScheduleGantt from './BatchScheduleGantt.vue'
import MaterialThumbnail from './MaterialThumbnail.vue'

const props = defineProps<{
  batchId: string
}>()

const emit = defineEmits<{
  back: []
}>()

type ControlTab = 'detail' | 'schedules' | 'materials' | 'tasks' | 'announcements'

const auth = useAuthStore()
const canManage = computed(() => auth.can('platform.talent.manage'))

const activeTab = ref<ControlTab>('detail')
const controlQuery = useAdminBatchControlQuery(() => props.batchId)

const updateBatchMutation = useUpdateAdminTalentBatchMutation()
const createMaterialMutation = useCreateAdminBatchMaterialMutation()
const updateMaterialMutation = useUpdateAdminBatchMaterialMutation()
const deleteMaterialMutation = useDeleteAdminBatchMaterialMutation()
const createTaskMutation = useCreateAdminBatchTaskMutation()
const updateTaskMutation = useUpdateAdminBatchTaskMutation()
const deleteTaskMutation = useDeleteAdminBatchTaskMutation()
const createAnnouncementMutation = useCreateAdminBatchAnnouncementMutation()
const updateAnnouncementMutation = useUpdateAdminBatchAnnouncementMutation()
const deleteAnnouncementMutation = useDeleteAdminBatchAnnouncementMutation()
const createScheduleMutation = useCreateAdminBatchScheduleMutation()
const updateScheduleMutation = useUpdateAdminBatchScheduleMutation()
const deleteScheduleMutation = useDeleteAdminBatchScheduleMutation()

const batch = computed(() => controlQuery.data.value?.batch ?? null)
const materials = computed(() => controlQuery.data.value?.materials ?? [])
const tasks = computed(() => controlQuery.data.value?.tasks ?? [])
const announcements = computed(() => controlQuery.data.value?.announcements ?? [])
const schedules = computed(() => controlQuery.data.value?.schedules ?? [])

const TABS = computed(() => [
  { id: 'detail' as ControlTab, label: 'Detail Batch', icon: Settings2, count: null },
  {
    id: 'schedules' as ControlTab,
    label: 'Jadwal & Timeline',
    icon: CalendarRange,
    count: schedules.value.length,
  },
  {
    id: 'materials' as ControlTab,
    label: 'Kurikulum & Materi',
    icon: BookOpen,
    count: materials.value.length,
  },
  {
    id: 'tasks' as ControlTab,
    label: 'Tugas & Proyek',
    icon: ClipboardList,
    count: tasks.value.length,
  },
  {
    id: 'announcements' as ControlTab,
    label: 'Pengumuman',
    icon: Megaphone,
    count: announcements.value.length,
  },
])

function toDateInputValue(iso?: string | null): string {
  if (!iso) return ''
  return iso.slice(0, 10)
}

function toISOOrNull(dateStr: string): string | null {
  const trimmed = dateStr.trim()
  if (!trimmed) return null
  return `${trimmed}T00:00:00Z`
}

function roleScopeLabel(scope: BatchRoleScope): string {
  if (scope === 'solution_engineer') return 'Solution Engineer (SA & Builder)'
  if (scope === 'qa') return 'QA (Quality Assurance)'
  return 'Semua Peran'
}

function taskKindMeta(kind: BatchTaskKind) {
  if (kind === 'questionnaire') {
    return {
      label: 'Kuesioner',
      badgeClass: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200',
    }
  }
  if (kind === 'project_requirement') {
    return {
      label: 'Requirement Proyek',
      badgeClass: 'bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-200',
    }
  }
  return {
    label: 'Tugas Praktik',
    badgeClass: 'bg-sky-100 text-[#0369A1] dark:bg-sky-950 dark:text-sky-200',
  }
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function extractErr(err: unknown, fallback: string): string {
  const maybe = err as { response?: { data?: { message?: string } } }
  return maybe?.response?.data?.message || fallback
}

// =========================================================================
// TAB 1: DETAIL BATCH FORM
// =========================================================================
const detailForm = reactive({
  title: '',
  description: '',
  status: 'open' as TalentBatchStatus,
  capacity: 20,
  registration_opens_at: '',
  registration_closes_at: '',
  starts_at: '',
  ends_at: '',
})
const detailSavedMsg = ref('')
const detailError = ref('')

watch(
  batch,
  (b) => {
    if (!b) return
    detailForm.title = b.title
    detailForm.description = b.description
    detailForm.status = b.status
    detailForm.capacity = b.capacity
    detailForm.registration_opens_at = toDateInputValue(b.registration_opens_at)
    detailForm.registration_closes_at = toDateInputValue(b.registration_closes_at)
    detailForm.starts_at = toDateInputValue(b.starts_at)
    detailForm.ends_at = toDateInputValue(b.ends_at)
  },
  { immediate: true },
)

async function saveBatchDetail() {
  detailSavedMsg.value = ''
  detailError.value = ''
  if (!detailForm.title.trim()) {
    detailError.value = 'Judul batch wajib diisi.'
    return
  }
  try {
    await updateBatchMutation.mutateAsync({
      id: props.batchId,
      payload: {
        title: detailForm.title.trim(),
        description: detailForm.description.trim(),
        status: detailForm.status,
        capacity: Number(detailForm.capacity),
      },
    })
    await controlQuery.refetch()
    detailSavedMsg.value = 'Perubahan detail batch berhasil disimpan.'
  } catch (err) {
    detailError.value = extractErr(err, 'Gagal memperbarui detail batch.')
  }
}

// =========================================================================
// TAB 2: KURIKULUM & MATERI (PDF + THUMBNAIL + VIDEO LINK)
// =========================================================================
const materialModalOpen = ref(false)
const editingMaterial = ref<BatchMaterial | null>(null)
const materialError = ref('')
const downloadingMaterialId = ref<string | null>(null)
const thumbPreviewUrl = ref('')

const materialForm = reactive({
  week_label: '',
  title: '',
  description: '',
  role_scope: 'all' as BatchRoleScope,
  duration_label: '',
  video_url: '',
  sort_order: 0,
  is_published: true,
  pdf_file: null as File | null,
  thumbnail_file: null as File | null,
  remove_pdf: false,
  remove_thumbnail: false,
})

function clearThumbPreview() {
  if (thumbPreviewUrl.value) {
    URL.revokeObjectURL(thumbPreviewUrl.value)
    thumbPreviewUrl.value = ''
  }
}

function openCreateMaterial() {
  clearThumbPreview()
  editingMaterial.value = null
  materialForm.week_label = `Minggu ${materials.value.length + 1}`
  materialForm.title = ''
  materialForm.description = ''
  materialForm.role_scope = 'all'
  materialForm.duration_label = ''
  materialForm.video_url = ''
  materialForm.sort_order = materials.value.length + 1
  materialForm.is_published = true
  materialForm.pdf_file = null
  materialForm.thumbnail_file = null
  materialForm.remove_pdf = false
  materialForm.remove_thumbnail = false
  materialError.value = ''
  materialModalOpen.value = true
}

function openEditMaterial(mat: BatchMaterial) {
  clearThumbPreview()
  editingMaterial.value = mat
  materialForm.week_label = mat.week_label
  materialForm.title = mat.title
  materialForm.description = mat.description
  materialForm.role_scope = mat.role_scope
  materialForm.duration_label = mat.duration_label
  materialForm.video_url = mat.video_url
  materialForm.sort_order = mat.sort_order
  materialForm.is_published = mat.is_published
  materialForm.pdf_file = null
  materialForm.thumbnail_file = null
  materialForm.remove_pdf = false
  materialForm.remove_thumbnail = false
  materialError.value = ''
  materialModalOpen.value = true
}

function onMaterialPdfPick(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0] ?? null
  materialError.value = ''
  if (!file) return
  if (file.type !== 'application/pdf') {
    materialError.value = 'File materi harus berformat PDF.'
    return
  }
  if (file.size > 20 * 1024 * 1024) {
    materialError.value = 'Ukuran PDF maksimal 20 MB.'
    return
  }
  materialForm.pdf_file = file
  materialForm.remove_pdf = false
}

function onMaterialThumbPick(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0] ?? null
  materialError.value = ''
  if (!file) return
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    materialError.value = 'Thumbnail harus berformat JPG, PNG, atau WEBP.'
    return
  }
  if (file.size > 3 * 1024 * 1024) {
    materialError.value = 'Ukuran thumbnail maksimal 3 MB.'
    return
  }
  clearThumbPreview()
  thumbPreviewUrl.value = URL.createObjectURL(file)
  materialForm.thumbnail_file = file
  materialForm.remove_thumbnail = false
}

async function saveMaterial() {
  materialError.value = ''
  if (!materialForm.title.trim()) {
    materialError.value = 'Judul materi wajib diisi.'
    return
  }
  try {
    const payload = {
      week_label: materialForm.week_label.trim(),
      title: materialForm.title.trim(),
      description: materialForm.description.trim(),
      role_scope: materialForm.role_scope,
      duration_label: materialForm.duration_label.trim(),
      video_url: materialForm.video_url.trim(),
      sort_order: Number(materialForm.sort_order) || 0,
      is_published: materialForm.is_published,
      pdf_file: materialForm.pdf_file,
      thumbnail_file: materialForm.thumbnail_file,
      remove_pdf: materialForm.remove_pdf,
      remove_thumbnail: materialForm.remove_thumbnail,
    }
    if (editingMaterial.value) {
      await updateMaterialMutation.mutateAsync({
        batchId: props.batchId,
        materialId: editingMaterial.value.id,
        input: payload,
      })
    } else {
      await createMaterialMutation.mutateAsync({
        batchId: props.batchId,
        input: payload,
      })
    }
    clearThumbPreview()
    materialModalOpen.value = false
  } catch (err) {
    materialError.value = extractErr(err, 'Gagal menyimpan materi kurikulum.')
  }
}

async function handleDeleteMaterial(mat: BatchMaterial) {
  await deleteMaterialMutation.mutateAsync({ batchId: props.batchId, materialId: mat.id })
}

async function handleDownloadAdminPdf(mat: BatchMaterial) {
  downloadingMaterialId.value = mat.id
  try {
    const blob = await talentApi.downloadAdminMaterialPdf(mat.id)
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = mat.pdf_file_name || 'materi.pdf'
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
  } finally {
    downloadingMaterialId.value = null
  }
}

// =========================================================================
// TAB 3: TUGAS, KUESIONER & REQUIREMENT PROYEK
// =========================================================================
const taskKindFilter = ref<'' | BatchTaskKind>('')
const filteredTasks = computed(() =>
  taskKindFilter.value ? tasks.value.filter((t) => t.kind === taskKindFilter.value) : tasks.value,
)

const taskModalOpen = ref(false)
const editingTask = ref<BatchTask | null>(null)
const taskError = ref('')

const taskForm = reactive({
  kind: 'assignment' as BatchTaskKind,
  stage_label: '',
  title: '',
  description: '',
  role_scope: 'all' as BatchRoleScope,
  deliverable: '',
  qa_criteria: '',
  questions: [] as QuestionnaireQuestion[],
  weight_percent: 0,
  due_at: '',
  sort_order: 0,
  is_published: true,
})

function openCreateTask(defaultKind: BatchTaskKind = 'assignment') {
  editingTask.value = null
  taskForm.kind = defaultKind
  taskForm.stage_label =
    defaultKind === 'questionnaire'
      ? 'Kuesioner'
      : defaultKind === 'project_requirement'
        ? 'Proyek Internal'
        : `Tugas ${tasks.value.length + 1}`
  taskForm.title = ''
  taskForm.description = ''
  taskForm.role_scope = 'all'
  taskForm.deliverable = ''
  taskForm.qa_criteria = ''
  taskForm.questions =
    defaultKind === 'questionnaire' ? [{ question: '', type: 'textarea', required: true }] : []
  taskForm.weight_percent = defaultKind === 'assignment' ? 30 : 0
  taskForm.due_at = ''
  taskForm.sort_order = tasks.value.length + 1
  taskForm.is_published = true
  taskError.value = ''
  taskModalOpen.value = true
}

function openEditTask(task: BatchTask) {
  editingTask.value = task
  taskForm.kind = task.kind
  taskForm.stage_label = task.stage_label
  taskForm.title = task.title
  taskForm.description = task.description
  taskForm.role_scope = task.role_scope
  taskForm.deliverable = task.deliverable
  taskForm.qa_criteria = task.qa_criteria
  taskForm.questions = (task.questions ?? []).map((q) => ({ ...q }))
  taskForm.weight_percent = task.weight_percent
  taskForm.due_at = toDateInputValue(task.due_at)
  taskForm.sort_order = task.sort_order
  taskForm.is_published = task.is_published
  taskError.value = ''
  taskModalOpen.value = true
}

function addQuestionRow() {
  taskForm.questions.push({ question: '', type: 'textarea', required: true })
}

function removeQuestionRow(idx: number) {
  taskForm.questions.splice(idx, 1)
}

async function saveTask() {
  taskError.value = ''
  if (!taskForm.title.trim()) {
    taskError.value = 'Judul wajib diisi.'
    return
  }
  const cleanQuestions = taskForm.questions
    .filter((q) => q.question.trim().length > 0)
    .map((q) => ({
      question: q.question.trim(),
      type: q.type,
      required: q.required,
      options: q.options,
    }))
  try {
    const payload = {
      kind: taskForm.kind,
      stage_label: taskForm.stage_label.trim(),
      title: taskForm.title.trim(),
      description: taskForm.description.trim(),
      role_scope: taskForm.role_scope,
      deliverable: taskForm.deliverable.trim(),
      qa_criteria: taskForm.qa_criteria.trim(),
      questions: cleanQuestions,
      weight_percent: Number(taskForm.weight_percent) || 0,
      due_at: toISOOrNull(taskForm.due_at),
      sort_order: Number(taskForm.sort_order) || 0,
      is_published: taskForm.is_published,
    }
    if (editingTask.value) {
      await updateTaskMutation.mutateAsync({
        batchId: props.batchId,
        taskId: editingTask.value.id,
        payload,
      })
    } else {
      await createTaskMutation.mutateAsync({
        batchId: props.batchId,
        payload,
      })
    }
    taskModalOpen.value = false
  } catch (err) {
    taskError.value = extractErr(err, 'Gagal menyimpan item tugas/proyek.')
  }
}

async function handleDeleteTask(task: BatchTask) {
  await deleteTaskMutation.mutateAsync({ batchId: props.batchId, taskId: task.id })
}

// =========================================================================
// TAB 4: PENGUMUMAN
// =========================================================================
const announcementModalOpen = ref(false)
const editingAnnouncement = ref<BatchAnnouncement | null>(null)
const announcementError = ref('')

const announcementForm = reactive({
  title: '',
  body: '',
  is_pinned: false,
  is_published: true,
})

function openCreateAnnouncement() {
  editingAnnouncement.value = null
  announcementForm.title = ''
  announcementForm.body = ''
  announcementForm.is_pinned = false
  announcementForm.is_published = true
  announcementError.value = ''
  announcementModalOpen.value = true
}

function openEditAnnouncement(ann: BatchAnnouncement) {
  editingAnnouncement.value = ann
  announcementForm.title = ann.title
  announcementForm.body = ann.body
  announcementForm.is_pinned = ann.is_pinned
  announcementForm.is_published = ann.is_published
  announcementError.value = ''
  announcementModalOpen.value = true
}

async function saveAnnouncement() {
  announcementError.value = ''
  if (!announcementForm.title.trim() || !announcementForm.body.trim()) {
    announcementError.value = 'Judul dan isi pengumuman wajib diisi.'
    return
  }
  try {
    const payload = {
      title: announcementForm.title.trim(),
      body: announcementForm.body.trim(),
      is_pinned: announcementForm.is_pinned,
      is_published: announcementForm.is_published,
    }
    if (editingAnnouncement.value) {
      await updateAnnouncementMutation.mutateAsync({
        batchId: props.batchId,
        announcementId: editingAnnouncement.value.id,
        payload,
      })
    } else {
      await createAnnouncementMutation.mutateAsync({
        batchId: props.batchId,
        payload,
      })
    }
    announcementModalOpen.value = false
  } catch (err) {
    announcementError.value = extractErr(err, 'Gagal menyimpan pengumuman.')
  }
}

async function handleDeleteAnnouncement(ann: BatchAnnouncement) {
  await deleteAnnouncementMutation.mutateAsync({
    batchId: props.batchId,
    announcementId: ann.id,
  })
}

// =========================================================================
// TAB 2: JADWAL & TIMELINE (GANTT CHART + AUTO REGISTRATION GATE)
// =========================================================================
const scheduleViewMode = ref<'gantt' | 'list'>('gantt')
const schedulePhaseFilter = ref<'all' | BatchSchedulePhaseKind>('all')
const scheduleModalOpen = ref(false)
const editingSchedule = ref<BatchSchedule | null>(null)
const scheduleError = ref('')

const scheduleForm = reactive({
  phase_kind: 'registration' as BatchSchedulePhaseKind,
  custom_label: '',
  title: '',
  description: '',
  start_date: '',
  end_date: '',
  sort_order: 0,
  is_published: true,
})

const DEFAULT_PHASE_TITLES = new Set(SCHEDULE_PHASE_OPTIONS.map((o) => o.defaultTitle))

watch(
  () => scheduleForm.phase_kind,
  (nextKind) => {
    if (editingSchedule.value) return
    if (!scheduleForm.title.trim() || DEFAULT_PHASE_TITLES.has(scheduleForm.title)) {
      scheduleForm.title = schedulePhaseMeta(nextKind).defaultTitle
    }
  },
)

const filteredSchedules = computed(() => {
  if (schedulePhaseFilter.value === 'all') return schedules.value
  return schedules.value.filter((item) => item.phase_kind === schedulePhaseFilter.value)
})

const registrationGateBanner = computed(() => {
  const b = batch.value
  if (!b) return null
  const state = b.registration_state ?? (b.status === 'open' ? 'open' : 'closed')
  if (state === 'open') {
    return {
      toneClass:
        'border-teal-200 bg-teal-50/80 text-teal-950 dark:border-teal-800/70 dark:bg-teal-950/35 dark:text-teal-100',
      badgeClass: 'bg-teal-600 text-white',
      badge: 'Terbuka',
      title: 'Pendaftaran Landing Page Terbuka',
      detail: b.registration_closes_at
        ? `Tombol daftar di talent.zyad.online aktif sampai ${formatDateShortWib(b.registration_closes_at)} pukul 23:59 WIB.`
        : 'Tombol daftar di talent.zyad.online aktif. Tambahkan periode pendaftaran untuk menetapkan batas waktu otomatis.',
    }
  }
  if (state === 'upcoming') {
    return {
      toneClass:
        'border-sky-200 bg-sky-50/80 text-sky-950 dark:border-sky-800/70 dark:bg-sky-950/35 dark:text-sky-100',
      badgeClass: 'bg-[#0369A1] text-white',
      badge: 'Belum Dibuka',
      title: 'Pendaftaran Belum Dibuka',
      detail: b.registration_opens_at
        ? `Tombol daftar di talent.zyad.online akan terbuka otomatis mulai ${formatDateShortWib(b.registration_opens_at)} WIB.`
        : 'Periode pendaftaran dijadwalkan di masa mendatang.',
    }
  }
  return {
    toneClass:
      'border-rose-200 bg-rose-50/80 text-rose-950 dark:border-rose-800/70 dark:bg-rose-950/35 dark:text-rose-100',
    badgeClass: 'bg-rose-600 text-white',
    badge: state === 'expired' ? 'Periode Berakhir' : 'Ditutup',
    title: 'Pendaftaran Landing Page Ditutup Otomatis',
    detail:
      state === 'expired' && b.registration_closes_at
        ? `Batas akhir pendaftaran telah lewat (${formatDateShortWib(b.registration_closes_at)} WIB). Tombol daftar di talent.zyad.online saat ini ditutup dan menampilkan pemberitahuan pendaftaran telah ditutup.`
        : 'Batch tidak berstatus Dibuka sehingga tombol daftar di talent.zyad.online saat ini ditutup.',
  }
})

function openCreateSchedule(phaseKind?: BatchSchedulePhaseKind) {
  editingSchedule.value = null
  const hasReg = schedules.value.some((s) => s.phase_kind === 'registration')
  const resolvedKind: BatchSchedulePhaseKind = phaseKind ?? (hasReg ? 'learning' : 'registration')
  const today = isoToWibDateInput(new Date().toISOString())
  const meta = schedulePhaseMeta(resolvedKind)
  scheduleForm.phase_kind = resolvedKind
  scheduleForm.custom_label = ''
  scheduleForm.title = meta.defaultTitle
  scheduleForm.description = ''
  scheduleForm.start_date = today
  scheduleForm.end_date = today
  scheduleForm.sort_order = schedules.value.length + 1
  scheduleForm.is_published = true
  scheduleError.value = ''
  scheduleModalOpen.value = true
}

function openEditSchedule(item: BatchSchedule) {
  editingSchedule.value = item
  scheduleForm.phase_kind = item.phase_kind
  scheduleForm.custom_label = item.custom_label ?? ''
  scheduleForm.title = item.title
  scheduleForm.description = item.description
  scheduleForm.start_date = isoToWibDateInput(item.starts_at)
  scheduleForm.end_date = isoToWibDateInput(item.ends_at)
  scheduleForm.sort_order = item.sort_order
  scheduleForm.is_published = item.is_published
  scheduleError.value = ''
  scheduleModalOpen.value = true
}

function scheduleLiveStatus(item: BatchSchedule): { label: string; className: string } {
  const now = Date.now()
  const start = new Date(item.starts_at).getTime()
  const end = new Date(item.ends_at).getTime()
  if (now >= start && now <= end) {
    return {
      label: 'Sedang Berjalan',
      className: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200',
    }
  }
  if (now > end) {
    return {
      label: 'Selesai',
      className: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300',
    }
  }
  return {
    label: 'Akan Datang',
    className: 'bg-sky-100 text-[#0369A1] dark:bg-sky-950/60 dark:text-sky-200',
  }
}

async function saveSchedule() {
  scheduleError.value = ''
  if (!scheduleForm.title.trim()) {
    scheduleError.value = 'Judul periode wajib diisi.'
    return
  }
  if (!scheduleForm.start_date || !scheduleForm.end_date) {
    scheduleError.value = 'Tanggal mulai dan tanggal selesai wajib diisi.'
    return
  }
  if (scheduleForm.end_date < scheduleForm.start_date) {
    scheduleError.value = 'Tanggal selesai tidak boleh mendahului tanggal mulai.'
    return
  }
  try {
    const payload = {
      phase_kind: scheduleForm.phase_kind,
      custom_label: scheduleForm.phase_kind === 'custom' ? scheduleForm.custom_label.trim() : '',
      title: scheduleForm.title.trim(),
      description: scheduleForm.description.trim(),
      starts_at: wibDateToStartISO(scheduleForm.start_date),
      ends_at: wibDateToEndISO(scheduleForm.end_date),
      sort_order: Number(scheduleForm.sort_order) || 0,
      is_published: scheduleForm.is_published,
    }
    if (editingSchedule.value) {
      await updateScheduleMutation.mutateAsync({
        batchId: props.batchId,
        scheduleId: editingSchedule.value.id,
        payload,
      })
    } else {
      await createScheduleMutation.mutateAsync({
        batchId: props.batchId,
        payload,
      })
    }
    scheduleModalOpen.value = false
  } catch (err) {
    scheduleError.value = extractErr(err, 'Gagal menyimpan jadwal periode.')
  }
}

async function handleDeleteSchedule(item: BatchSchedule) {
  await deleteScheduleMutation.mutateAsync({
    batchId: props.batchId,
    scheduleId: item.id,
  })
}

function handleScheduleEsc(e: KeyboardEvent) {
  if (e.key === 'Escape' && scheduleModalOpen.value) {
    scheduleModalOpen.value = false
  }
}

onMounted(() => window.addEventListener('keydown', handleScheduleEsc))
onBeforeUnmount(() => window.removeEventListener('keydown', handleScheduleEsc))
</script>

<template>
  <div class="space-y-6" data-testid="batch-control-center">
    <!-- Back Link (exact /platform/features drill-down style) -->
    <button
      type="button"
      data-testid="back-to-batches"
      class="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-sm font-semibold text-brand-500 underline underline-offset-4 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-brand-300 dark:hover:text-brand-200"
      @click="emit('back')"
    >
      <ArrowLeft class="size-4 shrink-0" aria-hidden="true" />
      Kembali ke semua batch
    </button>

    <div
      v-if="controlQuery.isPending.value"
      class="h-44 animate-pulse rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900"
    />

    <div
      v-else-if="controlQuery.isError.value || !batch"
      role="alert"
      class="rounded-2xl border border-red-200 bg-white p-6 text-sm text-red-800 dark:border-red-900/60 dark:bg-gray-900 dark:text-red-200"
    >
      <p class="font-bold">Gagal memuat pusat kontrol batch.</p>
      <BaseButton class="mt-3" variant="outline" @click="controlQuery.refetch()">
        Muat ulang
      </BaseButton>
    </div>

    <template v-else>
      <!-- Batch Detail Header Card (matching /platform/features detail card) -->
      <div
        class="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs dark:border-gray-800 dark:bg-gray-900"
      >
        <div
          class="h-1.5 w-full"
          style="background: linear-gradient(100deg, #0ea5e9 0%, #2dd4bf 100%)"
          aria-hidden="true"
        />
        <div class="flex flex-wrap items-start justify-between gap-5 p-5 sm:p-6">
          <div class="flex min-w-0 flex-1 items-start gap-4">
            <span
              class="grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#0B2B6B] via-[#0369A1] to-[#0F766E] text-white shadow-sm"
            >
              <GraduationCap class="size-7" aria-hidden="true" />
            </span>
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2.5">
                <h1 class="text-2xl font-bold tracking-tight text-gray-950 dark:text-gray-50">
                  {{ batch.title }}
                </h1>
                <code
                  class="rounded-md bg-gray-100 px-2 py-0.5 font-mono text-xs font-medium text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                >
                  {{ batch.slug }}
                </code>
                <span
                  class="rounded-full border px-2.5 py-0.5 text-xs font-semibold"
                  :class="BATCH_STATUS_META[batch.status].badgeClass"
                >
                  {{ BATCH_STATUS_META[batch.status].label }}
                </span>
              </div>
              <p
                v-if="batch.description"
                class="mt-2 max-w-4xl text-sm leading-relaxed text-gray-600 dark:text-gray-300"
              >
                {{ batch.description }}
              </p>
              <div class="mt-3 flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span
                  class="rounded-full bg-gray-100 px-2.5 py-1 text-gray-700 tabular-nums dark:bg-gray-800 dark:text-gray-200"
                >
                  {{ batch.application_count }} / {{ batch.capacity }} pendaftar
                </span>
                <span
                  class="rounded-full bg-sky-50 px-2.5 py-1 text-[#0369A1] tabular-nums dark:bg-sky-950/60 dark:text-sky-200"
                >
                  {{ materials.length }} materi PDF/video
                </span>
                <span
                  class="rounded-full bg-teal-50 px-2.5 py-1 text-teal-800 tabular-nums dark:bg-teal-950/60 dark:text-teal-200"
                >
                  {{ tasks.length }} tugas &amp; proyek
                </span>
                <span
                  class="rounded-full bg-amber-50 px-2.5 py-1 text-amber-900 tabular-nums dark:bg-amber-950/60 dark:text-amber-200"
                >
                  {{ announcements.length }} pengumuman
                </span>
                <span
                  class="rounded-full bg-indigo-50 px-2.5 py-1 text-indigo-800 tabular-nums dark:bg-indigo-950/60 dark:text-indigo-200"
                >
                  {{ schedules.length }} jadwal
                </span>
              </div>
            </div>
          </div>

          <div class="flex flex-wrap gap-2.5">
            <BaseButton
              variant="outline"
              class="min-h-11"
              :disabled="controlQuery.isFetching.value"
              @click="controlQuery.refetch()"
            >
              <RefreshCw
                class="size-4"
                :class="{ 'animate-spin': controlQuery.isFetching.value }"
                aria-hidden="true"
              />
              Muat ulang
            </BaseButton>
            <RouterLink
              :to="{ name: 'platform-talent-applications' }"
              class="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-4 text-sm font-semibold text-gray-800 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100"
            >
              <span>Lihat Pendaftar</span>
              <ExternalLink class="size-4" aria-hidden="true" />
            </RouterLink>
          </div>
        </div>

        <!-- 4-Tab Control Navigation -->
        <div
          class="flex flex-wrap gap-1 border-t border-gray-200 bg-gray-50/70 px-4 py-2 dark:border-gray-800 dark:bg-gray-950/60"
          role="tablist"
          aria-label="Kontrol Batch Bootcamp"
        >
          <button
            v-for="tab in TABS"
            :key="tab.id"
            type="button"
            role="tab"
            :data-testid="`control-tab-${tab.id}`"
            :aria-selected="activeTab === tab.id"
            class="inline-flex min-h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition"
            :class="
              activeTab === tab.id
                ? 'bg-white text-[#0369A1] shadow-xs dark:bg-gray-800 dark:text-sky-300'
                : 'text-gray-600 hover:bg-white/60 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-900 dark:hover:text-white'
            "
            @click="activeTab = tab.id"
          >
            <component :is="tab.icon" class="size-4" aria-hidden="true" />
            <span>{{ tab.label }}</span>
            <span
              v-if="tab.count !== null"
              class="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-bold tabular-nums text-gray-700 dark:bg-gray-900 dark:text-gray-300"
            >
              {{ tab.count }}
            </span>
          </button>
        </div>
      </div>

      <!-- =============================================================== -->
      <!-- TAB 1: EDIT DETAIL BATCH                                        -->
      <!-- =============================================================== -->
      <section
        v-if="activeTab === 'detail'"
        class="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs dark:border-gray-800 dark:bg-gray-900"
      >
        <div class="border-b border-gray-100 pb-4 dark:border-gray-800">
          <h2 class="text-base font-bold text-gray-950 dark:text-white">
            Pengaturan Detail &amp; Jadwal Periode Batch
          </h2>
          <p class="mt-0.5 text-xs text-gray-500">
            Atur judul, deskripsi, status pendaftaran, kapasitas kursi, serta tanggal pelaksanaan
            batch ini.
          </p>
        </div>

        <form class="mt-5 space-y-5" @submit.prevent="saveBatchDetail">
          <div>
            <label for="ctrl-batch-title" class="block text-sm font-semibold">Judul Batch</label>
            <input
              id="ctrl-batch-title"
              v-model="detailForm.title"
              type="text"
              required
              class="mt-1.5 min-h-11 w-full rounded-xl border border-gray-300 bg-white px-3.5 text-sm outline-none focus:border-[#0369A1] focus:ring-4 focus:ring-[#0369A1]/15 dark:border-gray-700 dark:bg-gray-950"
            />
          </div>

          <div>
            <label for="ctrl-batch-desc" class="block text-sm font-semibold">Deskripsi</label>
            <textarea
              id="ctrl-batch-desc"
              v-model="detailForm.description"
              rows="3"
              class="mt-1.5 w-full rounded-xl border border-gray-300 bg-white p-3.5 text-sm outline-none focus:border-[#0369A1] focus:ring-4 focus:ring-[#0369A1]/15 dark:border-gray-700 dark:bg-gray-950"
            />
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label for="ctrl-batch-status" class="block text-sm font-semibold">
                Status Pendaftaran
              </label>
              <select
                id="ctrl-batch-status"
                v-model="detailForm.status"
                class="mt-1.5 min-h-11 w-full rounded-xl border border-gray-300 bg-white px-3.5 text-sm outline-none focus:border-[#0369A1] dark:border-gray-700 dark:bg-gray-950"
              >
                <option value="draft">Draf (Tersembunyi)</option>
                <option value="open">Dibuka (Tampil di Portal &amp; Landing)</option>
                <option value="closed">Ditutup (Arsip Read-Only)</option>
                <option value="archived">Diarsipkan</option>
              </select>
            </div>
            <div>
              <label for="ctrl-batch-cap" class="block text-sm font-semibold">
                Kapasitas Peserta
              </label>
              <input
                id="ctrl-batch-cap"
                v-model.number="detailForm.capacity"
                type="number"
                min="1"
                max="1000"
                class="mt-1.5 min-h-11 w-full rounded-xl border border-gray-300 bg-white px-3.5 text-sm tabular-nums outline-none focus:border-[#0369A1] dark:border-gray-700 dark:bg-gray-950"
              />
            </div>
          </div>

          <div
            class="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gray-200 bg-gray-50/80 p-4 dark:border-gray-800 dark:bg-gray-950/60"
          >
            <div class="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p class="text-[11px] font-semibold text-gray-500 dark:text-gray-400">
                  Pendaftaran Dibuka
                </p>
                <p class="mt-0.5 text-sm font-bold text-gray-900 tabular-nums dark:text-gray-100">
                  {{ formatDateShortWib(batch.registration_opens_at) }}
                </p>
              </div>
              <div>
                <p class="text-[11px] font-semibold text-gray-500 dark:text-gray-400">
                  Pendaftaran Ditutup
                </p>
                <p class="mt-0.5 text-sm font-bold text-gray-900 tabular-nums dark:text-gray-100">
                  {{ formatDateShortWib(batch.registration_closes_at) }}
                </p>
              </div>
              <div>
                <p class="text-[11px] font-semibold text-gray-500 dark:text-gray-400">
                  Mulai Bootcamp
                </p>
                <p class="mt-0.5 text-sm font-bold text-gray-900 tabular-nums dark:text-gray-100">
                  {{ formatDateShortWib(batch.starts_at) }}
                </p>
              </div>
              <div>
                <p class="text-[11px] font-semibold text-gray-500 dark:text-gray-400">
                  Selesai Program
                </p>
                <p class="mt-0.5 text-sm font-bold text-gray-900 tabular-nums dark:text-gray-100">
                  {{ formatDateShortWib(batch.ends_at) }}
                </p>
              </div>
            </div>
            <BaseButton
              type="button"
              variant="outline"
              class="min-h-10 shrink-0"
              @click="activeTab = 'schedules'"
            >
              <CalendarRange class="size-4" aria-hidden="true" />
              Atur di Tab Jadwal &amp; Gantt
            </BaseButton>
          </div>

          <p
            v-if="detailError"
            role="alert"
            class="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
          >
            <AlertCircle class="size-4 shrink-0" aria-hidden="true" />
            <span>{{ detailError }}</span>
          </p>
          <p
            v-if="detailSavedMsg"
            role="status"
            class="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900"
          >
            <CheckCircle2 class="size-4 shrink-0" aria-hidden="true" />
            <span>{{ detailSavedMsg }}</span>
          </p>

          <div
            v-if="canManage"
            class="flex justify-end border-t border-gray-100 pt-4 dark:border-gray-800"
          >
            <BaseButton
              type="submit"
              class="min-h-11"
              :disabled="updateBatchMutation.isPending.value"
            >
              {{ updateBatchMutation.isPending.value ? 'Menyimpan...' : 'Simpan Detail Batch' }}
            </BaseButton>
          </div>
        </form>
      </section>

      <!-- =============================================================== -->
      <!-- TAB 2: JADWAL & TIMELINE (GANTT CHART + PERIODE)                -->
      <!-- =============================================================== -->
      <section v-else-if="activeTab === 'schedules'" class="space-y-5">
        <!-- Automatic Landing Page Registration Gate Status -->
        <div
          v-if="registrationGateBanner"
          data-testid="registration-gate-banner"
          class="rounded-2xl border p-4 sm:p-5"
          :class="registrationGateBanner.toneClass"
        >
          <div class="space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <span
                class="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                :class="registrationGateBanner.badgeClass"
              >
                {{ registrationGateBanner.badge }}
              </span>
              <h2 class="text-sm font-extrabold">{{ registrationGateBanner.title }}</h2>
            </div>
            <p class="text-xs leading-relaxed opacity-90">
              {{ registrationGateBanner.detail }}
            </p>
          </div>
        </div>

        <!-- Consolidated Toolbar: View Switcher + Single Add Button -->
        <div
          class="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs sm:p-5 dark:border-gray-800 dark:bg-gray-900"
        >
          <div class="min-w-0">
            <h2 class="text-base font-bold text-gray-950 dark:text-white">
              Timeline &amp; Jadwal Periode Batch
            </h2>
            <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
              Satu tombol untuk semua jenis periode, termasuk opsi Lainnya / Kustom. Perubahan
              Periode Pendaftaran otomatis menyinkronkan landing page talent.zyad.online.
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2.5">
            <!-- View Mode Toggle (Diagram Gantt vs Daftar Jadwal) -->
            <div
              role="group"
              aria-label="Mode tampilan jadwal"
              class="inline-flex rounded-xl border border-gray-200 bg-gray-100/80 p-1 dark:border-gray-700 dark:bg-gray-950"
            >
              <button
                type="button"
                data-testid="schedule-view-gantt"
                :aria-pressed="scheduleViewMode === 'gantt'"
                class="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors"
                :class="
                  scheduleViewMode === 'gantt'
                    ? 'bg-white text-[#0369A1] shadow-xs dark:bg-gray-800 dark:text-sky-300'
                    : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'
                "
                @click="scheduleViewMode = 'gantt'"
              >
                <CalendarRange class="size-3.5" aria-hidden="true" />
                <span>Diagram Gantt</span>
              </button>
              <button
                type="button"
                data-testid="schedule-view-list"
                :aria-pressed="scheduleViewMode === 'list'"
                class="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors"
                :class="
                  scheduleViewMode === 'list'
                    ? 'bg-white text-[#0369A1] shadow-xs dark:bg-gray-800 dark:text-sky-300'
                    : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'
                "
                @click="scheduleViewMode = 'list'"
              >
                <List class="size-3.5" aria-hidden="true" />
                <span>Daftar Jadwal</span>
              </button>
            </div>

            <BaseButton
              v-if="canManage"
              type="button"
              data-testid="add-schedule-btn"
              class="min-h-10"
              @click="openCreateSchedule()"
            >
              <Plus class="size-4" aria-hidden="true" />
              Tambah Jadwal
            </BaseButton>
          </div>
        </div>

        <!-- Phase Filter Chips -->
        <div
          class="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Filter jenis periode"
        >
          <button
            type="button"
            class="min-h-9 rounded-full border px-3.5 text-xs font-bold transition-colors"
            :class="
              schedulePhaseFilter === 'all'
                ? 'border-[#0369A1] bg-[#0369A1] text-white'
                : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800'
            "
            @click="schedulePhaseFilter = 'all'"
          >
            Semua ({{ schedules.length }})
          </button>
          <button
            v-for="opt in SCHEDULE_PHASE_OPTIONS"
            :key="`filter-${opt.kind}`"
            type="button"
            class="min-h-9 rounded-full border px-3.5 text-xs font-bold transition-colors"
            :class="
              schedulePhaseFilter === opt.kind
                ? 'border-[#0369A1] bg-[#0369A1] text-white'
                : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800'
            "
            @click="schedulePhaseFilter = opt.kind"
          >
            {{ opt.shortLabel }}
          </button>
        </div>

        <!-- VIEW 1: DIAGRAM GANTT ONLY -->
        <BatchScheduleGantt
          v-if="scheduleViewMode === 'gantt'"
          :schedules="filteredSchedules"
          :editable="canManage"
          @select="openEditSchedule"
          @delete="handleDeleteSchedule"
        />

        <!-- VIEW 2: DAFTAR JADWAL (COMPACT TABLE ON DESKTOP, CARDS ON MOBILE) -->
        <div
          v-else
          data-testid="schedule-list-view"
          class="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs dark:border-gray-800 dark:bg-gray-900"
        >
          <div
            v-if="filteredSchedules.length === 0"
            class="p-10 text-center text-sm text-gray-500 dark:text-gray-400"
          >
            <CalendarRange class="mx-auto size-8 text-gray-400" aria-hidden="true" />
            <p class="mt-2 font-bold text-gray-800 dark:text-gray-200">
              Belum ada jadwal yang sesuai dengan filter
            </p>
          </div>

          <template v-else>
            <!-- Desktop Compact Table -->
            <div class="hidden overflow-x-auto md:block">
              <table class="w-full border-collapse text-left text-sm">
                <thead
                  class="border-b border-gray-200 bg-gray-50/90 text-xs font-bold leading-snug text-gray-700 dark:border-gray-800 dark:bg-gray-950/60 dark:text-gray-200"
                >
                  <tr>
                    <th scope="col" class="px-4 py-3.5 whitespace-nowrap">Kategori</th>
                    <th scope="col" class="px-4 py-3.5">Judul &amp; Catatan</th>
                    <th scope="col" class="px-4 py-3.5 whitespace-nowrap">Periode (WIB)</th>
                    <th scope="col" class="px-4 py-3.5 whitespace-nowrap">Status</th>
                    <th scope="col" class="px-4 py-3.5 whitespace-nowrap">Publikasi</th>
                    <th v-if="canManage" scope="col" class="px-4 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-gray-100 dark:divide-gray-800/80">
                  <tr
                    v-for="item in filteredSchedules"
                    :key="item.id"
                    class="transition-colors hover:bg-gray-50/70 dark:hover:bg-gray-800/30"
                  >
                    <td class="px-4 py-3.5 align-top whitespace-nowrap">
                      <span
                        class="inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold"
                        :class="schedulePhaseMeta(item.phase_kind).badgeClass"
                      >
                        {{ scheduleDisplayLabel(item) }}
                      </span>
                    </td>
                    <td class="max-w-sm px-4 py-3.5 align-top">
                      <p class="text-xs font-extrabold text-gray-950 dark:text-white">
                        {{ item.title }}
                      </p>
                      <p
                        v-if="item.description"
                        class="mt-0.5 line-clamp-2 text-xs text-gray-500 dark:text-gray-400"
                      >
                        {{ item.description }}
                      </p>
                    </td>
                    <td
                      class="px-4 py-3.5 align-top text-xs font-medium text-gray-700 whitespace-nowrap tabular-nums dark:text-gray-300"
                    >
                      {{ formatDateShortWib(item.starts_at) }} -
                      {{ formatDateShortWib(item.ends_at) }}
                    </td>
                    <td class="px-4 py-3.5 align-top whitespace-nowrap">
                      <span
                        class="inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                        :class="scheduleLiveStatus(item).className"
                      >
                        {{ scheduleLiveStatus(item).label }}
                      </span>
                    </td>
                    <td class="px-4 py-3.5 align-top whitespace-nowrap">
                      <span
                        class="inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold"
                        :class="
                          item.is_published
                            ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-200'
                            : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'
                        "
                      >
                        {{ item.is_published ? 'Tayang' : 'Draf' }}
                      </span>
                    </td>
                    <td v-if="canManage" class="px-4 py-3.5 text-right align-top whitespace-nowrap">
                      <div class="inline-flex items-center gap-1.5">
                        <BaseButton
                          type="button"
                          variant="outline"
                          class="min-h-8 px-2.5 text-xs"
                          @click="openEditSchedule(item)"
                        >
                          <Edit3 class="size-3.5" aria-hidden="true" />
                          Ubah
                        </BaseButton>
                        <BaseButton
                          type="button"
                          variant="outline"
                          class="min-h-8 border-red-200 px-2.5 text-xs text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:text-red-300 dark:hover:bg-red-950/50"
                          :disabled="deleteScheduleMutation.isPending.value"
                          @click="handleDeleteSchedule(item)"
                        >
                          <Trash2 class="size-3.5" aria-hidden="true" />
                          Hapus
                        </BaseButton>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <!-- Mobile Stacked Cards -->
            <div class="divide-y divide-gray-100 md:hidden dark:divide-gray-800">
              <article
                v-for="item in filteredSchedules"
                :key="`ml-${item.id}`"
                class="space-y-2.5 p-4"
              >
                <div class="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    class="rounded-full border px-2.5 py-0.5 font-bold"
                    :class="schedulePhaseMeta(item.phase_kind).badgeClass"
                  >
                    {{ scheduleDisplayLabel(item) }}
                  </span>
                  <span
                    class="rounded-full px-2.5 py-0.5 font-semibold"
                    :class="scheduleLiveStatus(item).className"
                  >
                    {{ scheduleLiveStatus(item).label }}
                  </span>
                  <span
                    class="rounded-full px-2 py-0.5 font-semibold"
                    :class="
                      item.is_published
                        ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-200'
                        : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'
                    "
                  >
                    {{ item.is_published ? 'Tayang' : 'Draf' }}
                  </span>
                </div>
                <p class="text-xs font-medium text-gray-500 tabular-nums dark:text-gray-400">
                  {{ formatDateShortWib(item.starts_at) }} -
                  {{ formatDateShortWib(item.ends_at) }} WIB
                </p>
                <h3 class="text-sm font-extrabold text-gray-950 dark:text-white">
                  {{ item.title }}
                </h3>
                <p
                  v-if="item.description"
                  class="text-xs leading-relaxed text-gray-600 dark:text-gray-300"
                >
                  {{ item.description }}
                </p>
                <div v-if="canManage" class="flex items-center gap-2 pt-1">
                  <BaseButton
                    type="button"
                    variant="outline"
                    class="min-h-9 px-3 text-xs"
                    @click="openEditSchedule(item)"
                  >
                    <Edit3 class="size-3.5" aria-hidden="true" />
                    Ubah
                  </BaseButton>
                  <BaseButton
                    type="button"
                    variant="outline"
                    class="min-h-9 border-red-200 px-3 text-xs text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:text-red-300 dark:hover:bg-red-950/50"
                    :disabled="deleteScheduleMutation.isPending.value"
                    @click="handleDeleteSchedule(item)"
                  >
                    <Trash2 class="size-3.5" aria-hidden="true" />
                    Hapus
                  </BaseButton>
                </div>
              </article>
            </div>
          </template>
        </div>
      </section>

      <!-- =============================================================== -->
      <!-- TAB 3: KURIKULUM & MATERI (PDF + THUMBNAIL + VIDEO LINK)        -->
      <!-- =============================================================== -->
      <section v-else-if="activeTab === 'materials'" class="space-y-4">
        <div
          class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-5 shadow-xs dark:border-gray-800 dark:bg-gray-900"
        >
          <div>
            <h2 class="text-base font-bold text-gray-950 dark:text-white">
              Kurikulum &amp; Materi Pembelajaran
            </h2>
            <p class="mt-0.5 text-xs text-gray-500">
              Unggah file PDF beserta thumbnail cover dan tautan video materi. Materi berstatus
              Tayang langsung dapat diunduh peserta di Portal Talent.
            </p>
          </div>
          <BaseButton
            v-if="canManage"
            data-testid="add-material-btn"
            class="min-h-11"
            @click="openCreateMaterial"
          >
            <Plus class="size-4" aria-hidden="true" />
            Tambah Materi
          </BaseButton>
        </div>

        <div
          v-if="materials.length === 0"
          class="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center dark:border-gray-700 dark:bg-gray-900"
        >
          <BookOpen class="mx-auto size-8 text-gray-400" aria-hidden="true" />
          <p class="mt-3 text-sm font-bold text-gray-900 dark:text-white">
            Belum ada materi kurikulum untuk batch ini
          </p>
          <p class="mt-1 text-xs text-gray-500">
            Tambahkan modul PDF dengan thumbnail dan tautan video agar muncul di halaman peserta.
          </p>
          <BaseButton v-if="canManage" class="mt-4" @click="openCreateMaterial">
            <Plus class="size-4" aria-hidden="true" />
            Tambah Materi Pertama
          </BaseButton>
        </div>

        <div v-else class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          <article
            v-for="mat in materials"
            :key="mat.id"
            data-testid="admin-material-card"
            class="flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs dark:border-gray-800 dark:bg-gray-900"
          >
            <MaterialThumbnail
              :material-id="mat.id"
              :has-thumbnail="mat.has_thumbnail"
              :title="mat.title"
              :week-label="mat.week_label"
              :updated-at="mat.updated_at"
              scope="admin"
            />

            <div class="flex flex-1 flex-col justify-between p-4">
              <div>
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span
                    class="rounded-full px-2 py-0.5 text-[11px] font-bold"
                    :class="
                      mat.is_published
                        ? 'bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-200'
                        : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'
                    "
                  >
                    {{ mat.is_published ? 'Tayang' : 'Draf' }}
                  </span>
                  <span class="text-[11px] font-semibold text-[#0369A1] dark:text-sky-300">
                    {{ roleScopeLabel(mat.role_scope) }}
                  </span>
                </div>

                <h3 class="mt-2 text-sm font-extrabold text-gray-950 dark:text-white">
                  {{ mat.title }}
                </h3>
                <p
                  v-if="mat.description"
                  class="mt-1 line-clamp-2 text-xs leading-relaxed text-gray-600 dark:text-gray-300"
                >
                  {{ mat.description }}
                </p>

                <div class="mt-3 flex flex-wrap gap-2 text-[11px]">
                  <button
                    v-if="mat.has_pdf"
                    type="button"
                    :disabled="downloadingMaterialId === mat.id"
                    class="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1 font-bold text-[#0369A1] hover:bg-sky-100 dark:bg-sky-950 dark:text-sky-200"
                    @click="handleDownloadAdminPdf(mat)"
                  >
                    <Download class="size-3.5" aria-hidden="true" />
                    <span>PDF ({{ formatFileSize(mat.pdf_file_size) }})</span>
                  </button>
                  <a
                    v-if="mat.video_url"
                    :href="mat.video_url"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 font-bold text-indigo-800 hover:bg-indigo-100 dark:bg-indigo-950 dark:text-indigo-200"
                  >
                    <Video class="size-3.5" aria-hidden="true" />
                    <span>Link Video</span>
                  </a>
                </div>
              </div>

              <div
                v-if="canManage"
                class="mt-4 flex items-center justify-end gap-2 border-t border-gray-100 pt-3 dark:border-gray-800"
              >
                <button
                  type="button"
                  class="inline-flex min-h-8 items-center gap-1 rounded-lg border border-gray-200 px-2.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200"
                  @click="openEditMaterial(mat)"
                >
                  <Edit3 class="size-3.5" aria-hidden="true" />
                  Ubah
                </button>
                <button
                  type="button"
                  class="inline-flex min-h-8 items-center gap-1 rounded-lg border border-red-200 px-2.5 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300"
                  @click="handleDeleteMaterial(mat)"
                >
                  <Trash2 class="size-3.5" aria-hidden="true" />
                  Hapus
                </button>
              </div>
            </div>
          </article>
        </div>
      </section>

      <!-- =============================================================== -->
      <!-- TAB 3: TUGAS, KUESIONER & REQUIREMENT PROYEK                    -->
      <!-- =============================================================== -->
      <section v-else-if="activeTab === 'tasks'" class="space-y-4">
        <div
          class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-5 shadow-xs dark:border-gray-800 dark:bg-gray-900"
        >
          <div>
            <h2 class="text-base font-bold text-gray-950 dark:text-white">
              Tugas Praktik, Kuesioner &amp; Requirement Proyek
            </h2>
            <p class="mt-0.5 text-xs text-gray-500">
              Susun tugas modul, daftar pertanyaan kuesioner asesmen, hingga dokumen requirement
              proyek internal lengkap dengan kriteria QA.
            </p>
          </div>
          <div v-if="canManage" class="flex flex-wrap gap-2">
            <BaseButton
              variant="outline"
              class="min-h-10 text-xs"
              data-testid="add-questionnaire-btn"
              @click="openCreateTask('questionnaire')"
            >
              <Plus class="size-3.5" aria-hidden="true" />
              Buat Kuesioner
            </BaseButton>
            <BaseButton
              variant="outline"
              class="min-h-10 text-xs"
              data-testid="add-project-req-btn"
              @click="openCreateTask('project_requirement')"
            >
              <Plus class="size-3.5" aria-hidden="true" />
              Requirement Proyek
            </BaseButton>
            <BaseButton
              class="min-h-10 text-xs"
              data-testid="add-task-btn"
              @click="openCreateTask('assignment')"
            >
              <Plus class="size-3.5" aria-hidden="true" />
              Buat Tugas
            </BaseButton>
          </div>
        </div>

        <!-- Kind Filter Pills -->
        <div class="flex flex-wrap gap-2">
          <button
            v-for="opt in [
              { value: '', label: `Semua (${tasks.length})` },
              { value: 'assignment', label: 'Tugas Praktik' },
              { value: 'questionnaire', label: 'Kuesioner' },
              { value: 'project_requirement', label: 'Requirement Proyek' },
            ]"
            :key="opt.value"
            type="button"
            class="min-h-9 rounded-full border px-3.5 text-xs font-bold transition"
            :class="
              taskKindFilter === opt.value
                ? 'border-[#0369A1] bg-sky-50 text-[#0369A1] dark:bg-sky-950 dark:text-sky-200'
                : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300'
            "
            @click="taskKindFilter = opt.value as '' | BatchTaskKind"
          >
            {{ opt.label }}
          </button>
        </div>

        <div
          v-if="filteredTasks.length === 0"
          class="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center dark:border-gray-700 dark:bg-gray-900"
        >
          <ClipboardList class="mx-auto size-8 text-gray-400" aria-hidden="true" />
          <p class="mt-3 text-sm font-bold text-gray-900 dark:text-white">
            Belum ada tugas, kuesioner, atau requirement proyek
          </p>
          <p class="mt-1 text-xs text-gray-500">
            Gunakan tombol di atas untuk membuat tugas praktik, kuesioner asesmen, atau spesifikasi
            proyek internal batch ini.
          </p>
        </div>

        <div v-else class="space-y-3">
          <article
            v-for="t in filteredTasks"
            :key="t.id"
            data-testid="admin-task-card"
            class="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs dark:border-gray-800 dark:bg-gray-900"
          >
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-2">
                  <span
                    class="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                    :class="taskKindMeta(t.kind).badgeClass"
                  >
                    {{ taskKindMeta(t.kind).label }}
                  </span>
                  <span
                    v-if="t.stage_label"
                    class="rounded-full bg-gray-100 px-2.5 py-0.5 text-[11px] font-semibold text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                  >
                    {{ t.stage_label }}
                  </span>
                  <span class="text-xs font-semibold text-gray-500">
                    {{ roleScopeLabel(t.role_scope) }}
                  </span>
                  <span v-if="t.weight_percent > 0" class="text-xs font-bold text-[#0369A1]">
                    Bobot {{ t.weight_percent }}%
                  </span>
                  <span v-if="t.due_at" class="text-xs text-gray-500">
                    Tenggat {{ formatDateShort(t.due_at) }}
                  </span>
                </div>
                <h3 class="mt-2 text-base font-extrabold text-gray-950 dark:text-white">
                  {{ t.title }}
                </h3>
                <p v-if="t.description" class="mt-1 text-sm text-gray-600 dark:text-gray-300">
                  {{ t.description }}
                </p>
              </div>

              <div v-if="canManage" class="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  class="inline-flex min-h-8 items-center gap-1 rounded-lg border border-gray-200 px-2.5 text-xs font-semibold hover:bg-gray-50 dark:border-gray-700"
                  @click="openEditTask(t)"
                >
                  <Edit3 class="size-3.5" aria-hidden="true" /> Ubah
                </button>
                <button
                  type="button"
                  class="inline-flex min-h-8 items-center gap-1 rounded-lg border border-red-200 px-2.5 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900"
                  @click="handleDeleteTask(t)"
                >
                  <Trash2 class="size-3.5" aria-hidden="true" /> Hapus
                </button>
              </div>
            </div>

            <div
              v-if="t.deliverable || t.qa_criteria"
              class="mt-3 grid gap-3 text-xs sm:grid-cols-2"
            >
              <div v-if="t.deliverable" class="rounded-xl bg-gray-50 p-3 dark:bg-gray-950">
                <p class="font-bold text-gray-500">Output / Deliverable</p>
                <p class="mt-1 text-gray-800 dark:text-gray-200">{{ t.deliverable }}</p>
              </div>
              <div v-if="t.qa_criteria" class="rounded-xl bg-teal-50/60 p-3 dark:bg-teal-950/30">
                <p class="font-bold text-teal-800 dark:text-teal-300">Kriteria QA / Kelayakan</p>
                <p class="mt-1 text-gray-800 dark:text-gray-200">{{ t.qa_criteria }}</p>
              </div>
            </div>

            <div
              v-if="t.kind === 'questionnaire' && t.questions.length > 0"
              class="mt-3 rounded-xl border border-indigo-100 bg-indigo-50/40 p-3 text-xs dark:border-indigo-900/50 dark:bg-indigo-950/20"
            >
              <p class="font-bold text-indigo-900 dark:text-indigo-200">
                Daftar Pertanyaan Kuesioner ({{ t.questions.length }})
              </p>
              <ol class="mt-2 list-decimal space-y-1 pl-4 text-gray-700 dark:text-gray-300">
                <li v-for="(q, idx) in t.questions" :key="idx">
                  {{ q.question }}
                  <span v-if="q.required" class="font-bold text-red-600">*</span>
                </li>
              </ol>
            </div>
          </article>
        </div>
      </section>

      <!-- =============================================================== -->
      <!-- TAB 4: PENGUMUMAN                                               -->
      <!-- =============================================================== -->
      <section v-else class="space-y-4">
        <div
          class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-5 shadow-xs dark:border-gray-800 dark:bg-gray-900"
        >
          <div>
            <h2 class="text-base font-bold text-gray-950 dark:text-white">Pengumuman Batch</h2>
            <p class="mt-0.5 text-xs text-gray-500">
              Kirim informasi jadwal sesi live, pembagian tim, atau tenggat asesmen yang langsung
              tampil di Portal Talent.
            </p>
          </div>
          <BaseButton
            v-if="canManage"
            data-testid="add-announcement-btn"
            class="min-h-11"
            @click="openCreateAnnouncement"
          >
            <Plus class="size-4" aria-hidden="true" />
            Buat Pengumuman
          </BaseButton>
        </div>

        <div
          v-if="announcements.length === 0"
          class="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center dark:border-gray-700 dark:bg-gray-900"
        >
          <Megaphone class="mx-auto size-8 text-gray-400" aria-hidden="true" />
          <p class="mt-3 text-sm font-bold text-gray-900 dark:text-white">
            Belum ada pengumuman untuk batch ini
          </p>
        </div>

        <div v-else class="space-y-3">
          <article
            v-for="ann in announcements"
            :key="ann.id"
            data-testid="admin-announcement-card"
            class="rounded-2xl border p-5 shadow-xs"
            :class="
              ann.is_pinned
                ? 'border-amber-200 bg-amber-50/40 dark:border-amber-900/50 dark:bg-amber-950/20'
                : 'border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900'
            "
          >
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <span
                    v-if="ann.is_pinned"
                    class="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 dark:bg-amber-900/60 dark:text-amber-200"
                  >
                    <Pin class="size-3" aria-hidden="true" /> Disematkan
                  </span>
                  <span
                    class="rounded-full px-2 py-0.5 text-[11px] font-bold"
                    :class="
                      ann.is_published ? 'bg-teal-50 text-teal-800' : 'bg-gray-100 text-gray-600'
                    "
                  >
                    {{ ann.is_published ? 'Tayang' : 'Draf' }}
                  </span>
                  <span class="text-xs text-gray-500">
                    {{ formatDateShort(ann.created_at) }}
                  </span>
                </div>
                <h3 class="mt-2 text-base font-extrabold text-gray-950 dark:text-white">
                  {{ ann.title }}
                </h3>
                <p
                  class="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-gray-700 dark:text-gray-300"
                >
                  {{ ann.body }}
                </p>
              </div>

              <div v-if="canManage" class="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  class="inline-flex min-h-8 items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 text-xs font-semibold hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-950"
                  @click="openEditAnnouncement(ann)"
                >
                  <Edit3 class="size-3.5" aria-hidden="true" /> Ubah
                </button>
                <button
                  type="button"
                  class="inline-flex min-h-8 items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900 dark:bg-gray-950"
                  @click="handleDeleteAnnouncement(ann)"
                >
                  <Trash2 class="size-3.5" aria-hidden="true" /> Hapus
                </button>
              </div>
            </div>
          </article>
        </div>
      </section>
    </template>

    <!-- =============================================================== -->
    <!-- MODAL: CREATE / EDIT MATERI (PDF + THUMBNAIL + VIDEO LINK)      -->
    <!-- =============================================================== -->
    <div
      v-if="materialModalOpen"
      role="dialog"
      aria-modal="true"
      aria-label="Form Materi Kurikulum"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      @click.self="materialModalOpen = false"
    >
      <div
        class="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-2xl dark:border-gray-800 dark:bg-gray-950"
      >
        <div class="flex items-center justify-between border-b px-6 py-4 dark:border-gray-800">
          <h3 class="text-base font-extrabold text-gray-950 dark:text-white">
            {{ editingMaterial ? 'Ubah Materi Kurikulum' : 'Tambah Materi Kurikulum' }}
          </h3>
          <button
            type="button"
            aria-label="Tutup modal materi"
            class="grid size-9 place-items-center rounded-xl hover:bg-gray-100 dark:hover:bg-gray-900"
            @click="materialModalOpen = false"
          >
            <X class="size-4" aria-hidden="true" />
          </button>
        </div>

        <form class="flex-1 space-y-4 overflow-y-auto p-6" @submit.prevent="saveMaterial">
          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label for="mat-week" class="block text-xs font-bold">Label Minggu / Urutan</label>
              <input
                id="mat-week"
                v-model="materialForm.week_label"
                type="text"
                placeholder="Minggu 1-2"
                class="mt-1 min-h-10 w-full rounded-xl border border-gray-300 px-3 text-sm dark:border-gray-700 dark:bg-gray-900"
              />
            </div>
            <div>
              <label for="mat-role" class="block text-xs font-bold">Target Peran</label>
              <select
                id="mat-role"
                v-model="materialForm.role_scope"
                class="mt-1 min-h-10 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm dark:border-gray-700 dark:bg-gray-900"
              >
                <option value="all">Semua Peran</option>
                <option value="solution_engineer">Solution Engineer (SA &amp; Builder)</option>
                <option value="qa">QA (Quality Assurance)</option>
              </select>
            </div>
          </div>

          <div>
            <label for="mat-title" class="block text-xs font-bold">Judul Materi *</label>
            <input
              id="mat-title"
              v-model="materialForm.title"
              type="text"
              required
              placeholder="Pemetaan Kebutuhan & Arsitektur Sistem"
              class="mt-1 min-h-10 w-full rounded-xl border border-gray-300 px-3 text-sm dark:border-gray-700 dark:bg-gray-900"
            />
          </div>

          <div>
            <label for="mat-desc" class="block text-xs font-bold">Ringkasan Materi</label>
            <textarea
              id="mat-desc"
              v-model="materialForm.description"
              rows="2"
              placeholder="Jelaskan topik inti yang dipelajari pada modul ini."
              class="mt-1 w-full rounded-xl border border-gray-300 p-3 text-sm dark:border-gray-700 dark:bg-gray-900"
            />
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label for="mat-duration" class="block text-xs font-bold">Estimasi Durasi</label>
              <input
                id="mat-duration"
                v-model="materialForm.duration_label"
                type="text"
                placeholder="6 Jam · PDF & Video"
                class="mt-1 min-h-10 w-full rounded-xl border border-gray-300 px-3 text-sm dark:border-gray-700 dark:bg-gray-900"
              />
            </div>
            <div>
              <label for="mat-video" class="block text-xs font-bold">Link Materi Video</label>
              <input
                id="mat-video"
                v-model="materialForm.video_url"
                type="url"
                placeholder="https://youtube.com/watch?v=... atau Google Drive"
                class="mt-1 min-h-10 w-full rounded-xl border border-gray-300 px-3 text-sm dark:border-gray-700 dark:bg-gray-900"
              />
            </div>
          </div>

          <!-- Upload PDF & Thumbnail -->
          <div class="grid gap-4 sm:grid-cols-2">
            <div class="rounded-2xl border border-dashed border-gray-300 p-4 dark:border-gray-700">
              <div
                class="flex items-center gap-2 text-xs font-bold text-gray-800 dark:text-gray-100"
              >
                <FileText class="size-4 text-[#0369A1]" aria-hidden="true" />
                <span>Upload File PDF Materi (Maks 20 MB)</span>
              </div>
              <input
                type="file"
                accept="application/pdf,.pdf"
                class="mt-2 block w-full text-xs text-gray-600 file:mr-2 file:rounded-lg file:border-0 file:bg-sky-50 file:px-3 file:py-1.5 file:font-bold file:text-[#0369A1]"
                @change="onMaterialPdfPick"
              />
              <p v-if="materialForm.pdf_file" class="mt-2 text-[11px] font-semibold text-teal-700">
                Siap diunggah: {{ materialForm.pdf_file.name }}
              </p>
              <p
                v-else-if="editingMaterial?.has_pdf && !materialForm.remove_pdf"
                class="mt-2 flex items-center justify-between text-[11px] text-gray-600"
              >
                <span class="truncate">PDF saat ini: {{ editingMaterial.pdf_file_name }}</span>
                <button
                  type="button"
                  class="font-bold text-red-600 hover:underline"
                  @click="materialForm.remove_pdf = true"
                >
                  Hapus
                </button>
              </p>
            </div>

            <div class="rounded-2xl border border-dashed border-gray-300 p-4 dark:border-gray-700">
              <div
                class="flex items-center gap-2 text-xs font-bold text-gray-800 dark:text-gray-100"
              >
                <ImageIcon class="size-4 text-[#0F766E]" aria-hidden="true" />
                <span>Upload Thumbnail Cover (JPG/PNG/WEBP)</span>
              </div>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                class="mt-2 block w-full text-xs text-gray-600 file:mr-2 file:rounded-lg file:border-0 file:bg-teal-50 file:px-3 file:py-1.5 file:font-bold file:text-teal-800"
                @change="onMaterialThumbPick"
              />
              <img
                v-if="thumbPreviewUrl"
                :src="thumbPreviewUrl"
                alt="Preview thumbnail"
                class="mt-2 h-20 w-full rounded-lg object-cover"
              />
              <p
                v-else-if="editingMaterial?.has_thumbnail && !materialForm.remove_thumbnail"
                class="mt-2 flex items-center justify-between text-[11px] text-gray-600"
              >
                <span>Thumbnail tersimpan</span>
                <button
                  type="button"
                  class="font-bold text-red-600 hover:underline"
                  @click="materialForm.remove_thumbnail = true"
                >
                  Hapus
                </button>
              </p>
            </div>
          </div>

          <label class="flex items-center gap-2 text-xs font-semibold">
            <input v-model="materialForm.is_published" type="checkbox" class="size-4 rounded" />
            <span>Tayangkan langsung ke peserta batch ini</span>
          </label>

          <p
            v-if="materialError"
            role="alert"
            class="flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700"
          >
            <AlertCircle class="size-4 shrink-0" aria-hidden="true" />
            <span>{{ materialError }}</span>
          </p>

          <div class="flex justify-end gap-2 border-t pt-4 dark:border-gray-800">
            <BaseButton type="button" variant="outline" @click="materialModalOpen = false">
              Batal
            </BaseButton>
            <BaseButton
              type="submit"
              :disabled="
                createMaterialMutation.isPending.value || updateMaterialMutation.isPending.value
              "
            >
              <UploadCloud class="size-4" aria-hidden="true" />
              {{
                createMaterialMutation.isPending.value || updateMaterialMutation.isPending.value
                  ? 'Mengunggah...'
                  : 'Simpan Materi'
              }}
            </BaseButton>
          </div>
        </form>
      </div>
    </div>

    <!-- =============================================================== -->
    <!-- MODAL: CREATE / EDIT TUGAS / KUESIONER / REQUIREMENT PROYEK     -->
    <!-- =============================================================== -->
    <div
      v-if="taskModalOpen"
      role="dialog"
      aria-modal="true"
      aria-label="Form Tugas, Kuesioner & Proyek"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      @click.self="taskModalOpen = false"
    >
      <div
        class="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-2xl dark:border-gray-800 dark:bg-gray-950"
      >
        <div class="flex items-center justify-between border-b px-6 py-4 dark:border-gray-800">
          <h3 class="text-base font-extrabold text-gray-950 dark:text-white">
            {{ editingTask ? 'Ubah Item Tugas & Proyek' : 'Tambah Tugas / Kuesioner / Proyek' }}
          </h3>
          <button
            type="button"
            class="grid size-9 place-items-center rounded-xl hover:bg-gray-100 dark:hover:bg-gray-900"
            @click="taskModalOpen = false"
          >
            <X class="size-4" aria-hidden="true" />
          </button>
        </div>

        <form class="flex-1 space-y-4 overflow-y-auto p-6" @submit.prevent="saveTask">
          <div class="grid gap-4 sm:grid-cols-3">
            <div>
              <label for="task-kind" class="block text-xs font-bold">Jenis Item</label>
              <select
                id="task-kind"
                v-model="taskForm.kind"
                class="mt-1 min-h-10 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm dark:border-gray-700 dark:bg-gray-900"
              >
                <option value="assignment">Tugas Praktik</option>
                <option value="questionnaire">Kuesioner</option>
                <option value="project_requirement">Requirement Proyek</option>
              </select>
            </div>
            <div>
              <label for="task-stage" class="block text-xs font-bold">Label Tahap</label>
              <input
                id="task-stage"
                v-model="taskForm.stage_label"
                type="text"
                placeholder="Tugas Modul 1"
                class="mt-1 min-h-10 w-full rounded-xl border border-gray-300 px-3 text-sm dark:border-gray-700 dark:bg-gray-900"
              />
            </div>
            <div>
              <label for="task-role" class="block text-xs font-bold">Target Peran</label>
              <select
                id="task-role"
                v-model="taskForm.role_scope"
                class="mt-1 min-h-10 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm dark:border-gray-700 dark:bg-gray-900"
              >
                <option value="all">Semua Peran</option>
                <option value="solution_engineer">Solution Engineer (SA &amp; Builder)</option>
                <option value="qa">QA (Quality Assurance)</option>
              </select>
            </div>
          </div>

          <div>
            <label for="task-title" class="block text-xs font-bold">Judul *</label>
            <input
              id="task-title"
              v-model="taskForm.title"
              type="text"
              required
              placeholder="Dokumen Analisis Kebutuhan & Alur Sistem"
              class="mt-1 min-h-10 w-full rounded-xl border border-gray-300 px-3 text-sm dark:border-gray-700 dark:bg-gray-900"
            />
          </div>

          <div>
            <label for="task-desc" class="block text-xs font-bold">Instruksi / Deskripsi</label>
            <textarea
              id="task-desc"
              v-model="taskForm.description"
              rows="3"
              placeholder="Jelaskan ruang lingkup pengerjaan, konteks bisnis, atau petunjuk kuesioner."
              class="mt-1 w-full rounded-xl border border-gray-300 p-3 text-sm dark:border-gray-700 dark:bg-gray-900"
            />
          </div>

          <!-- Questionnaire Builder -->
          <div
            v-if="taskForm.kind === 'questionnaire'"
            class="space-y-3 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 dark:border-indigo-900/50 dark:bg-indigo-950/20"
          >
            <div class="flex items-center justify-between">
              <p class="text-xs font-extrabold text-indigo-950 dark:text-indigo-200">
                Daftar Pertanyaan Kuesioner
              </p>
              <button
                type="button"
                class="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-indigo-700"
                @click="addQuestionRow"
              >
                <Plus class="size-3.5" aria-hidden="true" /> Tambah Pertanyaan
              </button>
            </div>
            <div
              v-for="(q, idx) in taskForm.questions"
              :key="idx"
              class="flex flex-wrap items-center gap-2 rounded-xl bg-white p-2.5 dark:bg-gray-900"
            >
              <input
                v-model="q.question"
                type="text"
                :placeholder="`Pertanyaan ${idx + 1}...`"
                class="min-h-9 flex-1 rounded-lg border border-gray-300 px-2.5 text-xs dark:border-gray-700 dark:bg-gray-950"
              />
              <select
                v-model="q.type"
                class="min-h-9 rounded-lg border border-gray-300 bg-white px-2 text-xs dark:border-gray-700 dark:bg-gray-950"
              >
                <option value="text">Teks Singkat</option>
                <option value="textarea">Esai Panjang</option>
                <option value="single_choice">Pilihan Tunggal</option>
              </select>
              <label class="flex items-center gap-1 text-xs">
                <input v-model="q.required" type="checkbox" /> Wajib
              </label>
              <button
                type="button"
                aria-label="Hapus pertanyaan"
                class="grid size-8 place-items-center rounded-lg text-red-600 hover:bg-red-50"
                @click="removeQuestionRow(idx)"
              >
                <Trash2 class="size-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label for="task-deliverable" class="block text-xs font-bold">
                Output / Deliverable
              </label>
              <input
                id="task-deliverable"
                v-model="taskForm.deliverable"
                type="text"
                placeholder="Repo Git + dokumentasi + link demo"
                class="mt-1 min-h-10 w-full rounded-xl border border-gray-300 px-3 text-sm dark:border-gray-700 dark:bg-gray-900"
              />
            </div>
            <div>
              <label for="task-qa" class="block text-xs font-bold">
                Kriteria QA / Kelayakan Proyek
              </label>
              <input
                id="task-qa"
                v-model="taskForm.qa_criteria"
                type="text"
                placeholder="Lulus uji fungsional, responsif, layak digunakan"
                class="mt-1 min-h-10 w-full rounded-xl border border-gray-300 px-3 text-sm dark:border-gray-700 dark:bg-gray-900"
              />
            </div>
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label for="task-weight" class="block text-xs font-bold">Bobot Penilaian (%)</label>
              <input
                id="task-weight"
                v-model.number="taskForm.weight_percent"
                type="number"
                min="0"
                max="100"
                class="mt-1 min-h-10 w-full rounded-xl border border-gray-300 px-3 text-sm tabular-nums dark:border-gray-700 dark:bg-gray-900"
              />
            </div>
            <div>
              <label for="task-due" class="block text-xs font-bold">Tenggat Pengumpulan</label>
              <input
                id="task-due"
                v-model="taskForm.due_at"
                type="date"
                class="mt-1 min-h-10 w-full rounded-xl border border-gray-300 px-3 text-sm dark:border-gray-700 dark:bg-gray-900"
              />
            </div>
          </div>

          <label class="flex items-center gap-2 text-xs font-semibold">
            <input v-model="taskForm.is_published" type="checkbox" class="size-4 rounded" />
            <span>Tayangkan langsung ke peserta batch ini</span>
          </label>

          <p
            v-if="taskError"
            role="alert"
            class="flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700"
          >
            <AlertCircle class="size-4 shrink-0" aria-hidden="true" />
            <span>{{ taskError }}</span>
          </p>

          <div class="flex justify-end gap-2 border-t pt-4 dark:border-gray-800">
            <BaseButton type="button" variant="outline" @click="taskModalOpen = false">
              Batal
            </BaseButton>
            <BaseButton
              type="submit"
              :disabled="createTaskMutation.isPending.value || updateTaskMutation.isPending.value"
            >
              Simpan Item
            </BaseButton>
          </div>
        </form>
      </div>
    </div>

    <!-- =============================================================== -->
    <!-- MODAL: CREATE / EDIT PENGUMUMAN                                 -->
    <!-- =============================================================== -->
    <div
      v-if="announcementModalOpen"
      role="dialog"
      aria-modal="true"
      aria-label="Form Pengumuman Batch"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      @click.self="announcementModalOpen = false"
    >
      <div
        class="w-full max-w-xl overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-2xl dark:border-gray-800 dark:bg-gray-950"
      >
        <div class="flex items-center justify-between border-b px-6 py-4 dark:border-gray-800">
          <h3 class="text-base font-extrabold text-gray-950 dark:text-white">
            {{ editingAnnouncement ? 'Ubah Pengumuman' : 'Buat Pengumuman Baru' }}
          </h3>
          <button
            type="button"
            class="grid size-9 place-items-center rounded-xl hover:bg-gray-100 dark:hover:bg-gray-900"
            @click="announcementModalOpen = false"
          >
            <X class="size-4" aria-hidden="true" />
          </button>
        </div>

        <form class="space-y-4 p-6" @submit.prevent="saveAnnouncement">
          <div>
            <label for="ann-title" class="block text-xs font-bold">Judul Pengumuman *</label>
            <input
              id="ann-title"
              v-model="announcementForm.title"
              type="text"
              required
              placeholder="Jadwal Kick-off & Akses Modul Minggu 1"
              class="mt-1 min-h-10 w-full rounded-xl border border-gray-300 px-3 text-sm dark:border-gray-700 dark:bg-gray-900"
            />
          </div>

          <div>
            <label for="ann-body" class="block text-xs font-bold">Isi Pengumuman *</label>
            <textarea
              id="ann-body"
              v-model="announcementForm.body"
              rows="5"
              required
              placeholder="Tulis informasi penting untuk seluruh peserta batch ini..."
              class="mt-1 w-full rounded-xl border border-gray-300 p-3 text-sm dark:border-gray-700 dark:bg-gray-900"
            />
          </div>

          <div class="flex flex-wrap gap-4 text-xs font-semibold">
            <label class="flex items-center gap-2">
              <input v-model="announcementForm.is_pinned" type="checkbox" class="size-4 rounded" />
              <span>Sematkan di paling atas (Pin)</span>
            </label>
            <label class="flex items-center gap-2">
              <input
                v-model="announcementForm.is_published"
                type="checkbox"
                class="size-4 rounded"
              />
              <span>Tayangkan ke peserta</span>
            </label>
          </div>

          <p
            v-if="announcementError"
            role="alert"
            class="flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700"
          >
            <AlertCircle class="size-4 shrink-0" aria-hidden="true" />
            <span>{{ announcementError }}</span>
          </p>

          <div class="flex justify-end gap-2 border-t pt-4 dark:border-gray-800">
            <BaseButton type="button" variant="outline" @click="announcementModalOpen = false">
              Batal
            </BaseButton>
            <BaseButton
              type="submit"
              :disabled="
                createAnnouncementMutation.isPending.value ||
                updateAnnouncementMutation.isPending.value
              "
            >
              Simpan Pengumuman
            </BaseButton>
          </div>
        </form>
      </div>
    </div>

    <!-- =============================================================== -->
    <!-- MODAL: CREATE / EDIT JADWAL PERIODE BATCH                       -->
    <!-- =============================================================== -->
    <div
      v-if="scheduleModalOpen"
      role="dialog"
      aria-modal="true"
      aria-label="Form Jadwal Periode Batch"
      data-testid="schedule-form-modal"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      @click.self="scheduleModalOpen = false"
    >
      <div
        class="w-full max-w-xl overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-2xl dark:border-gray-800 dark:bg-gray-950"
      >
        <div class="flex items-center justify-between border-b px-6 py-4 dark:border-gray-800">
          <h3 class="text-base font-extrabold text-gray-950 dark:text-white">
            {{ editingSchedule ? 'Ubah Jadwal Periode' : 'Tambah Jadwal Periode Baru' }}
          </h3>
          <button
            type="button"
            aria-label="Tutup modal jadwal"
            class="grid size-9 place-items-center rounded-xl hover:bg-gray-100 dark:hover:bg-gray-900"
            @click="scheduleModalOpen = false"
          >
            <X class="size-4" aria-hidden="true" />
          </button>
        </div>

        <form class="space-y-4 p-6" @submit.prevent="saveSchedule">
          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label for="sched-kind" class="block text-xs font-bold">Jenis Periode *</label>
              <select
                id="sched-kind"
                v-model="scheduleForm.phase_kind"
                class="mt-1 min-h-10 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm dark:border-gray-700 dark:bg-gray-900"
              >
                <option v-for="opt in SCHEDULE_PHASE_OPTIONS" :key="opt.kind" :value="opt.kind">
                  {{ opt.label }}
                </option>
              </select>
            </div>
            <div>
              <label for="sched-order" class="block text-xs font-bold">Urutan Tampil</label>
              <input
                id="sched-order"
                v-model.number="scheduleForm.sort_order"
                type="number"
                min="0"
                class="mt-1 min-h-10 w-full rounded-xl border border-gray-300 px-3 text-sm tabular-nums dark:border-gray-700 dark:bg-gray-900"
              />
            </div>
          </div>

          <div v-if="scheduleForm.phase_kind === 'custom'">
            <label for="sched-custom-label" class="block text-xs font-bold">
              Label Kategori Kustom
            </label>
            <input
              id="sched-custom-label"
              v-model="scheduleForm.custom_label"
              data-testid="schedule-custom-label-input"
              type="text"
              maxlength="60"
              placeholder="Contoh: Sesi Live, Demo Day, Libur Nasional"
              class="mt-1 min-h-10 w-full rounded-xl border border-gray-300 px-3 text-sm dark:border-gray-700 dark:bg-gray-900"
            />
          </div>

          <p
            v-if="scheduleForm.phase_kind === 'registration'"
            class="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs font-medium text-[#0369A1] dark:border-sky-800/70 dark:bg-sky-950/40 dark:text-sky-200"
          >
            Periode Pendaftaran yang berstatus Tayang otomatis mengendalikan tombol daftar di
            talent.zyad.online. Jika melewati tanggal selesai (23:59 WIB), tombol daftar akan
            ditutup otomatis.
          </p>

          <div>
            <label for="sched-title" class="block text-xs font-bold">Judul Periode *</label>
            <input
              id="sched-title"
              v-model="scheduleForm.title"
              type="text"
              required
              placeholder="Contoh: Periode Pendaftaran & Onboarding Batch 1"
              class="mt-1 min-h-10 w-full rounded-xl border border-gray-300 px-3 text-sm dark:border-gray-700 dark:bg-gray-900"
            />
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label for="sched-start" class="block text-xs font-bold">
                Tanggal Mulai (WIB) *
              </label>
              <input
                id="sched-start"
                v-model="scheduleForm.start_date"
                type="date"
                required
                class="mt-1 min-h-10 w-full rounded-xl border border-gray-300 px-3 text-sm dark:border-gray-700 dark:bg-gray-900"
              />
            </div>
            <div>
              <label for="sched-end" class="block text-xs font-bold">
                Tanggal Selesai (WIB) *
              </label>
              <input
                id="sched-end"
                v-model="scheduleForm.end_date"
                type="date"
                required
                class="mt-1 min-h-10 w-full rounded-xl border border-gray-300 px-3 text-sm dark:border-gray-700 dark:bg-gray-900"
              />
            </div>
          </div>

          <div>
            <label for="sched-desc" class="block text-xs font-bold">Deskripsi / Catatan</label>
            <textarea
              id="sched-desc"
              v-model="scheduleForm.description"
              rows="3"
              placeholder="Jelaskan aktivitas utama pada periode ini..."
              class="mt-1 w-full rounded-xl border border-gray-300 p-3 text-sm dark:border-gray-700 dark:bg-gray-900"
            />
          </div>

          <label class="flex items-center gap-2 text-xs font-semibold">
            <input v-model="scheduleForm.is_published" type="checkbox" class="size-4 rounded" />
            <span>Tayangkan ke Portal Talent &amp; sinkronkan dengan periode batch</span>
          </label>

          <p
            v-if="scheduleError"
            role="alert"
            class="flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 dark:bg-red-950/50 dark:text-red-200"
          >
            <AlertCircle class="size-4 shrink-0" aria-hidden="true" />
            <span>{{ scheduleError }}</span>
          </p>

          <div class="flex justify-end gap-2 border-t pt-4 dark:border-gray-800">
            <BaseButton type="button" variant="outline" @click="scheduleModalOpen = false">
              Batal
            </BaseButton>
            <BaseButton
              type="submit"
              data-testid="save-schedule-btn"
              :disabled="
                createScheduleMutation.isPending.value || updateScheduleMutation.isPending.value
              "
            >
              Simpan Jadwal
            </BaseButton>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>
