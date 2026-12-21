<script setup lang="ts">
import type { PackageIssue } from '@/features/catalog/utils/package-form'

defineProps<{ issues: PackageIssue[]; undoable: boolean }>()
defineEmits<{
  (e: 'open', field: string): void
  (e: 'fix', issue: PackageIssue): void
  (e: 'undo'): void
}>()

const textButton =
  'min-h-11 rounded text-left text-sm font-semibold text-brand-500 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-brand-300'
</script>

<template>
  <div>
    <p v-if="undoable" class="text-sm" role="status">
      Isi paket sudah disamakan.
      <button type="button" :class="textButton" @click="$emit('undo')">Urungkan</button>
    </p>
    <template v-if="issues.length">
      <p class="font-semibold" role="status">{{ issues.length }} hal perlu dicek</p>
      <ul class="mt-2 space-y-1">
        <li v-for="issue in issues" :key="issue.title">
          <button
            type="button"
            class="block min-h-11 w-full rounded-lg px-3 py-2.5 text-left text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
            :class="
              issue.blocking
                ? 'bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200'
                : 'bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200'
            "
            @click="$emit('open', issue.field)"
          >
            <b class="block font-semibold">{{ issue.title }}</b>
            {{ issue.message }}
          </button>
          <button v-if="issue.fix" type="button" :class="textButton" @click="$emit('fix', issue)">
            {{ issue.fix.label }}
          </button>
        </li>
      </ul>
    </template>
    <p v-else class="text-sm text-gray-600 dark:text-gray-400">Tidak ada yang perlu dicek.</p>
  </div>
</template>
