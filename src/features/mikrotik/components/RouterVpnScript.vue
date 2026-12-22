<script setup lang="ts">
import { useQueryClient } from '@tanstack/vue-query'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { AlertCircle, CheckCircle2, Copy, Loader2 } from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import {
  mikrotikKeys,
  useCheckRouterMutation,
  useRouterQuery,
} from '@/features/mikrotik/api/mikrotik.queries'
import type { Router, RouterOsVersion, VpnProtocol } from '@/features/mikrotik/types'
import { checkStatusLabel, routerActionError } from '@/features/mikrotik/utils/errors'

const WAIT_TIMEOUT_MS = 120_000
const POLL_INTERVAL_MS = 5_000

const props = withDefaults(
  defineProps<{
    routerId: string
    script: string
    version: RouterOsVersion
    protocol?: VpnProtocol
    retrying?: boolean
  }>(),
  { protocol: undefined, retrying: false },
)

const emit = defineEmits<{
  (e: 'retry-openvpn'): void
  (e: 'done'): void
  (e: 'connected-change', connected: boolean): void
}>()

const scriptBox = ref<HTMLTextAreaElement | null>(null)
const copyStatus = ref<'idle' | 'copied' | 'manual'>('idle')
const timedOut = ref(false)
const checkedOnce = ref(false)
const checkedRouter = ref<Router | null>(null)
const apiCheckError = ref('')

const queryClient = useQueryClient()
const checkMutation = useCheckRouterMutation()

const routerIdRef = computed(() => props.routerId)
const vpnConnected = ref(false)
const pollInterval = computed<number | false>(() => (vpnConnected.value ? false : POLL_INTERVAL_MS))

// Bersihkan cache connected=true dari sesi sebelum rotasi secara sinkron sebelum useRouterQuery membaca cache.
function resetCachedVpnConnection() {
  queryClient.setQueryData<Router | undefined>(mikrotikKeys.router(props.routerId), (old) =>
    old?.vpn?.connected ? { ...old, vpn: { ...old.vpn, connected: false } } : old,
  )
}
resetCachedVpnConnection()

const routerQuery = useRouterQuery(routerIdRef, ref(true), pollInterval)

const activeProtocol = computed<VpnProtocol>(
  () =>
    routerQuery.data.value?.vpn?.protocol ??
    props.protocol ??
    (props.version === 'v7' ? 'wireguard' : 'openvpn'),
)

const canRetryOpenVpn = computed(
  () => props.version === 'v7' && activeProtocol.value === 'wireguard',
)

const apiReady = computed(
  () => vpnConnected.value && checkedRouter.value?.last_check_status === 'ok',
)

const connectedLabel = computed(() => {
  const version = checkedRouter.value?.routeros_version || routerQuery.data.value?.routeros_version
  return version ? `Tersambung · RouterOS ${version}` : 'Tersambung'
})

let timeoutHandle: ReturnType<typeof setTimeout> | null = null
function clearWaitTimer() {
  if (timeoutHandle !== null) {
    clearTimeout(timeoutHandle)
    timeoutHandle = null
  }
}

function startWaitTimer() {
  clearWaitTimer()
  timedOut.value = false
  timeoutHandle = setTimeout(() => {
    if (!vpnConnected.value) timedOut.value = true
  }, WAIT_TIMEOUT_MS)
}

async function runApiCheck() {
  if (checkMutation.isPending.value) return
  apiCheckError.value = ''
  try {
    const res = await checkMutation.mutateAsync(props.routerId)
    checkedRouter.value = res
    if (res.last_check_status && res.last_check_status !== 'ok') {
      apiCheckError.value = `Status cek API: ${checkStatusLabel(res.last_check_status)}.`
    }
  } catch (error) {
    checkedRouter.value = null
    apiCheckError.value = routerActionError(error)
  }
}

watch(
  () => props.script,
  (_next, prev) => {
    copyStatus.value = 'idle'
    vpnConnected.value = false
    checkedOnce.value = false
    checkedRouter.value = null
    apiCheckError.value = ''
    resetCachedVpnConnection()
    if (prev !== undefined) void routerQuery.refetch()
    emit('connected-change', false)
    startWaitTimer()
  },
  { immediate: true },
)

