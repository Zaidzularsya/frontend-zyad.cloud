<script setup lang="ts">
import { computed } from 'vue'

import { usePostRevisionsQuery } from '@/features/social-moderation/api/moderation.queries'
import { formatDate } from '@/lib/utils'

const props = defineProps<{ postId: string }>()

const query = usePostRevisionsQuery(() => props.postId)
const revisions = computed(() => query.data.value ?? [])
</script>

<template>
  <div v-if="revisions.length" data-test="post-revisions">
    <h3 class="text-sm font-semibold text-gray-900 dark:text-gray-100">
      Riwayat edit ({{ revisions.length }})
    </h3>
    <p class="mt-0.5 text-xs text-gray-500">Isi postingan sebelum setiap edit penulis.</p>
    <ol class="mt-2 space-y-2">
      <li
        v-for="rev in revisions"
        :key="rev.revision"
        data-test="post-revision"
        class="rounded-lg bg-gray-50 p-2 text-xs dark:bg-gray-900"
      >
        <p class="font-medium">
          Versi {{ rev.revision }} · diganti {{ formatDate(rev.created_at) }}
          <span v-if="rev.media_ids.length"> · {{ rev.media_ids.length }} foto</span>
        </p>
        <p class="mt-0.5 whitespace-pre-line text-gray-700 dark:text-gray-200">
          {{ rev.body || '(tanpa teks)' }}
        </p>
      </li>
    </ol>
  </div>
</template>
