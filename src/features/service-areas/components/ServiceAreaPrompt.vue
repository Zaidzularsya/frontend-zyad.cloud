<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { MapPin, X } from 'lucide-vue-next'

import { useServiceAreasQuery } from '@/features/service-areas/api/service-areas.queries'
import { useAuthStore } from '@/stores/auth.store'
import { useTenantStore } from '@/stores/tenant.store'

const DISMISS_KEY = 'service-area-prompt-dismissed'

const auth = useAuthStore()
const tenant = useTenantStore()

function readDismissed(): boolean {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === '1'
  } catch {
    return false
  }
}

const dismissed = ref(readDismissed())

// Request hanya dikirim untuk user yang memang bisa menindaklanjuti banner ini.
const eligible = computed(
  () => auth.can('service_area.manage') && !tenant.isPlatformOrganization && !dismissed.value,
)
const { data } = useServiceAreasQuery({ enabled: eligible })

const visible = computed(() => eligible.value && data.value?.items.length === 0)

function dismiss() {
  dismissed.value = true
  try {
    sessionStorage.setItem(DISMISS_KEY, '1')
  } catch {
    // Mode privat / storage diblokir: cukup sembunyikan untuk render ini.
  }
}
</script>

<template>
  <div
    v-if="visible"
    data-test="service-area-prompt"
    class="flex items-start gap-3 rounded-xl border border-brand-200 bg-brand-50 p-4 text-brand-900 dark:border-brand-900 dark:bg-brand-950/50 dark:text-brand-100"
  >
    <MapPin class="mt-0.5 size-5 shrink-0 text-brand-600 dark:text-brand-300" aria-hidden="true" />
    <div class="flex-1 space-y-3 sm:flex sm:items-center sm:justify-between sm:space-y-0 sm:gap-4">
      <p class="text-sm">Tentukan wilayah layanan agar bisnis Anda tampil di feed warga sekitar.</p>
      <RouterLink
        :to="{ name: 'service-areas' }"
        class="inline-flex shrink-0 items-center rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
      >
        Atur Area Layanan
      </RouterLink>
    </div>
    <button
      type="button"
      aria-label="Tutup"
      class="rounded-md p-1.5 text-brand-700 hover:bg-brand-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 dark:text-brand-200 dark:hover:bg-brand-900 dark:focus-visible:outline-brand-300"
      @click="dismiss"
    >
      <X class="size-4" aria-hidden="true" />
    </button>
  </div>
</template>
