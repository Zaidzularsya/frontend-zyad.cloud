<script setup lang="ts">
import BaseCard from '@/components/ui/BaseCard.vue'
import type { PayoutAccount } from '@/features/settlement/api/settlement.api'

defineProps<{ account: PayoutAccount; badge?: string; badgeClass?: string }>()
</script>

<template>
  <BaseCard>
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <p class="font-medium">{{ account.bank_name }}</p>
        <p class="mt-1 text-lg font-semibold tabular-nums">{{ account.account_number }}</p>
        <p class="text-sm text-gray-500">a.n. {{ account.account_holder_name }}</p>
      </div>
      <span
        v-if="badge"
        class="shrink-0 rounded-full px-2 py-0.5 text-xs font-medium"
        :class="badgeClass ?? 'bg-gray-100 text-gray-700'"
        >{{ badge }}</span
      >
    </div>
    <slot />
  </BaseCard>
</template>
