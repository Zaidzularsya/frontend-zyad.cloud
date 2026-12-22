<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'

import TextField from '@/components/form/TextField.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import {
  useCreateRouterMutation,
  useUpdateRouterMutation,
  useVpnConfigQuery,
  useVpnScriptMutation,
} from '@/features/mikrotik/api/mikrotik.queries'
import RouterVpnForm from '@/features/mikrotik/components/RouterVpnForm.vue'
import RouterVpnScript from '@/features/mikrotik/components/RouterVpnScript.vue'
import type {
  Router,
  RouterOsVersion,
  UpdateRouterPayload,
  VpnScriptResult,
} from '@/features/mikrotik/types'
import { routerActionError, tlsUntrustedFingerprint } from '@/features/mikrotik/utils/errors'
import { routerVpnVersion } from '@/features/mikrotik/utils/vpn-cleanup-script'

const props = defineProps<{ open: boolean; router?: Router | null }>()
const emit = defineEmits<{
  (e: 'close'): void
  (e: 'saved', router: Router): void
  (e: 'vpn-done', router: Router): void
  (e: 'migrate-vpn', router: Router): void
}>()

const createMutation = useCreateRouterMutation()
const updateMutation = useUpdateRouterMutation()
const vpnScriptMutation = useVpnScriptMutation()

const isEdit = computed(() => Boolean(props.router))
const isVpnEdit = computed(() => Boolean(props.router?.vpn))

const vpnConfigQuery = useVpnConfigQuery(computed(() => props.open && !isVpnEdit.value))
const vpnEnabled = computed(() => Boolean(!isEdit.value && vpnConfigQuery.data.value?.enabled))
const canMigrateToVpn = computed(() =>
  Boolean(isEdit.value && !isVpnEdit.value && vpnConfigQuery.data.value?.enabled),
)

const mode = ref<'vpn' | 'public'>('vpn')
const vpnResult = ref<VpnScriptResult | null>(null)
const vpnScriptVersion = ref<RouterOsVersion>('v7')
const vpnConnected = ref(false)
const confirmCloseOpen = ref(false)
const retryError = ref('')

const form = reactive({
  name: '',
  host: '',
  port: '8728',
  username: '',
  password: '',
  use_tls: false,
  tls_fingerprint: '',
})
const errorMessage = ref('')
const untrusted = ref<{ fingerprint: string; pinMismatch: boolean } | null>(null)
const verified = ref(false)

function pinFingerprint() {
  if (!untrusted.value) return
  form.use_tls = true
  form.tls_fingerprint = untrusted.value.fingerprint
  untrusted.value = null
  verified.value = false
  errorMessage.value = ''
}

function clearVpnState() {
  vpnResult.value = null
  vpnScriptVersion.value = 'v7'
  vpnConnected.value = false
  confirmCloseOpen.value = false
  retryError.value = ''
  vpnScriptMutation.reset()
}

watch(
  () => props.open,
  (open) => {
    if (!open) {
      clearVpnState()
      return
    }
    clearVpnState()
    mode.value = 'vpn'
    errorMessage.value = ''
    untrusted.value = null
    verified.value = false
    form.name = props.router?.name ?? ''
    form.host = props.router?.host ?? ''
    form.port = String(props.router?.port ?? 8728)
    form.username = props.router?.username ?? ''
    form.password = ''
    form.use_tls = props.router?.use_tls ?? false
    form.tls_fingerprint = props.router?.tls_fingerprint ?? ''
  },
  { immediate: true },
)

const modalTitle = computed(() => {
  if (vpnResult.value) return 'Tempel script di router'
  return isEdit.value ? 'Ubah router' : 'Tambah router'
})

const modalWidth = computed(() => (vpnResult.value ? 'max-w-xl' : 'max-w-lg'))

const showVpnForm = computed(() => vpnEnabled.value && mode.value === 'vpn' && !vpnResult.value)

function onVpnCreated(result: VpnScriptResult, version?: RouterOsVersion) {
  vpnResult.value = result
  vpnScriptVersion.value = version ?? routerVpnVersion(result.router)
  vpnConnected.value = false
  confirmCloseOpen.value = false
  retryError.value = ''
}

async function retryOpenVpn() {
  const current = vpnResult.value
  if (!current || vpnScriptMutation.isPending.value) return
  retryError.value = ''
  try {
    const next = await vpnScriptMutation.mutateAsync({
      id: current.router.id,
      payload: { version: 'v7', protocol: 'openvpn', port: current.router.port },
    })
    vpnScriptMutation.reset()
    vpnResult.value = next
    // Fallback OpenVPN hanya dipicu dari router v7; pertahankan v7 walau routeros_version belum terdeteksi.
    vpnScriptVersion.value = 'v7'
    vpnConnected.value = false
  } catch (error) {
    retryError.value = routerActionError(error)
  }
}

function requestClose() {
  if (vpnResult.value && !vpnConnected.value) {
    confirmCloseOpen.value = true
    return
  }
  clearVpnState()
  emit('close')
}

