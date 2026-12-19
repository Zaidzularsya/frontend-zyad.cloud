<script setup lang="ts">
import PageHeader from '@/components/common/PageHeader.vue'
import NotificationTemplatePanel from '@/features/notifications/components/NotificationTemplatePanel.vue'
</script>

<template>
  <div class="space-y-6">
    <PageHeader title="Template Pesan" description="Isi email dan WhatsApp yang dikirim sistem." />
    <NotificationTemplatePanel />
  </div>
</template>
