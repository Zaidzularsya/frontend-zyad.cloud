<script setup lang="ts">
import { computed } from 'vue'

import BaseButton from '@/components/ui/BaseButton.vue'
import { useQuarantineQuery } from '@/features/social-moderation/api/moderation.queries'
import type { QuarantineItem } from '@/features/social-moderation/types'
import { formatBytes } from '@/features/storage/utils/formatBytes'
import { formatDate } from '@/lib/utils'

defineProps<{ canPurge: boolean }>()
const emit = defineEmits<{ (e: 'purge', item: QuarantineItem): void }>()

const query = useQuarantineQuery()
const items = computed(() => query.data.value?.pages.flatMap((page) => page.items) ?? [])

const STATE_LABELS: Record<string, string> = {
  quarantined: 'Dikarantina',
  pending: 'Sedang dipindah',
  restore_pending: 'Sedang dipulihkan',
  purge_pending: 'Menunggu dihapus permanen',
}
</script>

<template>
  <div class="space-y-3">
    <p class="text-sm text-gray-600 dark:text-gray-300">
      Foto dari postingan yang dihapus disimpan di sini sampai super admin menghapusnya permanen.
      Tidak ada penghapusan otomatis.
    </p>
    <p v-if="query.isLoading.value" class="text-sm text-gray-500">Memuat karantina...</p>
    <p
      v-else-if="!items.length"
      class="rounded-lg border border-dashed p-6 text-center text-sm text-gray-500"
    >
      Karantina kosong.
    </p>
    <div v-else class="overflow-x-auto rounded-xl border dark:border-gray-800">
      <table class="min-w-full text-left text-sm">
        <thead class="bg-gray-50 text-xs uppercase text-gray-500 dark:bg-gray-900">
          <tr>
            <th class="px-3 py-2">Penulis</th>
            <th class="px-3 py-2">Dihapus oleh</th>
            <th class="px-3 py-2">Tanggal</th>
            <th class="px-3 py-2">File</th>
            <th class="px-3 py-2">Ukuran</th>
            <th class="px-3 py-2">Status</th>
            <th v-if="canPurge" class="px-3 py-2"><span class="sr-only">Aksi</span></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in items" :key="item.post_id" class="border-t dark:border-gray-800">
            <td class="px-3 py-2">{{ item.author.name }}</td>
            <td class="px-3 py-2">{{ item.deleted_by === 'author' ? 'Penulis' : 'Moderator' }}</td>
            <td class="px-3 py-2">{{ formatDate(item.deleted_at) }}</td>
            <td class="px-3 py-2">{{ item.file_count }}</td>
            <td class="px-3 py-2">{{ formatBytes(item.total_bytes) }}</td>
            <td class="px-3 py-2">{{ STATE_LABELS[item.state] ?? item.state }}</td>
            <td v-if="canPurge" class="px-3 py-2 text-right">
              <BaseButton
                variant="danger"
                :data-test="`purge-${item.post_id}`"
                @click="emit('purge', item)"
              >
                Hapus permanen
              </BaseButton>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <BaseButton
      v-if="query.hasNextPage.value"
      variant="outline"
      :disabled="query.isFetchingNextPage.value"
      @click="query.fetchNextPage()"
    >
      Muat lebih banyak
    </BaseButton>
  </div>
</template>
