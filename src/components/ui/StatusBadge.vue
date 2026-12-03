<script setup lang="ts">
import { computed } from 'vue'
import { toneClasses, type Tone } from './tone'

const props = defineProps<{ tone: Tone; label: string }>()
const classes = computed(() => toneClasses(props.tone))
</script>

<template>
  <span
    class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium"
    :class="classes.badge"
  >
    <span class="h-1.5 w-1.5 rounded-full" :class="classes.dot" aria-hidden="true" />
    {{ label }}
  </span>
</template>
