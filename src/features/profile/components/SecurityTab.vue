<script setup lang="ts">
import { computed, ref } from 'vue'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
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
  <div class="space-y-6">
    <BaseCard class="space-y-3">
      <h2 class="text-base font-semibold">Username</h2>
      <div class="flex flex-wrap items-center justify-between gap-3">
        <p class="text-sm">
          <span class="font-medium">{{ me.username || '-' }}</span>
          <span v-if="cooldownUntil" class="block text-xs text-gray-500">
            Bisa diubah lagi pada {{ formatDate(cooldownUntil) }}
          </span>
        </p>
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

    <BaseCard class="space-y-3">
      <h2 class="text-base font-semibold">Password</h2>
      <div v-if="me.hasPassword" class="flex items-center justify-between gap-3">
        <p class="text-sm text-gray-500">
          Ganti password secara berkala untuk menjaga akun tetap aman.
        </p>
        <BaseButton variant="outline" @click="passwordOpen = true">Ganti password</BaseButton>
      </div>
      <div v-else class="space-y-2">
        <p class="text-sm text-gray-500">
          Akun ini masuk lewat Google dan belum punya password. Buat password agar bisa masuk dengan
          email.
        </p>
        <p v-if="setupSentTo" class="text-sm text-green-700">Link dikirim ke {{ setupSentTo }}</p>
        <BaseButton
          v-else
          variant="outline"
          :disabled="setupMutation.isPending.value"
          @click="sendSetupLink"
        >
          Buat password
        </BaseButton>
      </div>
    </BaseCard>

    <BaseCard class="space-y-3">
      <h2 class="text-base font-semibold">Akun tertaut</h2>
      <p v-if="identities.isLoading.value" class="text-sm text-gray-500">Memuat...</p>
      <p v-else-if="!identities.data.value?.length" class="text-sm text-gray-500">
        Belum ada akun tertaut.
      </p>
      <ul v-else class="divide-y dark:divide-gray-800">
        <li v-for="item in identities.data.value" :key="item.provider" class="py-2 text-sm">
          <span class="font-medium capitalize">{{ item.provider }}</span>
          <span class="text-gray-500">
            · {{ item.providerEmail }} · tertaut {{ formatDate(item.linkedAt) }}</span
          >
        </li>
      </ul>
    </BaseCard>

    <UsernameModal :open="usernameOpen" :current="me.username" @close="usernameOpen = false" />
    <ChangePasswordModal :open="passwordOpen" @close="passwordOpen = false" />
  </div>
</template>
