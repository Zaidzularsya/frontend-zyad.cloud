<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { Plus } from 'lucide-vue-next'

import PageHeader from '@/components/common/PageHeader.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import DataPagination from '@/components/ui/DataPagination.vue'
import { useToast } from '@/components/ui/toast'
import {
  useCheckRouterMutation,
  useDeleteRouterMutation,
  useEnableRouterVpnMutation,
  useRouterQuery,
  useRoutersQuery,
  useSetupCleanupMutation,
  useVpnConfigQuery,
  useVpnScriptMutation,
} from '@/features/mikrotik/api/mikrotik.queries'
import AllowlistHealthWarning from '@/features/mikrotik/components/AllowlistHealthWarning.vue'
import RowActionMenu, { type RowActionItem } from '@/features/mikrotik/components/RowActionMenu.vue'
import RouterSecretCount from '@/features/mikrotik/components/RouterSecretCount.vue'
import RouterFormModal from '@/features/mikrotik/components/RouterFormModal.vue'
import RouterVpnScript from '@/features/mikrotik/components/RouterVpnScript.vue'
import SetupPlanModal from '@/features/mikrotik/components/SetupPlanModal.vue'
import type {
  Router,
  RouterOsVersion,
  VpnProtocol,
  VpnScriptResult,
} from '@/features/mikrotik/types'
import { apiErrorCode, checkStatusLabel, routerActionError } from '@/features/mikrotik/utils/errors'
import { relativeTime } from '@/features/mikrotik/utils/format'
import {
  routerVpnVersion,
  routerVpnVersionUnknown,
  vpnCleanupScriptForVersion,
} from '@/features/mikrotik/utils/vpn-cleanup-script'
import { useAuthStore } from '@/stores/auth.store'

const auth = useAuthStore()
const toast = useToast()
const route = useRoute()
const router = useRouter()

const canCreate = computed(() => auth.can('mikrotik_router.create'))
const canUpdate = computed(() => auth.can('mikrotik_router.update'))
const canDelete = computed(() => auth.can('mikrotik_router.delete'))
const canSetup = computed(() => auth.can('mikrotik_router.setup'))

const vpnConfigQuery = useVpnConfigQuery(canUpdate)
const vpnEnabled = computed(() => Boolean(vpnConfigQuery.data.value?.enabled))

const page = ref(1)
const perPage = ref(20)
watch(perPage, () => (page.value = 1))
const params = computed(() => ({ page: page.value, per_page: perPage.value }))
const hasVpnRouter = ref(false)
const listRefetchInterval = computed<number | false>(() => (hasVpnRouter.value ? 30_000 : false))
const listQuery = useRoutersQuery(params, ref(true), listRefetchInterval)
const routers = computed(() => listQuery.data.value?.data ?? [])
watch(
  routers,
  (list) => {
    hasVpnRouter.value = list.some((r) => Boolean(r.vpn))
  },
  { immediate: true },
)
const total = computed(() => listQuery.data.value?.meta?.total ?? 0)

const ACTION_DESCRIPTIONS = {
  edit: 'Ganti nama, host, port, atau kredensial router.',
  vpnEdit: 'Ganti nama atau kredensial API router VPN.',
  vpnMigrate:
    'Sambungkan router ini lewat VPN hub (OpenVPN/WireGuard) tanpa menghapus secret atau setup isolir.',
  vpnScript:
    'Buat kredensial dan script VPN baru. Sambungan router ini putus sampai script baru ditempel.',
  cleanup:
    'Hapus profile, pool, address-list, dan aturan firewall isolir buatan Zyad dari router. Ditolak bila masih ada secret yang memakai profile isolir.',
  delete:
    'Hapus router dari Zyad. Konfigurasi di router tidak diubah. Ditolak bila masih ada secret terisolir atau tugas isolir yang berjalan.',
}

function menuItemsFor(r: Router): RowActionItem[] {
  const items: RowActionItem[] = []
  if (canUpdate.value)
    items.push({
      key: 'edit',
      label: 'Ubah',
      description: r.vpn ? ACTION_DESCRIPTIONS.vpnEdit : ACTION_DESCRIPTIONS.edit,
    })
  if (canUpdate.value && !r.vpn && vpnEnabled.value)
    items.push({
      key: 'vpn-migrate',
      label: 'Pindah ke VPN',
      description: ACTION_DESCRIPTIONS.vpnMigrate,
    })
  if (canUpdate.value && r.vpn)
    items.push({
      key: 'vpn-script',
      label: 'Buat script baru',
      description: ACTION_DESCRIPTIONS.vpnScript,
    })
  if (canSetup.value)
    items.push({ key: 'cleanup', label: 'Bersihkan', description: ACTION_DESCRIPTIONS.cleanup })
  if (canDelete.value)
    items.push({
      key: 'delete',
      label: 'Hapus',
      description: ACTION_DESCRIPTIONS.delete,
      destructive: true,
    })
  return items
}

