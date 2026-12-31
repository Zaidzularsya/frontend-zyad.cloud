<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ArrowLeft, Download } from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import { useToast } from '@/components/ui/toast'
import { useAuthStore } from '@/stores/auth.store'

import { talentApi } from '../../api/talent.api'
import { useTaskResponsesQuery } from '../../api/talent.queries'
import type { TaskRespondent } from '../../types'
import { formatDateTime, roleInterestLabel } from '../../utils/format'
import { questionStats, questionTypeLabel } from '../../utils/questionnaire'
import { statusMeta, type TaskSubmissionDisplayStatus } from '../../utils/task-helpers'
import SubmissionReview from './SubmissionReview.vue'
import { fieldClass, mutedClass, panelClass, segmentClass, segmentGroupClass } from './ui'

const props = defineProps<{ taskId: string; batchId: string; canManage: boolean }>()

const auth = useAuthStore()
const toast = useToast()
const query = useTaskResponsesQuery(() => props.taskId)

const task = computed(() => query.data.value?.task ?? null)
const respondents = computed(() => query.data.value?.respondents ?? [])
const isQuiz = computed(() => task.value?.kind === 'questionnaire')
const view = ref<'people' | 'questions'>('people')
const filter = ref<'all' | 'waiting' | TaskSubmissionDisplayStatus>('all')
const search = ref('')
const selectedId = ref('')

const statusOf = (r: TaskRespondent): TaskSubmissionDisplayStatus =>
  r.submission?.status ?? 'not_submitted'
const countOf = (status: TaskSubmissionDisplayStatus) =>
  respondents.value.filter((r) => statusOf(r) === status).length

const sent = computed(() => respondents.value.length - countOf('not_submitted') - countOf('draft'))
const rate = computed(() =>
  respondents.value.length > 0 ? Math.round((sent.value / respondents.value.length) * 100) : 0,
)
const filters = computed(() =>
  (
    [
      { value: 'all', label: 'Semua', count: respondents.value.length },
      { value: 'submitted', label: 'Terkirim', count: countOf('submitted') },
      { value: 'revision_requested', label: 'Revisi', count: countOf('revision_requested') },
      { value: 'graded', label: 'Dinilai', count: countOf('graded') },
      { value: 'draft', label: 'Sedang mengisi', count: countOf('draft') },
      { value: 'not_submitted', label: 'Belum mulai', count: countOf('not_submitted') },
    ] as const
  ).filter((f) => f.value === 'all' || f.count > 0),
)
const listed = computed(() => {
  const term = search.value.trim().toLowerCase()
  return respondents.value.filter(
    (r) =>
      (filter.value === 'all' || statusOf(r) === filter.value) &&
      (!term || `${r.full_name} ${r.email}`.toLowerCase().includes(term)),
  )
})
const selected = computed(() => respondents.value.find((r) => r.user_id === selectedId.value))
const stats = computed(() =>
  task.value && isQuiz.value ? questionStats(task.value.questions, respondents.value) : [],
)

watch(
  () => props.taskId,
  () => {
    selectedId.value = ''
    filter.value = 'all'
    search.value = ''
    view.value = 'people'
  },
)

