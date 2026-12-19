<script setup lang="ts">
import { computed, ref, type Component } from 'vue'
import { Bell, Layers3, MessageSquareText, ShieldCheck } from 'lucide-vue-next'

import PageHeader from '@/components/common/PageHeader.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import PermissionGate from '@/components/common/PermissionGate.vue'
import { useAuthStore } from '@/stores/auth.store'
import type { Permission } from '@/types/auth'

import NotificationLogPanel from '@/features/notifications/components/NotificationLogPanel.vue'
import NotificationPreferencePanel from '@/features/notifications/components/NotificationPreferencePanel.vue'
import NotificationTemplatePanel from '@/features/notifications/components/NotificationTemplatePanel.vue'

type NotificationTab = 'overview' | 'templates' | 'logs' | 'preferences'
type NotificationTabItem = {
  key: NotificationTab
  label: string
  icon: Component
  permission?: Permission
}

const activeTab = ref<NotificationTab>('overview')
const auth = useAuthStore()

const tabs = computed<NotificationTabItem[]>(() => [
  { key: 'overview' as const, label: 'Ringkasan', icon: ShieldCheck },
  {
    key: 'templates' as const,
    label: 'Template',
    icon: MessageSquareText,
    permission: 'notification_template.read',
  },
  { key: 'logs' as const, label: 'Riwayat', icon: Layers3, permission: 'notification_log.read' },
  {
    key: 'preferences' as const,
    label: 'Preferensi',
    icon: Bell,
    permission: 'notification_preference.read',
  },
])

const visibleTabs = computed(() =>
  tabs.value.filter((tab) => !tab.permission || auth.can(tab.permission)),
)
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="Notifikasi"
      description="Kelola template pesan, riwayat pengiriman, dan preferensi notifikasi."
    >
      <div class="flex flex-wrap gap-2">
        <PermissionGate permission="notification_template.read">
          <BaseButton variant="secondary" @click="activeTab = 'templates'">
            <MessageSquareText class="size-4" /> Template
          </BaseButton>
        </PermissionGate>
        <BaseButton variant="secondary" @click="activeTab = 'logs'">
          <Layers3 class="size-4" /> Riwayat
        </BaseButton>
        <BaseButton variant="secondary" @click="activeTab = 'preferences'">
          <Bell class="size-4" /> Preferensi
        </BaseButton>
      </div>
    </PageHeader>

    <div class="flex gap-2 overflow-x-auto border-b">
      <button
        v-for="tab in visibleTabs"
        :key="tab.key"
        class="flex items-center gap-2 border-b-2 px-4 py-2 text-sm font-medium transition-all"
        :class="
          activeTab === tab.key
            ? 'border-brand-500 text-brand-600 dark:text-brand-400 font-semibold'
            : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
        "
        @click="activeTab = tab.key"
      >
        <component :is="tab.icon" class="size-4" />
        {{ tab.label }}
      </button>
    </div>

    <div v-show="activeTab === 'overview'" class="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
      <BaseCard class="space-y-4">
        <div class="flex items-center gap-2">
          <ShieldCheck class="size-5 text-brand-600" />
          <h2 class="text-lg font-semibold">Ringkasan</h2>
        </div>
        <p class="text-sm text-gray-500">
          Atur isi pesan, pantau pengiriman, dan sesuaikan preferensi notifikasi Anda dari satu
          halaman.
        </p>
        <div class="grid gap-3 sm:grid-cols-2">
          <div class="rounded-2xl border bg-gray-50 p-4 dark:bg-gray-900">
            <p class="text-sm text-gray-500">Template</p>
            <p class="mt-1 font-semibold">Buat, ubah, dan pratinjau isi pesan</p>
          </div>
          <div class="rounded-2xl border bg-gray-50 p-4 dark:bg-gray-900">
            <p class="text-sm text-gray-500">Riwayat</p>
            <p class="mt-1 font-semibold">Periksa, kirim ulang, atau batalkan pengiriman</p>
          </div>
          <div class="rounded-2xl border bg-gray-50 p-4 dark:bg-gray-900 sm:col-span-2">
            <p class="text-sm text-gray-500">Preferensi</p>
            <p class="mt-1 font-semibold">Atur sendiri atau ubah untuk pengguna lain</p>
          </div>
        </div>
      </BaseCard>

      <BaseCard class="space-y-4">
        <div class="flex items-center gap-2">
          <Bell class="size-5 text-brand-600" />
          <h2 class="text-lg font-semibold">Aksi cepat</h2>
        </div>
        <PermissionGate permission="notification_template.read">
          <BaseButton class="w-full justify-center" @click="activeTab = 'templates'">
            <MessageSquareText class="size-4" /> Kelola template
          </BaseButton>
        </PermissionGate>
        <PermissionGate permission="notification_log.read">
          <BaseButton variant="secondary" class="w-full justify-center" @click="activeTab = 'logs'">
            <Layers3 class="size-4" /> Lihat riwayat
          </BaseButton>
        </PermissionGate>
        <PermissionGate permission="notification_preference.read">
          <BaseButton
            variant="secondary"
            class="w-full justify-center"
            @click="activeTab = 'preferences'"
          >
            <Bell class="size-4" /> Buka preferensi
          </BaseButton>
        </PermissionGate>
      </BaseCard>
    </div>

    <NotificationTemplatePanel
      v-if="auth.can('notification_template.read')"
      v-show="activeTab === 'templates'"
    />
    <NotificationLogPanel v-if="auth.can('notification_log.read')" v-show="activeTab === 'logs'" />
    <NotificationPreferencePanel
      v-if="auth.can('notification_preference.read')"
      v-show="activeTab === 'preferences'"
    />
  </div>
</template>
