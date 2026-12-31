<script setup lang="ts">
import {
  AlignLeft,
  CircleDot,
  Code,
  Link2,
  SlidersHorizontal,
  SquareCheck,
  Type,
} from 'lucide-vue-next'

import type { QuestionType } from '../../types'

defineProps<{ type: QuestionType }>()

const ICONS = {
  single_choice: CircleDot,
  multi_choice: SquareCheck,
  scale: SlidersHorizontal,
  text: Type,
  textarea: AlignLeft,
  link: Link2,
  code: Code,
}
</script>

<template>
  <component :is="ICONS[type]" class="size-4 shrink-0" aria-hidden="true" />
</template>
