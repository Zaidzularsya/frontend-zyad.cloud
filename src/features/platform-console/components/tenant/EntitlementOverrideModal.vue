<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import { useToast } from '@/components/ui/toast'
import { useTenantMutations } from '@/features/platform-console/api/tenants.queries'
import { useModalFocusReturn } from '@/features/platform-console/composables/useModalFocusReturn'
import { tenantApiErrorMessage } from '@/features/platform-console/tenant-format'
import type { EntitlementOverridePayload } from '@/features/platform/api/organizations.api'
import type { PlatformFeature } from '@/features/platform-features/api/platform-features.api'

const props = defineProps<{ open: boolean; tenantId: string; features: PlatformFeature[] }>()
const emit = defineEmits<{ (e: 'close'): void; (e: 'saved'): void }>()

const toast = useToast()
const id = computed(() => props.tenantId)
const { upsertEntitlement } = useTenantMutations(id)

const form = reactive({
  feature_key: '',
  status: 'active' as 'active' | 'inactive',
  limit: '' as number | string,
  until: '',
  reason: '',
})
const errors = ref<Record<string, string>>({})
const banner = ref('')

const featureSelect = ref<HTMLSelectElement | null>(null)
useModalFocusReturn(() => props.open, featureSelect)

const selected = computed(() => props.features.find((f) => f.feature_key === form.feature_key))
const isInteger = computed(() => selected.value?.value_type === 'integer')
const supported = (f: PlatformFeature) => f.value_type === 'integer' || f.value_type === 'boolean'
const isPending = computed(() => upsertEntitlement.isPending.value)

watch(
  () => props.open,
  (open) => {
    if (!open) return
    form.feature_key = ''
    form.status = 'active'
    form.limit = ''
    form.until = ''
    form.reason = ''
    errors.value = {}
    banner.value = ''
  },
  { immediate: true },
)

function close() {
  if (!isPending.value) emit('close')
}

function validate(): boolean {
  const errs: Record<string, string> = {}
  if (!selected.value || !supported(selected.value)) errs.feature_key = 'Pilih fitur'
  if (isInteger.value) {
    const n = Number(form.limit)
    if (String(form.limit).trim() === '' || !Number.isInteger(n) || n < 0) {
      errs.limit = 'Isi bilangan bulat 0 atau lebih'
    }
  }
  if (!form.until) {
    errs.until = 'Isi tanggal berakhir'
  } else {
    const t = new Date(form.until).getTime()
    if (Number.isNaN(t) || t <= Date.now()) errs.until = 'Tanggal berakhir harus di masa depan'
  }
  if (!form.reason.trim()) errs.reason = 'Alasan wajib diisi'
  errors.value = errs
  return Object.keys(errs).length === 0
}

async function submit() {
  if (isPending.value) return
  banner.value = ''
  if (!validate()) return
  const active = form.status === 'active'
  const limits: Record<string, unknown> = isInteger.value
    ? { value: Number(form.limit), limit: Number(form.limit) }
    : { value: active, enabled: active }
  const payload: EntitlementOverridePayload = {
    feature_key: form.feature_key,
    status: form.status,
    limits,
    effective_until: new Date(form.until).toISOString(),
    reason: form.reason.trim(),
  }
  try {
    await upsertEntitlement.mutateAsync(payload)
    toast.success('Override fitur disimpan')
    emit('saved')
    emit('close')
  } catch (e) {
    banner.value = tenantApiErrorMessage(e)
  }
}

const INPUT =
  'w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-950'
const ERR = 'mt-1 text-xs text-red-600 dark:text-red-400'
function minLocalNow(): string {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}
function describedBy(field: string): string | undefined {
  return errors.value[field] ? `eo-${field}-error` : undefined
}
</script>

<template>
  <BaseModal :open="open" title="Atur override fitur" @close="close">
    <form class="space-y-4" novalidate @submit.prevent="submit">
      <p v-if="banner" role="alert" class="text-sm text-red-600 dark:text-red-400">{{ banner }}</p>

      <div>
        <label for="eo-feature" class="mb-1 block text-sm font-medium">Fitur</label>
        <select
          id="eo-feature"
          ref="featureSelect"
          v-model="form.feature_key"
          :class="INPUT"
          :aria-invalid="!!errors.feature_key"
          :aria-describedby="describedBy('feature_key')"
        >
          <option value="">Pilih fitur</option>
          <option
            v-for="f in features"
            :key="f.id"
            :value="f.feature_key"
            :disabled="!supported(f)"
          >
            {{ f.name }} ({{ f.feature_key }}){{ supported(f) ? '' : ' (belum didukung)' }}
          </option>
        </select>
        <p v-if="errors.feature_key" id="eo-feature_key-error" :class="ERR">
          {{ errors.feature_key }}
        </p>
      </div>

      <div>
        <label for="eo-status" class="mb-1 block text-sm font-medium">Status</label>
        <select id="eo-status" v-model="form.status" :class="INPUT">
          <option value="active">Aktif</option>
          <option value="inactive">Nonaktif</option>
        </select>
      </div>

      <div v-if="isInteger">
        <label for="eo-limit" class="mb-1 block text-sm font-medium">
          Batas{{ selected?.unit ? ` (${selected.unit})` : '' }}
        </label>
        <input
          id="eo-limit"
          v-model="form.limit"
          type="number"
          min="0"
          step="1"
          inputmode="numeric"
          :class="INPUT"
          :aria-invalid="!!errors.limit"
          :aria-describedby="describedBy('limit')"
        />
        <p v-if="errors.limit" id="eo-limit-error" :class="ERR">{{ errors.limit }}</p>
      </div>

      <div>
        <label for="eo-until" class="mb-1 block text-sm font-medium"> Berlaku sampai </label>
        <input
          id="eo-until"
          v-model="form.until"
          type="datetime-local"
          :min="minLocalNow()"
          :class="[INPUT, 'dark:[color-scheme:dark]']"
          :aria-invalid="!!errors.until"
          :aria-describedby="describedBy('until')"
        />
        <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">
          Setelah tanggal ini, fitur kembali mengikuti kontrak atau paket tenant.
        </p>
        <p v-if="errors.until" id="eo-until-error" :class="ERR">{{ errors.until }}</p>
      </div>

      <div>
        <label for="eo-reason" class="mb-1 block text-sm font-medium">Alasan</label>
        <textarea
          id="eo-reason"
          v-model="form.reason"
          rows="3"
          :class="INPUT"
          :aria-invalid="!!errors.reason"
          :aria-describedby="describedBy('reason')"
        />
        <p v-if="errors.reason" id="eo-reason-error" :class="ERR">{{ errors.reason }}</p>
      </div>

      <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <BaseButton variant="outline" :disabled="isPending" @click="close">Batal</BaseButton>
        <BaseButton type="submit" :disabled="isPending">
          {{ isPending ? 'Menyimpan…' : 'Simpan' }}
        </BaseButton>
      </div>
    </form>
  </BaseModal>
</template>
