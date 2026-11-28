<script setup lang="ts">
import { X } from 'lucide-vue-next'
import { computed, ref, watch } from 'vue'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import { useToast } from '@/components/ui/toast'
import { regionLabel, type RegionItem } from '@/features/service-areas/api/regions.api'
import {
  useReplaceServiceAreasMutation,
  useServiceAreasQuery,
} from '@/features/service-areas/api/service-areas.queries'
import RegionPicker from '@/features/service-areas/components/RegionPicker.vue'
import { useAuthStore } from '@/stores/auth.store'

const auth = useAuthStore()
const toast = useToast()
const query = useServiceAreasQuery()
const mutation = useReplaceServiceAreasMutation()

const canManage = computed(() => auth.can('service_area.manage'))
const selected = ref<RegionItem[]>([])
const pickerOpen = ref(false)
const saveError = ref('')

const server = computed(() => query.data.value)
const limit = computed(() => server.value?.limit ?? null)

// Salinan lokal untuk diedit; disetel ulang setiap kali data server berubah (muat awal/setelah simpan).
watch(
  server,
  (value) => {
    if (value) selected.value = [...value.items]
  },
  { immediate: true },
)

const serverCodes = computed(() => (server.value?.items ?? []).map((item) => item.code))
const selectedCodes = computed(() => selected.value.map((item) => item.code))
const dirty = computed(
  () =>
    selectedCodes.value.length !== serverCodes.value.length ||
    selectedCodes.value.some((code, index) => code !== serverCodes.value[index]),
)

const count = computed(() => selected.value.length)
const atLimit = computed(() => limit.value !== null && count.value >= limit.value)
const overLimit = computed(() => limit.value !== null && count.value > limit.value)
// Backend menolak penambahan di atas batas, tetapi menerima jumlah yang tidak bertambah.
const growsOverLimit = computed(() => overLimit.value && count.value > (server.value?.used ?? 0))
const canSave = computed(
  () => canManage.value && dirty.value && !growsOverLimit.value && !mutation.isPending.value,
)

function limitMessage(value: number | null) {
  return `Batas Area Layanan Anda ${value ?? limit.value ?? ''} kecamatan. Hapus beberapa kecamatan atau hubungi admin platform.`
}

function add(region: RegionItem) {
  if (atLimit.value || selectedCodes.value.includes(region.code)) return
  selected.value = [...selected.value, region]
  saveError.value = ''
  if (atLimit.value) pickerOpen.value = false
}

function remove(code: string) {
  selected.value = selected.value.filter((item) => item.code !== code)
  saveError.value = ''
}

function reset() {
  selected.value = [...(server.value?.items ?? [])]
  saveError.value = ''
}

interface ApiFailure {
  response?: { status?: number; data?: { code?: string; data?: { limit?: number } } }
}

// Fitur dimatikan lewat entitlement: muat ulang tidak akan berhasil, jadi tombolnya disembunyikan.
const featureDisabled = computed(
  () => (query.error.value as ApiFailure | null)?.response?.data?.code === 'FEATURE_NOT_ENABLED',
)

async function save() {
  saveError.value = ''
  try {
    await mutation.mutateAsync(selectedCodes.value)
    pickerOpen.value = false
    toast.success('Area Layanan disimpan.')
  } catch (error) {
    const body = (error as ApiFailure).response?.data
    if (body?.code === 'SERVICE_AREA_LIMIT_EXCEEDED') {
      saveError.value = limitMessage(body.data?.limit ?? null)
    } else if ((error as ApiFailure).response?.status === 429) {
      saveError.value = 'Terlalu sering menyimpan. Coba lagi beberapa saat lagi.'
    } else if (body?.code === 'REGION_INVALID') {
      saveError.value =
        'Ada kecamatan yang sudah tidak berlaku. Muat ulang halaman, lalu pilih ulang kecamatannya.'
    } else {
      saveError.value = 'Area Layanan gagal disimpan. Coba lagi.'
    }
  }
}
</script>

<template>
  <div class="space-y-4">
    <div>
      <h1 class="text-xl font-semibold">Area Layanan</h1>
      <p class="text-sm text-gray-500">
        Kecamatan tempat bisnis Anda melayani. Bisnis Anda tampil di feed warga di kecamatan ini.
      </p>
    </div>

    <p
      v-if="saveError"
      class="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
      role="alert"
    >
      {{ saveError }}
    </p>
    <p
      v-else-if="overLimit"
      class="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
      role="alert"
    >
      {{ limitMessage(limit) }}
    </p>

    <div
      v-if="query.isPending.value"
      class="h-40 animate-pulse rounded-2xl bg-gray-100 dark:bg-gray-900"
    />
    <div
      v-else-if="query.isError.value"
      class="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
      role="alert"
    >
      <span v-if="featureDisabled">
        Fitur Area Layanan belum aktif untuk organisasi Anda. Hubungi admin platform.
      </span>
      <template v-else>
        <span>Area Layanan gagal dimuat.</span>
        <BaseButton variant="outline" @click="query.refetch()">Muat ulang</BaseButton>
      </template>
    </div>

    <BaseCard v-else class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <p data-testid="usage" class="text-sm font-medium">
          <template v-if="limit === null">{{ count }} kecamatan (tanpa batas)</template>
          <template v-else>{{ count }}/{{ limit }} kecamatan</template>
        </p>
        <BaseButton
          v-if="canManage"
          data-testid="add-region"
          variant="outline"
          :disabled="atLimit"
          :aria-expanded="pickerOpen"
          @click="pickerOpen = !pickerOpen"
        >
          Tambah kecamatan
        </BaseButton>
      </div>

      <ul v-if="selected.length" class="flex flex-wrap gap-2">
        <li
          v-for="region in selected"
          :key="region.code"
          class="inline-flex items-center gap-1.5 rounded-lg border bg-gray-50 py-1 pl-3 pr-1.5 text-sm dark:bg-gray-800"
        >
          <span>{{ regionLabel(region) }}</span>
          <button
            v-if="canManage"
            type="button"
            :data-testid="`remove-region-${region.code}`"
            :aria-label="`Hapus ${region.name}`"
            class="rounded p-1.5 text-gray-500 hover:bg-gray-200 hover:text-gray-900 dark:hover:bg-gray-700"
            @click="remove(region.code)"
          >
            <X class="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </li>
      </ul>
      <EmptyState
        v-else
        title="Belum ada area layanan"
        description="Tentukan kecamatan layanan agar bisnis Anda tampil di feed warga sekitar."
      />

      <div v-if="canManage && pickerOpen && !atLimit" class="rounded-xl border p-4">
        <RegionPicker :excluded="selectedCodes" @select="add" />
      </div>

      <div v-if="canManage" class="flex justify-end gap-2">
        <BaseButton v-if="dirty" variant="outline" @click="reset">Batalkan</BaseButton>
        <BaseButton data-testid="save" :disabled="!canSave" @click="save">
          {{ mutation.isPending.value ? 'Menyimpan…' : 'Simpan' }}
        </BaseButton>
      </div>
      <p v-else class="text-sm text-gray-500">
        Anda hanya dapat melihat Area Layanan. Untuk mengubahnya, minta izin kepada owner
        organisasi.
      </p>
    </BaseCard>
  </div>
</template>
