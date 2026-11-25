<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import PageHeader from '@/components/common/PageHeader.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import { useMeQuery } from '@/features/profile/api/profile.queries'
import ProfileInfoTab from '@/features/profile/components/ProfileInfoTab.vue'
import { useAuthStore } from '@/stores/auth.store'
import { useTenantStore } from '@/stores/tenant.store'

const auth = useAuthStore()
const tenant = useTenantStore()
const route = useRoute()
const meQuery = useMeQuery()

const isPlatformMode = computed(() => route.path.startsWith('/platform'))

const permissionCount = computed(() => auth.user?.permissions.length ?? 0)
</script>

<template>
  <div class="space-y-6">
    <PageHeader title="Profil" description="Kelola identitas dan informasi profil kamu." />

    <div class="space-y-6">
      <BaseCard class="grid gap-3 sm:grid-cols-3">
        <div>
          <p class="text-sm text-gray-500">{{ isPlatformMode ? 'Mode' : 'Workspace aktif' }}</p>
          <p class="mt-1 font-semibold">
            {{
              isPlatformMode ? 'Super Admin Console' : tenant.activeTenant?.name || 'Belum dipilih'
            }}
          </p>
          <p class="text-xs text-gray-500">
            {{ isPlatformMode ? 'Akses platform-wide' : tenant.activeTenant?.slug || '-' }}
          </p>
        </div>
        <div>
          <p class="text-sm text-gray-500">Permission</p>
          <p class="mt-1 font-semibold">{{ permissionCount }}</p>
          <p class="text-xs text-gray-500">Akses yang dimiliki user saat ini</p>
        </div>
        <div>
          <p class="text-sm text-gray-500">Masuk sebagai</p>
          <p class="mt-1 truncate font-semibold">{{ auth.user?.name || '-' }}</p>
          <p class="truncate text-xs text-gray-500">{{ auth.user?.email || '-' }}</p>
        </div>
      </BaseCard>

      <ProfileInfoTab v-if="meQuery.data.value" :me="meQuery.data.value" />
      <p v-else-if="meQuery.isError.value" class="text-sm text-red-600">Gagal memuat profil.</p>
      <p v-else class="text-sm text-gray-500">Memuat profil...</p>
    </div>
  </div>
</template>
