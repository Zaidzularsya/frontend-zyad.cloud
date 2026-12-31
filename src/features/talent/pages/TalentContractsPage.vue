<script setup lang="ts">
import { FileSignature } from 'lucide-vue-next'

import TalentFeaturePage from '../components/TalentFeaturePage.vue'
</script>

<template>
  <TalentFeaturePage
    data-testid="talent-contracts-page"
    title="Riwayat Proyek & Kontrak"
    subtitle="Penugasan dan dokumen kontrak proyek freelance Anda."
    :icon="FileSignature"
    empty-title="Belum ada kontrak"
    empty-text="Penerbitan kontrak lewat portal belum tersedia, jadi belum ada dokumen yang perlu Anda tanda tangani di sini."
    action-label="Lihat status seleksi"
    :action-to="{ name: 'talent-status' }"
  />
</template>
