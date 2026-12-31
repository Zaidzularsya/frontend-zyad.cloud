<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseModal from '@/components/ui/BaseModal.vue'

import { APPLICATION_STATUS_META } from '../constants'
import type { AdminTalentApplication, StatusOption } from '../types'

export interface StatusChange {
  apps: AdminTalentApplication[]
  option: StatusOption
  correction: boolean
}

const props = defineProps<{ change: StatusChange | null; loading: boolean }>()
const emit = defineEmits<{
  (e: 'cancel'): void
  (e: 'confirm', value: { notifyEmail: boolean; overCapacity: boolean; reason: string }): void
}>()

const notifyEmail = ref(true)
const overCapacity = ref(false)
const reason = ref('')

watch(
  () => props.change,
  (change) => {
    // Koreksi salah klik tidak perlu membuat peserta menerima email kedua.
    notifyEmail.value = !change?.correction
    overCapacity.value = false
    reason.value = ''
  },
)

const title = computed(() =>
  props.change?.correction ? 'Koreksi status peserta' : 'Ubah status peserta',
)
const needsSeatConfirm = computed(() => Boolean(props.change?.option.seats_full))
const seats = computed(() => props.change?.apps[0])
const ready = computed(
  () =>
    (!needsSeatConfirm.value || overCapacity.value) &&
    (!props.change?.correction || reason.value.trim().length > 0),
)
const currentLabel = (app: AdminTalentApplication) =>
  app.status_label || APPLICATION_STATUS_META[app.status].label

function submit() {
  if (!ready.value || props.loading) return
  emit('confirm', {
    notifyEmail: notifyEmail.value,
    overCapacity: overCapacity.value,
    reason: reason.value.trim(),
  })
}
</script>

<template>
  <BaseModal :open="Boolean(change)" :title="title" @close="$emit('cancel')">
    <form v-if="change" class="space-y-4 text-sm" @submit.prevent="submit">
      <ul
        class="max-h-56 divide-y divide-gray-200 overflow-y-auto rounded-xl border border-gray-200 dark:divide-gray-800 dark:border-gray-800"
      >
        <li v-for="app in change.apps" :key="app.id" class="px-4 py-2.5">
          <p class="font-semibold text-gray-900 dark:text-white">{{ app.full_name }}</p>
          <p class="text-gray-600 dark:text-gray-300">
            {{ currentLabel(app) }} menjadi
            <strong class="text-gray-900 dark:text-white">{{ change.option.label }}</strong>
          </p>
        </li>
      </ul>

      <div v-if="change.correction">
        <label for="correction-reason" class="block font-semibold text-gray-900 dark:text-white">
          Alasan koreksi (wajib)
        </label>
        <textarea
          id="correction-reason"
          v-model="reason"
          rows="2"
          maxlength="500"
          required
          placeholder="Contoh: salah pilih baris"
          class="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
        />
      </div>

      <label
        v-if="needsSeatConfirm"
        class="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
      >
        <input v-model="overCapacity" type="checkbox" class="mt-0.5 size-4 accent-brand-600" />
        <span>
          Kursi tidak cukup: {{ seats?.seats_taken }} dari {{ seats?.batch_capacity }} sudah terisi.
          Tetap lanjutkan melebihi kuota.
        </span>
      </label>

      <label class="flex items-start gap-2.5 text-gray-700 dark:text-gray-300">
        <input v-model="notifyEmail" type="checkbox" class="mt-0.5 size-4 accent-brand-600" />
        <span>
          {{
            change.apps.length === 1
              ? `Kirim email pemberitahuan ke ${change.apps[0]?.email}`
              : `Kirim email pemberitahuan ke ${change.apps.length} orang ini`
          }}
        </span>
      </label>

      <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <BaseButton type="button" variant="outline" :disabled="loading" @click="$emit('cancel')">
          Batal
        </BaseButton>
        <BaseButton type="submit" data-testid="confirm-status" :disabled="!ready || loading">
          {{ loading ? 'Menyimpan...' : `Ubah ke ${change.option.label}` }}
        </BaseButton>
      </div>
    </form>
  </BaseModal>
</template>
