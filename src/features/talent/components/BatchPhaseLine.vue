<script setup lang="ts">
import { computed } from 'vue'
import { CalendarClock } from 'lucide-vue-next'

import type { BatchSchedule } from '../types'
import { resolveBatchPhase } from '../utils/batch-phase'
import { formatDateShortWib } from '../utils/format'

const props = defineProps<{ schedules: BatchSchedule[] }>()
const phase = computed(() => resolveBatchPhase(props.schedules))
</script>

<template>
  <p
    class="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300"
    data-testid="batch-phase"
  >
    <CalendarClock
      class="mt-0.5 size-4 shrink-0 text-[#0369A1] dark:text-sky-300"
      aria-hidden="true"
    />
    <span v-if="phase.state === 'empty'">
      Fase batch belum bisa dibaca karena jadwalnya belum ditayangkan.
    </span>
    <span v-else-if="phase.state === 'finished'">Semua jadwal batch ini sudah selesai.</span>
    <span v-else>
      <template v-if="phase.current">
        Sekarang:
        <strong class="text-gray-900 dark:text-white">{{ phase.current.title }}</strong>
        sampai {{ formatDateShortWib(phase.current.ends_at) }}.
      </template>
      <template v-if="phase.next">
        Berikutnya:
        <strong class="text-gray-900 dark:text-white">{{ phase.next.title }}</strong>
        mulai {{ formatDateShortWib(phase.next.starts_at) }}.
      </template>
    </span>
  </p>
</template>
