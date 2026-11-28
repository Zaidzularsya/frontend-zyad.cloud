<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Plus, RefreshCw, Save, UserCog } from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import {
  useAdminUserNotificationPreferencesQuery,
  useMyNotificationPreferencesQuery,
  useUpdateMyNotificationPreferencesMutation,
  useUpdateUserNotificationPreferencesMutation,
} from '@/features/notifications/api/notifications.queries'
import type {
  NotificationPreferenceResponse,
  PreferenceRowPayload,
} from '@/features/notifications/api/notifications.api'
import { useTenantStore } from '@/stores/tenant.store'

const props = withDefaults(defineProps<{ mode?: 'full' | 'self' }>(), { mode: 'full' })

const isSelf = props.mode === 'self'
const tenantStore = useTenantStore()

// Mode self (halaman profil): organisasi diambil dari tenant aktif, bukan input mentah.
// Tanpa tenant aktif, preferensi global (organization_id kosong) yang dipakai.
const selfOrgInput = ref('')
const selfOrgId = ref(isSelf ? (tenantStore.activeTenantId ?? '') : '')
if (isSelf) {
  watch(
    () => tenantStore.activeTenantId,
    (id) => {
      selfOrgId.value = id ?? ''
    },
  )
}

const selfCopy = isSelf
  ? {
      title: 'Preferensi notifikasi saya',
      description:
        'Atur notifikasi yang ingin kamu terima untuk organisasi yang sedang aktif. Isi jenis event lalu pilih kanalnya.',
      load: 'Muat ulang',
      eventPlaceholder: 'Jenis event',
      enabled: 'Aktif',
      remove: 'Hapus',
      empty: 'Belum ada preferensi. Tambah baris untuk mulai mengatur.',
      addRow: 'Tambah baris',
      save: 'Simpan preferensi',
      saving: 'Menyimpan...',
      loadedRows: 'Jumlah baris',
      loadError: 'Gagal memuat preferensi notifikasi.',
      saveError: 'Gagal menyimpan preferensi notifikasi.',
    }
  : {
      title: 'My preferences',
      description:
        'Edit preferensi notifikasi yang aktif untuk user login saat ini. Organization ID bisa dipakai jika environment kamu multi-tenant.',
      load: 'Load',
      eventPlaceholder: 'event type',
      enabled: 'Enabled',
      remove: 'Remove',
      empty: 'Belum ada preference. Load data lalu tambah baris baru.',
      addRow: 'Add row',
      save: 'Save preferences',
      saving: 'Saving...',
      loadedRows: 'Loaded rows',
      loadError: 'Gagal memuat self preferences.',
      saveError: 'Gagal menyimpan self preferences.',
    }
const selfRows = ref<PreferenceRowPayload[]>([])
const selfError = ref('')

const adminUserInput = ref('')
const adminOrgInput = ref('')
const adminUserId = ref('')
const adminOrgId = ref('')
const adminRows = ref<PreferenceRowPayload[]>([])
const adminError = ref('')

const selfQuery = useMyNotificationPreferencesQuery(selfOrgId)
const adminQuery = useAdminUserNotificationPreferencesQuery(adminUserId, adminOrgId)
const updateSelfMut = useUpdateMyNotificationPreferencesMutation()
const updateAdminMut = useUpdateUserNotificationPreferencesMutation()

const selfCount = computed(() => selfRows.value.length)
const adminCount = computed(() => adminRows.value.length)

function cloneRows(rows: NotificationPreferenceResponse[]) {
  return rows.map((row) => ({
    event_type: row.event_type,
    channel: row.channel,
    is_enabled: row.is_enabled,
  }))
}

watch(
  () => selfQuery.data.value,
  (rows) => {
    selfRows.value = rows ? cloneRows(rows) : []
  },
  { immediate: true },
)

watch(
  () => adminQuery.data.value,
  (rows) => {
    adminRows.value = rows ? cloneRows(rows) : []
  },
  { immediate: true },
)

function addRow(target: 'self' | 'admin') {
  const row: PreferenceRowPayload = {
    event_type: '',
    channel: 'email',
    is_enabled: true,
  }
  if (target === 'self') {
    selfRows.value = [...selfRows.value, row]
  } else {
    adminRows.value = [...adminRows.value, row]
  }
}

