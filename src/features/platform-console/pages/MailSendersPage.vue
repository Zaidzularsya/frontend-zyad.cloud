<script setup lang="ts">
import { computed, ref } from 'vue'
import { Mail } from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import MailSenderModal from '../components/MailSenderModal.vue'
import MailTransportModal from '../components/MailTransportModal.vue'
import { useAuthStore } from '@/stores/auth.store'
import {
  MAIL_CATEGORIES,
  type MailCategory,
  type MailSenderSlot,
  type MailTransport,
} from '../api/mail.api'
import { useMailSendersQuery, useMailTransportsQuery } from '../api/mail.queries'
import { MAIL_CATEGORY_LABELS, mailErrorMessage, senderDisplay } from '../mail-format'

const auth = useAuthStore()
const canManage = computed(() => auth.can('platform.mail.sender.manage'))

const transportsQuery = useMailTransportsQuery()
const sendersQuery = useMailSendersQuery()

// State modal; komponen modalnya dipasang di tugas berikutnya.
type TestTarget =
  | { kind: 'transport'; id: string }
  | { kind: 'category'; category: MailCategory; label: string }
const transportModal = ref<{ open: boolean; transport: MailTransport | null }>({
  open: false,
  transport: null,
})
const senderModal = ref<{ open: boolean; slot: MailSenderSlot | null }>({
  open: false,
  slot: null,
})
const testModal = ref<{ open: boolean; target: TestTarget | null }>({ open: false, target: null })

const isLoading = computed(() => transportsQuery.isLoading.value || sendersQuery.isLoading.value)
const isError = computed(() => transportsQuery.isError.value || sendersQuery.isError.value)
const transports = computed(() => transportsQuery.data.value ?? [])

const slots = computed(() => {
  const byCategory = new Map((sendersQuery.data.value ?? []).map((s) => [s.category, s]))
  return MAIL_CATEGORIES.map((category) => {
    const slot = byCategory.get(category)
    return {
      category,
      label: slot?.label ?? MAIL_CATEGORY_LABELS[category],
      slot: slot ?? null,
    }
  })
})

function retry() {
  void transportsQuery.refetch()
  void sendersQuery.refetch()
}

const SECURITY_LABELS = { ssl: 'SSL', starttls: 'STARTTLS', none: 'Tanpa' } as const

function formatDate(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
}

function onTransportSaved(t: MailTransport) {
  transportModal.value = { open: false, transport: null }
  testModal.value = { open: true, target: { kind: 'transport', id: t.id } }
}
function openTransport(transport: MailTransport | null) {
  transportModal.value = { open: true, transport }
}
function openSender(slot: MailSenderSlot) {
  senderModal.value = { open: true, slot }
}
function onNeedTransport() {
  senderModal.value = { open: false, slot: null }
  openTransport(transports.value[0] ?? null)
}
function openTransportTest(t: MailTransport) {
  testModal.value = { open: true, target: { kind: 'transport', id: t.id } }
}
function openCategoryTest(category: MailCategory, label: string) {
  testModal.value = { open: true, target: { kind: 'category', category, label } }
}

function replyTo(slot: MailSenderSlot | null): string {
  const s = slot?.sender
  if (!s || !s.reply_to_email) return '-'
  return senderDisplay(s.reply_to_name, s.reply_to_email)
}
// Sender ada tetapi tidak dipakai: email tetap keluar lewat pengirim bawaan server.
function isFallback(slot: MailSenderSlot | null): boolean {
  return !!slot?.sender && (!slot.sender.is_active || slot.effective_source === 'env')
}

const ROW_GRID = 'sm:grid sm:grid-cols-[1.2fr_1.6fr_1.4fr_5rem_auto] sm:items-center sm:gap-4'
</script>

