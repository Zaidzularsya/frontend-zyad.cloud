<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { ArrowDown, ArrowUp, Copy, GripVertical, Plus, Trash2, X } from 'lucide-vue-next'

import type { QuestionnaireQuestion } from '../../types'
import { isChoice, questionTypeLabel, scaleValues } from '../../utils/questionnaire'
import QuestionTypeIcon from './QuestionTypeIcon.vue'
import { fieldClass, iconButtonClass } from './ui'

const props = defineProps<{
  question: QuestionnaireQuestion
  number: number
  active: boolean
  scored: boolean
  issue: string
  /** Jumlah opsi yang sudah dipakai jawaban peserta; tidak bisa diganti atau dihapus. */
  lockedOptions: number
  locked: boolean
  conditionText: string
  canMoveUp: boolean
  canMoveDown: boolean
}>()
const emit = defineEmits<{
  select: []
  move: [step: -1 | 1]
  duplicate: []
  remove: []
  renameOption: [index: number, value: string]
  removeOption: [index: number]
  addOption: []
  toggleCorrect: [option: string]
  'update:text': [value: string]
  'update:help': [value: string]
}>()

const optionList = ref<HTMLElement | null>(null)
const choice = computed(() => isChoice(props.question))

async function addOption() {
  emit('addOption')
  await nextTick()
  const inputs = optionList.value?.querySelectorAll<HTMLInputElement>('input[type="text"]')
  inputs?.[inputs.length - 1]?.focus()
}
const valueOf = (e: Event) => (e.target as HTMLInputElement).value
</script>

