<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { Check, ExternalLink, Minus } from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import { useToast } from '@/components/ui/toast'

import { useReviewSubmissionMutation } from '../../api/talent.queries'
import type { BatchTask, TalentTaskSubmission } from '../../types'
import { apiErrorMessage } from '../../utils/api-error'
import { visibleQuestions } from '../../utils/questionnaire'
import { isValidHttpUrl, splitQaCriteriaItems } from '../../utils/task-helpers'
import QuestionnaireFill from '../QuestionnaireFill.vue'
import { fieldClass, labelClass, mutedClass } from './ui'

const props = defineProps<{
  task: BatchTask
  submission: TalentTaskSubmission
  batchId: string
  canManage: boolean
}>()

const toast = useToast()
const review = useReviewSubmissionMutation()

const isQuiz = computed(() => props.task.kind === 'questionnaire')
const criteria = computed(() => splitQaCriteriaItems(props.task.qa_criteria))
const links = computed(() =>
  [
    { label: 'Hasil kerja', url: props.submission.submission_url },
    { label: 'Demo', url: props.submission.demo_url },
  ].filter((l) => isValidHttpUrl(l.url)),
)
const scoredQuestions = computed(() =>
  isQuiz.value && (props.task.config.scoring_mode ?? 'none') !== 'none'
    ? visibleQuestions(props.task.questions, props.submission.answer_map).filter(
        (q) => (q.points ?? 0) > 0,
      )
    : [],
)
// Kuesioner tanpa nilai cukup dibaca atau dikembalikan; tidak ada angka yang diminta.
const canScore = computed(() => !isQuiz.value || scoredQuestions.value.length > 0)

const points = reactive<Record<string, number | ''>>(
  Object.fromEntries(
    scoredQuestions.value.map((q) => [q.id, props.submission.question_scores?.[q.id] ?? '']),
  ),
)
const score = ref<number | ''>(props.submission.score ?? '')
const feedback = ref(props.submission.mentor_feedback)
const error = ref('')

const total = computed(() => {
  const max = scoredQuestions.value.reduce((n, q) => n + (q.points ?? 0), 0)
  const got = scoredQuestions.value.reduce((n, q) => n + (Number(points[q.id]) || 0), 0)
  return { got, max, percent: max > 0 ? Math.round((got / max) * 100) : 0 }
})

async function submit(status: 'graded' | 'revision_requested') {
  error.value = ''
  if (status === 'revision_requested' && !feedback.value.trim()) {
    error.value = 'Tulis catatan supaya peserta tahu apa yang perlu diperbaiki.'
    return
  }
  if (status === 'graded') {
    const incomplete = isQuiz.value
      ? scoredQuestions.value.some((q) => points[q.id] === '')
      : score.value === ''
    if (incomplete) {
      error.value = isQuiz.value ? 'Isi poin untuk setiap soal.' : 'Isi nilai 0 sampai 100.'
      return
    }
  }
  try {
    await review.mutateAsync({
      batchId: props.batchId,
      taskId: props.task.id,
      submissionId: props.submission.id,
      payload: {
        status,
        mentor_feedback: feedback.value.trim(),
        updated_at: props.submission.updated_at,
        ...(status === 'graded' &&
          (isQuiz.value
            ? { question_scores: points as Record<string, number> }
            : { score: Number(score.value) })),
      },
    })
    toast.success(status === 'graded' ? 'Nilai tersimpan.' : 'Permintaan revisi terkirim.')
  } catch (err) {
    const message = apiErrorMessage(err, 'Gagal menyimpan penilaian. Coba lagi.')
    error.value = message
    // Data dimuat ulang setelah konflik dan panel ini dibuat ulang, jadi pesannya juga lewat toast.
    toast.error(message)
  }
}
</script>

