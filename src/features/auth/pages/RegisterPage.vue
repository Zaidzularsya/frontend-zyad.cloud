<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'

import BrandLogo from '@/features/branding/components/BrandLogo.vue'
import { useGoogleSignIn } from '@/features/auth/composables/useGoogleSignIn'

const route = useRoute()
const googleButton = ref<HTMLElement | null>(null)
const isSocial = computed(() => route.query.intent === 'social')

const { googleEnabled, googleError, isGoogleSubmitting } = useGoogleSignIn({
  buttonRef: googleButton,
  text: 'signup_with',
  intent: () => (isSocial.value ? 'social' : undefined),
  redirectPath: () => (typeof route.query.redirect === 'string' ? route.query.redirect : undefined),
})
</script>

<template>
  <div class="w-full max-w-md">
    <div class="mb-8">
      <BrandLogo class="mb-5 h-10" />
      <template v-if="isSocial">
        <h1 class="text-3xl font-bold">Gabung ke Zyad</h1>
        <p class="mt-2 text-sm text-gray-500">
          Daftar dengan akun Google Anda. Tidak perlu kata sandi baru.
        </p>
      </template>
      <template v-else>
        <h1 class="text-3xl font-bold">Mulai Gratis</h1>
        <p class="mt-2 text-sm text-gray-500">
          Daftar dengan akun Google Anda. Workspace dan paket gratis dibuat otomatis — langsung siap
          dipakai.
        </p>
      </template>
    </div>

    <div v-if="googleEnabled" class="space-y-3">
      <div
        ref="googleButton"
        class="flex min-h-11 w-full justify-center overflow-hidden"
        :class="{ 'pointer-events-none opacity-60': isGoogleSubmitting }"
      />
      <p v-if="isGoogleSubmitting" class="text-center text-sm text-gray-500">Memproses...</p>
      <p v-if="googleError" class="rounded-lg bg-red-50 p-3 text-sm text-red-700">
        {{ googleError }}
      </p>
    </div>

    <p v-else class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
      Pendaftaran Google belum dikonfigurasi pada environment ini.
    </p>

    <p class="mt-6 text-xs leading-relaxed text-gray-500">
      Dengan melanjutkan, Anda menyetujui
      <RouterLink
        :to="{ name: 'legal-terms' }"
        class="font-semibold text-brand-600 hover:text-brand-500"
        >Syarat &amp; Ketentuan</RouterLink
      >
      dan
      <RouterLink
        :to="{ name: 'legal-privacy' }"
        class="font-semibold text-brand-600 hover:text-brand-500"
        >Kebijakan Privasi</RouterLink
      >
      Zyad Cloud.
    </p>

    <p class="mt-8 text-center text-sm text-gray-500">
      Sudah punya akun?
      <RouterLink
        :to="{
          name: 'login',
          query: route.query.redirect ? { redirect: route.query.redirect } : undefined,
        }"
        class="font-semibold text-brand-600 hover:text-brand-500"
        >Masuk di sini</RouterLink
      >
    </p>
  </div>
</template>
