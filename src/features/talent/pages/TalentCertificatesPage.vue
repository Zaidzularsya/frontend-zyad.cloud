<script setup lang="ts">
import { computed } from 'vue'
import { Award } from 'lucide-vue-next'

import { useMyBatchContentQuery, useMyTalentDocumentsQuery } from '../api/talent.queries'
import TalentFeaturePage from '../components/TalentFeaturePage.vue'
import { useTalentBatchContext } from '../composables/useTalentBatchContext'
import { summarizeTasks } from '../utils/batch-progress'

const { selectedEntry, contentBatchId } = useTalentBatchContext()
const contentQuery = useMyBatchContentQuery(() => contentBatchId.value)
const docsQuery = useMyTalentDocumentsQuery()

const summary = computed(() =>
  summarizeTasks(contentQuery.data.value?.tasks ?? [], contentQuery.data.value?.submissions ?? []),
)
const uploaded = computed(() => {
  const types = new Set((docsQuery.data.value ?? []).map((d) => d.doc_type))
  return ['ktp', 'cv'].filter((t) => types.has(t as 'ktp' | 'cv')).map((t) => t.toUpperCase())
})
</script>

<template>
  <TalentFeaturePage
    data-testid="talent-certificates-page"
    title="Sertifikat Kelulusan"
    subtitle="Sertifikat penyelesaian bootcamp atas nama Anda."
    :icon="Award"
    empty-title="Belum ada sertifikat"
    empty-text="Penerbitan sertifikat lewat portal belum tersedia. Hasil tugas dan dokumen Anda tetap tersimpan."
    action-label="Buka Tugas & Proyek"
    :action-to="{ name: 'talent-tasks' }"
  >
    <section v-if="contentQuery.data.value && docsQuery.data.value" class="px-1">
      <h2 class="text-sm font-bold text-slate-950 dark:text-white">
        Yang sudah tercatat di {{ selectedEntry?.shortLabel }}
      </h2>
      <dl class="mt-3 max-w-xl divide-y divide-slate-200 text-sm dark:divide-slate-800">
        <div class="flex justify-between gap-4 py-2.5">
          <dt class="text-slate-600 dark:text-slate-300">Tugas dikumpulkan</dt>
          <dd class="font-semibold text-slate-950 tabular-nums dark:text-white">
            {{ summary.submitted }} dari {{ summary.total }}
          </dd>
        </div>
        <div class="flex justify-between gap-4 py-2.5">
          <dt class="text-slate-600 dark:text-slate-300">Rata-rata nilai</dt>
          <dd class="font-semibold text-slate-950 tabular-nums dark:text-white">
            {{ summary.averageScore ?? 'Belum ada nilai' }}
          </dd>
        </div>
        <div class="flex justify-between gap-4 py-2.5">
          <dt class="text-slate-600 dark:text-slate-300">Dokumen wajib</dt>
          <dd class="font-semibold text-slate-950 dark:text-white">
            {{ uploaded.length ? `${uploaded.join(' dan ')} terunggah` : 'Belum diunggah' }}
          </dd>
        </div>
      </dl>
    </section>
  </TalentFeaturePage>
</template>
