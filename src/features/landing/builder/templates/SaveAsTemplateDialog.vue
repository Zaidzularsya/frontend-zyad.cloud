<script setup lang="ts">
import { reactive, ref, watch } from 'vue'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import { PAGE_TEMPLATE_CATEGORIES } from '@/features/landing/shared/page-template-categories'
import type {
  CreatePageTemplatePayload,
  PageTemplateCategory,
} from '@/features/landing/shared/types/page-template.types'
import {
  slugifyTemplateName,
  validateTemplateMeta,
  type TemplateMetaErrors,
} from './template-admin-logic'

interface SubmitValues {
  name: string
  slug: string
  category: PageTemplateCategory
  description: string
  sort_order: number
  platform_only: boolean
}

const props = defineProps<{
  open: boolean
  mode: 'create' | 'edit'
  initial?: Partial<CreatePageTemplatePayload> & { platform_only?: boolean; locked?: boolean }
  submit: (values: SubmitValues) => Promise<void>
}>()

const emit = defineEmits<{ close: [] }>()

const form = reactive({
  name: '',
  slug: '',
  category: 'bisnis-jasa' as PageTemplateCategory,
  description: '',
  sort_order: 100,
  platform_only: false,
})
const slugTouched = ref(false)
const errors = ref<TemplateMetaErrors>({})
const generalError = ref('')
const saving = ref(false)

watch(
  () => props.open,
  (open) => {
    if (!open) return
    form.name = props.initial?.name ?? ''
    form.slug =
      props.initial?.slug ?? (props.initial?.name ? slugifyTemplateName(props.initial.name) : '')
    form.category = props.initial?.category ?? 'bisnis-jasa'
    form.description = props.initial?.description ?? ''
    form.sort_order = props.initial?.sort_order ?? 100
    form.platform_only = props.initial?.platform_only ?? false
    slugTouched.value = !!props.initial?.slug
    errors.value = {}
    generalError.value = ''
  },
  { immediate: true },
)

function onNameInput() {
  if (props.mode === 'create' && !slugTouched.value) form.slug = slugifyTemplateName(form.name)
}

async function onSubmit() {
  if (saving.value) return
  generalError.value = ''
  errors.value = validateTemplateMeta(form)
  // Slug tidak diubah lewat PATCH dan tidak ditampilkan pada mode edit.
  if (props.mode === 'edit') delete errors.value.slug
  if (Object.keys(errors.value).length > 0) return

  saving.value = true
  try {
    await props.submit({ ...form, name: form.name.trim() })
    emit('close')
  } catch (error) {
    const data = (error as { response?: { data?: { code?: string; message?: string } } })?.response
      ?.data
    if (data?.code === 'TEMPLATE_SLUG_TAKEN') {
      errors.value = { slug: 'Slug sudah dipakai template lain.' }
    } else {
      generalError.value = data?.message || 'Gagal menyimpan template.'
    }
  } finally {
    saving.value = false
  }
}

const inputClass =
  'min-h-11 w-full rounded-xl border border-gray-500 bg-white px-3 py-2 text-base text-gray-900 outline-none transition-colors placeholder:text-gray-500 focus:border-brand-500 focus-visible:ring-3 focus-visible:ring-brand-500/60 dark:border-gray-500 dark:bg-gray-950 dark:text-gray-100 dark:placeholder:text-gray-400 dark:focus:border-brand-400 dark:focus-visible:ring-brand-300/70'
const errorClass = 'text-sm font-medium text-red-700 dark:text-red-300'
</script>

