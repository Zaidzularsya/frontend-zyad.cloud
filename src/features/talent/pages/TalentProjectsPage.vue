<script setup lang="ts">
import { Briefcase } from 'lucide-vue-next'

import TalentFeaturePage from '../components/TalentFeaturePage.vue'
</script>

<template>
  <TalentFeaturePage
    data-testid="talent-projects-page"
    title="Proyek Tersedia"
    subtitle="Proyek internal dan proyek klien yang bisa Anda ikuti."
    :icon="Briefcase"
    empty-title="Belum ada proyek yang dibuka"
    empty-text="Daftar proyek belum tersedia di portal. Sementara itu, selesaikan tugas batch agar hasil kerja Anda bisa dinilai mentor."
    action-label="Buka Tugas & Proyek"
    :action-to="{ name: 'talent-tasks' }"
  />
</template>
