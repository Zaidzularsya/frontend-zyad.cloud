<script setup lang="ts">
import type { Component } from 'vue'

defineProps<{ icon?: Component; title: string; description?: string }>()
</script>

<template>
  <div class="flex flex-col items-center px-4 py-10 text-center">
    <span
      v-if="icon"
      class="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"
    >
      <component :is="icon" class="h-6 w-6" aria-hidden="true" />
    </span>
    <p class="text-sm font-semibold text-gray-900 dark:text-white">{{ title }}</p>
    <p v-if="description" class="mt-1 max-w-sm text-sm text-gray-500 dark:text-gray-400">
      {{ description }}
    </p>
    <div v-if="$slots.actions" class="mt-4 flex flex-wrap justify-center gap-2">
      <slot name="actions" />
    </div>
  </div>
</template>