function onRowAction(r: Router, key: string) {
  if (key === 'edit') openEdit(r)
  else if (key === 'vpn-migrate') openMigrateVpn(r)
  else if (key === 'vpn-script') openRotate(r)
  else if (key === 'cleanup') cleanupTarget.value = r
  else if (key === 'delete') openDelete(r)
}

const checkMutation = useCheckRouterMutation()
const deleteMutation = useDeleteRouterMutation()
const cleanupMutation = useSetupCleanupMutation()
const enableVpnMutation = useEnableRouterVpnMutation()
const vpnScriptMutation = useVpnScriptMutation()
const checkingId = ref('')

async function check(r: Router) {
  checkingId.value = r.id
  try {
    await checkMutation.mutateAsync(r.id)
  } catch (error) {
    toast.error(routerActionError(error))
  } finally {
    checkingId.value = ''
  }
}

function statusLabel(r: Router) {
  if (r.vpn) {
    if (r.vpn.connected) {
      if (r.last_check_status && r.last_check_status !== 'ok') {
        return {
          text: checkStatusLabel(r.last_check_status),
          cls: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200',
        }
      }
      return {
        text: 'Terhubung',
        cls: 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200',
      }
    }
    if (!r.vpn.last_connected_at) {
      return {
        text: 'Menunggu script',
        cls: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
      }
    }
    const since = r.vpn.last_seen_at ?? r.vpn.last_connected_at
    return {
      text: `Terputus sejak ${relativeTime(since)}`,
      cls: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200',
    }
  }
  if (!r.last_check_status)
    return {
      text: 'Belum dicek',
      cls: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
    }
  return r.last_check_status === 'ok'
    ? {
        text: 'Terhubung',
        cls: 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200',
      }
    : {
        text: checkStatusLabel(r.last_check_status),
        cls: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-200',
      }
}

// --- form ---
const formOpen = ref(false)
const editing = ref<Router | null>(null)
function openCreate() {
  editing.value = null
  formOpen.value = true
}
function openEdit(r: Router) {
  editing.value = r
  formOpen.value = true
}
function onSaved() {
  formOpen.value = false
  toast.success('Router disimpan.')
}
function onVpnDone() {
  formOpen.value = false
  void router.push({ name: 'mikrotik-accounts' })
}

// --- setup ---
const setupTarget = ref<Router | null>(null)
function onApplied() {
  setupTarget.value = null
  toast.success('Setup isolir diterapkan.')
}

// Dari checklist (?setup=1[&router_id=]): buka dialog setup sekali saja setelah router dan izin siap.
// Router yang tidak ada di halaman aktif diambil lewat GET /routers/:id.
const setupHint = ref(false)
let setupHandled = false
const wantedId = computed(() =>
  typeof route.query.router_id === 'string' ? route.query.router_id : '',
)
const fetchWanted = ref(false)
const wantedQuery = useRouterQuery(wantedId, fetchWanted)
watch(
  [
    routers,
    canSetup,
    () => route.query.setup,
    wantedId,
    () => wantedQuery.data.value,
    () => wantedQuery.isError.value,
  ],
  () => {
    if (setupHandled || !route.query.setup || !canSetup.value || listQuery.isLoading.value) return
    if (!listQuery.data.value) return
    const match = wantedId.value ? routers.value.find((r) => r.id === wantedId.value) : undefined
    if (match) {
      setupHandled = true
      setupTarget.value = match
      return
    }
    if (wantedId.value) {
      if (wantedQuery.data.value) {
        setupHandled = true
        setupTarget.value = wantedQuery.data.value
      } else if (wantedQuery.isError.value) {
        setupHandled = true
        setupHint.value = true
      } else {
        fetchWanted.value = true
      }
      return
    }
    setupHandled = true
    if (routers.value.length === 1 && total.value <= 1) setupTarget.value = routers.value[0]!
    else setupHint.value = true
  },
  { immediate: true },
)

