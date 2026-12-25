<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import { platformHost } from '@/config/env'
import DynamicLandingPage from '@/features/landing/renderer/pages/DynamicLandingPage.vue'
import CompanyProfilePage from '@/features/public/pages/CompanyProfilePage.vue'
import type { LandingBranding } from '@/features/landing/shared/types/landing.types'

// Host platform utama (zyad.cloud / zyad.online / zyad.localhost) menampilkan
// halaman handcrafted Vue Profil Perusahaan & Jasa IT Solution (non-GrapesJS).
// Tambahkan ?cms=1 bila admin ingin melihat halaman GrapesJS platform dari DB.
// Semua domain tenant tetap memakai DynamicLandingPage untuk slug /perusahaan miliknya.
const route = useRoute()
const isPlatformHost = computed(() => window.location.hostname === platformHost)
const useHandcraftedProfile = computed(() => isPlatformHost.value && route?.query?.cms !== '1')

type MarketingNavItem = {
  id?: string
  label: string
  href: string
  target?: string
  children?: MarketingNavItem[]
}

const emit = defineEmits<{
  (event: 'landing-navigation', items: MarketingNavItem[]): void
  (event: 'landing-branding', branding: LandingBranding): void
  (event: 'landing-header-mode', mode: 'section' | 'layout'): void
}>()

function forwardNavigation(items: MarketingNavItem[]) {
  emit('landing-navigation', items)
}

function forwardBranding(branding: LandingBranding) {
  emit('landing-branding', branding)
}

function forwardHeaderMode(mode: 'section' | 'layout') {
  emit('landing-header-mode', mode)
}
</script>

<template>
  <CompanyProfilePage v-if="useHandcraftedProfile" @landing-header-mode="forwardHeaderMode" />
  <DynamicLandingPage
    v-else
    slug="perusahaan"
    @landing-navigation="forwardNavigation"
    @landing-branding="forwardBranding"
    @landing-header-mode="forwardHeaderMode"
  />
</template>