<template>
  <div class="min-w-0 space-y-6">
    <div>
      <h1 class="text-2xl font-semibold text-slate-900 dark:text-white">Email &amp; Pengirim</h1>
      <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">
        Atur server SMTP dan alamat yang dipakai platform saat mengirim email sistem.
      </p>
    </div>

    <div v-if="isLoading" class="space-y-3" role="status" aria-label="Memuat">
      <div
        v-for="n in 4"
        :key="n"
        class="h-14 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-800"
      />
    </div>

    <div
      v-else-if="isError"
      role="alert"
      class="space-y-3 rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900"
    >
      <p class="text-sm text-red-600 dark:text-red-400">Gagal memuat pengaturan email.</p>
      <BaseButton variant="outline" @click="retry">Coba lagi</BaseButton>
    </div>

    <template v-else>
      <section class="space-y-3" aria-labelledby="smtp-heading">
        <h2 id="smtp-heading" class="text-base font-semibold text-gray-900 dark:text-white">
          Server SMTP
        </h2>

        <div
          v-if="transports.length === 0"
          class="rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900"
        >
          <EmptyState
            :icon="Mail"
            title="Belum ada server SMTP. Email sistem memakai pengirim bawaan server."
          >
            <template v-if="canManage" #actions>
              <BaseButton @click="openTransport(null)">Tambah server SMTP</BaseButton>
            </template>
          </EmptyState>
        </div>

        <ul v-else class="space-y-3">
          <li
            v-for="t in transports"
            :key="t.id"
            data-testid="transport-card"
            class="min-w-0 rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900"
          >
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div class="min-w-0 space-y-1">
                <div class="flex flex-wrap items-center gap-2">
                  <p class="truncate text-sm font-semibold text-gray-900 dark:text-white">
                    {{ t.name }}
                  </p>
                  <StatusBadge v-if="!t.is_active" tone="neutral" label="Nonaktif" />
                </div>
                <p class="break-all text-sm text-gray-600 dark:text-gray-300">
                  {{ t.host }}:{{ t.port }} · {{ SECURITY_LABELS[t.security] }} · user: ••••
                </p>
                <div class="flex flex-wrap items-center gap-2 text-sm">
                  <StatusBadge
                    v-if="t.last_test_status === 'ok'"
                    tone="success"
                    label="Uji terakhir OK"
                  />
                  <StatusBadge
                    v-else-if="t.last_test_status === 'failed'"
                    tone="danger"
                    :label="`Uji terakhir gagal: ${mailErrorMessage(t.last_test_error)}`"
                  />
                  <StatusBadge v-else tone="neutral" label="Belum pernah diuji" />
                  <span
                    v-if="t.last_test_at && formatDate(t.last_test_at)"
                    class="text-xs text-gray-500 dark:text-gray-400"
                  >
                    {{ formatDate(t.last_test_at) }}
                  </span>
                </div>
              </div>
              <div v-if="canManage" class="flex flex-wrap gap-2">
                <BaseButton
                  variant="outline"
                  :aria-label="`Ubah server ${t.name}`"
                  @click="openTransport(t)"
                >
                  Ubah
                </BaseButton>
                <BaseButton
                  variant="outline"
                  :aria-label="`Kirim email uji ke server ${t.name}`"
                  @click="openTransportTest(t)"
                >
                  Kirim email uji
                </BaseButton>
              </div>
            </div>
          </li>
        </ul>
      </section>

      <section class="space-y-3" aria-labelledby="sender-heading">
        <h2 id="sender-heading" class="text-base font-semibold text-gray-900 dark:text-white">
          Pengirim per kategori
        </h2>

        <div
          class="hidden px-4 text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400"
          :class="ROW_GRID"
          aria-hidden="true"
        >
          <span class="sm:block">Kategori</span>
          <span class="sm:block">Dikirim dari</span>
          <span class="sm:block">Balasan ke</span>
          <span class="sm:block">Template</span>
          <span class="sm:block" />
        </div>

        <ul class="space-y-3">
          <li
            v-for="row in slots"
            :key="row.category"
            data-testid="sender-row"
            class="min-w-0 space-y-2 rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900"
            :class="ROW_GRID"
          >
            <p class="text-sm font-semibold text-gray-900 dark:text-white">{{ row.label }}</p>

            <div class="min-w-0 text-sm text-gray-700 dark:text-gray-300">
              <span class="block text-xs text-gray-500 sm:sr-only dark:text-gray-400">
                Dikirim dari
              </span>
              <template v-if="row.slot?.sender">
                <span class="break-all">
                  {{ senderDisplay(row.slot.sender.from_name, row.slot.sender.from_email) }}
                </span>
                <span
                  v-if="isFallback(row.slot)"
                  class="mt-0.5 block text-xs text-amber-700 dark:text-amber-400"
                >
                  Tidak aktif · pakai bawaan server
                </span>
              </template>
              <span v-else class="text-gray-500 dark:text-gray-400">
                Belum diatur · pakai bawaan server
              </span>
            </div>

            <div class="min-w-0 break-all text-sm text-gray-700 dark:text-gray-300">
              <span class="block text-xs text-gray-500 sm:sr-only dark:text-gray-400">
                Balasan ke
              </span>
              {{ replyTo(row.slot) }}
            </div>

            <div class="text-sm tabular-nums text-gray-700 dark:text-gray-300">
              <span class="block text-xs text-gray-500 sm:sr-only dark:text-gray-400">
                Template
              </span>
              {{ row.slot?.template_count ?? 0 }}
            </div>

            <div v-if="canManage && row.slot" class="flex flex-wrap gap-2">
              <template v-if="row.slot.sender">
                <BaseButton
                  variant="outline"
                  :aria-label="`Ubah pengirim ${row.label}`"
                  @click="openSender(row.slot)"
                >
                  Ubah
                </BaseButton>
                <BaseButton
                  variant="outline"
                  :aria-label="`Kirim email uji ${row.label}`"
                  @click="openCategoryTest(row.category, row.label)"
                >
                  Kirim email uji
                </BaseButton>
              </template>
              <BaseButton
                v-else
                variant="outline"
                :aria-label="`Atur pengirim ${row.label}`"
                @click="openSender(row.slot)"
              >
                Atur
              </BaseButton>
            </div>
          </li>
        </ul>
      </section>

      <p class="text-xs text-gray-500 dark:text-gray-400">Perubahan berlaku dalam 1 menit.</p>
    </template>

    <MailTransportModal
      :open="transportModal.open"
      :transport="transportModal.transport"
      @close="transportModal = { open: false, transport: null }"
      @saved="onTransportSaved"
    />

    <!-- `slot` adalah nama prop dari kontrak tugas; bukan atribut slot Vue lama. -->
    <!-- eslint-disable vue/no-deprecated-slot-attribute -->
    <MailSenderModal
      :slot="senderModal.slot"
      :open="senderModal.open"
      @close="senderModal = { open: false, slot: null }"
      @saved="senderModal = { open: false, slot: null }"
      @need-transport="onNeedTransport"
    />
    <!-- eslint-enable vue/no-deprecated-slot-attribute -->
  </div>
</template>
