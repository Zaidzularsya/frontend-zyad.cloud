<script setup lang="ts">
import StatusBadge from '@/components/ui/StatusBadge.vue'

/** `pendingId` merujuk item di daftar pending API (mis. P-07) agar sumber data kosong bisa dilacak. */
defineProps<{ pendingId: string }>()
</script>

<template>
  <StatusBadge
    tone="warning"
    label="Data contoh"
    :title="`Belum terhubung ke API (${pendingId})`"
  />
</template>
