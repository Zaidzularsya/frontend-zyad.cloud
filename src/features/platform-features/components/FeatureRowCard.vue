<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check, ChevronDown, Copy } from 'lucide-vue-next'

import PermissionGate from '@/components/common/PermissionGate.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import type { PlatformFeature } from '@/features/platform-features/api/platform-features.api'
import FeatureStatusBadge from '@/features/platform-features/components/FeatureStatusBadge.vue'
import {
  describeFeatureBehavior,
  describeTenantPolicy,
  getModuleMeta,
  RESET_LABELS,
} from '@/features/platform-features/config/module-catalog'

const props = withDefaults(
  defineProps<{
    feature: PlatformFeature
    toggling?: boolean
    showModule?: boolean
  }>(),
  { toggling: false, showModule: false },
)

const emit = defineEmits<{
  edit: [feature: PlatformFeature]
  toggle: [feature: PlatformFeature]
  openModule: [moduleKey: string]
}>()

const expanded = ref(false)
const copied = ref(false)
const moduleMeta = computed(() => getModuleMeta(props.feature.module))

async function copyKey() {
  try {
    await navigator.clipboard.writeText(props.feature.feature_key)
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 1800)
  } catch {
    // Clipboard tidak tersedia di konteks tanpa izin.
  }
}

const toggleTextButton =
  'inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold underline underline-offset-4 focus-visible:outline-2 disabled:opacity-50 lg:min-w-24 lg:justify-center'
</script>

<template>
  <li
    class="relative overflow-hidden rounded-2xl border transition-all"
    :class="
      feature.is_active
        ? 'border-gray-200/90 bg-white shadow-xs hover:border-brand-300 hover:shadow-sm dark:border-gray-800 dark:bg-gray-900 dark:hover:border-brand-700'
        : 'border-dashed border-gray-300 bg-white/75 dark:border-gray-700 dark:bg-gray-900/60'
    "
  >
    <div
      v-if="feature.is_active && feature.tenant_offerable"
      class="absolute inset-y-0 left-0 w-1"
      style="background: linear-gradient(180deg, #0ea5e9 0%, #2dd4bf 100%)"
      aria-hidden="true"
    />

    <div class="p-4 sm:p-5">
      <div
        class="grid items-start gap-x-6 gap-y-3 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1.1fr)_auto] lg:items-center"
      >
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <p class="text-base font-bold tracking-tight text-gray-950 dark:text-gray-50">
              {{ feature.name }}
            </p>
            <FeatureStatusBadge :active="feature.is_active" />
          </div>

          <div class="mt-1.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-md bg-gray-100 px-2 py-0.5 font-mono text-xs text-gray-700 hover:bg-gray-200 focus-visible:outline-2 focus-visible:outline-brand-500 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
              :title="copied ? 'Key disalin' : 'Salin feature key'"
              @click="copyKey"
            >
              <span>{{ feature.feature_key }}</span>
              <Check
                v-if="copied"
                class="size-3 text-teal-600 dark:text-teal-400"
                aria-hidden="true"
              />
              <Copy v-else class="size-3 opacity-60" aria-hidden="true" />
            </button>

            <button
              v-if="showModule"
              type="button"
              class="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-semibold text-gray-700 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-500 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-brand-950/70 dark:hover:text-brand-300"
              @click="emit('openModule', feature.module)"
            >
              {{ moduleMeta.title }}
            </button>
          </div>

          <p
            v-if="feature.description"
            class="mt-2 max-w-prose text-sm text-gray-600 dark:text-gray-400"
          >
            {{ feature.description }}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          <span
            class="rounded-lg bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700 dark:bg-gray-800 dark:text-gray-200"
          >
            {{ feature.value_type }}<template v-if="feature.unit"> · {{ feature.unit }}</template>
          </span>
          <span
            class="rounded-lg bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700 dark:bg-gray-800 dark:text-gray-200"
          >
            {{ RESET_LABELS[feature.reset_strategy] ?? feature.reset_strategy }}
          </span>
          <span
            v-if="feature.tenant_offerable"
            data-test="tenant-badge"
            class="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700 dark:bg-brand-950/70 dark:text-brand-300"
          >
            Tenant: Boleh ditawarkan<template v-if="feature.tenant_max != null"
              >, maks {{ feature.tenant_max.toLocaleString('id-ID') }}</template
            >
          </span>
        </div>

        <div class="flex flex-wrap items-center gap-1.5 lg:justify-end">
          <button
            type="button"
            :aria-expanded="expanded"
            :data-test="`detail-feature-${feature.id}`"
            class="inline-flex min-h-11 items-center gap-1 rounded-lg px-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-gray-200 dark:hover:bg-gray-800"
            @click="expanded = !expanded"
          >
            <span>Detail</span>
            <ChevronDown
              class="size-4 transition-transform"
              :class="{ 'rotate-180': expanded }"
              aria-hidden="true"
            />
          </button>
          <PermissionGate permission="platform.product.feature.manage">
            <BaseButton
              variant="outline"
              class="min-h-11"
              :data-test="`edit-feature-${feature.id}`"
              :aria-label="`Ubah ${feature.name}`"
              @click="emit('edit', feature)"
            >
              Ubah
            </BaseButton>
            <button
              type="button"
              :data-test="`toggle-feature-${feature.id}`"
              :disabled="toggling"
              :class="[
                toggleTextButton,
                feature.is_active
                  ? 'text-red-700 hover:bg-red-50 hover:text-red-800 focus-visible:outline-red-600 dark:text-red-300 dark:hover:bg-red-950/60'
                  : 'text-teal-700 hover:bg-teal-50 hover:text-teal-800 focus-visible:outline-teal-600 dark:text-teal-300 dark:hover:bg-teal-950/60',
              ]"
              @click="emit('toggle', feature)"
            >
              {{ feature.is_active ? 'Nonaktifkan' : 'Aktifkan' }}
            </button>
          </PermissionGate>
        </div>
      </div>

      <div
        v-if="expanded"
        :data-test="`detail-panel-${feature.id}`"
        class="mt-4 grid gap-3 border-t border-gray-200/80 pt-4 text-sm sm:grid-cols-2 dark:border-gray-800"
      >
        <div class="rounded-xl bg-gray-50 p-3.5 dark:bg-gray-950/70">
          <p class="text-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400">
            Deskripsi fitur
          </p>
          <p class="mt-1 text-gray-800 dark:text-gray-200">
            {{
              feature.description ||
              'Belum ada deskripsi khusus. Tambahkan lewat tombol Ubah agar mudah dipahami tim.'
            }}
          </p>
          <p class="mt-2.5 text-xs text-gray-600 dark:text-gray-400">
            {{ describeFeatureBehavior(feature) }}
          </p>
        </div>

        <div class="space-y-3 rounded-xl bg-gray-50 p-3.5 dark:bg-gray-950/70">
          <div>
            <p
              class="text-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400"
            >
              Tentang modul {{ moduleMeta.title }}
            </p>
            <p class="mt-1 text-gray-800 dark:text-gray-200">
              {{ moduleMeta.description }}
            </p>
          </div>
          <div class="border-t border-gray-200/80 pt-2.5 dark:border-gray-800">
            <p
              class="text-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400"
            >
              Aturan penawaran tenant
            </p>
            <p class="mt-1 text-xs text-gray-700 dark:text-gray-300">
              {{ describeTenantPolicy(feature) }}
            </p>
          </div>
        </div>
      </div>
    </div>
  </li>
</template>
