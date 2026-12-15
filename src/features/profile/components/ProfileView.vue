<script setup lang="ts">
import { computed } from 'vue'
import { Plus } from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import AvatarUploader from '@/features/profile/components/AvatarUploader.vue'
import { languageLabel, timezoneLabel } from '@/features/profile/config/locale-options'
import type { Me } from '@/features/profile/types'

const props = defineProps<{ me: Me; roleLabel: string }>()
const emit = defineEmits<{ (e: 'edit', field?: string): void }>()

interface Row {
  field: string
  label: string
  /** Kata untuk tombol ajakan, mis. "Tambahkan jabatan". */
  prompt: string
  value: string
}

const contactRows = computed<Row[]>(() => [
  { field: 'email', label: 'Email', prompt: 'email', value: props.me.email },
  { field: 'phone', label: 'Telepon / WhatsApp', prompt: 'nomor telepon', value: props.me.phone },
  { field: 'address', label: 'Alamat', prompt: 'alamat', value: props.me.profile.address },
])

const workRows = computed<Row[]>(() => [
  { field: 'jobTitle', label: 'Jabatan', prompt: 'jabatan', value: props.me.profile.jobTitle },
  {
    field: 'department',
    label: 'Departemen',
    prompt: 'departemen',
    value: props.me.profile.department,
  },
  { field: 'company', label: 'Perusahaan', prompt: 'perusahaan', value: props.me.profile.company },
  {
    field: 'timezone',
    label: 'Zona waktu',
    prompt: 'zona waktu',
    value: timezoneLabel(props.me.profile.timezone),
  },
  {
    field: 'language',
    label: 'Bahasa',
    prompt: 'bahasa',
    value: languageLabel(props.me.profile.language),
  },
])

function onRowClick(row: Row) {
  // Email read-only: tidak ada ajakan edit untuknya.
  if (row.field !== 'email') emit('edit', row.field)
}
</script>

<template>
  <div class="space-y-4">
    <BaseCard class="overflow-hidden !p-0">
      <div class="h-20 bg-brand-100 dark:bg-brand-950" aria-hidden="true" />
      <div class="px-5 pb-5">
        <div class="-mt-10 flex flex-wrap items-end justify-between gap-3">
          <div class="rounded-3xl bg-white p-1 dark:bg-gray-900">
            <AvatarUploader variant="overlay" :avatar-url="me.profile.avatarUrl" :name="me.name" />
          </div>
          <BaseButton type="button" @click="emit('edit')">Edit profil</BaseButton>
        </div>
        <div class="mt-3 min-w-0">
          <h2 class="truncate text-xl font-semibold" :title="me.name">{{ me.name }}</h2>
          <p class="flex flex-wrap items-center gap-2 text-sm text-gray-500">
            <span>@{{ me.username }}</span>
            <span
              v-if="roleLabel"
              class="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700 dark:bg-brand-950 dark:text-brand-100"
            >
              {{ roleLabel }}
            </span>
            <span v-if="me.profile.company" class="truncate">{{ me.profile.company }}</span>
          </p>
          <p
            v-if="me.profile.bio"
            class="mt-3 whitespace-pre-line text-sm text-gray-700 dark:text-gray-300"
          >
            {{ me.profile.bio }}
          </p>
          <button
            v-else
            type="button"
            class="mt-3 inline-flex items-center gap-1 text-sm text-brand-600 hover:underline focus-visible:outline-2 focus-visible:outline-brand-500"
            @click="emit('edit', 'bio')"
          >
            <Plus class="size-4" aria-hidden="true" /> Tambahkan bio
          </button>
        </div>
      </div>
    </BaseCard>

    <div class="grid gap-4 md:grid-cols-2">
      <BaseCard>
        <h3 class="mb-3 font-semibold">Kontak</h3>
        <dl class="space-y-3 text-sm">
          <div v-for="row in contactRows" :key="row.field">
            <dt class="text-gray-500">{{ row.label }}</dt>
            <dd class="mt-0.5 break-words">
              <template v-if="row.value">{{ row.value }}</template>
              <button
                v-else
                type="button"
                class="inline-flex items-center gap-1 text-brand-600 hover:underline focus-visible:outline-2 focus-visible:outline-brand-500"
                @click="onRowClick(row)"
              >
                <Plus class="size-4" aria-hidden="true" /> Tambahkan {{ row.prompt }}
              </button>
            </dd>
          </div>
        </dl>
      </BaseCard>
      <BaseCard>
        <h3 class="mb-3 font-semibold">Pekerjaan &amp; preferensi</h3>
        <dl class="space-y-3 text-sm">
          <div v-for="row in workRows" :key="row.field">
            <dt class="text-gray-500">{{ row.label }}</dt>
            <dd class="mt-0.5 break-words">
              <template v-if="row.value">{{ row.value }}</template>
              <button
                v-else
                type="button"
                class="inline-flex items-center gap-1 text-brand-600 hover:underline focus-visible:outline-2 focus-visible:outline-brand-500"
                @click="onRowClick(row)"
              >
                <Plus class="size-4" aria-hidden="true" /> Tambahkan {{ row.prompt }}
              </button>
            </dd>
          </div>
        </dl>
      </BaseCard>
    </div>
  </div>
</template>
