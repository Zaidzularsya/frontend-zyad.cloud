<script setup lang="ts">
import { HelpCircle, Monitor, Smartphone } from 'lucide-vue-next'
import { ref } from 'vue'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import { useToast } from '@/components/ui/toast'
import {
  useLogoutOtherDevicesMutation,
  useRevokeSessionMutation,
  useSessionsQuery,
} from '@/features/profile/api/profile.queries'
import { deviceKind } from '@/features/profile/utils/device'
import { formatDateTime } from '@/features/profile/utils/errors'

const toast = useToast()
const sessions = useSessionsQuery()
const revoke = useRevokeSessionMutation()
const logoutOthers = useLogoutOtherDevicesMutation()
const confirmOpen = ref(false)

const deviceIcons = { mobile: Smartphone, desktop: Monitor, unknown: HelpCircle }

async function revokeOne(id: string) {
  try {
    await revoke.mutateAsync(id)
    toast.success('Sesi dicabut.')
  } catch {
    toast.error('Gagal mencabut sesi.')
  }
}

async function confirmLogoutOthers() {
  try {
    await logoutOthers.mutateAsync()
    toast.success('Perangkat lain sudah keluar.')
  } catch {
    toast.error('Gagal keluar dari perangkat lain.')
  } finally {
    confirmOpen.value = false
  }
}
</script>

<template>
  <BaseCard class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h2 class="text-base font-semibold">Sesi & Perangkat</h2>
      <BaseButton variant="outline" @click="confirmOpen = true">
        Keluar dari semua perangkat lain
      </BaseButton>
    </div>

    <p v-if="sessions.isLoading.value" class="text-sm text-gray-500">Memuat...</p>
    <p v-else-if="sessions.isError.value" class="text-sm text-red-600">Gagal memuat sesi.</p>
    <ul v-else class="divide-y dark:divide-gray-800">
      <li
        v-for="s in sessions.data.value ?? []"
        :key="s.id"
        class="flex flex-wrap items-center justify-between gap-3 py-3"
      >
        <div class="flex min-w-0 items-start gap-3 text-sm">
          <component
            :is="deviceIcons[deviceKind(s.userAgent)]"
            class="mt-0.5 h-5 w-5 shrink-0 text-gray-400"
            aria-hidden="true"
          />
          <div class="min-w-0">
            <p class="flex flex-wrap items-center gap-2 font-medium">
              {{ s.deviceName || s.userAgent || 'Perangkat tidak dikenal' }}
              <StatusBadge v-if="s.isCurrent" tone="success" label="Perangkat ini" />
            </p>
            <p class="text-xs text-gray-500">
              {{ s.ipAddress || '-' }} ·
              {{
                s.lastUsedAt
                  ? 'Terakhir aktif ' + formatDateTime(s.lastUsedAt)
                  : 'Dibuat ' + formatDateTime(s.createdAt)
              }}
            </p>
          </div>
        </div>
        <BaseButton
          v-if="!s.isCurrent"
          variant="outline"
          :disabled="revoke.isPending.value"
          @click="revokeOne(s.id)"
        >
          Cabut
        </BaseButton>
      </li>
    </ul>

    <ConfirmDialog
      :open="confirmOpen"
      title="Keluar dari semua perangkat lain?"
      message="Semua sesi selain perangkat ini akan dicabut dan harus login ulang."
      confirm-label="Keluar"
      tone="danger"
      :loading="logoutOthers.isPending.value"
      @confirm="confirmLogoutOthers"
      @cancel="confirmOpen = false"
    />
  </BaseCard>
</template>