<template>
  <div class="space-y-6">
    <QuestionnaireFill
      v-if="isQuiz"
      :model-value="submission.answer_map"
      :questions="task.questions"
      :sections="task.config.sections"
      readonly
    />
    <template v-else>
      <ul v-if="links.length > 0" class="space-y-2">
        <li v-for="l in links" :key="l.label" class="text-sm">
          <span class="font-semibold text-gray-950 dark:text-white">{{ l.label }}: </span>
          <a
            :href="l.url"
            target="_blank"
            rel="noopener noreferrer"
            class="break-all text-[#0369A1] underline underline-offset-4 dark:text-sky-300"
          >
            {{ l.url }}<ExternalLink class="ml-1 inline size-3.5" aria-hidden="true" />
          </a>
        </li>
      </ul>
      <div v-if="submission.notes">
        <h4 :class="labelClass">Catatan peserta</h4>
        <p class="mt-1 text-sm whitespace-pre-line text-gray-700 dark:text-gray-200">
          {{ submission.notes }}
        </p>
      </div>
      <div v-if="criteria.length > 0">
        <h4 :class="labelClass">Pemeriksaan mandiri peserta</h4>
        <ul class="mt-2 space-y-1.5">
          <li v-for="(c, i) in criteria" :key="i" class="flex gap-2 text-sm">
            <Check
              v-if="submission.qa_checks[i]"
              class="mt-0.5 size-4 shrink-0 text-emerald-700 dark:text-emerald-400"
              aria-label="Dicentang"
            />
            <Minus
              v-else
              class="mt-0.5 size-4 shrink-0 text-gray-500"
              aria-label="Tidak dicentang"
            />
            <span class="text-gray-800 dark:text-gray-100">{{ c }}</span>
          </li>
        </ul>
      </div>
    </template>

    <form
      v-if="canManage"
      class="space-y-4 border-t border-gray-200 pt-5 dark:border-gray-800"
      data-testid="review-form"
      @submit.prevent="canScore && submit('graded')"
    >
      <h4 class="font-bold text-gray-950 dark:text-white">
        {{ canScore ? 'Penilaian' : 'Tanggapan' }}
      </h4>

      <ol v-if="isQuiz && canScore" class="space-y-3">
        <li v-for="q in scoredQuestions" :key="q.id" class="flex items-start gap-4">
          <div class="min-w-0 flex-1 text-sm">
            <p class="font-medium text-gray-900 dark:text-gray-100">{{ q.question }}</p>
            <p v-if="q.rubric" class="mt-0.5 whitespace-pre-line" :class="mutedClass">
              {{ q.rubric }}
            </p>
            <p v-else-if="q.correct?.length" class="mt-0.5" :class="mutedClass">
              Kunci: {{ q.correct.join(', ') }}
            </p>
          </div>
          <div class="flex shrink-0 items-center gap-2 text-sm tabular-nums">
            <input
              v-model.number="points[q.id]"
              type="number"
              min="0"
              :max="q.points"
              :aria-label="`Poin untuk: ${q.question}`"
              :class="[fieldClass, 'h-10 !w-20']"
            />
            <span class="w-10">/ {{ q.points }}</span>
          </div>
        </li>
        <li class="text-right text-sm text-gray-800 tabular-nums dark:text-gray-100">
          {{ total.got }} dari {{ total.max }} poin, nilai akhir
          <strong class="text-lg">{{ total.percent }}</strong>
        </li>
      </ol>
      <div v-else-if="canScore" class="space-y-1.5">
        <label for="review-score" :class="labelClass">Nilai (0 sampai 100)</label>
        <input
          id="review-score"
          v-model.number="score"
          type="number"
          min="0"
          max="100"
          :class="[fieldClass, 'h-11 !w-32 text-lg font-bold tabular-nums']"
        />
      </div>

      <div class="space-y-1.5">
        <label for="review-feedback" :class="labelClass">Catatan untuk peserta</label>
        <textarea
          id="review-feedback"
          v-model="feedback"
          rows="4"
          maxlength="4000"
          :class="[fieldClass, 'py-2.5']"
        />
      </div>
      <p v-if="error" role="alert" class="text-sm font-medium text-rose-700 dark:text-rose-300">
        {{ error }}
      </p>
      <div class="flex flex-wrap gap-2">
        <BaseButton
          v-if="canScore"
          type="submit"
          :disabled="review.isPending.value"
          data-testid="save-grade"
        >
          {{ submission.status === 'graded' ? 'Perbarui nilai' : 'Simpan nilai' }}
        </BaseButton>
        <BaseButton
          variant="outline"
          :disabled="review.isPending.value"
          data-testid="request-revision"
          @click="submit('revision_requested')"
        >
          Minta revisi
        </BaseButton>
      </div>
    </form>
  </div>
</template>