function confirmDiscardScript() {
  clearVpnState()
  emit('close')
}

function onVpnDone() {
  const router = vpnResult.value?.router
  clearVpnState()
  if (router) emit('vpn-done', router)
  else emit('close')
}

const pending = computed(() => createMutation.isPending.value || updateMutation.isPending.value)

async function submit() {
  if (pending.value) return
  errorMessage.value = ''
  untrusted.value = null
  verified.value = false
  const base = {
    name: form.name.trim(),
    host: form.host.trim(),
    port: Number(form.port),
    username: form.username.trim(),
    use_tls: form.use_tls,
    // Fingerprint lama tidak boleh tersimpan bila TLS dimatikan.
    tls_fingerprint: form.use_tls ? form.tls_fingerprint.trim() : '',
  }
  try {
    if (props.router) {
      // Router VPN mengunci endpoint (host/port/TLS): tidak dikirim saat edit agar PATCH hanya mengubah nama/kredensial.
      const payload: UpdateRouterPayload = isVpnEdit.value
        ? { name: form.name.trim(), username: form.username.trim() }
        : { ...base }
      // Password write-only: kosong berarti tidak diubah, jadi tidak dikirim sama sekali.
      if (form.password !== '') payload.password = form.password
      emit('saved', await updateMutation.mutateAsync({ id: props.router.id, payload }))
    } else {
      emit('saved', await createMutation.mutateAsync({ ...base, password: form.password }))
    }
  } catch (error) {
    untrusted.value = tlsUntrustedFingerprint(error)
    errorMessage.value = !untrusted.value
      ? routerActionError(error)
      : untrusted.value.pinMismatch
        ? `Sidik jari sertifikat berbeda dari yang tersimpan. Ini bisa berarti sertifikat router diganti atau ada pihak lain di jaringan. Verifikasi fingerprint di router (/certificate print) sebelum menggantinya. Sidik jari baru: ${untrusted.value.fingerprint}.`
        : `Sertifikat router tidak dipercaya. Sidik jari: ${untrusted.value.fingerprint}. Isi ke kolom Fingerprint jika Anda mempercayainya.`
  }
}
</script>

