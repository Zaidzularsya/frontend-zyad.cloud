<script setup lang="ts">
import { computed, useId } from 'vue'

import type { QuestionnaireQuestion, QuestionType, ScoringMode } from '../../types'
import { changeQuestionType } from '../../utils/task-draft'
import {
  answerChoices,
  canDriveCondition,
  isChoice,
  QUESTION_TYPES,
} from '../../utils/questionnaire'
import { fieldClass, labelClass } from './ui'

const props = defineProps<{
  /** Semua pertanyaan menurut urutan tampil; syarat hanya boleh merujuk yang di atas. */
  ordered: QuestionnaireQuestion[]
  scoring: ScoringMode
  locked: boolean
}>()
const question = defineModel<QuestionnaireQuestion>({ required: true })

const id = useId()
const sources = computed(() => {
  const index = props.ordered.findIndex((q) => q.id === question.value.id)
  return props.ordered
    .map((q, i) => ({ q, number: i + 1 }))
    .slice(0, Math.max(index, 0))
    .filter(({ q }) => canDriveCondition(q))
})
const source = computed(
  () => props.ordered.find((q) => q.id === question.value.show_if?.question_id) ?? null,
)

function setType(e: Event) {
  changeQuestionType(question.value, (e.target as HTMLSelectElement).value as QuestionType)
}

function toggleCondition(e: Event) {
  const last = sources.value[sources.value.length - 1]?.q
  if ((e.target as HTMLInputElement).checked && last) {
    question.value.show_if = {
      question_id: last.id,
      operator: 'equals',
      value: answerChoices(last)[0] ?? '',
    }
  } else {
    delete question.value.show_if
  }
}

function setSource(e: Event) {
  const next = props.ordered.find((q) => q.id === (e.target as HTMLSelectElement).value)
  if (!next || !question.value.show_if) return
  question.value.show_if.question_id = next.id
  question.value.show_if.value = answerChoices(next)[0] ?? ''
}
</script>

<template>
  <div class="space-y-5">
    <div class="space-y-1.5">
      <label :for="`${id}-type`" :class="labelClass">Tipe jawaban</label>
      <select
        :id="`${id}-type`"
        :value="question.type"
        :disabled="locked"
        :class="[fieldClass, 'h-10']"
        @change="setType"
      >
        <option v-for="t in QUESTION_TYPES" :key="t.type" :value="t.type">{{ t.label }}</option>
      </select>
      <p v-if="locked" class="text-xs text-gray-600 dark:text-gray-300">
        Terkunci karena sudah dijawab peserta.
      </p>
      <p v-else-if="question.type === 'link'" class="text-xs text-gray-600 dark:text-gray-300">
        Peserta menempelkan tautan. Unggah file langsung belum tersedia.
      </p>
    </div>

    <label class="flex min-h-9 items-center gap-2.5 text-sm font-semibold">
      <input v-model="question.required" type="checkbox" class="size-4 accent-[#0369A1]" />
      Wajib dijawab
    </label>

    <div v-if="question.type === 'scale'" class="space-y-3">
      <div class="space-y-1.5">
        <label :for="`${id}-max`" :class="labelClass">Skala sampai</label>
        <select
          :id="`${id}-max`"
          v-model.number="question.scale_max"
          :disabled="locked"
          :class="[fieldClass, 'h-10']"
        >
          <option v-for="n in 9" :key="n" :value="n + 1">{{ n + 1 }}</option>
        </select>
      </div>
      <div class="space-y-1.5">
        <label :for="`${id}-min-label`" :class="labelClass">Arti angka 1</label>
        <input
          :id="`${id}-min-label`"
          v-model="question.scale_min_label"
          maxlength="80"
          placeholder="Belum pernah"
          :class="[fieldClass, 'h-10']"
        />
      </div>
      <div class="space-y-1.5">
        <label :for="`${id}-max-label`" :class="labelClass">
          Arti angka {{ question.scale_max || 5 }}
        </label>
        <input
          :id="`${id}-max-label`"
          v-model="question.scale_max_label"
          maxlength="80"
          placeholder="Sangat terbiasa"
          :class="[fieldClass, 'h-10']"
        />
      </div>
    </div>

    <div
      v-if="scoring !== 'none'"
      class="space-y-3 border-t border-gray-200 pt-5 dark:border-gray-800"
    >
      <p
        v-if="scoring === 'auto' && !isChoice(question)"
        class="text-sm text-gray-700 dark:text-gray-200"
      >
        Tipe ini tidak dihitung pada penilaian otomatis.
      </p>
      <template v-else>
        <div class="space-y-1.5">
          <label :for="`${id}-points`" :class="labelClass">Poin</label>
          <input
            :id="`${id}-points`"
            v-model.number="question.points"
            type="number"
            min="0"
            max="100"
            :class="[fieldClass, 'h-10 tabular-nums']"
          />
        </div>
        <div v-if="scoring === 'manual'" class="space-y-1.5">
          <label :for="`${id}-rubric`" :class="labelClass">Panduan penilaian</label>
          <textarea
            :id="`${id}-rubric`"
            v-model="question.rubric"
            rows="4"
            maxlength="2000"
            placeholder="Apa isi jawaban bernilai penuh?"
            :class="[fieldClass, 'py-2']"
          />
          <p class="text-xs text-gray-600 dark:text-gray-300">Hanya terlihat oleh penilai.</p>
        </div>
      </template>
    </div>

    <div class="space-y-3 border-t border-gray-200 pt-5 dark:border-gray-800">
      <label class="flex min-h-9 items-center gap-2.5 text-sm font-semibold">
        <input
          type="checkbox"
          class="size-4 accent-[#0369A1]"
          :checked="Boolean(question.show_if)"
          :disabled="sources.length === 0 && !question.show_if"
          data-testid="toggle-condition"
          @change="toggleCondition"
        />
        Tampilkan dengan syarat
      </label>
      <p v-if="sources.length === 0" class="text-xs text-gray-600 dark:text-gray-300">
        Butuh soal pilihan atau skala di atas pertanyaan ini.
      </p>
      <div v-if="question.show_if" class="space-y-2">
        <select
          :value="question.show_if.question_id"
          aria-label="Pertanyaan rujukan"
          :class="[fieldClass, 'h-10']"
          @change="setSource"
        >
          <option v-for="{ q, number } in sources" :key="q.id" :value="q.id">
            {{ number }}. {{ q.question || 'Pertanyaan belum diisi' }}
          </option>
        </select>
        <select
          v-model="question.show_if.operator"
          aria-label="Operator syarat"
          :class="[fieldClass, 'h-10']"
        >
          <option value="equals">dijawab</option>
          <option value="not_equals">tidak dijawab</option>
        </select>
        <select
          v-model="question.show_if.value"
          aria-label="Nilai syarat"
          :class="[fieldClass, 'h-10']"
        >
          <template v-if="source">
            <option v-for="(v, i) in answerChoices(source)" :key="i" :value="v">
              {{ v || `Opsi ${i + 1} (kosong)` }}
            </option>
          </template>
        </select>
      </div>
    </div>
  </div>
</template>
