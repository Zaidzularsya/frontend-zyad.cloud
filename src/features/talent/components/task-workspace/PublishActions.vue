<script setup lang="ts">
import BaseButton from '@/components/ui/BaseButton.vue'

defineProps<{ published: boolean; saving: boolean; dirty: boolean; isNew: boolean }>()
defineEmits<{ save: [published: boolean] }>()
</script>

<template>
  <template v-if="published">
    <BaseButton variant="outline" :disabled="saving" @click="$emit('save', false)">
      Jadikan draf
    </BaseButton>
    <BaseButton :disabled="saving || !dirty" @click="$emit('save', true)">
      {{ saving ? 'Menyimpan...' : 'Simpan perubahan' }}
    </BaseButton>
  </template>
  <template v-else>
    <BaseButton
      variant="outline"
      :disabled="saving || (!dirty && !isNew)"
      data-testid="save-draft"
      @click="$emit('save', false)"
    >
      Simpan draf
    </BaseButton>
    <BaseButton :disabled="saving" data-testid="publish" @click="$emit('save', true)">
      {{ saving ? 'Menyimpan...' : 'Tayangkan' }}
    </BaseButton>
  </template>
</template>
