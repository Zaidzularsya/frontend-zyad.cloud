<script setup lang="ts">
import { computed, type Component } from 'vue'
import { RouterLink } from 'vue-router'
import {
  Briefcase,
  Building2,
  Clock,
  Globe,
  Languages,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  ShieldCheck,
} from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import AvatarUploader from '@/features/profile/components/AvatarUploader.vue'
import { languageLabel, timezoneLabel } from '@/features/profile/config/locale-options'
import type { Me } from '@/features/profile/types'

const props = defineProps<{ me: Me; roleLabel: string; accountRoute?: string }>()
const emit = defineEmits<{ (e: 'edit', field?: string): void }>()

interface Row {
  field: string
  label: string
  /** Kata untuk tombol ajakan, mis. "Tambahkan jabatan". */
  prompt: string
  value: string
  icon: Component
}

const contactRows = computed<Row[]>(() => [
  { field: 'email', label: 'Email', prompt: 'email', value: props.me.email, icon: Mail },
  {
    field: 'phone',
    label: 'Telepon / WhatsApp',
    prompt: 'nomor telepon',
    value: props.me.phone,
    icon: Phone,
  },
  {
    field: 'address',
    label: 'Alamat',
    prompt: 'alamat',
    value: props.me.profile.address,
    icon: MapPin,
  },
])

const workRows = computed<Row[]>(() => [
  {
    field: 'jobTitle',
    label: 'Jabatan',
    prompt: 'jabatan',
    value: props.me.profile.jobTitle,
    icon: Briefcase,
  },
  {
    field: 'department',
    label: 'Departemen',
    prompt: 'departemen',
    value: props.me.profile.department,
    icon: Building2,
  },
  {
    field: 'company',
    label: 'Perusahaan',
    prompt: 'perusahaan',
    value: props.me.profile.company,
    icon: Globe,
  },
  {
    field: 'timezone',
    label: 'Zona waktu',
    prompt: 'zona waktu',
    value: timezoneLabel(props.me.profile.timezone),
    icon: Clock,
  },
  {
    field: 'language',
    label: 'Bahasa',
    prompt: 'bahasa',
    value: languageLabel(props.me.profile.language),
    icon: Languages,
  },
])

const completeness = computed(() => {
  const fields = [
    props.me.name,
    props.me.profile.avatarUrl,
    props.me.profile.bio,
    props.me.phone,
    props.me.profile.address,
    props.me.profile.jobTitle,
    props.me.profile.department,
    props.me.profile.company,
    props.me.profile.timezone,
    props.me.profile.language,
  ]
  const filled = fields.filter((v) => Boolean(v && v.trim())).length
  return {
    filled,
    total: fields.length,
    percent: Math.round((filled / fields.length) * 100),
  }
})

function onRowClick(row: Row) {
  // Email read-only: tidak ada ajakan edit untuknya.
  if (row.field !== 'email') emit('edit', row.field)
}
</script>

