<script setup lang="ts">
import { computed, ref } from 'vue'
import { AtSign, KeyRound, Link2 } from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import { useToast } from '@/components/ui/toast'
import {
  useIdentitiesQuery,
  useRequestPasswordSetupMutation,
} from '@/features/profile/api/profile.queries'
import ChangePasswordModal from '@/features/profile/components/ChangePasswordModal.vue'
import UsernameModal from '@/features/profile/components/UsernameModal.vue'
import { formatDate } from '@/features/profile/utils/errors'
import type { Me } from '@/features/profile/types'

const props = defineProps<{ me: Me }>()

const toast = useToast()
const identities = useIdentitiesQuery()
const setupMutation = useRequestPasswordSetupMutation()

const usernameOpen = ref(false)
const passwordOpen = ref(false)
const setupSentTo = ref('')

const cooldownUntil = computed(() => {
  const at = props.me.usernameChangeAvailableAt
  return at && new Date(at).getTime() > Date.now() ? at : null
})

async function sendSetupLink() {
  try {
    await setupMutation.mutateAsync(props.me.email)
    setupSentTo.value = props.me.email
  } catch {
    toast.error('Gagal mengirim link. Coba lagi.')
  }
}
</script>

<template>
  <div class="space-y-5">
    <BaseCard>
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="flex min-w-0 items-start gap-3.5">
          <div
            class="grid size-10 shrink-0 place-items-center rounded-xl bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300"
          >
            <AtSign class="size-5" aria-hidden="true" />
          </div>
          <div class="min-w-0">
            <h2 class="text-base font-semibold text-gray-900 dark:text-white">Username</h2>
            <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
              Identitas unik yang juga dapat digunakan untuk masuk ke workspace.
            </p>
            <div class="mt-2.5 flex flex-wrap items-center gap-2 text-sm">
              <span
                class="rounded-md bg-gray-100 px-2.5 py-1 font-mono text-xs font-semibold text-gray-900 dark:bg-gray-800 dark:text-gray-100"
              >
                {{ me.username || '-' }}
              </span>
              <span v-if="cooldownUntil" class="text-xs text-amber-700 dark:text-amber-400">
                Bisa diubah lagi pada {{ formatDate(cooldownUntil) }}
              </span>
            </div>
          </div>
        </div>
        <BaseButton
          variant="outline"
          :disabled="!!cooldownUntil"
          data-test="change-username"
          @click="usernameOpen = true"
        >
          Ubah username
        </BaseButton>
      </div>
    </BaseCard>

    <BaseCard>
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="flex min-w-0 items-start gap-3.5">
          <div
            class="grid size-10 shrink-0 place-items-center rounded-xl bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300"
          >
            <KeyRound class="size-5" aria-hidden="true" />
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="text-base font-semibold text-gray-900 dark:text-white">Password</h2>
              <StatusBadge
                :tone="me.hasPassword ? 'success' : 'warning'"
                :label="me.hasPassword ? 'Aktif' : 'Belum diatur'"
              />
            </div>
            <p v-if="me.hasPassword" class="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Ganti password secara berkala untuk menjaga akun tetap aman.
            </p>
            <template v-else>
              <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Akun ini masuk lewat Google dan belum punya password. Buat password agar bisa masuk
                dengan email.
              </p>
              <p
                v-if="setupSentTo"
                class="mt-2 text-sm font-medium text-green-700 dark:text-green-400"
              >
                Link dikirim ke {{ setupSentTo }}
              </p>
            </template>
          </div>
        </div>
        <BaseButton v-if="me.hasPassword" variant="outline" @click="passwordOpen = true">
          Ganti password
        </BaseButton>
        <BaseButton
          v-else-if="!setupSentTo"
          variant="outline"
          :disabled="setupMutation.isPending.value"
          @click="sendSetupLink"
        >
          Buat password
        </BaseButton>
      </div>
    </BaseCard>

    <BaseCard class="space-y-4">
      <div class="flex items-start gap-3.5">
        <div
          class="grid size-10 shrink-0 place-items-center rounded-xl bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300"
        >
          <Link2 class="size-5" aria-hidden="true" />
        </div>
        <div>
          <h2 class="text-base font-semibold text-gray-900 dark:text-white">Akun tertaut</h2>
          <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
            Penyedia login eksternal yang terhubung dengan akun ini.
          </p>
        </div>
      </div>

      <p v-if="identities.isLoading.value" class="text-sm text-gray-500">Memuat...</p>
      <p
        v-else-if="!identities.data.value?.length"
        class="text-sm text-gray-500 dark:text-gray-400"
      >
        Belum ada akun tertaut.
      </p>
      <ul v-else class="divide-y divide-gray-100 dark:divide-gray-800">
        <li
          v-for="item in identities.data.value"
          :key="item.provider"
          class="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-0 text-sm"
        >
          <div class="flex items-center gap-3">
            <span
              class="grid size-8 shrink-0 place-items-center rounded-lg border border-gray-200 bg-white text-xs font-bold uppercase text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
            >
              {{ item.provider.charAt(0) }}
            </span>
            <div>
              <p class="font-medium capitalize text-gray-900 dark:text-white">
                {{ item.provider }}
              </p>
              <p class="text-xs text-gray-500 dark:text-gray-400">{{ item.providerEmail }}</p>
            </div>
          </div>
          <span class="text-xs text-gray-500 dark:text-gray-400">
            tertaut {{ formatDate(item.linkedAt) }}
          </span>
        </li>
      </ul>
    </BaseCard>

    <UsernameModal :open="usernameOpen" :current="me.username" @close="usernameOpen = false" />
    <ChangePasswordModal :open="passwordOpen" @close="passwordOpen = false" />
  </div>
</template>