// --- cleanup ---
const cleanupTarget = ref<Router | null>(null)
async function confirmCleanup() {
  const target = cleanupTarget.value
  if (!target) return
  try {
    await cleanupMutation.mutateAsync(target.id)
    toast.success('Objek zyad dibersihkan dari router.')
    cleanupTarget.value = null
  } catch (error) {
    toast.error(routerActionError(error))
  }
}

// --- delete ---
const deleteTarget = ref<Router | null>(null)
const deleteBlocked = ref('')
const deleteCleanupBox = ref<HTMLTextAreaElement | null>(null)
const deleteCopyStatus = ref<'idle' | 'copied' | 'manual'>('idle')
const deleteCleanupVersion = ref<RouterOsVersion>('v7')
const deleteCleanupVersionUnknown = computed(() =>
  deleteTarget.value ? routerVpnVersionUnknown(deleteTarget.value) : false,
)
const deleteCleanupScript = computed(() =>
  deleteTarget.value?.vpn ? vpnCleanupScriptForVersion(deleteCleanupVersion.value) : '',
)
function openDelete(r: Router) {
  deleteBlocked.value = ''
  deleteCopyStatus.value = 'idle'
  deleteCleanupVersion.value = routerVpnVersion(r)
  deleteTarget.value = r
}
async function copyDeleteCleanupScript() {
  const script = deleteCleanupScript.value
  if (!script) return
  try {
    await navigator.clipboard.writeText(script)
    deleteCopyStatus.value = 'copied'
  } catch {
    deleteCleanupBox.value?.focus()
    deleteCleanupBox.value?.select()
    deleteCopyStatus.value = 'manual'
  }
}
async function confirmDelete() {
  const target = deleteTarget.value
  if (!target) return
  deleteBlocked.value = ''
  try {
    await deleteMutation.mutateAsync(target.id)
    toast.success('Router dihapus.')
    deleteTarget.value = null
  } catch (error) {
    if (apiErrorCode(error) === 'MIKROTIK_ROUTER_HAS_ISOLATED_SECRETS') {
      deleteBlocked.value = routerActionError(error)
    } else {
      toast.error(routerActionError(error))
    }
    deleteTarget.value = null
  }
}

// --- migrate / rotate VPN script ---
const vpnDialogMode = ref<'rotate' | 'migrate'>('rotate')
const rotateTarget = ref<Router | null>(null)
const rotateVersion = ref<RouterOsVersion>('v7')
const rotateProtocol = ref<VpnProtocol>('wireguard')
const rotatePort = ref('8728')
const rotatedResult = ref<VpnScriptResult | null>(null)
const rotatedVersion = ref<RouterOsVersion>('v7')
const rotatedConnected = ref(false)
const confirmCloseRotated = ref(false)

const vpnDialogPending = computed(
  () => vpnScriptMutation.isPending.value || enableVpnMutation.isPending.value,
)

function openRotate(r: Router) {
  vpnDialogMode.value = 'rotate'
  rotateTarget.value = r
  rotateVersion.value = routerVpnVersion(r)
  rotateProtocol.value = rotateVersion.value === 'v6' ? 'openvpn' : (r.vpn?.protocol ?? 'wireguard')
  rotatePort.value = String(r.port || 8728)
}

function openMigrateVpn(r: Router) {
  formOpen.value = false
  vpnDialogMode.value = 'migrate'
  rotateTarget.value = r
  rotateVersion.value = r.routeros_version?.startsWith('6') ? 'v6' : 'v7'
  rotateProtocol.value = rotateVersion.value === 'v6' ? 'openvpn' : 'wireguard'
  rotatePort.value = r.api_type === 'binary' && !r.use_tls && r.port > 0 ? String(r.port) : '8728'
}

watch(rotateVersion, (v) => {
  if (v === 'v6') rotateProtocol.value = 'openvpn'
})

async function confirmRotate() {
  const target = rotateTarget.value
  if (!target || vpnDialogPending.value) return
  try {
    const parsedPort = Number(rotatePort.value)
    const version = rotateVersion.value
    const payload = {
      version,
      protocol: version === 'v6' ? ('openvpn' as const) : rotateProtocol.value,
      port: Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : undefined,
    }
    const result =
      vpnDialogMode.value === 'migrate'
        ? await enableVpnMutation.mutateAsync({ id: target.id, payload })
        : await vpnScriptMutation.mutateAsync({ id: target.id, payload })
    enableVpnMutation.reset()
    vpnScriptMutation.reset()
    rotateTarget.value = null
    rotatedVersion.value = version
    rotatedConnected.value = false
    confirmCloseRotated.value = false
    rotatedResult.value = result
  } catch (error) {
    toast.error(routerActionError(error))
  }
}