<template>
  <BaseModal
    :open="open"
    :title="mode === 'create' ? 'Simpan sebagai template' : 'Edit template'"
    width-class="max-w-xl"
    @close="emit('close')"
  >
    <form class="flex flex-col gap-4" novalidate @submit.prevent="onSubmit">
      <label class="flex flex-col gap-1.5 text-sm font-semibold text-gray-900 dark:text-gray-100">
        Nama
        <input
          v-model="form.name"
          name="name"
          type="text"
          :aria-invalid="!!errors.name"
          :class="[inputClass, errors.name ? 'border-2 border-red-600 dark:border-red-400' : '']"
          @input="onNameInput"
        />
        <span v-if="errors.name" :class="errorClass" role="alert">{{ errors.name }}</span>
      </label>

      <label
        v-if="mode === 'create'"
        class="flex flex-col gap-1.5 text-sm font-semibold text-gray-900 dark:text-gray-100"
      >
        Slug
        <input
          v-model="form.slug"
          name="slug"
          type="text"
          :aria-invalid="!!errors.slug"
          class="font-mono text-sm"
          :class="[inputClass, errors.slug ? 'border-2 border-red-600 dark:border-red-400' : '']"
          @input="slugTouched = true"
        />
        <span v-if="errors.slug" :class="errorClass" role="alert">{{ errors.slug }}</span>
      </label>

      <div class="grid gap-4 sm:grid-cols-2">
        <label class="flex flex-col gap-1.5 text-sm font-semibold text-gray-900 dark:text-gray-100">
          Kategori
          <select v-model="form.category" name="category" :class="inputClass">
            <option v-for="c in PAGE_TEMPLATE_CATEGORIES" :key="c.code" :value="c.code">
              {{ c.label }}
            </option>
          </select>
        </label>

        <label class="flex flex-col gap-1.5 text-sm font-semibold text-gray-900 dark:text-gray-100">
          Urutan
          <input
            v-model.number="form.sort_order"
            name="sort_order"
            type="number"
            :aria-invalid="!!errors.sort_order"
            class="tabular-nums"
            :class="[
              inputClass,
              errors.sort_order ? 'border-2 border-red-600 dark:border-red-400' : '',
            ]"
          />
          <span v-if="errors.sort_order" :class="errorClass" role="alert">
            {{ errors.sort_order }}
          </span>
        </label>
      </div>

      <label class="flex flex-col gap-1.5 text-sm font-semibold text-gray-900 dark:text-gray-100">
        Deskripsi
        <textarea
          v-model="form.description"
          name="description"
          rows="3"
          :aria-invalid="!!errors.description"
          :class="[
            inputClass,
            'h-auto py-2',
            errors.description ? 'border-2 border-red-600 dark:border-red-400' : '',
          ]"
        ></textarea>
        <span v-if="errors.description" :class="errorClass" role="alert">
          {{ errors.description }}
        </span>
      </label>

      <div
        v-if="mode === 'edit'"
        class="rounded-xl border p-3.5 transition-colors"
        :class="
          initial?.locked || form.platform_only
            ? 'border-brand-500 bg-brand-50/40 dark:border-brand-400 dark:bg-brand-950/30'
            : 'border-gray-200 dark:border-gray-800'
        "
      >
        <label class="flex min-h-11 cursor-pointer items-start gap-3">
          <input
            v-model="form.platform_only"
            name="platform_only"
            type="checkbox"
            :checked="initial?.locked || form.platform_only"
            :disabled="initial?.locked"
            class="mt-0.5 size-5 shrink-0 accent-brand-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
          />
          <span>
            <b class="block text-sm font-semibold text-gray-950 dark:text-gray-50">
              Khusus platform
            </b>
            <span class="block text-xs text-gray-600 dark:text-gray-400">
              {{
                initial?.locked
                  ? 'Terkunci: template memakai Pricing Katalog.'
                  : 'Template hanya tampil di editor organisasi platform, tidak di galeri tenant.'
              }}
            </span>
          </span>
        </label>
      </div>

      <p
        v-if="generalError"
        class="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200"
        role="alert"
      >
        {{ generalError }}
      </p>

      <div class="flex justify-end gap-2.5 border-t border-gray-200 pt-4 dark:border-gray-800">
        <BaseButton type="button" variant="outline" class="min-h-11" @click="emit('close')">
          Batal
        </BaseButton>
        <BaseButton type="submit" class="min-h-11" :disabled="saving">
          {{ saving ? 'Menyimpan…' : mode === 'create' ? 'Simpan draft' : 'Simpan' }}
        </BaseButton>
      </div>
    </form>
  </BaseModal>
</template>