const exporting = ref(false)
async function exportCsv() {
  exporting.value = true
  try {
    const url = URL.createObjectURL(await talentApi.exportTaskResponsesCsv(props.taskId))
    const link = document.createElement('a')
    link.href = url
    link.download = `respons-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  } catch {
    toast.error('Gagal mengekspor respons. Coba lagi.')
  } finally {
    exporting.value = false
  }
}
</script>

<template>
  <div class="space-y-4" data-testid="responses-panel">
    <p v-if="query.isPending.value" class="p-6" :class="[panelClass, mutedClass]">
      Memuat respons peserta...
    </p>
    <div v-else-if="query.isError.value" role="alert" class="p-6" :class="panelClass">
      <p class="font-semibold text-gray-950 dark:text-white">Respons gagal dimuat.</p>
      <BaseButton class="mt-3" variant="outline" @click="query.refetch()">Muat ulang</BaseButton>
    </div>
    <template v-else>
      <div class="flex flex-wrap items-center gap-x-6 gap-y-3 p-4 sm:px-5" :class="panelClass">
        <div class="min-w-56 flex-1">
          <p class="text-sm text-gray-700 dark:text-gray-200">
            <strong class="text-lg text-gray-950 tabular-nums dark:text-white">
              {{ sent }}/{{ respondents.length }}
            </strong>
            peserta sudah mengirim ({{ rate }}%)
          </p>
          <div
            class="mt-1.5 h-2 max-w-md overflow-hidden rounded-full bg-gray-200 dark:bg-gray-800"
          >
            <div class="h-full bg-emerald-700 dark:bg-emerald-500" :style="{ width: `${rate}%` }" />
          </div>
        </div>
        <div v-if="isQuiz" :class="segmentGroupClass">
          <button
            type="button"
            :aria-pressed="view === 'people'"
            :class="segmentClass(view === 'people')"
            @click="view = 'people'"
          >
            Per peserta
          </button>
          <button
            type="button"
            :aria-pressed="view === 'questions'"
            :class="segmentClass(view === 'questions')"
            data-testid="view-questions"
            @click="view = 'questions'"
          >
            Per pertanyaan
          </button>
        </div>
        <BaseButton
          v-if="auth.can('platform.talent.export')"
          variant="outline"
          :disabled="exporting || respondents.length === 0"
          data-testid="export-responses"
          @click="exportCsv"
        >
          <Download class="size-4" aria-hidden="true" />
          {{ exporting ? 'Mengekspor...' : 'Ekspor CSV' }}
        </BaseButton>
      </div>

      <p v-if="respondents.length === 0" class="p-6" :class="[panelClass, mutedClass]">
        Belum ada pendaftar untuk target peran ini. Peserta muncul di sini setelah mendaftar batch.
      </p>

      <!-- PER PERTANYAAN -->
      <div v-else-if="view === 'questions'" class="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section v-for="(s, i) in stats" :key="s.question.id" class="p-5" :class="panelClass">
          <h3 class="font-semibold text-gray-950 dark:text-white">
            {{ i + 1 }}. {{ s.question.question }}
          </h3>
          <p class="mt-1 text-sm text-gray-600 tabular-nums dark:text-gray-300">
            {{ questionTypeLabel(s.question.type) }}, {{ s.answered }} dari {{ sent }} menjawab
            <template v-if="s.average !== null">
              (rata-rata {{ s.average.toLocaleString('id-ID', { maximumFractionDigits: 1 }) }})
            </template>
          </p>
          <ul v-if="s.counts.length > 0" class="mt-4 space-y-3">
            <li v-for="c in s.counts" :key="c.value" class="text-sm">
              <div class="flex justify-between gap-3">
                <span class="min-w-0 break-words text-gray-800 dark:text-gray-100">
                  {{ c.value }}
                  <span v-if="c.correct" class="font-semibold text-teal-800 dark:text-teal-300">
                    (kunci)
                  </span>
                </span>
                <span class="shrink-0 text-gray-700 tabular-nums dark:text-gray-200">
                  {{ c.count }} ({{ c.percent }}%)
                </span>
              </div>
              <div class="mt-1 h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-800">
                <div
                  class="h-full"
                  :class="
                    c.correct ? 'bg-teal-700 dark:bg-teal-500' : 'bg-[#0284C7] dark:bg-sky-500'
                  "
                  :style="{ width: `${c.percent}%` }"
                />
              </div>
            </li>
          </ul>
          <ul
            v-else-if="s.texts.length > 0"
            class="mt-4 max-h-80 divide-y divide-gray-200 overflow-y-auto dark:divide-gray-800"
          >
            <li v-for="(t, ti) in s.texts" :key="ti" class="py-3 text-sm first:pt-0">
              <p class="font-semibold text-gray-950 dark:text-white">{{ t.name }}</p>
              <p
                class="mt-0.5 line-clamp-6 break-words whitespace-pre-line text-gray-700 dark:text-gray-200"
              >
                {{ t.value }}
              </p>
            </li>
          </ul>
          <p v-else class="mt-4 text-sm text-gray-600 dark:text-gray-300">
            Belum ada jawaban yang dikirim.
          </p>
        </section>
      </div>

      <!-- PER PESERTA -->
      <div v-else class="grid grid-cols-1 items-start gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <div class="p-3" :class="[panelClass, selected ? 'hidden lg:block' : '']">
          <div class="space-y-2">
            <input
              v-model="search"
              type="search"
              aria-label="Cari peserta"
              placeholder="Cari nama atau email"
              :class="[fieldClass, 'h-10']"
            />
            <select v-model="filter" aria-label="Filter status" :class="[fieldClass, 'h-10']">
              <option v-for="f in filters" :key="f.value" :value="f.value">
                {{ f.label }} ({{ f.count }})
              </option>
            </select>
          </div>
          <ul class="mt-2 max-h-[34rem] overflow-y-auto">
            <li v-for="r in listed" :key="r.user_id">
              <button
                type="button"
                class="flex min-h-14 w-full items-center gap-2 rounded-lg px-2.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#0369A1]"
                :class="
                  r.user_id === selectedId
                    ? 'bg-sky-50 dark:bg-sky-950/60'
                    : 'hover:bg-gray-100 dark:hover:bg-gray-800'
                "
                data-testid="respondent-row"
                @click="selectedId = r.user_id"
              >
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-sm font-semibold text-gray-950 dark:text-white">
                    {{ r.full_name }}
                  </span>
                  <span class="block truncate text-xs text-gray-600 dark:text-gray-300">
                    {{ roleInterestLabel(r.role_interest) }}
                  </span>
                </span>
                <span
                  v-if="r.submission?.score != null"
                  class="text-sm font-bold text-gray-950 tabular-nums dark:text-white"
                >
                  {{ r.submission.score }}
                </span>
                <span
                  v-else
                  class="shrink-0 rounded-md border px-1.5 py-0.5 text-xs font-semibold"
                  :class="statusMeta(statusOf(r)).badgeClass"
                >
                  {{ statusOf(r) === 'not_submitted' ? 'Belum' : statusMeta(statusOf(r)).label }}
                </span>
              </button>
            </li>
          </ul>
          <p v-if="listed.length === 0" class="p-3" :class="mutedClass">
            Tidak ada peserta yang cocok dengan pencarian ini.
          </p>
        </div>

        <div class="min-w-0 p-5 sm:p-6" :class="[panelClass, selected ? '' : 'hidden lg:block']">
          <p v-if="!selected" :class="mutedClass">Pilih peserta untuk membaca hasil kerjanya.</p>
          <template v-else-if="task">
            <button
              type="button"
              class="mb-3 inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-[#0369A1] lg:hidden dark:text-sky-300"
              @click="selectedId = ''"
            >
              <ArrowLeft class="size-4" aria-hidden="true" />Daftar peserta
            </button>
            <div class="mb-5 border-b border-gray-200 pb-4 dark:border-gray-800">
              <h3 class="text-lg font-bold text-gray-950 dark:text-white">
                {{ selected.full_name }}
              </h3>
              <p :class="mutedClass">
                {{ selected.email }}
                <template v-if="selected.submission?.submitted_at">
                  (dikirim {{ formatDateTime(selected.submission.submitted_at) }})
                </template>
              </p>
            </div>
            <p v-if="!selected.submission" :class="mutedClass">Peserta ini belum mulai.</p>
            <p v-else-if="selected.submission.status === 'draft'" :class="mutedClass">
              Sedang dikerjakan, terakhir disimpan
              {{ formatDateTime(selected.submission.updated_at) }}. Isinya baru terlihat setelah
              dikirim.
            </p>
            <SubmissionReview
              v-else
              :key="selected.submission.id + selected.submission.updated_at"
              :task="task"
              :submission="selected.submission"
              :batch-id="batchId"
              :can-manage="canManage"
            />
          </template>
        </div>
      </div>
    </template>
  </div>
</template>
