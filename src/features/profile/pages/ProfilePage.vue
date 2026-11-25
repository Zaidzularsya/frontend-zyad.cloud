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
      <ProfileView v-else :me="meQuery.data.value" :role-label="roleLabel" @edit="startEdit" />
    </template>
    <p v-else-if="meQuery.isError.value" class="text-sm text-red-600">Gagal memuat profil.</p>
    <p v-else class="text-sm text-gray-500">Memuat profil...</p>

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
