<script setup lang="ts">
import { ref } from 'vue'

import TextField from '@/components/form/TextField.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import { useCreateVpnRouterMutation } from '@/features/mikrotik/api/mikrotik.queries'
import type { RouterOsVersion, VpnScriptResult } from '@/features/mikrotik/types'
import { routerActionError } from '@/features/mikrotik/utils/errors'

const emit = defineEmits<{
  (e: 'created', result: VpnScriptResult, version: RouterOsVersion): void
  (e: 'cancel'): void
}>()

const createVpnMutation = useCreateVpnRouterMutation()

const name = ref('')
const version = ref<RouterOsVersion>('v7')
const port = ref('8728')
const errorMessage = ref('')

async function submit() {
  if (createVpnMutation.isPending.value) return
  errorMessage.value = ''
  const trimmedName = name.value.trim()
  if (!trimmedName) {
    errorMessage.value = 'Nama router wajib diisi.'
    return
  }
  const parsedPort = Number(port.value)
  if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
    errorMessage.value = 'Port API harus berupa angka antara 1 sampai 65535.'
    return
  }
  try {
    const result = await createVpnMutation.mutateAsync({
      name: trimmedName,
      version: version.value,
      port: parsedPort,
    })
    createVpnMutation.reset()
    emit('created', result, version.value)
  } catch (error) {
    errorMessage.value = routerActionError(error)
  }
}
</script>

<template>
  <form class="space-y-4" @submit.prevent="submit">
    <TextField
      v-model="name"
      name="vpn_name"
      label="Nama router"
      placeholder="Router Utama"
      autocomplete="off"
    />

    <fieldset class="space-y-2">
      <legend class="text-sm font-medium text-gray-700 dark:text-gray-300">RouterOS</legend>
      <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label
          class="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500"
          :class="
            version === 'v7'
              ? 'border-brand-500 bg-brand-50/50 text-gray-900 dark:bg-brand-950/30 dark:text-gray-100'
              : 'border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800/60'
          "
        >
          <input
            v-model="version"
            type="radio"
            name="vpn_version"
            value="v7"
            class="size-4 accent-brand-500"
          />
          <span>
            <span class="font-medium">v7</span>
            <span class="ml-1 text-xs text-gray-600 dark:text-gray-300">(WireGuard)</span>
          </span>
        </label>

        <label
          class="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500"
          :class="
            version === 'v6'
              ? 'border-brand-500 bg-brand-50/50 text-gray-900 dark:bg-brand-950/30 dark:text-gray-100'
              : 'border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800/60'
          "
        >
          <input
            v-model="version"
            type="radio"
            name="vpn_version"
            value="v6"
            class="size-4 accent-brand-500"
          />
          <span>
            <span class="font-medium">v6</span>
            <span class="ml-1 text-xs text-gray-600 dark:text-gray-300">(OpenVPN)</span>
          </span>
        </label>
      </div>
      <p class="text-xs text-gray-600 dark:text-gray-300">Lihat di Winbox: System &gt; Resources</p>
    </fieldset>

    <details class="rounded-lg border border-gray-200 p-3 dark:border-gray-700">
      <summary
        class="cursor-pointer py-1 text-sm font-medium text-gray-700 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:text-gray-200"
      >
        Pengaturan lanjutan
      </summary>
      <div class="mt-3">
        <TextField v-model="port" name="vpn_port" label="Port API" type="number" />
        <p class="mt-1 text-xs text-gray-600 dark:text-gray-300">
          Bawaan MikroTik adalah 8728. Ubah hanya bila port API router Anda sudah diganti.
        </p>
      </div>
    </details>

    <p v-if="errorMessage" class="text-sm text-red-700 dark:text-red-300" role="alert">
      {{ errorMessage }}
    </p>

    <div class="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
      <BaseButton variant="outline" @click="$emit('cancel')">Batal</BaseButton>
      <BaseButton type="submit" :disabled="createVpnMutation.isPending.value">
        {{ createVpnMutation.isPending.value ? 'Membuat script...' : 'Buat script' }}
      </BaseButton>
    </div>
  </form>
</template>
