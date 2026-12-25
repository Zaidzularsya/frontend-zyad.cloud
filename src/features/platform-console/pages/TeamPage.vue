<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useQuery } from '@tanstack/vue-query'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import TabBar from '@/components/ui/TabBar.vue'
import { useToast } from '@/components/ui/toast'
import { rbacApi, type RoleResponse } from '@/features/rbac/api/rbac.api'
import { useAuthStore } from '@/stores/auth.store'
import type { User } from '@/types/user'
import { platformRoleLabel } from '../access'
import { PLATFORM_ROLE_SLUGS } from '../api/team.api'
import { useStaffQuery, useTeamMutations } from '../api/team.queries'

const SUPER_ADMIN = 'super_admin'
const SELF_REVOKE_NOTE = 'Anda tidak bisa mencabut peran Super Admin dari akun sendiri'

const auth = useAuthStore()
const toast = useToast()
const tab = ref('staff')
const tabs = [
  { key: 'staff', label: 'Staf' },
  { key: 'roles', label: 'Peran' },
]

const canAssign = computed(() => auth.can('role.assign'))
const canInvite = computed(() => auth.can('user.create') && auth.can('role.assign'))
const canSetStatus = computed(() => auth.can('user.update_status'))

const staffQuery = useStaffQuery()
const rolesQuery = useQuery({
  queryKey: ['platform-console', 'team', 'roles'],
  queryFn: () => rbacApi.listRoles(),
})
const matrixQuery = useQuery({
  queryKey: ['platform-console', 'team', 'matrix'],
  queryFn: () => rbacApi.getPermissionMatrix(),
  enabled: computed(() => tab.value === 'roles'),
})
const m = useTeamMutations()

const platformRoles = computed(() => {
  const bySlug = new Map((rolesQuery.data.value ?? []).map((r) => [r.slug, r]))
  return PLATFORM_ROLE_SLUGS.flatMap((slug) => {
    const role = bySlug.get(slug)
    return role ? [{ ...role, label: platformRoleLabel([slug]) ?? role.name }] : []
  })
})
const roleBySlug = (slug: string) => platformRoles.value.find((r) => r.slug === slug)

function heldSlugs(user: User): string[] {
  return PLATFORM_ROLE_SLUGS.filter((s) => user.roles.includes(s))
}
function assignable(user: User) {
  const held = heldSlugs(user)
  return platformRoles.value.filter((r) => !held.includes(r.slug as never))
}
const labelOf = (slug: string) => platformRoleLabel([slug]) ?? slug
const isSelf = (user: User) => user.id === auth.user?.id

const PROTECTED_MESSAGE = 'Akun staf platform hanya dapat diubah oleh Super Admin.'
const FORBIDDEN_MESSAGE = 'Anda tidak punya izin untuk tindakan ini.'
// Pesan backend berbahasa Inggris tidak ditampilkan; hanya kode yang dikenal dipetakan.
function errorMessage(error: unknown, fallback: string): string {
  const response = (
    error as { response?: { status?: number; data?: { error?: { code?: string } } } } | null
  )?.response
  if (response?.data?.error?.code === 'PLATFORM_STAFF_PROTECTED') return PROTECTED_MESSAGE
  if (response?.status === 403) return FORBIDDEN_MESSAGE
  return fallback
}

async function onAssign(user: User, event: Event) {
  const select = event.target as HTMLSelectElement
  const roleId = select.value
  if (!roleId) return
  try {
    await m.assignRole.mutateAsync({ userId: user.id, roleId })
    toast.success('Peran ditambahkan.')
  } catch (e) {
    toast.error(errorMessage(e, 'Gagal menambahkan peran.'))
  } finally {
    select.value = ''
  }
}

// Konfirmasi cabut peran.
const revokeTarget = ref<{ user: User; slug: string } | null>(null)
// Teks dialog tetap terisi selama animasi/penutupan.
const lastRevoke = ref<{ user: User; slug: string } | null>(null)
watch(revokeTarget, (v) => {
  if (v) lastRevoke.value = v
})
async function confirmRevoke() {
  const target = revokeTarget.value
  if (!target) return
  const role = roleBySlug(target.slug)
  if (!role) {
    toast.error('Peran tidak ditemukan. Muat ulang halaman lalu coba lagi.')
    revokeTarget.value = null
    return
  }
  try {
    await m.revokeRole.mutateAsync({ userId: target.user.id, roleId: role.id })
    toast.success('Peran dicabut.')
  } catch (e) {
    toast.error(errorMessage(e, 'Gagal mencabut peran.'))
  } finally {
    revokeTarget.value = null
  }
}

// Konfirmasi nonaktifkan / aktifkan.
const statusTarget = ref<{ user: User; next: 'active' | 'suspended' } | null>(null)
const lastStatus = ref<{ user: User; next: 'active' | 'suspended' } | null>(null)
watch(statusTarget, (v) => {
  if (v) lastStatus.value = v
})
async function confirmStatus() {
  const target = statusTarget.value
  if (!target) return
  try {
    await m.setStatus.mutateAsync({
      userId: target.user.id,
      status: target.next,
      reason: target.next === 'suspended' ? 'Dinonaktifkan dari halaman Tim & Peran' : undefined,
    })
    toast.success(target.next === 'suspended' ? 'Staf dinonaktifkan.' : 'Staf diaktifkan.')
  } catch (e) {
    toast.error(errorMessage(e, 'Gagal mengubah status staf.'))
  } finally {
    statusTarget.value = null
  }
}

