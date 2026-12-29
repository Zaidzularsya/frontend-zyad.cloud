<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { BookOpen } from 'lucide-vue-next'

import { talentApi } from '../api/talent.api'

const props = withDefaults(
  defineProps<{
    materialId: string
    hasThumbnail: boolean
    title: string
    weekLabel?: string
    scope: 'admin' | 'talent'
    updatedAt?: string
    heightClass?: string
    hideWeekBadge?: boolean
  }>(),
  {
    weekLabel: '',
    updatedAt: '',
    heightClass: 'h-36',
    hideWeekBadge: false,
  },
)

const objectUrl = ref('')

function revokeUrl() {
  if (objectUrl.value) {
    URL.revokeObjectURL(objectUrl.value)
    objectUrl.value = ''
  }
}

watch(
  () => [props.materialId, props.hasThumbnail, props.scope, props.updatedAt] as const,
  async ([id, hasThumb, scope]) => {
    revokeUrl()
    if (!id || !hasThumb) return
    try {
      const blob =
        scope === 'admin'
          ? await talentApi.getAdminMaterialThumbnail(id)
          : await talentApi.getMyMaterialThumbnail(id)
      objectUrl.value = URL.createObjectURL(blob)
    } catch {
      objectUrl.value = ''
    }
  },
  { immediate: true },
)

onBeforeUnmount(revokeUrl)
</script>

<template>
  <div
    class="relative w-full overflow-hidden bg-gradient-to-br from-[#0B2B6B] via-[#0369A1] to-[#0F766E]"
    :class="heightClass"
  >
    <img
      v-if="objectUrl"
      :src="objectUrl"
      :alt="title"
      class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
    />
    <div v-else class="flex h-full flex-col justify-between p-4 text-white">
      <div class="flex items-center justify-between gap-2">
        <span
          v-if="weekLabel && !hideWeekBadge"
          class="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold"
        >
          {{ weekLabel }}
        </span>
        <span v-else aria-hidden="true" />
        <BookOpen class="size-6 text-white/85" aria-hidden="true" />
      </div>
      <p class="line-clamp-2 text-sm font-extrabold leading-snug">
        {{ title }}
      </p>
    </div>

    <span
      v-if="objectUrl && weekLabel && !hideWeekBadge"
      class="absolute top-3 left-3 rounded-full bg-slate-950/70 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-xs"
    >
      {{ weekLabel }}
    </span>
  </div>
</template>