function removeRow(target: 'self' | 'admin', index: number) {
  if (target === 'self') {
    selfRows.value = selfRows.value.filter((_, rowIndex) => rowIndex !== index)
    return
  }
  adminRows.value = adminRows.value.filter((_, rowIndex) => rowIndex !== index)
}

async function loadSelf() {
  if (!isSelf) selfOrgId.value = selfOrgInput.value.trim()
  selfError.value = ''
  try {
    await selfQuery.refetch()
  } catch (error) {
    console.error(error)
    selfError.value = selfCopy.loadError
  }
}

async function loadAdmin() {
  adminUserId.value = adminUserInput.value.trim()
  adminOrgId.value = adminOrgInput.value.trim()
  adminError.value = ''
  try {
    await adminQuery.refetch()
  } catch (error) {
    console.error(error)
    adminError.value = 'Gagal memuat preferences user.'
  }
}

async function saveSelf() {
  selfError.value = ''
  try {
    await updateSelfMut.mutateAsync({
      organizationId: selfOrgId.value || undefined,
      payload: { preferences: selfRows.value },
    })
    await selfQuery.refetch()
  } catch (error) {
    console.error(error)
    selfError.value = selfCopy.saveError
  }
}

async function saveAdmin() {
  if (!adminUserId.value.trim()) {
    adminError.value = 'User ID wajib diisi.'
    return
  }
  adminError.value = ''
  try {
    await updateAdminMut.mutateAsync({
      userId: adminUserId.value,
      organizationId: adminOrgId.value || undefined,
      payload: { preferences: adminRows.value },
    })
    await adminQuery.refetch()
  } catch (error) {
    console.error(error)
    adminError.value = 'Gagal menyimpan preferences user.'
  }
}

function tone(enabled: boolean) {
  return enabled
    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
    : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'
}
</script>

