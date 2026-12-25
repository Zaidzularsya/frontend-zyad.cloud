<script setup lang="ts">
import { computed, watch } from 'vue'
import { toTypedSchema } from '@vee-validate/zod'
import { Loader2 } from 'lucide-vue-next'
import { useForm } from 'vee-validate'
import { z } from 'zod'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import type {
  CreatePlatformFeaturePayload,
  PlatformFeature,
  PlatformFeatureResetStrategy,
  PlatformFeatureValueType,
  UpdatePlatformFeaturePayload,
} from '@/features/platform-features/api/platform-features.api'

const props = defineProps<{
  isOpen: boolean
  mode: 'create' | 'edit'
  featureToEdit: PlatformFeature | null
  defaultModule?: string
  isSubmitting: boolean
  serverError: string
}>()

const emit = defineEmits<{
  close: []
  create: [payload: CreatePlatformFeaturePayload]
  update: [payload: UpdatePlatformFeaturePayload]
}>()

const valueTypeOptions: Array<{ value: PlatformFeatureValueType; label: string }> = [
  { value: 'boolean', label: 'Boolean (on/off)' },
  { value: 'integer', label: 'Integer (angka bulat)' },
  { value: 'decimal', label: 'Decimal (angka desimal)' },
  { value: 'string', label: 'String (teks bebas)' },
]

const resetStrategyOptions: Array<{ value: PlatformFeatureResetStrategy; label: string }> = [
  { value: 'never', label: 'Tidak pernah reset' },
  { value: 'monthly', label: 'Reset bulanan' },
  { value: 'yearly', label: 'Reset tahunan' },
  { value: 'custom', label: 'Custom' },
]

const schema = toTypedSchema(
  z
    .object({
      feature_key: z
        .string()
        .min(2, 'Feature key minimal 2 karakter')
        .regex(/^[a-z0-9._-]+$/i, 'Hanya huruf, angka, titik, - dan _'),
      module: z.string().min(1, 'Module wajib diisi'),
      name: z.string().min(2, 'Nama minimal 2 karakter'),
      description: z.string().optional().or(z.literal('')),
      value_type: z.enum(['boolean', 'integer', 'decimal', 'string']),
      unit: z.string().optional().or(z.literal('')),
      reset_strategy: z.enum(['never', 'monthly', 'yearly', 'custom']),
      is_active: z.boolean(),
      tenant_offerable: z.boolean(),
      tenant_max: z.string().optional().or(z.literal('')),
    })
    .superRefine((values, ctx) => {
      if (values.value_type !== 'integer' || !values.tenant_offerable) return
      const max = Number(values.tenant_max)
      if (!values.tenant_max?.trim() || !Number.isInteger(max) || max <= 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['tenant_max'],
          message: 'Batas maksimum wajib untuk fitur angka',
        })
      }
    }),
)

const { defineField, errors, handleSubmit, resetForm } = useForm({
  validationSchema: schema,
  initialValues: {
    feature_key: '',
    module: '',
    name: '',
    description: '',
    value_type: 'boolean',
    unit: '',
    reset_strategy: 'never',
    is_active: true,
    tenant_offerable: false,
    tenant_max: '',
  },
})

const [featureKey, featureKeyAttrs] = defineField('feature_key')
const [featureModule, featureModuleAttrs] = defineField('module')
const [name, nameAttrs] = defineField('name')
const [description, descriptionAttrs] = defineField('description')
const [valueType] = defineField('value_type')
const [unit, unitAttrs] = defineField('unit')
const [resetStrategy] = defineField('reset_strategy')
const [isActive] = defineField('is_active')
const [tenantOfferable] = defineField('tenant_offerable')
const [tenantMax, tenantMaxAttrs] = defineField('tenant_max')

const showTenantMax = computed(() => valueType.value === 'integer' && tenantOfferable.value)
const isEdit = computed(() => props.mode === 'edit')

watch(
  () => props.isOpen,
  (open) => {
    if (!open) return
    if (props.mode === 'edit' && props.featureToEdit) {
      const feature = props.featureToEdit
      resetForm({
        values: {
          feature_key: feature.feature_key,
          module: feature.module,
          name: feature.name,
          description: feature.description ?? '',
          value_type: feature.value_type,
          unit: feature.unit ?? '',
          reset_strategy: feature.reset_strategy,
          is_active: feature.is_active,
          tenant_offerable: feature.tenant_offerable ?? false,
          tenant_max: feature.tenant_max != null ? String(feature.tenant_max) : '',
        },
      })
    } else {
      resetForm({
        values: {
          feature_key: props.defaultModule ? `${props.defaultModule}.` : '',
          module: props.defaultModule ?? '',
          name: '',
          description: '',
          value_type: 'boolean',
          unit: '',
          reset_strategy: 'never',
          is_active: true,
          tenant_offerable: false,
          tenant_max: '',
        },
      })
    }
  },
  { immediate: true },
)