// Undang staf.
const inviteOpen = ref(false)
const inviteError = ref('')
const invite = reactive({ name: '', email: '', roleId: '' })
function openInvite() {
  Object.assign(invite, { name: '', email: '', roleId: '' })
  inviteError.value = ''
  inviteOpen.value = true
}
async function submitInvite() {
  if (!invite.name.trim() || !invite.email.trim() || !invite.roleId) {
    inviteError.value = 'Nama, email, dan peran wajib diisi.'
    return
  }
  try {
    await m.inviteStaff.mutateAsync({
      name: invite.name.trim(),
      email: invite.email.trim(),
      roleId: invite.roleId,
    })
    toast.success('Undangan dikirim.')
    inviteOpen.value = false
  } catch (e) {
    inviteError.value = errorMessage(e, 'Gagal mengundang staf.')
  }
}

function statusView(status: User['status']) {
  if (status === 'active') return { tone: 'success' as const, label: 'Aktif' }
  if (status === 'invited' || status === 'pending')
    return { tone: 'warning' as const, label: 'Menunggu' }
  return { tone: 'neutral' as const, label: 'Nonaktif' }
}

function permissionCount(role: RoleResponse): number {
  return Object.keys(matrixQuery.data.value?.matrix?.[role.id] ?? {}).length
}
</script>

