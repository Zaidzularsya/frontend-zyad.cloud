<script setup lang="ts">
import { useId } from 'vue'

defineProps<{ title: string }>()

const headingId = useId()
</script>

<template>
  <section :aria-labelledby="headingId" class="space-y-3">
    <h2 :id="headingId" class="text-base font-semibold text-gray-900 dark:text-gray-100">
      {{ title }}
    </h2>
    <slot />
  </section>
</template>
