<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { Lock } from 'lucide-vue-next'

import type { MyTalentApplication } from '../types'
import { lockedReason } from '../utils/participant-stages'

const props = defineProps<{ title: string; application: MyTalentApplication }>()
const reason = computed(() => lockedReason(props.application.status))
</script>

<template>
  <section
    data-testid="access-locked"
    class="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-950"
  >
    <Lock class="mx-auto size-7 text-slate-500" aria-hidden="true" />
    <h2 class="mt-3 text-base font-bold text-slate-950 dark:text-white">{{ title }}</h2>
    <p class="mx-auto mt-1 max-w-md text-sm text-slate-600 dark:text-slate-300">
      Status Anda: <strong>{{ application.status_label }}</strong
      >. {{ reason }}
    </p>
    <RouterLink
      :to="{ name: 'talent-status' }"
      class="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[#0A5378] px-5 text-sm font-semibold text-white transition hover:bg-[#084260]"
    >
      Lihat status dan tahapan
    </RouterLink>
  </section>
</template>
