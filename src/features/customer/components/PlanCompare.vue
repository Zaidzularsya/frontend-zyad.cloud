<script setup lang="ts">
import { CircleCheck } from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import type { PublicListing } from '@/features/public/api/public-catalog.api'

import { priceLabel } from '../utils/plan-price'

defineProps<{ listings: PublicListing[] }>()
defineEmits<{ select: [listing: PublicListing] }>()
</script>

<template>
  <section data-testid="plan-compare" aria-labelledby="plan-compare-title">
    <h2 id="plan-compare-title" class="mb-3 text-base font-semibold">Bandingkan paket</h2>
    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <BaseCard v-for="plan in listings" :key="plan.code" class="flex flex-col">
        <p class="font-semibold">{{ plan.name }}</p>
        <p class="mt-1 text-lg font-semibold text-brand-600 dark:text-brand-400">
          {{ priceLabel(plan) }}
        </p>
        <ul v-if="plan.benefits.length" class="mt-3 flex-1 space-y-1.5 text-sm">
          <li v-for="benefit in plan.benefits" :key="benefit.label" class="flex items-start gap-2">
            <CircleCheck class="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
            {{ benefit.label }}
          </li>
        </ul>
        <div class="mt-4">
          <BaseButton
            variant="outline"
            :data-testid="`plan-select-${plan.code}`"
            @click="$emit('select', plan)"
          >
            Pilih
          </BaseButton>
        </div>
      </BaseCard>
    </div>
  </section>
</template>
