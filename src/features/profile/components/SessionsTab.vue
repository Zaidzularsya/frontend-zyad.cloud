<script setup lang="ts">
import { HelpCircle, Monitor, Smartphone } from 'lucide-vue-next'
import { computed, ref } from 'vue'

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
const INITIAL_LIMIT = 5
const confirmOpen = ref(false)
const showAll = ref(false)

const deviceIcons = { mobile: Smartphone, desktop: Monitor, unknown: HelpCircle }

const sessionList = computed(() => sessions.data.value ?? [])
const hasMore = computed(() => sessionList.value.length > INITIAL_LIMIT)
const visibleSessions = computed(() =>
  showAll.value ? sessionList.value : sessionList.value.slice(0, INITIAL_LIMIT),
)
const otherSessionCount = computed(() => sessionList.value.filter((s) => !s.isCurrent).length)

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
    <div
      class="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4 dark:border-gray-800"
    >
      <div>
        <h2 class="text-base font-semibold text-gray-900 dark:text-white">Sesi &amp; Perangkat</h2>
        <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
          <template v-if="!sessions.isLoading.value && !sessions.isError.value">
            {{ sessionList.length }} sesi aktif terdaftar pada akun ini.
          </template>
          <template v-else>Daftar perangkat yang sedang masuk ke akun Anda.</template>
        </p>
      </div>
      <BaseButton
        variant="outline"
        :disabled="!sessions.isLoading.value && otherSessionCount === 0"
        @click="confirmOpen = true"
      >
        Keluar dari semua perangkat lain
      </BaseButton>
    </div>

    <div v-if="sessions.isLoading.value" class="space-y-3" aria-busy="true">
      <div class="h-14 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-800/70" />
      <div class="h-14 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-800/70" />
    </div>
    <div
      v-else-if="sessions.isError.value"
      class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50/70 p-3.5 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
    >
      <span>Gagal memuat sesi.</span>
      <button
        type="button"
        class="rounded-lg border border-red-300 bg-white px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-800 dark:bg-gray-900 dark:text-red-300"
        @click="sessions.refetch?.()"
      >
        Muat ulang
      </button>
    </div>
    <p
      v-else-if="sessionList.length === 0"
      class="py-4 text-center text-sm text-gray-500 dark:text-gray-400"
    >
      Tidak ada sesi aktif yang tercatat.
    </p>
    <template v-else>
      <ul
        class="divide-y divide-gray-100 dark:divide-gray-800"
        :class="showAll && hasMore ? 'max-h-96 overflow-y-auto pr-2' : ''"
      >
        <li
          v-for="s in visibleSessions"
          :key="s.id"
          class="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-0"
        >
          <div class="flex min-w-0 items-start gap-3.5 text-sm">
            <div
              class="grid size-10 shrink-0 place-items-center rounded-xl"
              :class="
                s.isCurrent
                  ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
                  : 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400'
              "
            >
              <component
                :is="deviceIcons[deviceKind(s.userAgent)]"
                class="size-5"
                aria-hidden="true"
              />
            </div>
            <div class="min-w-0">
              <p
                class="flex flex-wrap items-center gap-2 font-medium text-gray-900 dark:text-white"
              >
                <span>{{ s.deviceName || s.userAgent || 'Perangkat tidak dikenal' }}</span>
                <StatusBadge v-if="s.isCurrent" tone="success" label="Perangkat ini" />
              </p>
              <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                {{ s.ipAddress || '-' }} &middot;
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

      <div
        v-if="hasMore"
        class="flex items-center justify-between border-t border-gray-100 pt-3 text-xs dark:border-gray-800"
      >
        <span class="text-gray-500 dark:text-gray-400">
          Menampilkan {{ visibleSessions.length }} dari {{ sessionList.length }} sesi
        </span>
        <button
          type="button"
          class="font-semibold text-brand-600 hover:text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-brand-400"
          @click="showAll = !showAll"
        >
          {{ showAll ? 'Tampilkan 5 terbaru' : `Tampilkan semua (${sessionList.length})` }}
        </button>
      </div>
    </template>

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
