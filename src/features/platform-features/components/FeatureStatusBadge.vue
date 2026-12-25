<script setup lang="ts">
withDefaults(
  defineProps<{
    active: boolean
    activeLabel?: string
    inactiveLabel?: string
  }>(),
  {
    activeLabel: 'Aktif',
    inactiveLabel: 'Nonaktif',
  },
)
</script>

<template>
  <span
    class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap"
    :class="
      active
        ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300'
        : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'
    "
  >
    <span
      class="size-1.5 rounded-full"
      :class="active ? 'bg-teal-500' : 'bg-gray-400'"
      aria-hidden="true"
    />
    {{ active ? activeLabel : inactiveLabel }}
  </span>
</template>
