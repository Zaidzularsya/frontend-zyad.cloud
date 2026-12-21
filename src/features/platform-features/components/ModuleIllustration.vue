<script setup lang="ts">
import type { ModuleIllustrationKind } from '@/features/platform-features/config/module-catalog'

withDefaults(
  defineProps<{
    kind: ModuleIllustrationKind
    accent?: 'sky' | 'teal'
    size?: 'md' | 'lg'
  }>(),
  { accent: 'sky', size: 'md' },
)
</script>

<template>
  <div
    class="relative flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border"
    :class="[
      size === 'lg' ? 'size-14' : 'size-12',
      accent === 'teal'
        ? 'border-teal-200/80 bg-gradient-to-br from-teal-50 via-white to-brand-50 text-teal-700 dark:border-teal-800/70 dark:from-teal-950/70 dark:via-gray-900 dark:to-brand-950/60 dark:text-teal-300'
        : 'border-brand-200/80 bg-gradient-to-br from-brand-50 via-white to-teal-50 text-brand-700 dark:border-brand-800/70 dark:from-brand-950/70 dark:via-gray-900 dark:to-teal-950/60 dark:text-brand-300',
    ]"
    aria-hidden="true"
  >
    <!-- CRM: pipeline stages & contact nodes -->
    <svg
      v-if="kind === 'crm'"
      viewBox="0 0 40 40"
      fill="none"
      :class="size === 'lg' ? 'size-9' : 'size-7'"
    >
      <rect x="4" y="8" width="9" height="24" rx="3" fill="currentColor" fill-opacity="0.14" />
      <rect x="15.5" y="13" width="9" height="19" rx="3" fill="currentColor" fill-opacity="0.26" />
      <rect x="27" y="18" width="9" height="14" rx="3" fill="#14B8A6" fill-opacity="0.35" />
      <circle cx="8.5" cy="13" r="2.2" fill="currentColor" />
      <circle cx="20" cy="18" r="2.2" fill="currentColor" />
      <circle cx="31.5" cy="23" r="2.5" fill="#14B8A6" />
      <path
        d="M10.5 14L18 17.2M22 19L29 22"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linecap="round"
      />
    </svg>

    <!-- Landing Page: browser frame + hero block + floating node -->
    <svg
      v-else-if="kind === 'landing'"
      viewBox="0 0 40 40"
      fill="none"
      :class="size === 'lg' ? 'size-9' : 'size-7'"
    >
      <rect
        x="4"
        y="7"
        width="32"
        height="26"
        rx="5"
        fill="currentColor"
        fill-opacity="0.1"
        stroke="currentColor"
        stroke-width="1.7"
      />
      <path d="M5 13.5H35" stroke="currentColor" stroke-width="1.5" stroke-opacity="0.45" />
      <circle cx="8.5" cy="10.2" r="1.1" fill="currentColor" />
      <circle cx="12" cy="10.2" r="1.1" fill="#14B8A6" />
      <rect x="8.5" y="17.5" width="14" height="5" rx="2" fill="currentColor" fill-opacity="0.32" />
      <rect x="8.5" y="25" width="9" height="3.5" rx="1.7" fill="#14B8A6" fill-opacity="0.7" />
      <rect x="25" y="17.5" width="7" height="11" rx="2" fill="currentColor" fill-opacity="0.2" />
    </svg>

    <!-- Receivable: invoice document + verified payment badge -->
    <svg
      v-else-if="kind === 'receivable'"
      viewBox="0 0 40 40"
      fill="none"
      :class="size === 'lg' ? 'size-9' : 'size-7'"
    >
      <path
        d="M9 7.5A2.5 2.5 0 0 1 11.5 5h14a2.5 2.5 0 0 1 2.5 2.5v25l-4-2.5-3.5 2.5-3.5-2.5-4 2.5-4-2.5v-22.5Z"
        fill="currentColor"
        fill-opacity="0.12"
        stroke="currentColor"
        stroke-width="1.7"
        stroke-linejoin="round"
      />
      <path
        d="M14 13h9M14 18h6M14 23h4"
        stroke="currentColor"
        stroke-width="1.7"
        stroke-linecap="round"
      />
      <circle
        cx="29"
        cy="27"
        r="6.5"
        fill="#14B8A6"
        fill-opacity="0.22"
        stroke="#14B8A6"
        stroke-width="1.6"
      />
      <path
        d="M26.5 27.1l1.7 1.7 3.3-3.5"
        stroke="#0F766E"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>

    <!-- MikroTik: router chassis + antenna signal waves -->
    <svg
      v-else-if="kind === 'mikrotik'"
      viewBox="0 0 40 40"
      fill="none"
      :class="size === 'lg' ? 'size-9' : 'size-7'"
    >
      <rect
        x="5"
        y="22"
        width="30"
        height="11"
        rx="3.5"
        fill="currentColor"
        fill-opacity="0.14"
        stroke="currentColor"
        stroke-width="1.7"
      />
      <circle cx="11" cy="27.5" r="1.8" fill="#14B8A6" />
      <circle cx="16.5" cy="27.5" r="1.8" fill="currentColor" fill-opacity="0.6" />
      <rect x="23" y="26" width="8" height="3" rx="1.5" fill="currentColor" fill-opacity="0.35" />
      <path d="M20 22v-6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
      <path
        d="M14.5 14.5a7.8 7.8 0 0 1 11 0M11 11a12.8 12.8 0 0 1 18 0"
        stroke="#14B8A6"
        stroke-width="1.8"
        stroke-linecap="round"
      />
    </svg>

    <!-- WhatsApp: layered chat bubble + message lines -->
    <svg
      v-else-if="kind === 'whatsapp'"
      viewBox="0 0 40 40"
      fill="none"
      :class="size === 'lg' ? 'size-9' : 'size-7'"
    >
      <path
        d="M20 6C12.3 6 6 11.7 6 18.8c0 2.8 1 5.4 2.7 7.5L7 33l7-1.9c1.8.8 3.9 1.3 6 1.3 7.7 0 14-5.7 14-12.8S27.7 6 20 6Z"
        fill="currentColor"
        fill-opacity="0.14"
        stroke="currentColor"
        stroke-width="1.7"
        stroke-linejoin="round"
      />
      <path
        d="M14 17h12M14 21.5h8"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
      />
      <circle cx="29" cy="11" r="3" fill="#14B8A6" />
    </svg>

    <!-- Domain: globe meridians + orbit node -->
    <svg
      v-else-if="kind === 'domain'"
      viewBox="0 0 40 40"
      fill="none"
      :class="size === 'lg' ? 'size-9' : 'size-7'"
    >
      <circle
        cx="20"
        cy="20"
        r="13"
        fill="currentColor"
        fill-opacity="0.12"
        stroke="currentColor"
        stroke-width="1.7"
      />
      <ellipse cx="20" cy="20" rx="6" ry="13" stroke="currentColor" stroke-width="1.5" />
      <path
        d="M7.5 16h25M7.5 24h25"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-opacity="0.65"
      />
      <circle cx="31" cy="11" r="3.2" fill="#14B8A6" />
    </svg>

    <!-- Storage: layered cloud/disk stacks -->
    <svg
      v-else-if="kind === 'storage'"
      viewBox="0 0 40 40"
      fill="none"
      :class="size === 'lg' ? 'size-9' : 'size-7'"
    >
      <ellipse
        cx="20"
        cy="11"
        rx="12"
        ry="4.5"
        fill="currentColor"
        fill-opacity="0.2"
        stroke="currentColor"
        stroke-width="1.7"
      />
      <path
        d="M8 11v8.5c0 2.5 5.4 4.5 12 4.5s12-2 12-4.5V11"
        stroke="currentColor"
        stroke-width="1.7"
      />
      <path
        d="M8 19.5V28c0 2.5 5.4 4.5 12 4.5s12-2 12-4.5v-8.5"
        fill="#14B8A6"
        fill-opacity="0.14"
        stroke="currentColor"
        stroke-width="1.7"
      />
      <circle cx="27" cy="27.5" r="2" fill="#14B8A6" />
    </svg>

    <!-- Media: gallery frame + hills & sun node -->
    <svg
      v-else-if="kind === 'media'"
      viewBox="0 0 40 40"
      fill="none"
      :class="size === 'lg' ? 'size-9' : 'size-7'"
    >
      <rect
        x="5"
        y="8"
        width="30"
        height="24"
        rx="4.5"
        fill="currentColor"
        fill-opacity="0.12"
        stroke="currentColor"
        stroke-width="1.7"
      />
      <circle cx="13.5" cy="15.5" r="2.5" fill="#14B8A6" />
      <path
        d="M7 28l8-8 5.5 5 4.5-4 8 7"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>

    <!-- Users: team silhouettes + invite dot -->
    <svg
      v-else-if="kind === 'users'"
      viewBox="0 0 40 40"
      fill="none"
      :class="size === 'lg' ? 'size-9' : 'size-7'"
    >
      <circle
        cx="16.5"
        cy="14.5"
        r="5"
        fill="currentColor"
        fill-opacity="0.2"
        stroke="currentColor"
        stroke-width="1.7"
      />
      <path
        d="M7.5 31c1-5 4.5-7.5 9-7.5s8 2.5 9 7.5"
        fill="currentColor"
        fill-opacity="0.12"
        stroke="currentColor"
        stroke-width="1.7"
        stroke-linecap="round"
      />
      <circle
        cx="28"
        cy="16"
        r="3.5"
        fill="#14B8A6"
        fill-opacity="0.3"
        stroke="#14B8A6"
        stroke-width="1.6"
      />
      <path
        d="M26 24.5c3.5.5 6 2.5 6.8 6"
        stroke="#14B8A6"
        stroke-width="1.7"
        stroke-linecap="round"
      />
    </svg>

    <!-- Roles: shield + key node -->
    <svg
      v-else-if="kind === 'roles'"
      viewBox="0 0 40 40"
      fill="none"
      :class="size === 'lg' ? 'size-9' : 'size-7'"
    >
      <path
        d="M20 5.5 31 10v9.5c0 7.2-4.7 12.6-11 15-6.3-2.4-11-7.8-11-15V10l11-4.5Z"
        fill="currentColor"
        fill-opacity="0.14"
        stroke="currentColor"
        stroke-width="1.7"
        stroke-linejoin="round"
      />
      <path
        d="M15.5 20l3 3 6-6.5"
        stroke="#14B8A6"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>

    <!-- Social / Service Areas: map pin + coverage ring -->
    <svg
      v-else-if="kind === 'social'"
      viewBox="0 0 40 40"
      fill="none"
      :class="size === 'lg' ? 'size-9' : 'size-7'"
    >
      <ellipse cx="20" cy="31" rx="10" ry="3.5" fill="#14B8A6" fill-opacity="0.22" />
      <path
        d="M20 30s9-7.2 9-14.5a9 9 0 1 0-18 0C11 22.8 20 30 20 30Z"
        fill="currentColor"
        fill-opacity="0.14"
        stroke="currentColor"
        stroke-width="1.7"
        stroke-linejoin="round"
      />
      <circle cx="20" cy="15.5" r="3.2" fill="#14B8A6" />
    </svg>

    <!-- POS: storefront / register terminal -->
    <svg
      v-else-if="kind === 'pos'"
      viewBox="0 0 40 40"
      fill="none"
      :class="size === 'lg' ? 'size-9' : 'size-7'"
    >
      <rect
        x="6"
        y="9"
        width="28"
        height="18"
        rx="4"
        fill="currentColor"
        fill-opacity="0.12"
        stroke="currentColor"
        stroke-width="1.7"
      />
      <path d="M6 15.5h28" stroke="currentColor" stroke-width="1.7" />
      <rect x="11" y="20" width="8" height="3" rx="1.5" fill="#14B8A6" />
      <path d="M12 31h16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
    </svg>

    <!-- Membership: ID badge card -->
    <svg
      v-else-if="kind === 'membership'"
      viewBox="0 0 40 40"
      fill="none"
      :class="size === 'lg' ? 'size-9' : 'size-7'"
    >
      <rect
        x="5"
        y="9"
        width="30"
        height="22"
        rx="4.5"
        fill="currentColor"
        fill-opacity="0.12"
        stroke="currentColor"
        stroke-width="1.7"
      />
      <circle
        cx="14"
        cy="19.5"
        r="3.5"
        fill="#14B8A6"
        fill-opacity="0.35"
        stroke="#14B8A6"
        stroke-width="1.5"
      />
      <path
        d="M21 16.5h9M21 21h7M21 25h5"
        stroke="currentColor"
        stroke-width="1.7"
        stroke-linecap="round"
      />
    </svg>

    <!-- Automation: connected workflow nodes -->
    <svg
      v-else-if="kind === 'automation'"
      viewBox="0 0 40 40"
      fill="none"
      :class="size === 'lg' ? 'size-9' : 'size-7'"
    >
      <rect
        x="6"
        y="7"
        width="11"
        height="9"
        rx="2.5"
        fill="currentColor"
        fill-opacity="0.2"
        stroke="currentColor"
        stroke-width="1.6"
      />
      <rect
        x="23"
        y="24"
        width="11"
        height="9"
        rx="2.5"
        fill="#14B8A6"
        fill-opacity="0.25"
        stroke="#14B8A6"
        stroke-width="1.6"
      />
      <circle
        cx="28.5"
        cy="11.5"
        r="4"
        fill="currentColor"
        fill-opacity="0.15"
        stroke="currentColor"
        stroke-width="1.6"
      />
      <path
        d="M17 11.5h7.5M11.5 16v9a3.5 3.5 0 0 0 3.5 3.5H23"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linecap="round"
      />
    </svg>

    <!-- Default: modular blocks -->
    <svg v-else viewBox="0 0 40 40" fill="none" :class="size === 'lg' ? 'size-9' : 'size-7'">
      <rect
        x="6"
        y="6"
        width="12"
        height="12"
        rx="3"
        fill="currentColor"
        fill-opacity="0.18"
        stroke="currentColor"
        stroke-width="1.6"
      />
      <rect
        x="22"
        y="6"
        width="12"
        height="12"
        rx="3"
        fill="#14B8A6"
        fill-opacity="0.25"
        stroke="#14B8A6"
        stroke-width="1.6"
      />
      <rect
        x="6"
        y="22"
        width="12"
        height="12"
        rx="3"
        fill="currentColor"
        fill-opacity="0.12"
        stroke="currentColor"
        stroke-width="1.6"
      />
      <rect
        x="22"
        y="22"
        width="12"
        height="12"
        rx="3"
        fill="currentColor"
        fill-opacity="0.2"
        stroke="currentColor"
        stroke-width="1.6"
      />
    </svg>
  </div>
</template>
