<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import {
  ChevronDown,
  LifeBuoy,
  LogOut,
  Mail,
  Menu,
  Moon,
  Search,
  KeyRound,
  Sun,
  UserCircle2,
} from 'lucide-vue-next'

import { isTalentHost } from '@/config/env'
import CommandPalette from '@/features/platform-console/components/CommandPalette.vue'
import { platformRoleLabel } from '@/features/platform-console/access'
import { useCommandPalette } from '@/features/platform-console/composables/useCommandPalette'
import TalentBatchSwitcher from '@/features/talent/components/TalentBatchSwitcher.vue'
import TenantCommandPalette from '@/features/tenant-console/components/TenantCommandPalette.vue'
import { useAppStore } from '@/stores/app.store'
import { useAuthStore } from '@/stores/auth.store'
import { useTenantStore } from '@/stores/tenant.store'

const app = useAppStore()
const auth = useAuthStore()
const tenant = useTenantStore()
const router = useRouter()
const route = useRoute()

const isPlatformMode = computed(() => route.path.startsWith('/platform'))
const isTalentMode = computed(
  () =>
    !isPlatformMode.value &&
    (isTalentHost() || route.path.startsWith('/app/talent') || route.meta?.talentArea === true),
)
const profileRouteName = computed(() =>
  isPlatformMode.value ? 'platform-profile' : isTalentMode.value ? 'talent-profile' : 'profile',
)
const accountRouteName = computed(() => (isPlatformMode.value ? 'platform-account' : 'account'))
const userInitial = computed(() => auth.user?.name?.charAt(0).toUpperCase() ?? '')

const roleLabel = computed(() =>
  isPlatformMode.value ? platformRoleLabel(auth.user?.roles) : null,
)
const palette = useCommandPalette()
const palettePlaceholder = computed(() =>
  isPlatformMode.value ? 'Cari tenant, pengguna, atau menu' : 'Cari menu, kontak, deal, invoice...',
)
const canSeeEmailAccounts = computed(() => auth.can('email.read'))

const accountMenuOpen = ref(false)
const accountMenuRef = ref<HTMLElement | null>(null)

async function logout() {
  accountMenuOpen.value = false
  await auth.logout()
  await router.replace(isTalentHost() ? { name: 'home' } : { name: 'login' })
}

function closeAccountMenu(event: MouseEvent) {
  const target = event.target
  if (!(target instanceof Node)) return
  if (accountMenuRef.value?.contains(target)) return
  accountMenuOpen.value = false
}

const menuButtonRef = ref<HTMLButtonElement | null>(null)

// Escape menutup drawer mobile dan mengembalikan fokus ke hamburger.
function closeDrawerOnEscape(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !app.sidebarOpen) return
  app.sidebarOpen = false
  menuButtonRef.value?.focus()
}

onMounted(() => {
  document.addEventListener('click', closeAccountMenu)
  document.addEventListener('keydown', closeDrawerOnEscape)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', closeAccountMenu)
  document.removeEventListener('keydown', closeDrawerOnEscape)
})
</script>

