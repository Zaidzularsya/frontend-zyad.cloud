<script setup lang="ts">
import { computed } from 'vue'

import { useMyBatchContentQuery } from '../api/talent.queries'
import { summarizeTasks } from '../utils/batch-progress'

const props = defineProps<{ batchId: string }>()

const query = useMyBatchContentQuery(() => props.batchId)
const tasks = computed(() => query.data.value?.tasks ?? [])
const submissions = computed(() => query.data.value?.submissions ?? [])
const summary = computed(() => summarizeTasks(tasks.value, submissions.value))

const feedback = computed(() => {
  const titles = new Map(tasks.value.map((t) => [t.id, t.title]))
  return submissions.value
    .filter((s) => s.mentor_feedback?.trim() && titles.has(s.task_id))
    .map((s) => ({
      id: s.id,
      title: titles.get(s.task_id)!,
      score: s.status === 'graded' ? s.score : null,
      text: s.mentor_feedback.trim(),
    }))
})
</script>

<template>
  <p v-if="query.isPending.value" class="text-sm text-slate-500 dark:text-slate-400">
    Memuat hasil tugas periode ini...
  </p>
  <div v-else-if="query.isError.value" class="text-sm text-slate-600 dark:text-slate-300">
    Hasil tugas periode ini gagal dimuat.
    <button
      type="button"
      class="font-semibold text-[#0369A1] hover:underline dark:text-sky-300"
      @click="query.refetch()"
    >
      Coba lagi
    </button>
  </div>
  <div v-else class="space-y-4">
    <dl class="flex flex-wrap gap-x-10 gap-y-3 text-sm">
      <div>
        <dt class="text-xs text-slate-500 dark:text-slate-400">Tugas dikumpulkan</dt>
        <dd class="mt-0.5 font-bold text-slate-950 tabular-nums dark:text-white">
          {{ summary.submitted }} dari {{ summary.total }}
        </dd>
      </div>
      <div>
        <dt class="text-xs text-slate-500 dark:text-slate-400">Rata-rata nilai</dt>
        <dd class="mt-0.5 font-bold text-slate-950 tabular-nums dark:text-white">
          {{
            summary.averageScore === null
              ? 'Belum ada nilai'
              : `${summary.averageScore} (${summary.graded} tugas dinilai)`
          }}
        </dd>
      </div>
    </dl>

    <div>
      <h3 class="text-sm font-bold text-slate-950 dark:text-white">Catatan mentor</h3>
      <ul v-if="feedback.length" class="mt-2 space-y-3">
        <li v-for="item in feedback" :key="item.id" class="text-sm">
          <p class="font-semibold text-slate-800 dark:text-slate-100">
            {{ item.title }}
            <span v-if="typeof item.score === 'number'" class="font-normal tabular-nums">
              · nilai {{ item.score }}</span
            >
          </p>
          <p class="mt-0.5 whitespace-pre-line text-slate-600 dark:text-slate-300">
            {{ item.text }}
          </p>
        </li>
      </ul>
      <p v-else class="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Mentor tidak meninggalkan catatan pada tugas periode ini.
      </p>
    </div>
  </div>
</template>
