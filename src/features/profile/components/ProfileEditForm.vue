<script setup lang="ts">
import { watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useForm } from 'vee-validate'

import TextField from '@/components/form/TextField.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import { useToast } from '@/components/ui/toast'
import { useUpdateProfileMutation } from '@/features/profile/api/profile.queries'
import { languageOptions, timezoneOptions } from '@/features/profile/config/locale-options'
import { profileSchema } from '@/features/profile/schemas/profile.schema'
import type { Me, UpdateProfilePayload } from '@/features/profile/types'

const props = defineProps<{ me: Me; accountRoute: string }>()
const emit = defineEmits<{
  (e: 'saved'): void
  (e: 'cancel'): void
  (e: 'dirty-change', dirty: boolean): void
}>()

const toast = useToast()
const updateMutation = useUpdateProfileMutation()

function toFormValues(me: Me) {
  return {
    name: me.name,
    phone: me.phone,
    jobTitle: me.profile.jobTitle,
    department: me.profile.department,
    company: me.profile.company,
    bio: me.profile.bio,
    address: me.profile.address,
    timezone: me.profile.timezone,
    language: me.profile.language,
  }
}

const { defineField, errors, handleSubmit, resetForm, meta } = useForm({
  validationSchema: profileSchema,
  initialValues: toFormValues(props.me),
})

// Reset hanya saat user berganti. Refetch `me` (mis. setelah upload/hapus avatar) tidak boleh
// menghapus isian yang belum disimpan; setelah simpan sukses form di-reset di onSubmit.
watch(
  () => props.me.id,
  () => resetForm({ values: toFormValues(props.me) }),
)

watch(
  () => meta.value.dirty,
  (dirty) => emit('dirty-change', dirty),
)

const [name] = defineField('name')
const [phone] = defineField('phone')
const [jobTitle] = defineField('jobTitle')
const [department] = defineField('department')
const [company] = defineField('company')
const [bio] = defineField('bio')
const [address] = defineField('address')
const [timezone] = defineField('timezone')
const [language] = defineField('language')

const onSubmit = handleSubmit(async (values) => {
  const initial = toFormValues(props.me)
  const payload: Record<string, string> = {}
  for (const key of Object.keys(initial) as (keyof typeof initial)[]) {
    if (values[key] !== initial[key]) payload[key] = values[key] ?? ''
  }
  if (Object.keys(payload).length === 0) {
    emit('saved')
    return
  }
  try {
    await updateMutation.mutateAsync(payload as UpdateProfilePayload)
    // Nilai yang baru tersimpan menjadi baseline form (tidak lagi dirty).
    resetForm({ values: { ...values } })
    toast.success('Profil diperbarui')
    emit('saved')
  } catch {
    toast.error('Gagal menyimpan profil.')
  }
})
</script>

<template>
  <BaseCard class="space-y-6">
    <div
      class="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-4 dark:border-gray-800"
    >
      <div>
        <h2 class="text-base font-semibold text-gray-900 dark:text-white">Edit profil</h2>
        <p class="text-xs text-gray-500 dark:text-gray-400">
          Perbarui informasi identitas, kontak, dan preferensi kerja Anda.
        </p>
      </div>
    </div>

    <form class="space-y-6" novalidate @submit.prevent="onSubmit">
      <section class="space-y-4">
        <h3 class="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          Identitas &amp; Bio
        </h3>
        <div class="grid gap-4 sm:grid-cols-2">
          <TextField v-model="name" name="name" label="Nama lengkap" :error="errors.name" />
          <div>
            <TextField :model-value="me.username" name="username" label="Username" disabled />
            <RouterLink
              :to="{ name: accountRoute }"
              class="mt-1 inline-block text-xs text-brand-600 hover:underline dark:text-brand-400"
            >
              Ubah di Akun &amp; keamanan
            </RouterLink>
          </div>
        </div>
        <label class="block">
          <span class="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">Bio</span>
          <textarea
            v-model="bio"
            name="bio"
            rows="3"
            placeholder="Ceritakan singkat tentang peran atau keahlian Anda..."
            class="w-full rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-brand-500 dark:border-gray-800 dark:bg-gray-950"
          />
          <span v-if="errors.bio" class="mt-1 block text-xs text-red-600">{{ errors.bio }}</span>
        </label>
      </section>

      <section class="space-y-4 border-t border-gray-100 pt-5 dark:border-gray-800">
        <h3 class="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          Kontak
        </h3>
        <div class="grid gap-4 sm:grid-cols-2">
          <TextField :model-value="me.email" name="email" label="Email" type="email" disabled />
          <TextField
            v-model="phone"
            name="phone"
            label="Nomor telepon/WhatsApp"
            :error="errors.phone"
          />
        </div>
        <TextField v-model="address" name="address" label="Alamat" :error="errors.address" />
      </section>

      <section class="space-y-4 border-t border-gray-100 pt-5 dark:border-gray-800">
        <h3 class="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          Pekerjaan &amp; Preferensi
        </h3>
        <div class="grid gap-4 sm:grid-cols-2">
          <TextField v-model="jobTitle" name="jobTitle" label="Jabatan" :error="errors.jobTitle" />
          <TextField
            v-model="department"
            name="department"
            label="Departemen"
            :error="errors.department"
          />
          <TextField v-model="company" name="company" label="Perusahaan" :error="errors.company" />
          <label class="block">
            <span class="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
              Zona waktu
            </span>
            <select
              v-model="timezone"
              name="timezone"
              class="w-full rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-500 dark:border-gray-800 dark:bg-gray-950"
            >
              <option value="">Pilih zona waktu</option>
              <option
                v-for="o in timezoneOptions(me.profile.timezone)"
                :key="o.value"
                :value="o.value"
              >
                {{ o.label }}
              </option>
            </select>
            <span v-if="errors.timezone" class="mt-1 block text-xs text-red-600">
              {{ errors.timezone }}
            </span>
          </label>
          <label class="block">
            <span class="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
              Bahasa
            </span>
            <select
              v-model="language"
              name="language"
              class="w-full rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-500 dark:border-gray-800 dark:bg-gray-950"
            >
              <option value="">Pilih bahasa</option>
              <option
                v-for="o in languageOptions(me.profile.language)"
                :key="o.value"
                :value="o.value"
              >
                {{ o.label }}
              </option>
            </select>
            <span v-if="errors.language" class="mt-1 block text-xs text-red-600">
              {{ errors.language }}
            </span>
          </label>
        </div>
      </section>

      <div class="flex justify-end gap-2 border-t border-gray-100 pt-4 dark:border-gray-800">
        <BaseButton type="button" variant="outline" @click="emit('cancel')">Batal</BaseButton>
        <BaseButton type="submit" :disabled="updateMutation.isPending.value">
          {{ updateMutation.isPending.value ? 'Menyimpan...' : 'Simpan' }}
        </BaseButton>
      </div>
    </form>
  </BaseCard>
</template>
