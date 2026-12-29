<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import AppHeader from '@/components/layout/AppHeader.vue'
import AppSidebar from '@/components/layout/AppSidebar.vue'
import { isTalentHost } from '@/config/env'
import EmailComposeDock from '@/features/email/components/EmailComposeDock.vue'
import TalentReenrollModal from '@/features/talent/components/TalentReenrollModal.vue'
import { useAppStore } from '@/stores/app.store'
import { useAuthStore } from '@/stores/auth.store'

const app = useAppStore()
const auth = useAuthStore()
const route = useRoute()

const isTalentMode = computed(
  () =>
    !route.path.startsWith('/platform') &&
    (isTalentHost() || route.path.startsWith('/app/talent') || route.meta?.talentArea === true),
)
</script>

<template>
  <div class="min-h-screen">
    <div
      v-if="app.sidebarOpen"
      class="fixed inset-0 z-40 bg-gray-950/50 lg:hidden"
      @click="app.sidebarOpen = false"
    />
    <AppSidebar />
    <div class="lg:pl-72">
      <AppHeader />
      <main class="p-4 sm:p-6 lg:p-8">
        <RouterView />
      </main>
    </div>
    <EmailComposeDock v-if="!isTalentMode && auth.can('email.send')" />
    <TalentReenrollModal v-if="isTalentMode" />
  </div>
</template>