<template>
  <article
    :data-question-card="question.id"
    class="scroll-mt-44 rounded-xl border bg-white dark:bg-gray-900"
    :class="
      active
        ? 'border-[#0369A1] ring-1 ring-[#0369A1] dark:border-sky-400 dark:ring-sky-400'
        : issue
          ? 'border-amber-500 dark:border-amber-600'
          : 'border-gray-200 hover:border-gray-400 dark:border-gray-800 dark:hover:border-gray-600'
    "
  >
    <div class="flex items-center gap-1 px-2 pt-2">
      <span
        class="drag-handle grid size-8 shrink-0 cursor-grab place-items-center rounded-md text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800"
        title="Seret untuk memindahkan"
        aria-hidden="true"
      >
        <GripVertical class="size-4" />
      </span>
      <button
        type="button"
        class="flex min-h-8 min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 rounded-md text-left text-xs text-gray-600 focus-visible:outline-2 focus-visible:outline-[#0369A1] dark:text-gray-300"
        :aria-pressed="active"
        :aria-label="`Sunting pertanyaan ${number}`"
        @click="$emit('select')"
      >
        <span class="flex items-center gap-1.5 font-semibold text-gray-800 dark:text-gray-100">
          <QuestionTypeIcon :type="question.type" />
          {{ number }}. {{ questionTypeLabel(question.type) }}
        </span>
        <span v-if="question.required">Wajib</span>
        <span v-if="scored && question.points" class="tabular-nums"
          >{{ question.points }} poin</span
        >
        <span v-if="conditionText" class="truncate">{{ conditionText }}</span>
      </button>
      <template v-if="active">
        <button
          type="button"
          :class="iconButtonClass"
          :disabled="!canMoveUp"
          aria-label="Naikkan pertanyaan"
          @click="$emit('move', -1)"
        >
          <ArrowUp class="size-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          :class="iconButtonClass"
          :disabled="!canMoveDown"
          aria-label="Turunkan pertanyaan"
          @click="$emit('move', 1)"
        >
          <ArrowDown class="size-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          :class="iconButtonClass"
          aria-label="Duplikat pertanyaan"
          @click="$emit('duplicate')"
        >
          <Copy class="size-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          :class="iconButtonClass"
          :disabled="locked"
          :title="locked ? 'Sudah dijawab peserta' : undefined"
          aria-label="Hapus pertanyaan"
          @click="$emit('remove')"
        >
          <Trash2 class="size-4" aria-hidden="true" />
        </button>
      </template>
    </div>

    <div v-if="active" class="space-y-3 px-4 pt-2 pb-4">
      <textarea
        :value="question.question"
        rows="2"
        maxlength="2000"
        aria-label="Teks pertanyaan"
        placeholder="Tulis pertanyaan"
        :class="[fieldClass, 'py-2 text-base font-semibold']"
        @input="$emit('update:text', valueOf($event))"
      />
      <input
        :value="question.help"
        maxlength="2000"
        aria-label="Penjelasan untuk peserta"
        placeholder="Penjelasan tambahan (opsional)"
        :class="[fieldClass, 'h-10']"
        @input="$emit('update:help', valueOf($event))"
      />

      <div v-if="choice" class="space-y-2">
        <p v-if="scored" class="text-xs text-gray-600 dark:text-gray-300">
          Tandai jawaban yang benar untuk menjadikannya kunci.
        </p>
        <ol ref="optionList" class="space-y-2">
          <li v-for="(option, i) in question.options" :key="i" class="flex items-center gap-2">
            <input
              v-if="scored"
              :type="question.type === 'multi_choice' ? 'checkbox' : 'radio'"
              :name="`key-${question.id}`"
              :checked="Boolean(option) && question.correct?.includes(option)"
              :disabled="!option.trim()"
              :aria-label="`Jadikan opsi ${i + 1} kunci jawaban`"
              class="size-4 shrink-0 accent-teal-700"
              @change="$emit('toggleCorrect', option)"
            />
            <input
              type="text"
              :value="option"
              maxlength="500"
              :disabled="i < lockedOptions"
              :aria-label="`Opsi ${i + 1}`"
              :placeholder="`Opsi ${i + 1}`"
              :class="[fieldClass, 'h-10']"
              @input="$emit('renameOption', i, valueOf($event))"
              @keydown.enter.prevent="addOption"
            />
            <button
              type="button"
              :class="iconButtonClass"
              :disabled="i < lockedOptions || (question.options?.length ?? 0) <= 2"
              :aria-label="`Hapus opsi ${i + 1}`"
              @click="$emit('removeOption', i)"
            >
              <X class="size-4" aria-hidden="true" />
            </button>
          </li>
        </ol>
        <button
          v-if="(question.options?.length ?? 0) < 30"
          type="button"
          class="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-[#0369A1] hover:bg-sky-50 dark:text-sky-300 dark:hover:bg-sky-950/50"
          @click="addOption"
        >
          <Plus class="size-4" aria-hidden="true" />
          Tambah opsi
        </button>
      </div>
      <p v-if="issue" class="text-sm font-medium text-amber-800 dark:text-amber-300">{{ issue }}</p>
    </div>

    <!-- Ringkas: tetap terbaca seperti soal, bukan sebagai baris data. -->
    <div v-else class="cursor-pointer px-4 pt-1 pb-4" @click="$emit('select')">
      <p
        class="font-semibold"
        :class="
          question.question
            ? 'text-gray-950 dark:text-white'
            : 'text-gray-600 italic dark:text-gray-300'
        "
      >
        {{ question.question || 'Pertanyaan belum diisi' }}
      </p>
      <ul v-if="choice" class="mt-2 flex flex-wrap gap-1.5 text-sm">
        <li
          v-for="(option, i) in question.options"
          :key="i"
          class="max-w-full truncate rounded-md border px-2 py-0.5"
          :class="
            scored && option && question.correct?.includes(option)
              ? 'border-teal-700 bg-teal-50 text-teal-900 dark:border-teal-500 dark:bg-teal-950 dark:text-teal-100'
              : 'border-gray-300 text-gray-700 dark:border-gray-700 dark:text-gray-200'
          "
        >
          {{ option || `Opsi ${i + 1}` }}
          <span v-if="scored && option && question.correct?.includes(option)"> (kunci)</span>
        </li>
      </ul>
      <p
        v-else-if="question.type === 'scale'"
        class="mt-1 text-sm text-gray-600 dark:text-gray-300"
      >
        1 sampai {{ scaleValues(question).length }}
      </p>
      <p v-if="issue" class="mt-2 text-sm font-medium text-amber-800 dark:text-amber-300">
        {{ issue }}
      </p>
    </div>
  </article>
</template>
