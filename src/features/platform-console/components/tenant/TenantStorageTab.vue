<script setup lang="ts">
import { computed, ref } from 'vue'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import UsageMeter from '@/components/ui/UsageMeter.vue'
import { useToast } from '@/components/ui/toast'
import {
  useTenantMutations,
  useTenantStorageQuery,
} from '@/features/platform-console/api/tenants.queries'
import type { PlatformOrganizationDetail } from '@/features/platform/api/organizations.api'
import { formatBytes } from '@/features/storage/utils/formatBytes'
import { useAuthStore } from '@/stores/auth.store'

const GB = 1024 ** 3

const props = defineProps<{ tenant: PlatformOrganizationDetail }>()

const auth = useAuthStore()
const toast = useToast()
const id = computed(() => props.tenant.organization.id)
const enabled = computed(() => auth.can('platform.organization.manage'))
const query = useTenantStorageQuery(id, enabled)
const { setStorageQuota } = useTenantMutations(id)

const usage = computed(() => query.data.value)
const limit = computed(() => usage.value?.limit_bytes ?? null)
const percent = computed(() => {
  if (limit.value === null || limit.value <= 0) return undefined
  return Math.round(((usage.value?.used_bytes ?? 0) / limit.value) * 100)
})
const atLimit = computed(
  () => limit.value !== null && (usage.value?.used_bytes ?? 0) >= limit.value,
)
const format = computed(() =>
  limit.value === null
    ? formatBytes(usage.value?.used_bytes ?? 0)
    : `${formatBytes(usage.value?.used_bytes ?? 0)} / ${formatBytes(limit.value)}`,
)

// v-model pada input number menghasilkan number (atau '' saat kosong).
const quotaGb = ref<number | string>('')
const quotaError = ref('')
const until = ref('')
const untilError = ref('')
const reason = ref('')
const reasonError = ref('')

function minLocalNow(): string {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}

async function submit() {
  const gb = Number(quotaGb.value)
  if (String(quotaGb.value).trim() === '' || !Number.isFinite(gb) || gb <= 0) {
    quotaError.value = 'Isi angka lebih dari 0'
    return
  }
  if (gb < 1) {
    quotaError.value = 'Kuota minimal 1 GB'
    return
  }
  quotaError.value = ''
  untilError.value = ''
  reasonError.value = ''
  if (!until.value) {
    untilError.value = 'Isi tanggal berakhir'
  } else {
    const t = new Date(until.value).getTime()
    if (Number.isNaN(t) || t <= Date.now())
      untilError.value = 'Tanggal berakhir harus di masa depan'
  }
  if (!reason.value.trim()) reasonError.value = 'Alasan wajib diisi'
  if (untilError.value || reasonError.value) return
  try {
    await setStorageQuota.mutateAsync({
      limitBytes: Math.round(gb * GB),
      effectiveUntil: new Date(until.value).toISOString(),
      reason: reason.value.trim(),
    })
    toast.success('Kuota storage diperbarui')
    quotaGb.value = ''
    until.value = ''
    reason.value = ''
  } catch {
    toast.error('Gagal memperbarui kuota storage.')
  }
}
</script>

<template>
  <BaseCard>
    <p v-if="query.isPending.value" class="py-6 text-center text-sm text-gray-500" role="status">
      Memuat penggunaan storage...
    </p>
    <div v-else-if="query.isError.value" class="py-6 text-center" role="alert">
      <p class="text-sm text-gray-600 dark:text-gray-300">Gagal memuat penggunaan storage.</p>
      <BaseButton class="mt-3" variant="secondary" @click="query.refetch()">Coba lagi</BaseButton>
    </div>
    <div v-else class="space-y-6">
      <UsageMeter
        label="Storage"
        :format="format"
        :percent="percent"
        :at-limit="atLimit"
        :unlimited="limit === null"
      />

      <form class="space-y-2" novalidate @submit.prevent="submit">
        <label for="tenant-storage-quota" class="block text-sm font-medium">Kuota (GB)</label>
        <div class="flex flex-wrap items-start gap-3">
          <input
            id="tenant-storage-quota"
            v-model="quotaGb"
            type="number"
            min="1"
            step="any"
            inputmode="decimal"
            class="w-40 rounded-lg border px-3 py-2 text-sm outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-950"
            :aria-invalid="quotaError ? 'true' : 'false'"
            :aria-describedby="quotaError ? 'tenant-storage-quota-error' : undefined"
          />
          <BaseButton type="submit" :disabled="setStorageQuota.isPending.value">
            Ubah kuota
          </BaseButton>
        </div>
        <p
          v-if="quotaError"
          id="tenant-storage-quota-error"
          class="text-sm text-red-600 dark:text-red-400"
        >
          {{ quotaError }}
        </p>
        <div class="max-w-sm space-y-1 pt-2">
          <label for="tenant-storage-until" class="block text-sm font-medium">Berlaku sampai</label>
          <input
            id="tenant-storage-until"
            v-model="until"
            type="datetime-local"
            :min="minLocalNow()"
            class="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-950 dark:[color-scheme:dark]"
            :aria-invalid="untilError ? 'true' : 'false'"
            :aria-describedby="untilError ? 'tenant-storage-until-error' : undefined"
          />
          <p class="text-xs text-gray-500 dark:text-gray-400">
            Setelah tanggal ini, kuota kembali ke batas dari kontrak atau paket tenant.
          </p>
          <p
            v-if="untilError"
            id="tenant-storage-until-error"
            class="text-sm text-red-600 dark:text-red-400"
          >
            {{ untilError }}
          </p>
        </div>
        <div class="max-w-sm space-y-1 pt-2">
          <label for="tenant-storage-reason" class="block text-sm font-medium">Alasan</label>
          <textarea
            id="tenant-storage-reason"
            v-model="reason"
            rows="2"
            class="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-950"
            :aria-invalid="reasonError ? 'true' : 'false'"
            :aria-describedby="reasonError ? 'tenant-storage-reason-error' : undefined"
          />
          <p
            v-if="reasonError"
            id="tenant-storage-reason-error"
            class="text-sm text-red-600 dark:text-red-400"
          >
            {{ reasonError }}
          </p>
        </div>
      </form>
    </div>
  </BaseCard>
</template>