async function retryRotatedOpenVpn() {
  const current = rotatedResult.value
  if (!current || vpnScriptMutation.isPending.value) return
  try {
    const next = await vpnScriptMutation.mutateAsync({
      id: current.router.id,
      payload: { version: 'v7', protocol: 'openvpn', port: current.router.port },
    })
    vpnScriptMutation.reset()
    rotatedResult.value = next
    rotatedVersion.value = 'v7'
    rotatedConnected.value = false
    confirmCloseRotated.value = false
  } catch (error) {
    toast.error(routerActionError(error))
  }
}

function requestCloseRotated() {
  if (rotatedResult.value && !rotatedConnected.value) {
    confirmCloseRotated.value = true
    return
  }
  closeRotatedScript()
}

function closeRotatedScript() {
  rotatedResult.value = null
  rotatedConnected.value = false
  confirmCloseRotated.value = false
  vpnScriptMutation.reset()
}

function onRotatedDone() {
  closeRotatedScript()
  void router.push({ name: 'mikrotik-accounts' })
}
</script>

<template>
  <div class="min-w-0 max-w-full space-y-6">
    <PageHeader title="Router" description="Daftar router Mikrotik milik organisasi.">
      <BaseButton v-if="canCreate" @click="openCreate">
        <Plus class="size-4" aria-hidden="true" /> Tambah Router
      </BaseButton>
    </PageHeader>

    <div
      v-if="deleteBlocked"
      class="rounded-lg bg-amber-100 p-4 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200"
      role="alert"
    >
      {{ deleteBlocked }}
      <button type="button" class="ml-2 underline" @click="deleteBlocked = ''">Tutup</button>
      <RouterLink
        :to="{ name: 'mikrotik-isolation', query: { tab: 'tasks' } }"
        class="font-medium underline"
      >
        Lihat tugas isolir
      </RouterLink>
    </div>

    <p v-if="setupHint" class="text-sm text-brand-600" role="status">
      Pilih router lalu klik Setup isolir.
    </p>

    <p class="text-sm text-gray-500 dark:text-gray-400">
      Redirect ke halaman bayar bersifat best-effort: pelanggan terisolir pasti terputus dari
      layanan, tetapi pengalihan otomatis ke halaman bayar tidak dijamin di semua perangkat.
    </p>

    <BaseCard class="min-w-0 overflow-hidden">
      <p v-if="listQuery.isLoading.value" class="text-sm text-gray-500">Memuat...</p>
      <div v-else-if="listQuery.isError.value" class="flex items-center gap-3 text-sm" role="alert">
        <p class="text-red-600">Gagal memuat router. Coba lagi.</p>
        <BaseButton variant="outline" @click="listQuery.refetch()">Coba lagi</BaseButton>
      </div>
      <p v-else-if="!routers.length" class="text-sm text-gray-500">Belum ada router terdaftar.</p>
      <div v-else class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="text-gray-500">
            <tr>
              <th class="py-2 pr-4 font-medium">Nama</th>
              <th class="py-2 pr-4 font-medium">Host</th>
              <th class="py-2 pr-4 font-medium">Koneksi</th>
              <th class="py-2 pr-4 font-medium">RouterOS</th>
              <th class="py-2 pr-4 font-medium">API</th>
              <th class="py-2 pr-4 font-medium">Isolir</th>
              <th class="py-2 pr-4 font-medium">Secret</th>
              <th class="py-2 font-medium"><span class="sr-only">Aksi</span></th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
            <tr v-for="r in routers" :key="r.id" :data-router="r.id">
              <td class="py-2 pr-4 font-medium">{{ r.name }}</td>
              <td class="py-2 pr-4 font-mono text-xs">{{ r.host }}:{{ r.port }}</td>
              <td class="py-2 pr-4">
                <div class="flex flex-wrap items-center gap-2">
                  <span
                    class="whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium"
                    :class="statusLabel(r).cls"
                  >
                    {{ statusLabel(r).text }}
                  </span>
                  <BaseButton
                    variant="outline"
                    class="!px-2 !py-1 !text-xs"
                    :disabled="checkingId === r.id"
                    @click="check(r)"
                  >
                    {{ checkingId === r.id ? 'Mengecek...' : 'Cek koneksi' }}
                  </BaseButton>
                </div>
              </td>
              <td class="py-2 pr-4">{{ r.routeros_version || '-' }}</td>
              <td class="py-2 pr-4">{{ r.api_type }}</td>
              <td class="py-2 pr-4">
                <span
                  class="whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium"
                  :class="
                    r.isolir_ready
                      ? 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200'
                  "
                >
                  {{ r.isolir_ready ? 'Siap' : 'Belum siap' }}
                </span>
                <AllowlistHealthWarning :router-id="r.id" :ready="r.isolir_ready" />
              </td>
              <td class="py-2 pr-4">
                <RouterSecretCount :router-id="r.id" />
              </td>
              <td class="py-2 text-right whitespace-nowrap">
                <BaseButton
                  v-if="canSetup"
                  :variant="r.isolir_ready ? 'outline' : 'secondary'"
                  class="!px-2 !py-1 !text-xs"
                  @click="setupTarget = r"
                >
                  {{ r.isolir_ready ? 'Periksa setup' : 'Setup isolir' }}
                </BaseButton>
                <RowActionMenu
                  v-if="menuItemsFor(r).length"
                  class="ml-1 align-middle"
                  :items="menuItemsFor(r)"
                  :label="`Aksi lain untuk ${r.name}`"
                  @select="(key) => onRowAction(r, key)"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <DataPagination
        v-if="!listQuery.isLoading.value && !listQuery.isError.value && routers.length"
        v-model:page="page"
        v-model:per-page="perPage"
        :total="total"
        item-label="router"
      />
    </BaseCard>

    <RouterFormModal
      :open="formOpen"
      :router="editing"
      @close="formOpen = false"
      @saved="onSaved"
      @vpn-done="onVpnDone"
      @migrate-vpn="openMigrateVpn"
    />
    <SetupPlanModal
      v-if="setupTarget"
      :open="Boolean(setupTarget)"
      :router="setupTarget"
      @close="setupTarget = null"
      @applied="onApplied"
    />

    <ConfirmDialog
      :open="Boolean(cleanupTarget)"
      title="Bersihkan setup isolir"
      message="Hanya objek yang dikelola zyad (profile, pool, rule, address-list isolir) yang dihapus dari router. Objek lain dan PPP secret tidak disentuh. Pembersihan ditolak bila masih ada secret yang memakai profile isolir."
      confirm-label="Bersihkan"
      tone="danger"
      :loading="cleanupMutation.isPending.value"
      @confirm="confirmCleanup"
      @cancel="cleanupTarget = null"
    />

    <ConfirmDialog
      :open="Boolean(rotateTarget)"
      :title="vpnDialogMode === 'migrate' ? 'Pindah router ke VPN' : 'Buat script VPN baru'"
      :message="
        vpnDialogMode === 'migrate'
          ? 'Router akan dihubungkan lewat VPN hub Zyad. Alamat host, user API, dan TLS akan diganti otomatis, sedangkan secret pelanggan dan setup isolir tetap dipertahankan.'
          : 'Sambungan router ini putus sampai script baru ditempel. Kredensial VPN dan user API lama akan diganti.'
      "
      :confirm-label="vpnDialogMode === 'migrate' ? 'Buat script VPN' : 'Buat script baru'"
      :tone="vpnDialogMode === 'migrate' ? 'default' : 'danger'"
      :loading="vpnDialogPending"
      @confirm="confirmRotate"
      @cancel="rotateTarget = null"
    >
      <div v-if="rotateTarget" class="mt-4 space-y-3">
        <fieldset class="space-y-1.5">
          <legend class="text-xs font-medium text-gray-700 dark:text-gray-300">
            Versi RouterOS
          </legend>
          <div class="flex flex-wrap gap-3">
            <label class="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
              <input v-model="rotateVersion" type="radio" value="v7" name="rotate_version" />
              RouterOS v7
            </label>
            <label class="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
              <input v-model="rotateVersion" type="radio" value="v6" name="rotate_version" />
              RouterOS v6
            </label>
          </div>
        </fieldset>

        <fieldset v-if="rotateVersion === 'v7'" class="space-y-1.5">
          <legend class="text-xs font-medium text-gray-700 dark:text-gray-300">Protokol VPN</legend>
          <div class="flex flex-wrap gap-3">
            <label class="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
              <input
                v-model="rotateProtocol"
                type="radio"
                value="wireguard"
                name="rotate_protocol"
              />
              WireGuard (utama)
            </label>
            <label class="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
              <input v-model="rotateProtocol" type="radio" value="openvpn" name="rotate_protocol" />
              OpenVPN (cadangan)
            </label>
          </div>
        </fieldset>

        <div>
          <label
            for="rotate-api-port"
            class="block text-xs font-medium text-gray-700 dark:text-gray-300"
          >
            Port API router
          </label>
          <input
            id="rotate-api-port"
            v-model="rotatePort"
            type="number"
            min="1"
            max="65535"
            class="mt-1 w-32 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100"
          />
        </div>
      </div>
    </ConfirmDialog>

    <BaseModal
      :open="Boolean(rotatedResult)"
      title="Tempel script di router"
      width-class="max-w-xl"
      @close="requestCloseRotated"
    >
      <div v-if="rotatedResult" class="space-y-4">
        <RouterVpnScript
          :router-id="rotatedResult.router.id"
          :script="rotatedResult.script"
          :version="rotatedVersion"
          :protocol="rotatedResult.router.vpn?.protocol"
          :retrying="vpnScriptMutation.isPending.value"
          @connected-change="(v) => (rotatedConnected = v)"
          @retry-openvpn="retryRotatedOpenVpn"
          @done="onRotatedDone"
        />

        <div
          v-if="confirmCloseRotated"
          class="space-y-3 rounded-lg border border-amber-300 bg-amber-100 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200"
          role="alertdialog"
          aria-label="Konfirmasi tutup script"
        >
          <p class="font-medium">Tutup sebelum router tersambung?</p>
          <p>
            Script ini tidak bisa dilihat lagi setelah dialog ditutup. Anda masih bisa membuat
            script baru dari menu router.
          </p>
          <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <BaseButton variant="secondary" @click="confirmCloseRotated = false">
              Kembali ke script
            </BaseButton>
            <BaseButton variant="danger" @click="closeRotatedScript">
              Tutup dan hapus script
            </BaseButton>
          </div>
        </div>

        <div v-else-if="!rotatedConnected" class="flex justify-end pt-1">
          <BaseButton variant="outline" @click="requestCloseRotated">Tutup</BaseButton>
        </div>
      </div>
    </BaseModal>

    <ConfirmDialog
      :open="Boolean(deleteTarget)"
      title="Hapus router"
      :message="`Router ${deleteTarget?.name ?? ''} akan dihapus dari Zyad. Konfigurasi di router tidak diubah.`"
      confirm-label="Hapus"
      tone="danger"
      :loading="deleteMutation.isPending.value"
      @confirm="confirmDelete"
      @cancel="deleteTarget = null"
    >
      <div v-if="deleteCleanupScript" class="mt-4 space-y-2">
        <p class="text-xs text-gray-700 dark:text-gray-300">
          Untuk menghapus konfigurasi VPN buatan Zyad di router ini, jalankan script pembersih
          berikut di Winbox &gt; New Terminal:
        </p>
        <fieldset v-if="deleteCleanupVersionUnknown" class="space-y-1">
          <legend class="text-xs font-medium text-gray-700 dark:text-gray-300">
            Versi RouterOS belum terdeteksi. Pilih versi router Anda:
          </legend>
          <div class="flex flex-wrap gap-3">
            <label class="flex min-h-11 cursor-pointer items-center gap-2 text-xs">
              <input
                v-model="deleteCleanupVersion"
                type="radio"
                value="v7"
                name="delete_cleanup_version"
              />
              RouterOS v7
            </label>
            <label class="flex min-h-11 cursor-pointer items-center gap-2 text-xs">
              <input
                v-model="deleteCleanupVersion"
                type="radio"
                value="v6"
                name="delete_cleanup_version"
              />
              RouterOS v6
            </label>
          </div>
        </fieldset>
        <textarea
          ref="deleteCleanupBox"
          readonly
          rows="5"
          :value="deleteCleanupScript"
          aria-label="Script pembersih VPN"
          class="w-full rounded-lg border border-gray-300 bg-gray-50 p-2.5 font-mono text-xs text-gray-900 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100"
        />
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-xs text-gray-600 dark:text-gray-300" role="status">
            <template v-if="deleteCopyStatus === 'copied'">Script pembersih disalin.</template>
            <template v-else-if="deleteCopyStatus === 'manual'">
              Clipboard diblokir browser. Script sudah dipilih, tekan Ctrl+C untuk menyalin.
            </template>
          </span>
          <BaseButton
            variant="outline"
            class="!px-2.5 !py-1.5 !text-xs"
            @click="copyDeleteCleanupScript"
          >
            Salin script pembersih
          </BaseButton>
        </div>
      </div>
    </ConfirmDialog>
  </div>
</template>