<template>
  <div class="min-w-0 space-y-6">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 class="text-2xl font-semibold text-slate-900 dark:text-white">Tim &amp; Peran</h1>
        <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Kelola staf platform dan peran global mereka.
        </p>
      </div>
      <BaseButton v-if="canInvite" data-test="invite" @click="openInvite">Undang staf</BaseButton>
    </div>

    <TabBar v-model="tab" :tabs="tabs" id-prefix="team" />

    <section
      v-if="tab === 'staff'"
      id="team-panel-staff"
      role="tabpanel"
      aria-labelledby="team-tab-staff"
    >
      <p v-if="staffQuery.isLoading.value" class="text-sm text-gray-500">Memuat staf...</p>
      <div v-else-if="staffQuery.isError.value" role="alert" class="space-y-3">
        <p class="text-sm text-red-600">Gagal memuat staf platform.</p>
        <BaseButton variant="outline" @click="staffQuery.refetch()">Coba lagi</BaseButton>
      </div>
      <EmptyState
        v-else-if="!staffQuery.data.value?.length"
        title="Belum ada staf platform"
        description="Undang staf pertama Anda, lalu atur perannya dari halaman ini."
      />
      <ul v-else class="space-y-3">
        <li
          v-for="user in staffQuery.data.value"
          :key="user.id"
          class="min-w-0 rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900"
        >
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="truncate text-sm font-semibold text-gray-900 dark:text-white">
                {{ user.name }}
              </p>
              <p class="truncate text-sm text-gray-500 dark:text-gray-400">{{ user.email }}</p>
            </div>
            <StatusBadge
              :tone="statusView(user.status).tone"
              :label="statusView(user.status).label"
            />
          </div>

          <div class="mt-3 flex flex-wrap items-center gap-2">
            <span
              v-for="slug in heldSlugs(user)"
              :key="slug"
              class="inline-flex items-center gap-1 rounded-full bg-gray-100 py-0.5 pl-2.5 pr-1 text-xs font-medium text-gray-700 dark:bg-gray-800 dark:text-gray-200"
            >
              {{ labelOf(slug) }}
              <button
                v-if="canAssign"
                type="button"
                class="rounded-full px-1.5 py-0.5 text-gray-500 hover:bg-gray-200 hover:text-gray-900 focus-visible:outline-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-gray-700 dark:hover:text-white"
                :aria-label="`Cabut peran ${labelOf(slug)} dari ${user.name}`"
                :disabled="slug === SUPER_ADMIN && isSelf(user)"
                :aria-describedby="
                  slug === SUPER_ADMIN && isSelf(user) ? 'self-revoke-note' : undefined
                "
                :title="slug === SUPER_ADMIN && isSelf(user) ? SELF_REVOKE_NOTE : undefined"
                @click="revokeTarget = { user, slug }"
              >
                <span aria-hidden="true">&times;</span>
              </button>
            </span>
          </div>
          <p
            v-if="canAssign && isSelf(user) && heldSlugs(user).includes(SUPER_ADMIN)"
            id="self-revoke-note"
            class="mt-2 text-xs text-gray-500 dark:text-gray-400"
          >
            {{ SELF_REVOKE_NOTE }}.
          </p>

          <div v-if="canAssign || canSetStatus" class="mt-3 flex flex-wrap items-center gap-2">
            <select
              v-if="canAssign && assignable(user).length"
              class="min-w-0 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
              :aria-label="`Tambah peran untuk ${user.name}`"
              @change="onAssign(user, $event)"
            >
              <option value="">Tambah peran...</option>
              <option v-for="r in assignable(user)" :key="r.id" :value="r.id">{{ r.label }}</option>
            </select>
            <BaseButton
              v-if="canSetStatus && user.status === 'active' && !isSelf(user)"
              variant="outline"
              :aria-label="`Nonaktifkan ${user.name}`"
              @click="statusTarget = { user, next: 'suspended' }"
            >
              Nonaktifkan
            </BaseButton>
            <BaseButton
              v-else-if="canSetStatus && user.status === 'suspended'"
              variant="outline"
              :aria-label="`Aktifkan ${user.name}`"
              @click="statusTarget = { user, next: 'active' }"
            >
              Aktifkan
            </BaseButton>
          </div>
        </li>
      </ul>
    </section>

    <section v-else id="team-panel-roles" role="tabpanel" aria-labelledby="team-tab-roles">
      <p
        v-if="rolesQuery.isLoading.value || matrixQuery.isLoading.value"
        class="text-sm text-gray-500"
      >
        Memuat peran...
      </p>
      <p
        v-else-if="rolesQuery.isError.value || matrixQuery.isError.value"
        role="alert"
        class="text-sm text-red-600"
      >
        Gagal memuat daftar peran.
      </p>
      <template v-else>
        <ul class="grid gap-3 sm:grid-cols-2">
          <li
            v-for="role in platformRoles"
            :key="role.id"
            class="min-w-0 rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900"
          >
            <p class="text-sm font-semibold text-gray-900 dark:text-white">{{ role.label }}</p>
            <p v-if="role.description" class="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {{ role.description }}
            </p>
            <p class="mt-2 text-sm tabular-nums text-gray-700 dark:text-gray-300">
              {{ permissionCount(role) }} izin
            </p>
          </li>
        </ul>
        <p class="mt-4 text-sm">
          <RouterLink
            :to="{ name: 'rbac' }"
            class="font-medium text-brand-600 hover:underline dark:text-brand-400"
          >
            Atur izin lanjutan
          </RouterLink>
        </p>
      </template>
    </section>

    <ConfirmDialog
      :open="Boolean(revokeTarget)"
      title="Cabut peran"
      :message="`Cabut peran ${lastRevoke ? labelOf(lastRevoke.slug) : ''} dari ${lastRevoke?.user.name ?? ''}? Akses terkait akan hilang pada sesi berikutnya.`"
      confirm-label="Cabut peran"
      tone="danger"
      :loading="m.revokeRole.isPending.value"
      @confirm="confirmRevoke"
      @cancel="revokeTarget = null"
    />
    <ConfirmDialog
      :open="Boolean(statusTarget)"
      :title="lastStatus?.next === 'suspended' ? 'Nonaktifkan staf' : 'Aktifkan staf'"
      :message="
        lastStatus?.next === 'suspended'
          ? `${lastStatus.user.name} tidak akan bisa masuk sampai diaktifkan kembali.`
          : `${lastStatus?.user.name ?? ''} akan bisa masuk kembali.`
      "
      :confirm-label="lastStatus?.next === 'suspended' ? 'Nonaktifkan' : 'Aktifkan'"
      :tone="lastStatus?.next === 'suspended' ? 'danger' : 'default'"
      :loading="m.setStatus.isPending.value"
      @confirm="confirmStatus"
      @cancel="statusTarget = null"
    />

    <BaseModal :open="inviteOpen" title="Undang staf" @close="inviteOpen = false">
      <form data-test="invite-form" class="space-y-4" @submit.prevent="submitInvite">
        <p class="text-sm text-gray-600 dark:text-gray-300">
          Undangan dikirim lewat email. Peran dipasang sebagai peran global platform, dan bisa
          diubah kapan saja dari tab Staf.
        </p>
        <div>
          <label for="invite-name" class="mb-1 block text-sm font-medium">Nama</label>
          <input
            id="invite-name"
            v-model="invite.name"
            type="text"
            class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900"
          />
        </div>
        <div>
          <label for="invite-email" class="mb-1 block text-sm font-medium">Email</label>
          <input
            id="invite-email"
            v-model="invite.email"
            type="email"
            class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900"
          />
        </div>
        <div>
          <label for="invite-role" class="mb-1 block text-sm font-medium">Peran</label>
          <select
            id="invite-role"
            v-model="invite.roleId"
            class="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900"
          >
            <option value="">Pilih peran</option>
            <option v-for="r in platformRoles" :key="r.id" :value="r.id">{{ r.label }}</option>
          </select>
        </div>
        <p v-if="inviteError" role="alert" class="text-sm text-red-600">{{ inviteError }}</p>
        <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <BaseButton variant="outline" @click="inviteOpen = false">Batal</BaseButton>
          <BaseButton type="submit" :disabled="m.inviteStaff.isPending.value">
            {{ m.inviteStaff.isPending.value ? 'Mengirim...' : 'Kirim undangan' }}
          </BaseButton>
        </div>
      </form>
    </BaseModal>
  </div>
</template>
