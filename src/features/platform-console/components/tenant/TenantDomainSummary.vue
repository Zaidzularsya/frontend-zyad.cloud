<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'

import type { PlatformOrganizationDetail } from '@/features/platform/api/organizations.api'

const props = defineProps<{ domains: PlatformOrganizationDetail['domains']; link?: boolean }>()
const route = useRoute()

const text = computed(() => {
  const d = props.domains
  let out = `${d.active} aktif dari ${d.total}`
  if (d.pending > 0) out += `, ${d.pending} menunggu`
  if (d.failed > 0) out += `, ${d.failed} gagal`
  return out
})
</script>

<template>
  <RouterLink
    v-if="link"
    :to="{ query: { ...route.query, tab: 'domain' } }"
    class="text-brand-600 underline dark:text-brand-400"
  >
    {{ text }}
  </RouterLink>
  <span v-else>{{ text }}</span>
</template>