<template>
  <div class="space-y-5">
    <BaseCard class="overflow-hidden !p-0">
      <div
        class="h-24 border-b border-brand-100/70 bg-gradient-to-r from-brand-50 via-sky-50 to-brand-100 dark:border-gray-800 dark:from-brand-950/70 dark:via-gray-900 dark:to-brand-950/40"
        aria-hidden="true"
      />
      <div class="px-6 pb-6">
        <div class="-mt-10 flex flex-wrap items-end justify-between gap-4">
          <AvatarUploader variant="overlay" :avatar-url="me.profile.avatarUrl" :name="me.name" />
          <div class="flex flex-wrap items-center gap-2 pt-2">
            <RouterLink
              v-if="accountRoute"
              :to="{ name: accountRoute }"
              class="inline-flex h-10 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800"
            >
              <ShieldCheck class="size-4 text-gray-500 dark:text-gray-400" aria-hidden="true" />
              Akun &amp; keamanan
            </RouterLink>
            <BaseButton type="button" @click="emit('edit')">Edit profil</BaseButton>
          </div>
        </div>

        <div class="mt-4 min-w-0">
          <div class="flex flex-wrap items-center gap-2.5">
            <h2
              class="truncate text-xl font-bold tracking-tight text-gray-900 dark:text-white"
              :title="me.name"
            >
              {{ me.name }}
            </h2>
            <span
              v-if="roleLabel"
              class="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700 ring-1 ring-brand-200/70 ring-inset dark:bg-brand-950 dark:text-brand-200 dark:ring-brand-800"
            >
              {{ roleLabel }}
            </span>
          </div>
          <p
            class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-gray-500 dark:text-gray-400"
          >
            <span>@{{ me.username }}</span>
            <template v-if="me.profile.jobTitle || me.profile.company">
              <span aria-hidden="true">&middot;</span>
              <span class="truncate">
                {{ [me.profile.jobTitle, me.profile.company].filter(Boolean).join(' di ') }}
              </span>
            </template>
          </p>

          <p
            v-if="me.profile.bio"
            class="mt-3 max-w-2xl whitespace-pre-line text-sm leading-relaxed text-gray-700 dark:text-gray-300"
          >
            {{ me.profile.bio }}
          </p>
          <button
            v-else
            type="button"
            class="mt-3 inline-flex items-center gap-1.5 rounded-md border border-dashed border-gray-300 px-2.5 py-1 text-xs font-medium text-gray-600 transition-colors hover:border-brand-400 hover:bg-brand-50/50 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-500 dark:border-gray-700 dark:text-gray-400 dark:hover:border-brand-500 dark:hover:text-brand-300"
            @click="emit('edit', 'bio')"
          >
            <Plus class="size-3.5" aria-hidden="true" /> Tambahkan bio
          </button>
        </div>

        <div
          v-if="completeness.percent < 100"
          class="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-100 bg-gray-50/70 px-4 py-3 dark:border-gray-800 dark:bg-gray-900/60"
        >
          <div class="min-w-0 flex-1">
            <div class="flex items-center justify-between gap-2 text-xs">
              <span class="font-medium text-gray-700 dark:text-gray-300">Kelengkapan profil</span>
              <span class="font-semibold text-gray-900 dark:text-white">
                {{ completeness.filled }}/{{ completeness.total }} terisi ({{
                  completeness.percent
                }}%)
              </span>
            </div>
            <div
              class="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-gray-800"
            >
              <div
                class="h-full rounded-full bg-brand-500 transition-all duration-300"
                :style="{ width: `${completeness.percent}%` }"
              />
            </div>
          </div>
          <button
            type="button"
            class="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-brand-400"
            @click="emit('edit')"
          >
            <Pencil class="size-3" aria-hidden="true" /> Lengkapi
          </button>
        </div>
      </div>
    </BaseCard>

    <div class="grid gap-5 md:grid-cols-2">
      <BaseCard>
        <div class="mb-3 flex items-center justify-between">
          <div>
            <h3 class="text-base font-semibold text-gray-900 dark:text-white">Kontak</h3>
            <p class="text-xs text-gray-500 dark:text-gray-400">
              Informasi untuk dihubungi rekan kerja.
            </p>
          </div>
        </div>
        <dl class="divide-y divide-gray-100 text-sm dark:divide-gray-800/80">
          <div
            v-for="row in contactRows"
            :key="row.field"
            class="flex items-start gap-3 py-3 first:pt-1 last:pb-0"
          >
            <component
              :is="row.icon"
              class="mt-0.5 size-4 shrink-0 text-gray-400 dark:text-gray-500"
              aria-hidden="true"
            />
            <div class="min-w-0 flex-1">
              <dt class="text-xs font-medium text-gray-500 dark:text-gray-400">{{ row.label }}</dt>
              <dd class="mt-1 break-words text-gray-900 dark:text-gray-100">
                <template v-if="row.value">{{ row.value }}</template>
                <button
                  v-else
                  type="button"
                  class="inline-flex items-center gap-1 rounded-md border border-dashed border-gray-300 px-2.5 py-1 text-xs font-medium text-gray-600 transition-colors hover:border-brand-400 hover:bg-brand-50/50 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-500 dark:border-gray-700 dark:text-gray-400 dark:hover:border-brand-500 dark:hover:text-brand-300"
                  @click="onRowClick(row)"
                >
                  <Plus class="size-3.5" aria-hidden="true" /> Tambahkan {{ row.prompt }}
                </button>
              </dd>
            </div>
          </div>
        </dl>
      </BaseCard>

      <BaseCard>
        <div class="mb-3 flex items-center justify-between">
          <div>
            <h3 class="text-base font-semibold text-gray-900 dark:text-white">
              Pekerjaan &amp; preferensi
            </h3>
            <p class="text-xs text-gray-500 dark:text-gray-400">
              Peran organisasi serta zona waktu tampilan.
            </p>
          </div>
        </div>
        <dl class="divide-y divide-gray-100 text-sm dark:divide-gray-800/80">
          <div
            v-for="row in workRows"
            :key="row.field"
            class="flex items-start gap-3 py-3 first:pt-1 last:pb-0"
          >
            <component
              :is="row.icon"
              class="mt-0.5 size-4 shrink-0 text-gray-400 dark:text-gray-500"
              aria-hidden="true"
            />
            <div class="min-w-0 flex-1">
              <dt class="text-xs font-medium text-gray-500 dark:text-gray-400">{{ row.label }}</dt>
              <dd class="mt-1 break-words text-gray-900 dark:text-gray-100">
                <template v-if="row.value">{{ row.value }}</template>
                <button
                  v-else
                  type="button"
                  class="inline-flex items-center gap-1 rounded-md border border-dashed border-gray-300 px-2.5 py-1 text-xs font-medium text-gray-600 transition-colors hover:border-brand-400 hover:bg-brand-50/50 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-500 dark:border-gray-700 dark:text-gray-400 dark:hover:border-brand-500 dark:hover:text-brand-300"
                  @click="onRowClick(row)"
                >
                  <Plus class="size-3.5" aria-hidden="true" /> Tambahkan {{ row.prompt }}
                </button>
              </dd>
            </div>
          </div>
        </dl>
      </BaseCard>
    </div>
  </div>
</template>
