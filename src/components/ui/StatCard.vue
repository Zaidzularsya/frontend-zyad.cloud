<script setup lang="ts">
import { computed, type Component } from 'vue'
import { toneClasses, type Tone } from './tone'

const props = withDefaults(
  defineProps<{ label: string; value: string; hint?: string; icon?: Component; tone?: Tone }>(),
  { tone: 'neutral', hint: undefined, icon: undefined },
)
const classes = computed(() => toneClasses(props.tone))
</script>

<template>
  <div class="rounded-2xl border bg-white p-5 shadow-sm dark:bg-gray-900">
    <div class="flex items-center justify-between gap-3">
      <p class="text-sm text-gray-500 dark:text-gray-400">{{ label }}</p>
      <span
        v-if="icon"
        class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
        :class="classes.badge"
      >
        <component :is="icon" class="h-4 w-4" aria-hidden="true" />
      </span>
    </div>
    <p class="mt-2 text-2xl font-semibold text-gray-900 dark:text-white">{{ value }}</p>
    <p v-if="hint" class="mt-1 text-xs" :class="classes.text">{{ hint }}</p>
  </div>
</template>
