<script setup lang="ts">
import { watch } from 'vue'
import { useForm } from 'vee-validate'

import TextField from '@/components/form/TextField.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import { useToast } from '@/components/ui/toast'
import { useUpdateProfileMutation } from '@/features/profile/api/profile.queries'
import AvatarUploader from '@/features/profile/components/AvatarUploader.vue'
import { profileSchema } from '@/features/profile/schemas/profile.schema'
import type { Me, UpdateProfilePayload } from '@/features/profile/types'

const props = defineProps<{ me: Me }>()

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

const { defineField, errors, handleSubmit, resetForm } = useForm({
  validationSchema: profileSchema,
  initialValues: toFormValues(props.me),
})

// Reset hanya saat user berganti. Refetch `me` (mis. setelah upload/hapus avatar) tidak boleh
// menghapus isian yang belum disimpan; setelah simpan sukses form di-reset di onSubmit.
watch(
  () => props.me.id,
  () => resetForm({ values: toFormValues(props.me) }),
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
    toast.success('Tidak ada perubahan.')
    return
  }
  try {
    await updateMutation.mutateAsync(payload as UpdateProfilePayload)
    // Nilai yang baru tersimpan menjadi baseline form (tidak lagi dirty).
    resetForm({ values: { ...values } })
    toast.success('Profil berhasil disimpan.')
  } catch {
    toast.error('Gagal menyimpan profil.')
  }
})
</script>

<template>
  <BaseCard class="space-y-6">
    <AvatarUploader :avatar-url="me.profile.avatarUrl" :name="me.name" />

    <form class="space-y-4" novalidate @submit.prevent="onSubmit">
      <div class="grid gap-4 sm:grid-cols-2">
        <TextField v-model="name" name="name" label="Nama lengkap" :error="errors.name" />
        <TextField
          v-model="phone"
          name="phone"
          label="Nomor telepon/WhatsApp"
          :error="errors.phone"
        />
        <TextField :model-value="me.email" name="email" label="Email" type="email" disabled />
        <TextField :model-value="me.username" name="username" label="Username" disabled />
        <TextField v-model="jobTitle" name="jobTitle" label="Jabatan" :error="errors.jobTitle" />
        <TextField
          v-model="department"
          name="department"
          label="Departemen"
          :error="errors.department"
        />
        <TextField v-model="company" name="company" label="Perusahaan" :error="errors.company" />
        <TextField
          v-model="timezone"
          name="timezone"
          label="Zona waktu"
          placeholder="Asia/Jakarta"
          :error="errors.timezone"
        />
        <TextField
          v-model="language"
          name="language"
          label="Bahasa"
          placeholder="id"
          :error="errors.language"
        />
      </div>
      <TextField v-model="address" name="address" label="Alamat" :error="errors.address" />
      <label class="block">
        <span class="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">Bio</span>
        <textarea
          v-model="bio"
          name="bio"
          rows="3"
          class="w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-500 dark:bg-gray-950"
        />
        <span v-if="errors.bio" class="mt-1 block text-xs text-red-600">{{ errors.bio }}</span>
      </label>
      <div class="flex justify-end">
        <BaseButton type="submit" :disabled="updateMutation.isPending.value">
          {{ updateMutation.isPending.value ? 'Menyimpan...' : 'Simpan perubahan' }}
        </BaseButton>
      </div>
    </form>
  </BaseCard>
</template>
