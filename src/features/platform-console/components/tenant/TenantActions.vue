<script setup lang="ts">
import { computed, ref } from 'vue'

import BaseButton from '@/components/ui/BaseButton.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import { useToast } from '@/components/ui/toast'
import { useTenantMutations } from '@/features/platform-console/api/tenants.queries'
import TenantStatusModal from '@/features/platform-console/components/tenant/TenantStatusModal.vue'
import {
  canProvision,
  nextStatusAction,
  tenantApiErrorMessage,
} from '@/features/platform-console/tenant-format'
import type { PlatformOrganizationDetail } from '@/features/platform/api/organizations.api'
import { useAuthStore } from '@/stores/auth.store'

const props = defineProps<{ tenant: PlatformOrganizationDetail }>()

const auth = useAuthStore()
const toast = useToast()
const id = computed(() => props.tenant.organization.id)
const { provision } = useTenantMutations(id)

type StatusAction = NonNullable<ReturnType<typeof nextStatusAction>>

const statusOpen = ref(false)
// Aksi dikunci saat tombol diklik agar judul modal tidak berganti ketika detail di-refetch.
const pendingAction = ref<StatusAction | null>(null)
const provisionOpen = ref(false)

const statusAction = computed(() =>
  auth.can('platform.organization.suspend')
    ? nextStatusAction(props.tenant.organization.status, props.tenant.organization.type)
    : null,
)
const showProvision = computed(
  () =>
    auth.can('platform.organization.provision') && canProvision(props.tenant.organization.status),
)
const showImpersonate = computed(() => auth.can('platform.organization.impersonate'))

function openStatus() {
  if (!statusAction.value) return
  pendingAction.value = statusAction.value
  statusOpen.value = true
}

async function runProvision() {
  try {
    await provision.mutateAsync()
    toast.success('Penyiapan tenant dijalankan ulang')
    provisionOpen.value = false
  } catch (e) {
    toast.error(tenantApiErrorMessage(e))
    provisionOpen.value = false
  }
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <BaseButton
      v-if="statusAction"
      class="min-h-11"
      :variant="statusAction.target === 'suspended' ? 'danger' : 'secondary'"
      @click="openStatus"
    >
      {{ statusAction.label }}
    </BaseButton>
    <BaseButton
      v-if="showProvision"
      class="min-h-11"
      variant="outline"
      @click="provisionOpen = true"
    >
      Provision ulang
    </BaseButton>
    <!-- TODO(P-07): aktifkan setelah daftar anggota tersedia -->
    <div v-if="showImpersonate" class="flex flex-col">
      <BaseButton
        class="min-h-11"
        variant="outline"
        disabled
        aria-describedby="tenant-impersonate-note"
      >
        Masuk sebagai pengguna
      </BaseButton>
      <p id="tenant-impersonate-note" class="mt-1 text-xs text-gray-500 dark:text-gray-400">
        Menunggu daftar anggota tenant (P-07).
      </p>
    </div>

    <TenantStatusModal
      v-if="pendingAction"
      :open="statusOpen"
      :tenant-id="id"
      :action="pendingAction"
      @close="statusOpen = false"
    />
    <ConfirmDialog
      :open="provisionOpen"
      title="Provision ulang"
      :message="`Jalankan ulang penyiapan tenant ${tenant.organization.name}?`"
      confirm-label="Provision ulang"
      :loading="provision.isPending.value"
      @confirm="runProvision"
      @cancel="provisionOpen = false"
    />
  </div>
</template>
