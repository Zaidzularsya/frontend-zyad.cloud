<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'

import BrandLogo from '@/features/branding/components/BrandLogo.vue'

import { fetchAppLinks } from '../api'

const { data: links, isPending } = useQuery({
  queryKey: ['social-app-links'],
  queryFn: fetchAppLinks,
  retry: false,
  refetchOnWindowFocus: false,
})

const hasLinks = computed(() => Boolean(links.value?.android_url || links.value?.ios_url))

const buttonClass =
  'inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-brand-500 px-5 text-sm font-semibold text-white hover:bg-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 sm:w-auto'
</script>

<template>
  <div class="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-10">
    <BrandLogo class="mb-6 h-10" />
    <h1 class="text-3xl font-bold">Akun Anda siap.</h1>

    <div v-if="!isPending" class="mt-4">
      <div v-if="hasLinks" class="flex flex-col gap-3 sm:flex-row">
        <a v-if="links?.android_url" :href="links.android_url" :class="buttonClass">
          Unduh untuk Android
        </a>
        <a v-if="links?.ios_url" :href="links.ios_url" :class="buttonClass"> Unduh untuk iPhone </a>
      </div>
      <p v-else class="text-sm text-gray-500">
        Aplikasi Zyad segera hadir di Play Store dan App Store. Kami kabari lewat email.
      </p>
    </div>
  </div>
</template>
