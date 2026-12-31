<script setup lang="ts">
// Formulir kuesioner untuk peserta. Dipakai juga oleh pratinjau admin, jadi keduanya selalu sama.
import { computed, nextTick, ref, useId, watch } from 'vue'

import type {
  AnswerMap,
  QuestionnaireLayout,
  QuestionnaireQuestion,
  QuestionnaireSection,
} from '../types'
import {
  answerError,
  answerChoices,
  groupBySection,
  isAnswered,
  scaleValues,
  visibleQuestions,
} from '../utils/questionnaire'

const props = withDefaults(
  defineProps<{
    questions: QuestionnaireQuestion[]
    sections?: QuestionnaireSection[]
    layout?: QuestionnaireLayout
    readonly?: boolean
  }>(),
  { sections: () => [], layout: 'scroll', readonly: false },
)
const answers = defineModel<AnswerMap>({ required: true })

const uid = useId()
const root = ref<HTMLElement | null>(null)
const stepIndex = ref(0)
const showErrors = ref(false)

const visible = computed(() => visibleQuestions(props.questions, answers.value))
const numbers = computed(() => new Map(visible.value.map((q, i) => [q.id, i + 1])))
const groups = computed(() =>
  groupBySection(visible.value, props.sections).filter((g) => g.questions.length > 0),
)
const isStepped = computed(
  () => props.layout === 'step' && !props.readonly && groups.value.length > 1,
)
const currentStep = computed(() => Math.min(stepIndex.value, groups.value.length - 1))
const shownGroups = computed(() =>
  isStepped.value ? groups.value.slice(currentStep.value, currentStep.value + 1) : groups.value,
)
const isLastStep = computed(() => !isStepped.value || currentStep.value === groups.value.length - 1)
const answeredCount = computed(
  () => visible.value.filter((q) => isAnswered(q, answers.value)).length,
)
const progress = computed(() =>
  visible.value.length > 0 ? Math.round((answeredCount.value / visible.value.length) * 100) : 0,
)

watch(
  () => props.layout,
  () => (stepIndex.value = 0),
)

function setAnswer(q: QuestionnaireQuestion, values: string[]) {
  answers.value = { ...answers.value, [q.id]: values }
}

function toggle(q: QuestionnaireQuestion, option: string) {
  const current = answers.value[q.id] ?? []
  if (q.type !== 'multi_choice') return setAnswer(q, [option])
  setAnswer(
    q,
    current.includes(option) ? current.filter((v) => v !== option) : [...current, option],
  )
}

function errorOf(q: QuestionnaireQuestion): string {
  return showErrors.value ? answerError(q, answers.value) : ''
}

function inputId(q: QuestionnaireQuestion) {
  return `${uid}-${q.id}`
}

async function focusFirstError(questions: QuestionnaireQuestion[]): Promise<boolean> {
  const bad = questions.find((q) => answerError(q, answers.value))
  if (!bad) return true
  showErrors.value = true
  const step = groups.value.findIndex((g) => g.questions.some((q) => q.id === bad.id))
  if (isStepped.value) stepIndex.value = step
  await nextTick()
  const el = root.value?.querySelector<HTMLElement>(`[data-question="${bad.id}"]`)
  el?.scrollIntoView({ block: 'center' })
  el?.querySelector<HTMLElement>('input, textarea')?.focus({ preventScroll: true })
  return false
}

async function goNext() {
  if (!(await focusFirstError(groups.value[currentStep.value]?.questions ?? []))) return
  showErrors.value = false
  stepIndex.value = currentStep.value + 1
  await nextTick()
  root.value?.scrollIntoView({ block: 'start' })
}

/** Periksa seluruh jawaban sebelum dikirim; memindahkan fokus ke kesalahan pertama. */
function validate(): Promise<boolean> {
  return focusFirstError(visible.value)
}

function reset() {
  stepIndex.value = 0
  showErrors.value = false
}

defineExpose({ validate, reset })

const fieldClass =
  'w-full rounded-xl border border-gray-300 bg-white px-3.5 text-sm text-gray-900 focus:border-[#0369A1] focus:ring-2 focus:ring-sky-500/20 focus:outline-none dark:border-gray-700 dark:bg-gray-950 dark:text-white'
</script>

