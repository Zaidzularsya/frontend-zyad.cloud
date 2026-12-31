<script setup lang="ts">
import { CreditCard } from 'lucide-vue-next'

import TalentFeaturePage from '../components/TalentFeaturePage.vue'
</script>

<template>
  <TalentFeaturePage
    data-testid="talent-payout-page"
    title="Rekening & Pembayaran"
    subtitle="Rekening tujuan dan riwayat pembayaran proyek."
    :icon="CreditCard"
    empty-title="Pengisian rekening belum dibuka"
    empty-text="Portal belum menyimpan data rekening dan belum ada pembayaran yang tercatat. Anda tidak perlu mengisi apa pun sekarang."
    action-label="Atur rate freelance"
    :action-to="{ name: 'talent-rate' }"
  />
</template>