watch(
  () => routerQuery.data.value?.vpn?.connected,
  (connected) => {
    if (!connected) return
    vpnConnected.value = true
    clearWaitTimer()
    emit('connected-change', true)
    if (!checkedOnce.value) {
      checkedOnce.value = true
      void runApiCheck()
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  clearWaitTimer()
})

async function copyScript() {
  try {
    await navigator.clipboard.writeText(props.script)
    copyStatus.value = 'copied'
  } catch {
    scriptBox.value?.focus()
    scriptBox.value?.select()
    copyStatus.value = 'manual'
  }
}

defineExpose({ isConnected: vpnConnected })
</script>

<template>
  <div class="space-y-4">
    <ol class="list-decimal space-y-1 pl-5 text-sm text-gray-700 dark:text-gray-200">
      <li>Buka Winbox &gt; New Terminal</li>
      <li>Salin lalu tempel script berikut, lalu tunggu sampai muncul tulisan ZYAD: selesai</li>
    </ol>

    <div class="space-y-2">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="text-xs font-medium text-gray-700 dark:text-gray-300">
          Script RouterOS {{ version }}
        </span>
        <BaseButton variant="secondary" class="min-h-11" @click="copyScript">
          <Copy class="size-4" aria-hidden="true" />
          Salin script
        </BaseButton>
      </div>

      <textarea
        ref="scriptBox"
        readonly
        rows="7"
        :value="script"
        aria-label="Script VPN RouterOS"
        class="w-full overflow-x-auto rounded-lg border border-gray-300 bg-gray-50 p-3 font-mono text-xs leading-relaxed text-gray-900 focus:border-brand-500 focus:ring-3 focus:ring-brand-100 focus:outline-none dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100 dark:focus:ring-brand-900"
      />

      <p
        v-if="copyStatus === 'copied'"
        class="text-xs font-medium text-green-800 dark:text-green-200"
        role="status"
      >
        Script disalin ke clipboard.
      </p>
      <p
        v-else-if="copyStatus === 'manual'"
        class="text-xs font-medium text-amber-900 dark:text-amber-200"
        role="status"
      >
        Clipboard tidak tersedia. Teks script sudah dipilih, tekan Ctrl+C untuk menyalin.
      </p>
      <p class="text-xs text-gray-600 dark:text-gray-300">
        Script berisi kunci rahasia dan hanya ditampilkan sekali.
      </p>
    </div>

    <div
      v-if="apiReady"
      class="flex flex-col gap-3 rounded-lg border border-green-200 bg-green-100 p-4 text-green-800 sm:flex-row sm:items-center sm:justify-between dark:border-green-900 dark:bg-green-950 dark:text-green-200"
      role="status"
    >
      <div class="flex items-center gap-2.5 text-sm font-medium">
        <CheckCircle2 class="size-5 shrink-0" aria-hidden="true" />
        <span>{{ connectedLabel }}</span>
      </div>
      <BaseButton class="min-h-11 shrink-0" @click="$emit('done')">
        Lanjut: impor pelanggan
      </BaseButton>
    </div>

    <div
      v-else-if="vpnConnected && checkMutation.isPending.value"
      class="flex items-center gap-2.5 rounded-lg border border-gray-200 bg-gray-50 p-4 text-sm text-gray-700 dark:border-gray-700 dark:bg-gray-800/60 dark:text-gray-200"
      role="status"
    >
      <Loader2 class="size-4 shrink-0 animate-spin" aria-hidden="true" />
      <span>Terowongan VPN tersambung, memeriksa akses API router...</span>
    </div>

    <div
      v-else-if="vpnConnected && apiCheckError"
      class="space-y-3 rounded-lg border border-red-200 bg-red-100 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200"
      role="alert"
    >
      <div class="flex items-start gap-2.5">
        <AlertCircle class="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        <div class="space-y-1">
          <p class="font-medium">VPN tersambung, tetapi akses API router gagal</p>
          <p>{{ apiCheckError }}</p>
        </div>
      </div>
      <BaseButton
        variant="secondary"
        class="min-h-11"
        :disabled="checkMutation.isPending.value"
        @click="runApiCheck"
      >
        Cek lagi
      </BaseButton>
    </div>

    <div
      v-else
      class="space-y-3 rounded-lg border border-gray-200 bg-gray-50 p-4 text-sm text-gray-700 dark:border-gray-700 dark:bg-gray-800/60 dark:text-gray-200"
      role="status"
    >
      <div class="flex items-center gap-2.5 font-medium">
        <Loader2 class="size-4 shrink-0 animate-spin" aria-hidden="true" />
        <span>Menunggu router tersambung...</span>
      </div>

      <div
        v-if="timedOut"
        class="space-y-3 border-t border-gray-200 pt-3 text-xs text-gray-700 dark:border-gray-700 dark:text-gray-300"
      >
        <p class="font-medium text-gray-900 dark:text-gray-100">
          Belum tersambung setelah 2 menit. Periksa penyebab umum berikut:
        </p>
        <ul class="list-disc space-y-1 pl-5">
          <li>Script belum selesai dijalankan atau menampilkan pesan error di New Terminal.</li>
          <li>
            Jam router belum benar (misalnya masih tahun 1970). Aktifkan NTP lalu tempel ulang.
          </li>
          <li>Port keluar menuju hub VPN diblokir firewall atau penyedia internet.</li>
        </ul>

        <div v-if="canRetryOpenVpn" class="pt-1">
          <p class="mb-2">
            Jika koneksi UDP WireGuard diblokir jaringan Anda, Anda bisa beralih ke jalur OpenVPN
            (TCP):
          </p>
          <BaseButton
            variant="secondary"
            class="min-h-11"
            :disabled="retrying"
            @click="$emit('retry-openvpn')"
          >
            {{ retrying ? 'Membuat script OpenVPN...' : 'Coba lewat OpenVPN' }}
          </BaseButton>
        </div>
      </div>
    </div>
  </div>
</template>
