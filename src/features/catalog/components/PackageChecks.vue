<script setup lang="ts">
import { AlertTriangle, CheckCircle2, OctagonAlert } from 'lucide-vue-next'

import type { PackageIssue } from '@/features/catalog/utils/package-form'

defineProps<{ issues: PackageIssue[]; undoable: boolean }>()
defineEmits<{
  (e: 'open', field: string): void
  (e: 'fix', issue: PackageIssue): void
  (e: 'undo'): void
}>()

const textButton =
  'inline-flex min-h-11 items-center rounded-lg px-1 text-left text-sm font-semibold text-brand-500 underline underline-offset-4 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-brand-300 dark:hover:text-brand-200'
</script>

<template>
  <div aria-live="polite" class="space-y-3">
    <p
      v-if="undoable"
      class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-200 bg-brand-50/70 px-3.5 py-2 text-sm text-brand-900 dark:border-brand-800 dark:bg-brand-950/60 dark:text-brand-200"
      role="status"
    >
      <span>Isi paket sudah disamakan.</span>
      <button type="button" :class="textButton" @click="$emit('undo')">Urungkan</button>
    </p>

    <div
      v-if="issues.length"
      class="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs dark:border-gray-800 dark:bg-gray-900"
    >
      <p class="text-sm font-semibold text-gray-900 dark:text-gray-100">
        {{ issues.length }} hal perlu dicek
      </p>
      <ul class="mt-2.5 space-y-2">
        <li v-for="issue in issues" :key="`${issue.field}-${issue.title}`">
          <button
            type="button"
            class="flex min-h-11 w-full items-start gap-2.5 rounded-xl border-l-4 px-3 py-2.5 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
            :class="
              issue.blocking
                ? 'border-red-600 bg-red-50 text-red-900 hover:bg-red-100/80 dark:border-red-400 dark:bg-red-950/80 dark:text-red-200 dark:hover:bg-red-950'
                : 'border-amber-500 bg-amber-50 text-amber-950 hover:bg-amber-100/80 dark:border-amber-400 dark:bg-amber-950/70 dark:text-amber-100 dark:hover:bg-amber-950'
            "
            @click="$emit('open', issue.field)"
          >
            <OctagonAlert
              v-if="issue.blocking"
              class="mt-0.5 size-4 shrink-0 text-red-600 dark:text-red-300"
              aria-hidden="true"
            />
            <AlertTriangle
              v-else
              class="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-300"
              aria-hidden="true"
            />
            <span>
              <b class="block font-semibold">{{ issue.title }}</b>
              <span class="block opacity-90">{{ issue.message }}</span>
            </span>
          </button>
          <button
            v-if="issue.fix"
            type="button"
            class="mt-0.5 ml-1"
            :class="textButton"
            @click="$emit('fix', issue)"
          >
            {{ issue.fix.label }}
          </button>
        </li>
      </ul>
    </div>

    <div
      v-else
      class="flex items-center gap-2.5 rounded-2xl border border-teal-200/80 bg-teal-50/70 px-4 py-3 text-sm font-medium text-teal-900 dark:border-teal-900 dark:bg-teal-950/50 dark:text-teal-200"
    >
      <CheckCircle2 class="size-4 shrink-0 text-teal-600 dark:text-teal-400" aria-hidden="true" />
      <span>Tidak ada yang perlu dicek.</span>
    </div>
  </div>
</template>
