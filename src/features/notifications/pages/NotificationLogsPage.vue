<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import PageHeader from '@/components/common/PageHeader.vue'
import NotificationLogPanel from '@/features/notifications/components/NotificationLogPanel.vue'
import type { NotificationLogStatus } from '@/features/notifications/api/notifications.api'

const STATUSES: NotificationLogStatus[] = [
  'pending',
  'processing',
  'sent',
  'failed',
  'cancelled',
  'dead',
]

const route = useRoute()

// Dibuka dari Beranda dengan ?status=failed; nilai di luar daftar diabaikan.
const initialStatus = computed<'all' | NotificationLogStatus>(() => {
  const raw = Array.isArray(route.query.status) ? route.query.status[0] : route.query.status
  return STATUSES.find((status) => status === raw) ?? 'all'
})
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="Riwayat Pengiriman"
      description="Email dan WhatsApp yang dikirim sistem, termasuk yang gagal."
    />
    <NotificationLogPanel :initial-status="initialStatus" />
  </div>
</template>
