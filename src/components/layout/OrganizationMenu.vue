<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { Check, ChevronDown, Copy } from 'lucide-vue-next'

import { customerOrganizationMenuItems } from '@/config/menu'
import { useSubscriptionQuery } from '@/features/customer/api/self-serve.queries'
import { hasPermission } from '@/lib/permission'
import { useAuthStore } from '@/stores/auth.store'
import { useTenantStore } from '@/stores/tenant.store'

const emit = defineEmits<{ navigate: [] }>()

const auth = useAuthStore()
const tenant = useTenantStore()
const subscription = useSubscriptionQuery()

const open = ref(false)
const root = ref<HTMLElement | null>(null)
const copied = ref(false)

const permissions = computed(() => auth.user?.permissions ?? [])
const canView = computed(() => hasPermission(permissions.value, 'organization.billing.read'))
const name = computed(() => tenant.activeTenant?.name || 'Organisasi')
const initial = computed(() => name.value.charAt(0).toUpperCase())
const planLabel = computed(() =>
  subscription.data.value ? `Paket ${subscription.data.value.product?.name ?? 'Free'}` : '',
)
const items = computed(() =>
  customerOrganizationMenuItems.filter(
    (item) => !item.permission || hasPermission(permissions.value, item.permission),
  ),
)

async function copyOrganizationId() {
  const organizationId = tenant.activeTenantId
  if (!organizationId) return

  try {
    await navigator.clipboard.writeText(organizationId)
  } catch {
    // Clipboard bisa ditolak (izin/konteks tidak aman); UI dibiarkan tanpa umpan balik "Tersalin".
    return
  }
  copied.value = true
  window.setTimeout(() => {
    copied.value = false
  }, 1800)
}

function onNavigate() {
  open.value = false
  emit('navigate')
}

function closeOnEscape(event: KeyboardEvent) {
  if (event.key === 'Escape') open.value = false
}

function closeOnOutsideClick(event: MouseEvent) {
  const target = event.target
  if (!(target instanceof Node)) return
  if (root.value?.contains(target)) return
  open.value = false
}

onMounted(() => {
  document.addEventListener('click', closeOnOutsideClick)
  document.addEventListener('keydown', closeOnEscape)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', closeOnOutsideClick)
  document.removeEventListener('keydown', closeOnEscape)
})
</script>

<template>
  <div v-if="canView" ref="root" class="relative">
    <div
      v-if="open"
      id="organization-menu-panel"
      class="mb-2 space-y-1 rounded-xl border bg-white p-2 shadow-lg dark:border-gray-800 dark:bg-gray-950"
    >
      <div class="flex items-center gap-2 rounded-lg px-3 py-2">
        <span class="min-w-0 flex-1">
          <span class="block text-xs font-semibold uppercase text-gray-400">Organization ID</span>
          <code class="block truncate font-mono text-xs text-gray-700 dark:text-gray-200">
            {{ tenant.activeTenantId }}
          </code>
        </span>
        <button
          type="button"
          class="grid size-8 shrink-0 place-items-center rounded-md border text-gray-500 hover:text-brand-600 focus-visible:outline-2 focus-visible:outline-brand-500"
          :aria-label="copied ? 'Tersalin' : 'Salin Organization ID'"
          @click="copyOrganizationId"
        >
          <Check v-if="copied" class="size-4 text-emerald-600" aria-hidden="true" />
          <Copy v-else class="size-4" aria-hidden="true" />
        </button>
      </div>
      <RouterLink
        v-for="item in items"
        :key="item.label"
        :to="{ name: item.route }"
        class="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-950 dark:text-gray-400 dark:hover:bg-gray-900 dark:hover:text-white"
        active-class="!bg-brand-50 !text-brand-600 dark:!bg-brand-950"
        @click="onNavigate"
      >
        <component :is="item.icon" class="size-4 shrink-0" aria-hidden="true" />
        {{ item.label }}
      </RouterLink>
    </div>
    <button
      type="button"
      aria-controls="organization-menu-panel"
      :aria-expanded="open"
      class="flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-900"
      @click.stop="open = !open"
    >
      <span
        class="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-500 text-sm font-bold text-white"
        aria-hidden="true"
      >
        {{ initial }}
      </span>
      <span class="min-w-0 flex-1">
        <span class="block truncate text-sm font-semibold text-gray-800 dark:text-gray-100">
          {{ name }}
        </span>
        <span v-if="planLabel" class="block truncate text-xs text-gray-500">{{ planLabel }}</span>
      </span>
      <ChevronDown
        class="size-4 shrink-0 text-gray-400 transition-transform"
        :class="open ? 'rotate-180' : ''"
        aria-hidden="true"
      />
    </button>
  </div>
</template>
