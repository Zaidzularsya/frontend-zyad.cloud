<script setup lang="ts">
import { computed } from 'vue'

import BaseCard from '@/components/ui/BaseCard.vue'
import UsageMeter from '@/components/ui/UsageMeter.vue'

import type { EntitlementSummaryItem } from '../types'
import { groupUsage } from '../utils/usage-groups'

const props = defineProps<{ items: EntitlementSummaryItem[] }>()

const groups = computed(() => groupUsage(props.items))
</script>

<template>
  <section id="pemakaian" class="scroll-mt-24" aria-labelledby="pemakaian-title">
    <h2 id="pemakaian-title" class="mb-3 text-base font-semibold">Pemakaian</h2>
    <p v-if="!groups.length" class="text-sm text-gray-500" data-testid="usage-empty">
      Belum ada kuota yang berlaku untuk paket Anda.
    </p>
    <div v-else class="grid gap-4 md:grid-cols-2">
      <BaseCard v-for="group in groups" :key="group.title">
        <h3 class="mb-3 flex items-center gap-2 font-semibold text-gray-900 dark:text-gray-100">
          <component :is="group.icon" class="size-4 text-gray-500" aria-hidden="true" />
          {{ group.title }}
        </h3>
        <ul class="space-y-3">
          <li v-for="row in group.rows" :key="row.key" :data-testid="`usage-row-${row.key}`">
            <UsageMeter
              :label="row.label"
              :format="row.format"
              :percent="row.percent"
              :at-limit="row.atLimit"
              :unlimited="row.unlimited"
            />
          </li>
        </ul>
      </BaseCard>
    </div>
  </section>
</template>
