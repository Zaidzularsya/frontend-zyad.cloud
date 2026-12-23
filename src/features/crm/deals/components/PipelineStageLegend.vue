<script setup lang="ts">
import { CheckCircle2, Compass, FileText, Handshake, PhoneCall, XCircle } from 'lucide-vue-next'
import type { Component } from 'vue'

import CrmTermTooltip from '@/features/crm/deals/components/CrmTermTooltip.vue'
import { resolveStageTheme, type StageSemanticKind } from '@/features/crm/deals/utils/pipeline-ux'
import type { PipelineStage } from '@/features/crm/pipelines/api/pipelines.api'

defineProps<{
  stages: PipelineStage[]
  viewMode: 'board' | 'table'
}>()

const STAGE_ICONS: Record<StageSemanticKind, Component> = {
  prospect: Compass,
  contact: PhoneCall,
  proposal: FileText,
  negotiation: Handshake,
  won: CheckCircle2,
  lost: XCircle,
}
</script>

<template>
  <div
    v-if="stages.length > 0"
    class="rounded-xl border border-gray-200/80 bg-white px-4 py-3 dark:border-gray-800 dark:bg-gray-900"
  >
    <div class="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
      <div class="flex flex-wrap items-center gap-2">
        <span
          class="inline-flex items-center gap-1 text-xs font-semibold text-gray-700 dark:text-gray-300"
        >
          Arti Tahap (Stage)
          <CrmTermTooltip term="stage" />
        </span>
        <span
          v-for="(stage, idx) in stages"
          :key="stage.id"
          class="inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-medium"
          :class="resolveStageTheme(stage, idx).badgeClass"
          :title="resolveStageTheme(stage, idx).shortMeaning"
        >
          <component
            :is="STAGE_ICONS[resolveStageTheme(stage, idx).kind]"
            class="size-3.5 shrink-0"
            aria-hidden="true"
          />
          <span>{{ stage.name }}</span>
          <span class="text-[11px] opacity-75">({{ stage.probability || '0' }}%)</span>
        </span>
      </div>

      <p class="text-xs text-gray-600 dark:text-gray-400">
        {{
          viewMode === 'board'
            ? 'Geser kartu ke tahap berikutnya untuk memperbarui progres, atau klik kartu untuk melihat detail.'
            : 'Klik nama peluang untuk membuka panel detail, atau ubah tahap langsung dari tabel.'
        }}
      </p>
    </div>
  </div>
</template>