<template>
  <div class="grid gap-6" :class="{ 'xl:grid-cols-2': props.mode === 'full' }">
    <BaseCard class="space-y-4">
      <div class="flex items-center gap-2">
        <UserCog class="size-5 text-brand-600" />
        <h2 class="text-lg font-semibold">{{ selfCopy.title }}</h2>
      </div>
      <p class="text-sm text-gray-500">{{ selfCopy.description }}</p>

      <div class="flex flex-col gap-3 sm:flex-row">
        <input
          v-if="!isSelf"
          v-model="selfOrgInput"
          type="text"
          placeholder="Organization ID (optional)"
          class="flex-1 rounded-lg border bg-white px-3 py-2.5 text-sm outline-none focus:border-brand-500 dark:bg-gray-950"
        />
        <BaseButton variant="secondary" @click="loadSelf">
          <RefreshCw class="size-4" /> {{ selfCopy.load }}
        </BaseButton>
      </div>

      <div class="space-y-3">
        <div
          v-for="(row, index) in selfRows"
          :key="`${row.event_type}:${row.channel}:${index}`"
          class="grid gap-3 rounded-2xl border bg-gray-50 p-4 dark:bg-gray-900 md:grid-cols-[1.2fr_0.8fr_auto]"
        >
          <input
            v-model="row.event_type"
            type="text"
            :placeholder="selfCopy.eventPlaceholder"
            class="rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 dark:bg-gray-950"
          />
          <select
            v-model="row.channel"
            class="rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 dark:bg-gray-950"
          >
            <option value="email">Email</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="in_app">In-app</option>
            <option value="discord">Discord</option>
          </select>
          <div class="flex items-center gap-2">
            <label
              class="flex items-center gap-2 rounded-lg border bg-white px-3 py-2 text-sm dark:bg-gray-950"
            >
              <input v-model="row.is_enabled" type="checkbox" class="rounded border-gray-300" />
              {{ selfCopy.enabled }}
            </label>
            <button
              class="rounded-lg border px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
              @click="removeRow('self', index)"
            >
              {{ selfCopy.remove }}
            </button>
          </div>
        </div>

        <div
          v-if="!selfRows.length"
          class="rounded-2xl border border-dashed p-8 text-center text-sm text-gray-500"
        >
          {{ selfCopy.empty }}
        </div>
      </div>

      <div class="flex flex-wrap gap-3">
        <BaseButton variant="secondary" @click="addRow('self')">
          <Plus class="size-4" /> {{ selfCopy.addRow }}
        </BaseButton>
        <BaseButton
          data-testid="save-self-preferences"
          :disabled="updateSelfMut.isPending.value"
          @click="saveSelf"
        >
          <Save class="size-4" />
          {{ updateSelfMut.isPending.value ? selfCopy.saving : selfCopy.save }}
        </BaseButton>
      </div>

      <p v-if="selfError" class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
        {{ selfError }}
      </p>

      <div class="rounded-xl border bg-gray-50 p-4 text-sm dark:bg-gray-900">
        <div class="flex items-center justify-between gap-3">
          <span class="text-gray-500">{{ selfCopy.loadedRows }}</span>
          <span class="rounded-full px-2.5 py-1 text-xs font-semibold" :class="tone(selfCount > 0)">
            {{ selfCount }}
          </span>
        </div>
      </div>
    </BaseCard>

    <BaseCard v-if="props.mode === 'full'" class="space-y-4">
      <div class="flex items-center gap-2">
        <UserCog class="size-5 text-brand-600" />
        <h2 class="text-lg font-semibold">Admin user override</h2>
      </div>
      <p class="text-sm text-gray-500">
        Override preferences untuk user tertentu tanpa keluar dari halaman management ini.
      </p>

      <div class="grid gap-3 md:grid-cols-2">
        <input
          v-model="adminUserInput"
          type="text"
          placeholder="User ID"
          class="rounded-lg border bg-white px-3 py-2.5 text-sm outline-none focus:border-brand-500 dark:bg-gray-950"
        />
        <input
          v-model="adminOrgInput"
          type="text"
          placeholder="Organization ID (optional)"
          class="rounded-lg border bg-white px-3 py-2.5 text-sm outline-none focus:border-brand-500 dark:bg-gray-950"
        />
      </div>
      <BaseButton variant="secondary" class="w-full justify-center" @click="loadAdmin">
        <RefreshCw class="size-4" /> Load user preferences
      </BaseButton>

      <div class="space-y-3">
        <div
          v-for="(row, index) in adminRows"
          :key="`${row.event_type}:${row.channel}:${index}`"
          class="grid gap-3 rounded-2xl border bg-gray-50 p-4 dark:bg-gray-900 md:grid-cols-[1.2fr_0.8fr_auto]"
        >
          <input
            v-model="row.event_type"
            type="text"
            placeholder="event type"
            class="rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 dark:bg-gray-950"
          />
          <select
            v-model="row.channel"
            class="rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 dark:bg-gray-950"
          >
            <option value="email">Email</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="in_app">In-app</option>
            <option value="discord">Discord</option>
          </select>
          <div class="flex items-center gap-2">
            <label
              class="flex items-center gap-2 rounded-lg border bg-white px-3 py-2 text-sm dark:bg-gray-950"
            >
              <input v-model="row.is_enabled" type="checkbox" class="rounded border-gray-300" />
              Enabled
            </label>
            <button
              class="rounded-lg border px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
              @click="removeRow('admin', index)"
            >
              Remove
            </button>
          </div>
        </div>

        <div
          v-if="!adminRows.length"
          class="rounded-2xl border border-dashed p-8 text-center text-sm text-gray-500"
        >
          Masukkan user ID lalu load untuk mulai edit preference user.
        </div>
      </div>

      <div class="flex flex-wrap gap-3">
        <BaseButton variant="secondary" @click="addRow('admin')">
          <Plus class="size-4" /> Add row
        </BaseButton>
        <BaseButton :disabled="updateAdminMut.isPending.value" @click="saveAdmin">
          <Save class="size-4" />
          {{ updateAdminMut.isPending.value ? 'Saving...' : 'Save user preferences' }}
        </BaseButton>
      </div>

      <p v-if="adminError" class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
        {{ adminError }}
      </p>

      <div class="rounded-xl border bg-gray-50 p-4 text-sm dark:bg-gray-900">
        <div class="flex items-center justify-between gap-3">
          <span class="text-gray-500">Loaded rows</span>
          <span
            class="rounded-full px-2.5 py-1 text-xs font-semibold"
            :class="tone(adminCount > 0)"
          >
            {{ adminCount }}
          </span>
        </div>
      </div>
    </BaseCard>
  </div>
</template>
