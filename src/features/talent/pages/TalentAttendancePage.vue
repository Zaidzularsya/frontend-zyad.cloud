<script setup lang="ts">
import { CheckSquare } from 'lucide-vue-next'

import TalentFeaturePage from '../components/TalentFeaturePage.vue'
</script>

<template>
  <TalentFeaturePage
    data-testid="talent-attendance-page"
    title="Presensi"
    subtitle="Rekap kehadiran sesi live pada batch Anda."
    :icon="CheckSquare"
    empty-title="Kehadiran belum dicatat di portal"
    empty-text="Check-in dan pengajuan izin lewat portal belum tersedia. Kehadiran Anda tidak dihitung dari halaman ini."
    action-label="Lihat jadwal batch"
    :action-to="{ name: 'talent-schedule' }"
  />
</template>