const onSubmit = handleSubmit((formValues) => {
  // tenant_max hanya bermakna untuk fitur integer yang boleh ditawarkan.
  const tenantFields = {
    tenant_offerable: formValues.tenant_offerable,
    tenant_max:
      formValues.value_type === 'integer' && formValues.tenant_offerable
        ? Number(formValues.tenant_max)
        : null,
  }
  if (props.mode === 'create') {
    emit('create', {
      feature_key: formValues.feature_key.trim(),
      module: formValues.module.trim(),
      name: formValues.name.trim(),
      description: formValues.description?.trim() || undefined,
      value_type: formValues.value_type,
      unit: formValues.unit?.trim() || undefined,
      reset_strategy: formValues.reset_strategy,
      is_active: formValues.is_active,
      ...tenantFields,
    })
  } else {
    emit('update', {
      module: formValues.module.trim(),
      name: formValues.name.trim(),
      description: formValues.description?.trim() || undefined,
      value_type: formValues.value_type,
      unit: formValues.unit?.trim() || undefined,
      reset_strategy: formValues.reset_strategy,
      is_active: formValues.is_active,
      ...tenantFields,
    })
  }
})

const inputClass =
  'min-h-11 w-full rounded-xl border border-gray-500 bg-white px-3 py-2 text-base outline-none transition-colors placeholder:text-gray-500 focus:border-brand-500 focus-visible:ring-3 focus-visible:ring-brand-500/60 aria-invalid:border-2 aria-invalid:border-red-600 disabled:cursor-not-allowed disabled:border-gray-300 disabled:bg-gray-100 disabled:text-gray-600 dark:border-gray-500 dark:bg-gray-950 dark:placeholder:text-gray-400 dark:focus:border-brand-400 dark:focus-visible:ring-brand-300/70 dark:aria-invalid:border-red-400 dark:disabled:border-gray-700 dark:disabled:bg-gray-900 dark:disabled:text-gray-400'
const labelClass = 'mb-1.5 block text-sm font-semibold text-gray-900 dark:text-gray-100'
const errorClass = 'mt-1.5 block text-sm font-medium text-red-700 dark:text-red-300'
const checkboxClass =
  'mt-0.5 size-5 shrink-0 accent-brand-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500'
</script>