<template>
  <div ref="root" class="scroll-mt-24 space-y-6" data-testid="questionnaire-fill">
    <div v-if="!readonly && visible.length > 0" class="space-y-1.5">
      <div class="flex justify-between gap-3 text-xs text-gray-600 dark:text-gray-300">
        <span v-if="isStepped">Bagian {{ currentStep + 1 }} dari {{ groups.length }}</span>
        <span class="ml-auto tabular-nums">
          {{ answeredCount }} dari {{ visible.length }} terjawab
        </span>
      </div>
      <div
        class="h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-800"
        role="progressbar"
        aria-label="Kemajuan pengisian"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="progress"
      >
        <div
          class="h-full rounded-full bg-[#0369A1] transition-[width] duration-200 motion-reduce:transition-none dark:bg-sky-500"
          :style="{ width: `${progress}%` }"
        />
      </div>
    </div>

    <section v-for="group in shownGroups" :key="group.section.id" class="space-y-6">
      <header v-if="group.section.title">
        <h3 class="text-lg font-bold text-gray-950 dark:text-white">{{ group.section.title }}</h3>
        <p
          v-if="group.section.description"
          class="mt-1 text-sm leading-relaxed whitespace-pre-line text-gray-600 dark:text-gray-300"
        >
          {{ group.section.description }}
        </p>
      </header>

      <fieldset
        v-for="q in group.questions"
        :key="q.id"
        :data-question="q.id"
        :aria-describedby="errorOf(q) ? `${inputId(q)}-error` : undefined"
        class="min-w-0"
      >
        <legend class="text-sm font-semibold text-gray-950 dark:text-white">
          {{ numbers.get(q.id) }}. {{ q.question || 'Pertanyaan belum diisi' }}
          <span v-if="q.required" class="text-rose-700 dark:text-rose-300">
            *<span class="sr-only"> wajib</span>
          </span>
        </legend>
        <p v-if="q.help" class="mt-1 text-sm whitespace-pre-line text-gray-600 dark:text-gray-300">
          {{ q.help }}
        </p>

        <div class="mt-3">
          <template v-if="readonly">
            <pre
              v-if="q.type === 'code' && isAnswered(q, answers)"
              class="overflow-x-auto rounded-xl bg-slate-900 p-4 font-mono text-xs text-slate-100"
              >{{ answers[q.id]?.[0] }}</pre
            >
            <a
              v-else-if="q.type === 'link' && isAnswered(q, answers) && !answerError(q, answers)"
              :href="answers[q.id]?.[0]"
              target="_blank"
              rel="noopener noreferrer"
              class="text-sm font-semibold break-all text-[#0369A1] underline underline-offset-4 dark:text-sky-300"
            >
              {{ answers[q.id]?.[0] }}
            </a>
            <p v-else class="text-sm whitespace-pre-line text-gray-800 dark:text-gray-200">
              {{
                isAnswered(q, answers)
                  ? `${answers[q.id]?.join(', ')}${q.type === 'scale' ? ` dari ${q.scale_max || 5}` : ''}`
                  : 'Tidak dijawab'
              }}
            </p>
          </template>

          <div v-else-if="q.type === 'scale'">
            <div class="flex flex-wrap gap-2">
              <label
                v-for="value in scaleValues(q)"
                :key="value"
                class="grid size-11 cursor-pointer place-items-center rounded-xl border text-sm font-semibold tabular-nums has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#0369A1]"
                :class="
                  answers[q.id]?.includes(value)
                    ? 'border-[#0369A1] bg-[#0369A1] text-white'
                    : 'border-gray-300 bg-white text-gray-800 hover:border-[#0369A1] dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100'
                "
              >
                <input
                  type="radio"
                  class="sr-only"
                  :name="inputId(q)"
                  :checked="answers[q.id]?.includes(value)"
                  @change="toggle(q, value)"
                />
                {{ value }}
              </label>
            </div>
            <p
              v-if="q.scale_min_label || q.scale_max_label"
              class="mt-2 text-xs text-gray-600 dark:text-gray-300"
            >
              <span v-if="q.scale_min_label">1 = {{ q.scale_min_label }}</span>
              <span v-if="q.scale_min_label && q.scale_max_label">, </span>
              <span v-if="q.scale_max_label">{{ q.scale_max || 5 }} = {{ q.scale_max_label }}</span>
            </p>
          </div>

          <div
            v-else-if="q.type === 'single_choice' || q.type === 'multi_choice'"
            class="space-y-2"
          >
            <label
              v-for="(option, i) in answerChoices(q)"
              :key="i"
              class="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm"
              :class="
                answers[q.id]?.includes(option)
                  ? 'border-[#0369A1] bg-sky-50 font-semibold text-gray-950 dark:border-sky-500 dark:bg-sky-950/50 dark:text-white'
                  : 'border-gray-300 bg-white text-gray-800 hover:border-[#0369A1] dark:border-gray-700 dark:bg-gray-950 dark:text-gray-200'
              "
            >
              <input
                :type="q.type === 'multi_choice' ? 'checkbox' : 'radio'"
                :name="inputId(q)"
                :checked="answers[q.id]?.includes(option)"
                class="size-4 shrink-0 accent-[#0369A1]"
                @change="toggle(q, option)"
              />
              <span class="min-w-0 break-words">{{ option || `Opsi ${i + 1}` }}</span>
            </label>
          </div>

          <textarea
            v-else-if="q.type === 'textarea' || q.type === 'code'"
            :aria-label="q.question"
            :rows="q.type === 'code' ? 8 : 5"
            :spellcheck="q.type !== 'code'"
            :value="answers[q.id]?.[0] ?? ''"
            maxlength="10000"
            :class="[fieldClass, 'py-2.5', q.type === 'code' ? 'font-mono text-xs' : '']"
            @input="setAnswer(q, [($event.target as HTMLTextAreaElement).value])"
          />
          <input
            v-else
            :type="q.type === 'link' ? 'url' : 'text'"
            :aria-label="q.question"
            :placeholder="q.type === 'link' ? 'https://' : undefined"
            :value="answers[q.id]?.[0] ?? ''"
            maxlength="2000"
            :class="[fieldClass, 'h-11']"
            @input="setAnswer(q, [($event.target as HTMLInputElement).value])"
          />
        </div>
        <p
          v-if="errorOf(q)"
          :id="`${inputId(q)}-error`"
          class="mt-2 text-sm font-medium text-rose-700 dark:text-rose-300"
        >
          {{ errorOf(q) }}
        </p>
      </fieldset>
    </section>

    <div v-if="!readonly" class="flex flex-wrap items-center gap-2.5">
      <button
        v-if="isStepped && currentStep > 0"
        type="button"
        class="min-h-11 rounded-xl border border-gray-300 px-4 text-sm font-semibold text-gray-800 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-100 dark:hover:bg-gray-800"
        @click="stepIndex = currentStep - 1"
      >
        Bagian sebelumnya
      </button>
      <button
        v-if="!isLastStep"
        type="button"
        class="min-h-11 rounded-xl bg-[#0369A1] px-5 text-sm font-semibold text-white hover:bg-[#075985]"
        @click="goNext"
      >
        Lanjut
      </button>
      <slot name="actions" :is-last-step="isLastStep" />
    </div>
  </div>
</template>
