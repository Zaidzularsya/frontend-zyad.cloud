<script setup lang="ts">
import BaseCard from '@/components/ui/BaseCard.vue'

defineProps<{ title: string }>()
</script>

<template>
  <BaseCard>
    <h2 class="text-lg font-semibold">{{ title }}</h2>
    <p class="mt-1 text-sm text-gray-500">Segera hadir.</p>
  </BaseCard>
</template>