<template>
  <BaseModal :open="open" :title="modalTitle" :width-class="modalWidth" @close="requestClose">
    <div v-if="vpnResult" class="space-y-4">
      <RouterVpnScript
        :router-id="vpnResult.router.id"
        :script="vpnResult.script"
        :version="vpnScriptVersion"
        :protocol="vpnResult.router.vpn?.protocol"
        :retrying="vpnScriptMutation.isPending.value"
        @connected-change="(v) => (vpnConnected = v)"
        @retry-openvpn="retryOpenVpn"
        @done="onVpnDone"
      />

      <p v-if="retryError" class="text-sm text-red-700 dark:text-red-300" role="alert">
        {{ retryError }}
      </p>

      <div
        v-if="confirmCloseOpen"
        class="space-y-3 rounded-lg border border-amber-300 bg-amber-100 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200"
        role="alertdialog"
        aria-label="Konfirmasi tutup script"
      >
        <p class="font-medium">Tutup sebelum router tersambung?</p>
        <p>
          Script ini tidak bisa dilihat lagi setelah dialog ditutup. Router akan tetap terdaftar
          dengan status Menunggu script, dan Anda bisa membuat script baru kapan saja dari menu
          router.
        </p>
        <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <BaseButton variant="secondary" @click="confirmCloseOpen = false">
            Kembali ke script
          </BaseButton>
          <BaseButton variant="danger" @click="confirmDiscardScript">
            Tutup dan hapus script
          </BaseButton>
        </div>
      </div>

      <div v-else-if="!vpnConnected" class="flex justify-end pt-1">
        <BaseButton variant="outline" @click="requestClose">Tutup</BaseButton>
      </div>
    </div>

    <div v-else class="space-y-5">
      <fieldset v-if="vpnEnabled" class="space-y-2">
        <legend class="text-sm font-medium text-gray-900 dark:text-gray-100">
          Apakah router punya IP publik?
        </legend>
        <div class="grid grid-cols-1 gap-2">
          <label
            class="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500"
            :class="
              mode === 'vpn'
                ? 'border-brand-500 bg-brand-50/50 text-gray-900 dark:bg-brand-950/30 dark:text-gray-100'
                : 'border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800/60'
            "
          >
            <input
              v-model="mode"
              type="radio"
              name="router_access_mode"
              value="vpn"
              class="mt-0.5 size-4 shrink-0 accent-brand-500"
            />
            <span>
              <span class="block font-medium">Tidak / tidak tahu</span>
              <span class="block text-xs text-gray-600 dark:text-gray-300">
                Sambungkan lewat VPN dengan menempel satu script di router.
              </span>
            </span>
          </label>

          <label
            class="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500"
            :class="
              mode === 'public'
                ? 'border-brand-500 bg-brand-50/50 text-gray-900 dark:bg-brand-950/30 dark:text-gray-100'
                : 'border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800/60'
            "
          >
            <input
              v-model="mode"
              type="radio"
              name="router_access_mode"
              value="public"
              class="mt-0.5 size-4 shrink-0 accent-brand-500"
            />
            <span>
              <span class="block font-medium">Ya, punya IP publik</span>
              <span class="block text-xs text-gray-600 dark:text-gray-300">
                Hubungkan langsung memakai alamat host, port API, dan kredensial sendiri.
              </span>
            </span>
          </label>
        </div>
      </fieldset>

      <RouterVpnForm v-if="showVpnForm" @created="onVpnCreated" @cancel="requestClose" />

      <form v-else class="space-y-4" @submit.prevent="submit">
        <TextField v-model="form.name" name="name" label="Nama router" placeholder="Core-1" />
        <p
          v-if="isVpnEdit"
          class="rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs text-gray-700 dark:border-gray-700 dark:bg-gray-800/60 dark:text-gray-300"
        >
          Alamat tunnel, port API, dan sambungan VPN diatur otomatis. Gunakan menu
          <span class="font-medium">Buat script baru</span> bila ingin mengganti port API atau
          kredensial VPN.
        </p>
        <div
          v-if="canMigrateToVpn && props.router"
          class="flex flex-col gap-3 rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs text-gray-700 sm:flex-row sm:items-center sm:justify-between dark:border-gray-700 dark:bg-gray-800/60 dark:text-gray-300"
        >
          <p>
            Ingin menyambungkan router ini lewat OpenVPN atau WireGuard Zyad? Secret pelanggan dan
            setup isolir tetap aman.
          </p>
          <BaseButton
            type="button"
            variant="secondary"
            class="min-h-11 shrink-0"
            @click="emit('migrate-vpn', props.router)"
          >
            Pindah ke VPN
          </BaseButton>
        </div>
        <div v-if="!isVpnEdit" class="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div class="sm:col-span-2">
            <TextField v-model="form.host" name="host" label="Host / IP" placeholder="10.0.0.1" />
          </div>
          <TextField v-model="form.port" name="port" label="Port API" type="number" />
        </div>
        <TextField v-model="form.username" name="username" label="Username API" />
        <TextField
          v-model="form.password"
          name="password"
          label="Password API"
          type="password"
          autocomplete="new-password"
          :placeholder="isEdit ? 'Kosongkan bila tidak diubah' : ''"
        />
        <label v-if="!isVpnEdit" class="flex items-center gap-2 text-sm">
          <input
            v-model="form.use_tls"
            type="checkbox"
            class="size-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
          />
          Gunakan TLS
        </label>
        <TextField
          v-if="!isVpnEdit && form.use_tls"
          v-model="form.tls_fingerprint"
          name="tls_fingerprint"
          label="Fingerprint TLS (opsional)"
        />

        <details
          v-if="!isVpnEdit"
          class="rounded-lg border p-3 text-sm text-gray-600 dark:text-gray-300"
        >
          <summary class="cursor-pointer font-medium">User API Mikrotik dengan hak minimum</summary>
          <div class="mt-2 space-y-2">
            <p>
              Zyad tidak membuat user di router. Buat sendiri user/grup khusus dengan policy
              minimum:
            </p>
            <ul class="list-disc pl-5">
              <li>API biner: <code>api</code>, <code>read</code>, <code>write</code></li>
              <li>
                REST: <code>rest-api</code>, <code>read</code>, <code>write</code> (service
                <code>www-ssl</code>/<code>www</code> aktif)
              </li>
              <li>
                <code>test</code>, <code>sensitive</code>, <code>policy</code>, <code>ftp</code>
                tidak dibutuhkan
              </li>
            </ul>
            <p>
              Batasi akses API lewat firewall router agar hanya bisa dijangkau dari alamat platform.
              Hak minimum ini belum terbukti dengan user non-full di lab.
            </p>
          </div>
        </details>

        <p v-if="errorMessage" class="text-sm text-red-600 dark:text-red-400" role="alert">
          {{ errorMessage }}
        </p>
        <label v-if="untrusted?.pinMismatch" class="flex items-center gap-2 text-sm">
          <input
            v-model="verified"
            type="checkbox"
            name="verified_fingerprint"
            class="size-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
          />
          Saya sudah memverifikasi fingerprint di router
        </label>
        <BaseButton
          v-if="untrusted"
          variant="secondary"
          :disabled="untrusted.pinMismatch && !verified"
          @click="pinFingerprint"
        >
          {{ untrusted.pinMismatch ? 'Ganti fingerprint' : 'Pakai fingerprint ini' }}
        </BaseButton>
        <div class="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <BaseButton variant="outline" @click="requestClose">Batal</BaseButton>
          <BaseButton type="submit" :disabled="pending">
            {{ pending ? 'Menyimpan...' : 'Simpan' }}
          </BaseButton>
        </div>
      </form>
    </div>
  </BaseModal>
</template>
