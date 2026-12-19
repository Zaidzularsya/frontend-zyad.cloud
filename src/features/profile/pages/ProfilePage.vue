<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'

import PageHeader from '@/components/common/PageHeader.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import { useMeQuery } from '@/features/profile/api/profile.queries'
import ProfileEditForm from '@/features/profile/components/ProfileEditForm.vue'
import ProfileView from '@/features/profile/components/ProfileView.vue'
import { useAuthStore } from '@/stores/auth.store'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const meQuery = useMeQuery()

const isPlatformMode = computed(() => route.path.startsWith('/platform'))
const accountRoute = computed(() => (isPlatformMode.value ? 'platform-account' : 'account'))

function formatRole(role?: string): string {
  if (!role) return ''
  if (role === 'organization_owner') return 'Owner'
  if (role === 'admin') return 'Admin'
  const text = role.replace(/_/g, ' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}
const roleLabel = computed(() => formatRole(auth.user?.roles?.[0]))

const editing = ref(false)
const dirty = ref(false)
const confirmOpen = ref(false)
// Tujuan navigasi yang ditahan; null berarti dialog berasal dari tombol Batal.
const pendingPath = ref<string | null>(null)

async function startEdit(field?: string) {
  editing.value = true
  if (!field) return
  await nextTick()
  document.querySelector<HTMLElement>(`[name="${field}"]`)?.focus()
}

function exitEdit() {
  dirty.value = false
  editing.value = false
}

function onCancel() {
  if (dirty.value) {
    pendingPath.value = null
    confirmOpen.value = true
  } else {
    exitEdit()
  }
}

function confirmDiscard() {
  const target = pendingPath.value
  confirmOpen.value = false
  pendingPath.value = null
  exitEdit()
  if (target) void router.push(target)
}

function keepEditing() {
  confirmOpen.value = false
  pendingPath.value = null
}

onBeforeRouteLeave((to) => {
  if (!dirty.value) return true
  // Logout membersihkan sesi lalu menuju login; jangan ditahan (sesi sudah hilang).
  if (!auth.user || to.name === 'login' || to.meta.guestOnly) return true
  pendingPath.value = to.fullPath
  confirmOpen.value = true
  return false
})
</script>

<template>
  <div class="space-y-6">
    <PageHeader title="Profil" description="Identitas dan informasi profil kamu." />

    <template v-if="meQuery.data.value">
      <ProfileEditForm
        v-if="editing"
        :me="meQuery.data.value"
        :account-route="accountRoute"
        @saved="exitEdit"
        @cancel="onCancel"
        @dirty-change="dirty = $event"
      />
      <ProfileView
        v-else
        :me="meQuery.data.value"
        :role-label="roleLabel"
        :account-route="accountRoute"
        @edit="startEdit"
      />
    </template>
    <div
      v-else-if="meQuery.isError.value"
      class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50/70 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
    >
      <span>Gagal memuat profil. Periksa koneksi lalu coba lagi.</span>
      <button
        type="button"
        class="rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-800 dark:bg-gray-900 dark:text-red-300"
        @click="meQuery.refetch?.()"
      >
        Muat ulang
      </button>
    </div>
    <div v-else class="space-y-4" aria-busy="true" aria-label="Memuat profil...">
      <div
        class="h-48 animate-pulse rounded-2xl border bg-gray-100/80 dark:border-gray-800 dark:bg-gray-900/60"
      />
      <div class="grid gap-4 md:grid-cols-2">
        <div
          class="h-44 animate-pulse rounded-2xl border bg-gray-100/80 dark:border-gray-800 dark:bg-gray-900/60"
        />
        <div
          class="h-44 animate-pulse rounded-2xl border bg-gray-100/80 dark:border-gray-800 dark:bg-gray-900/60"
        />
      </div>
    </div>

    <ConfirmDialog
      :open="confirmOpen"
      title="Buang perubahan?"
      message="Perubahan profil yang belum disimpan akan hilang."
      confirm-label="Buang"
      cancel-label="Lanjut mengedit"
      tone="danger"
      @confirm="confirmDiscard"
      @cancel="keepEditing"
    />
  </div>
</template>