<template>
  <header
    class="sticky top-0 z-30 flex h-18 items-center gap-4 border-b bg-white/90 px-4 backdrop-blur dark:bg-gray-950/90 sm:px-6"
  >
    <button
      ref="menuButtonRef"
      type="button"
      class="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-gray-900 lg:hidden"
      aria-label="Buka menu"
      :aria-expanded="app.sidebarOpen ? 'true' : 'false'"
      @click="app.sidebarOpen = true"
    >
      <Menu class="size-5" aria-hidden="true" />
    </button>

    <div v-if="isTalentMode" class="hidden min-w-0 items-center gap-2.5 md:flex">
      <span
        class="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1 text-xs font-bold text-[#0369A1] dark:bg-sky-950/60 dark:text-sky-300"
      >
        <span class="size-1.5 rounded-full bg-[#14B8A6]" aria-hidden="true" />
        Portal Talent
      </span>
      <span class="truncate text-sm font-semibold text-gray-700 dark:text-gray-200">
        {{ route.meta.title || 'Bootcamp Zero to Project' }}
      </span>
    </div>

    <button
      v-if="!isTalentMode"
      type="button"
      class="hidden max-w-md flex-1 items-center gap-2 rounded-lg border bg-gray-50 px-3 py-2 text-left text-sm text-gray-500 outline-none hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-brand-500 dark:bg-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 md:flex"
      :aria-label="palettePlaceholder"
      @click="palette.show()"
    >
      <Search class="size-4 shrink-0 text-gray-400" aria-hidden="true" />
      <span class="flex-1 truncate">{{ palettePlaceholder }}</span>
      <kbd class="rounded border px-1.5 text-xs text-gray-400">Ctrl K</kbd>
    </button>
    <button
      v-if="!isTalentMode"
      type="button"
      data-testid="palette-trigger-mobile"
      class="grid size-11 shrink-0 place-items-center rounded-lg border bg-gray-50 text-gray-500 outline-none hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-brand-500 dark:bg-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 md:hidden"
      :aria-label="palettePlaceholder"
      @click="palette.show()"
    >
      <Search class="size-5" aria-hidden="true" />
    </button>

    <div class="ml-auto flex items-center gap-2 sm:gap-3">
      <TalentBatchSwitcher v-if="isTalentMode" />
      <span
        v-if="roleLabel"
        class="hidden rounded-full bg-gray-100 px-3 py-1.5 text-xs font-semibold text-gray-700 dark:bg-gray-800 dark:text-gray-200 sm:inline"
      >
        {{ roleLabel }}
      </span>
      <button
        class="grid size-10 place-items-center rounded-full border hover:bg-gray-50 dark:hover:bg-gray-900"
        aria-label="Ganti tema"
        @click="app.darkMode = !app.darkMode"
      >
        <Sun v-if="app.darkMode" class="size-5" />
        <Moon v-else class="size-5" />
      </button>
      <div ref="accountMenuRef" class="relative">
        <button
          class="flex items-center gap-3 rounded-full border px-2 py-1.5 text-left hover:bg-gray-50 dark:hover:bg-gray-900"
          @click.stop="accountMenuOpen = !accountMenuOpen"
        >
          <img
            v-if="auth.user?.avatarUrl"
            :src="auth.user.avatarUrl"
            alt=""
            class="size-9 rounded-full object-cover"
          />
          <span
            v-else
            class="grid size-9 place-items-center rounded-full bg-brand-100 font-semibold text-brand-700"
          >
            {{ userInitial }}
          </span>
          <span class="hidden text-left sm:block">
            <p class="text-sm font-semibold leading-5">{{ auth.user?.name }}</p>
            <p class="text-xs text-gray-500">{{ auth.user?.email }}</p>
          </span>
          <ChevronDown class="hidden size-4 text-gray-400 sm:block" />
        </button>

        <div
          v-if="accountMenuOpen"
          class="absolute right-0 mt-2 w-64 overflow-hidden rounded-2xl border bg-white shadow-xl dark:border-gray-800 dark:bg-gray-950"
        >
          <div class="border-b px-4 py-3">
            <p class="text-sm font-semibold">{{ auth.user?.name }}</p>
            <p class="mt-0.5 truncate text-xs text-gray-500">{{ auth.user?.email }}</p>
          </div>
          <RouterLink
            :to="{ name: profileRouteName }"
            class="flex items-center gap-3 border-b px-4 py-3 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-900"
            @click="accountMenuOpen = false"
          >
            <UserCircle2 class="size-4 text-gray-500" aria-hidden="true" />
            Profil saya
          </RouterLink>
          <RouterLink
            v-if="!isTalentMode"
            :to="{ name: accountRouteName }"
            class="flex items-center gap-3 border-b px-4 py-3 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-900"
            @click="accountMenuOpen = false"
          >
            <KeyRound class="size-4 text-gray-500" aria-hidden="true" />
            Akun &amp; keamanan
          </RouterLink>
          <RouterLink
            v-if="isPlatformMode && canSeeEmailAccounts"
            :to="{ name: 'platform-email-accounts' }"
            class="flex items-center gap-3 border-b px-4 py-3 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-900"
            @click="accountMenuOpen = false"
          >
            <Mail class="size-4 text-gray-500" aria-hidden="true" />
            Akun Email saya
          </RouterLink>
          <RouterLink
            v-if="!isPlatformMode && !isTalentMode && tenant.activeTenantId"
            :to="{ name: 'ticketing' }"
            class="flex items-center gap-3 border-b px-4 py-3 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-900"
            @click="accountMenuOpen = false"
          >
            <LifeBuoy class="size-4 text-gray-500" aria-hidden="true" />
            Bantuan
          </RouterLink>
          <button
            class="flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
            @click="logout"
          >
            <LogOut class="size-4" aria-hidden="true" />
            Keluar
          </button>
        </div>
      </div>
    </div>
    <CommandPalette v-if="isPlatformMode" />
    <TenantCommandPalette v-else-if="!isTalentMode" />
  </header>
</template>