<template>
  <BaseModal
    :open="isOpen"
    :title="mode === 'create' ? 'Tambah fitur platform' : 'Ubah fitur platform'"
    width-class="max-w-xl"
    @close="emit('close')"
  >
    <form novalidate class="space-y-4" @submit.prevent="onSubmit">
      <div
        v-if="serverError"
        role="alert"
        class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200"
      >
        {{ serverError }}
      </div>

      <div class="grid gap-4 sm:grid-cols-2">
        <div>
          <label for="feature-key" :class="labelClass">Feature key</label>
          <input
            id="feature-key"
            v-model="featureKey"
            v-bind="featureKeyAttrs"
            name="feature-key"
            placeholder="landing.max_pages"
            :disabled="isEdit"
            :aria-invalid="!!errors.feature_key"
            :aria-describedby="errors.feature_key ? 'feature-key-error' : undefined"
            class="font-mono text-sm"
            :class="inputClass"
          />
          <span
            v-if="isEdit && !errors.feature_key"
            class="mt-1 block text-xs text-gray-600 dark:text-gray-400"
          >
            Key tidak bisa diubah setelah dibuat.
          </span>
          <span v-if="errors.feature_key" id="feature-key-error" :class="errorClass" role="alert">
            {{ errors.feature_key }}
          </span>
        </div>

        <div>
          <label for="feature-module" :class="labelClass">Modul</label>
          <input
            id="feature-module"
            v-model="featureModule"
            v-bind="featureModuleAttrs"
            name="feature-module"
            placeholder="landing"
            :aria-invalid="!!errors.module"
            :aria-describedby="errors.module ? 'feature-module-error' : undefined"
            :class="inputClass"
          />
          <span v-if="errors.module" id="feature-module-error" :class="errorClass" role="alert">
            {{ errors.module }}
          </span>
        </div>
      </div>

      <div>
        <label for="feature-name" :class="labelClass">Nama fitur</label>
        <input
          id="feature-name"
          v-model="name"
          v-bind="nameAttrs"
          name="feature-name"
          placeholder="Maksimal halaman landing page"
          :aria-invalid="!!errors.name"
          :aria-describedby="errors.name ? 'feature-name-error' : undefined"
          :class="inputClass"
        />
        <span v-if="errors.name" id="feature-name-error" :class="errorClass" role="alert">
          {{ errors.name }}
        </span>
      </div>

      <div>
        <label for="feature-description" :class="labelClass">Deskripsi</label>
        <textarea
          id="feature-description"
          v-model="description"
          v-bind="descriptionAttrs"
          name="feature-description"
          rows="2"
          placeholder="Batas jumlah halaman landing page yang bisa dibuat."
          :aria-invalid="!!errors.description"
          :class="inputClass"
        />
        <span v-if="errors.description" :class="errorClass" role="alert">
          {{ errors.description }}
        </span>
      </div>

      <div class="grid gap-4 sm:grid-cols-3">
        <label class="block sm:col-span-2">
          <span :class="labelClass">Tipe nilai</span>
          <select v-model="valueType" :class="inputClass">
            <option v-for="option in valueTypeOptions" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </label>

        <div>
          <label for="feature-unit" :class="labelClass">Satuan</label>
          <input
            id="feature-unit"
            v-model="unit"
            v-bind="unitAttrs"
            name="feature-unit"
            placeholder="pages, GB"
            :class="inputClass"
          />
        </div>
      </div>

      <label class="block">
        <span :class="labelClass">Strategi reset</span>
        <select v-model="resetStrategy" :class="inputClass">
          <option v-for="option in resetStrategyOptions" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </select>
      </label>

      <div class="space-y-2.5">
        <label
          class="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors"
          :class="
            isActive
              ? 'border-teal-400 bg-teal-50/40 dark:border-teal-700 dark:bg-teal-950/30'
              : 'border-gray-200 hover:border-gray-300 dark:border-gray-800 dark:hover:border-gray-700'
          "
        >
          <input v-model="isActive" type="checkbox" :class="checkboxClass" />
          <span>
            <b class="block text-sm font-semibold text-gray-950 dark:text-gray-50">Fitur aktif</b>
            <span class="block text-xs text-gray-600 dark:text-gray-400">
              Bisa dipilih saat menyusun paket atau produk.
            </span>
          </span>
        </label>

        <div
          class="rounded-xl border p-3 transition-colors"
          :class="
            tenantOfferable
              ? 'border-brand-500 bg-brand-50/40 dark:border-brand-400 dark:bg-brand-950/30'
              : 'border-gray-200 hover:border-gray-300 dark:border-gray-800 dark:hover:border-gray-700'
          "
        >
          <label class="flex min-h-11 cursor-pointer items-start gap-3">
            <input
              v-model="tenantOfferable"
              type="checkbox"
              data-test="tenant-offerable"
              :class="checkboxClass"
            />
            <span>
              <b class="block text-sm font-semibold text-gray-950 dark:text-gray-50">
                Boleh ditawarkan tenant
              </b>
              <span class="block text-xs text-gray-600 dark:text-gray-400">
                Tenant yang berizin dapat menjual fitur ini di katalog produknya sendiri.
              </span>
            </span>
          </label>

          <div v-if="showTenantMax" class="mt-3 pl-8" data-test="tenant-max">
            <label for="feature-tenant-max" :class="labelClass">Batas maksimum untuk tenant</label>
            <input
              id="feature-tenant-max"
              v-model="tenantMax"
              v-bind="tenantMaxAttrs"
              name="feature-tenant-max"
              type="text"
              inputmode="numeric"
              placeholder="25"
              :aria-invalid="!!errors.tenant_max"
              :aria-describedby="errors.tenant_max ? 'feature-tenant-max-error' : undefined"
              class="max-w-44 tabular-nums"
              :class="inputClass"
            />
            <span
              v-if="errors.tenant_max"
              id="feature-tenant-max-error"
              :class="errorClass"
              role="alert"
            >
              {{ errors.tenant_max }}
            </span>
          </div>
        </div>
      </div>

      <div class="flex justify-end gap-3 border-t border-gray-200 pt-4 dark:border-gray-800">
        <BaseButton type="button" variant="outline" class="min-h-11" @click="emit('close')">
          Batal
        </BaseButton>
        <BaseButton type="submit" class="min-h-11" :disabled="isSubmitting">
          <Loader2 v-if="isSubmitting" class="size-4 animate-spin" aria-hidden="true" />
          {{ mode === 'create' ? 'Tambah fitur' : 'Simpan perubahan' }}
        </BaseButton>
      </div>
    </form>
  </BaseModal>
</template>
