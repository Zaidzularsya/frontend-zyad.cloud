<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { PenLine, Plus, RefreshCw, Search, Sparkles, Trash2 } from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import type { Tone } from '@/components/ui/tone'
import {
  useCreateNotificationTemplateMutation,
  useDeleteNotificationTemplateMutation,
  useNotificationTemplatesQuery,
  usePreviewNotificationTemplateMutation,
  useUpdateNotificationTemplateMutation,
} from '@/features/notifications/api/notifications.queries'
import type {
  CreateNotificationTemplatePayload,
  NotificationChannel,
  NotificationTemplateResponse,
  NotificationTemplateStatus,
  NotificationTemplateVariable,
  UpdateNotificationTemplatePayload,
} from '@/features/notifications/api/notifications.api'
import { MAIL_CATEGORIES, type MailCategory } from '@/features/platform-console/api/mail.api'
import { useMailSendersQuery } from '@/features/platform-console/api/mail.queries'
import { MAIL_CATEGORY_LABELS, senderDisplay } from '@/features/platform-console/mail-format'
import { formatDate } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth.store'

type TemplateMode = 'create' | 'edit'

const pageSize = ref(10)
const offset = ref(0)
const search = ref('')
const channelFilter = ref<'all' | NotificationChannel>('all')
const statusFilter = ref<'all' | NotificationTemplateStatus>('all')
const categoryFilter = ref<'all' | MailCategory>('all')
const activeOnly = ref(false)
const mode = ref<TemplateMode>('create')
const selectedTemplateId = ref('')
const formError = ref('')
const previewError = ref('')
const confirmDeleteOpen = ref(false)
const previewResult = ref<{ subject?: string; body: string; html?: string } | null>(null)
const previewTab = ref<'html' | 'text'>('html')

const code = ref('')
const name = ref('')
const channel = ref<NotificationChannel>('email')
const category = ref<MailCategory>('support')
const locale = ref('')
const description = ref('')
const subjectTemplate = ref('')
const bodyTemplate = ref('')
const availableVariablesText = ref('[]')
const samplePayloadText = ref('{}')
const isSystem = ref(false)
const isActive = ref(true)
const previewPayloadText = ref('{}')
const previewLocale = ref('')
const auth = useAuthStore()

const listParams = computed(() => ({
  limit: pageSize.value,
  offset: offset.value,
  code: search.value.trim() || undefined,
  channel: channelFilter.value === 'all' ? undefined : channelFilter.value,
  category: categoryFilter.value === 'all' ? undefined : categoryFilter.value,
  locale: undefined,
  status: statusFilter.value === 'all' ? undefined : statusFilter.value,
  is_active: activeOnly.value ? true : undefined,
}))

// Hanya super admin yang boleh memanggil /platform/mail/senders; tanpa izin ini query tidak jalan
// agar konteks tenant tidak memicu 403.
const canReadSenders = computed(() => auth.can('platform.mail.sender.read'))
const sendersQuery = useMailSendersQuery(canReadSenders)
const senderInfo = computed(() => {
  if (!canReadSenders.value || channel.value !== 'email') return ''
  const slot = sendersQuery.data.value?.find((s) => s.category === category.value)
  if (!slot) return ''
  if (slot.effective_source === 'env' || !slot.sender) return 'Dikirim dari pengirim bawaan server'
  const from = senderDisplay(slot.sender.from_name, slot.sender.from_email)
  const reply = slot.sender.reply_to_email || slot.sender.from_email
  return `Dikirim dari ${from} · Balasan ke ${reply}`
})

const templatesQuery = useNotificationTemplatesQuery(listParams)
const createTemplateMut = useCreateNotificationTemplateMutation()
const updateTemplateMut = useUpdateNotificationTemplateMutation()
const deleteTemplateMut = useDeleteNotificationTemplateMutation()
const previewTemplateMut = usePreviewNotificationTemplateMutation()

const templates = computed(() => templatesQuery.data.value?.data ?? [])
const meta = computed(() => templatesQuery.data.value?.meta)
const selectedTemplate = computed<NotificationTemplateResponse | null>(() => {
  if (!selectedTemplateId.value) return null
  return templates.value.find((template) => template.id === selectedTemplateId.value) ?? null
})
const hasMore = computed(() => {
  const total = meta.value?.total
  if (typeof total === 'number') return offset.value + templates.value.length < total
  return (meta.value?.count ?? 0) >= pageSize.value
})
const rangeLabel = computed(() => {
  const shown = filteredTemplates.value.length
  if (!shown) return '0 template'
  const start = (meta.value?.offset ?? offset.value) + 1
  const range = `Menampilkan ${start}–${start + shown - 1}`
  const total = meta.value?.total
  return typeof total === 'number' ? `${range} dari ${total} template` : range
})

const filteredTemplates = computed(() => {
  const term = search.value.trim().toLowerCase()
  return templates.value.filter((template) => {
    const matchesTerm =
      !term ||
      template.code.toLowerCase().includes(term) ||
      template.name.toLowerCase().includes(term) ||
      template.description?.toLowerCase().includes(term) ||
      template.channel.toLowerCase().includes(term) ||
      template.locale.toLowerCase().includes(term)
    return matchesTerm
  })
})

function resetForm() {
  mode.value = 'create'
  selectedTemplateId.value = ''
  code.value = ''
  name.value = ''
  channel.value = 'email'
  category.value = 'support'
  locale.value = ''
  description.value = ''
  subjectTemplate.value = ''
  bodyTemplate.value = ''
  availableVariablesText.value = '[]'
  samplePayloadText.value = '{}'
  isSystem.value = false
  isActive.value = true
  previewPayloadText.value = '{}'
  previewLocale.value = ''
  previewResult.value = null
  previewError.value = ''
  formError.value = ''
}

function selectTemplate(template: NotificationTemplateResponse) {
  mode.value = 'edit'
  selectedTemplateId.value = template.id
  code.value = template.code
  name.value = template.name
  channel.value = template.channel
  category.value = template.category ?? 'support'
  locale.value = template.locale
  description.value = template.description || ''
  subjectTemplate.value = template.subject_template || ''
  bodyTemplate.value = template.body_template || ''
  availableVariablesText.value = JSON.stringify(template.available_variables ?? [], null, 2)
  samplePayloadText.value = JSON.stringify(template.sample_payload ?? {}, null, 2)
  isSystem.value = template.is_system
  isActive.value = template.is_active
  previewPayloadText.value = JSON.stringify(template.sample_payload ?? {}, null, 2)
  previewLocale.value = template.locale || ''
  previewResult.value = null
  previewError.value = ''
  formError.value = ''
}

function parseJson<T>(value: string, fallback: T, label: string): T {
  const trimmed = value.trim()
  if (!trimmed) return fallback
  try {
    return JSON.parse(trimmed) as T
  } catch {
    throw new Error(`${label} harus berupa JSON yang valid.`)
  }
}

watch(
  templates,
  (items) => {
    if (!items.length) {
      resetForm()
      return
    }
    const first = items[0]
    if (!first) {
      resetForm()
      return
    }
    if (!selectedTemplateId.value) {
      selectTemplate(first)
      return
    }
    if (!items.some((item) => item.id === selectedTemplateId.value)) {
      selectTemplate(first)
    }
  },
  { immediate: true },
)

watch([search, channelFilter, categoryFilter, statusFilter, activeOnly, pageSize], () => {
  offset.value = 0
})

async function saveTemplate() {
  formError.value = ''
  try {
    const availableVariables = parseJson<NotificationTemplateVariable[]>(
      availableVariablesText.value,
      [],
      'Variabel tersedia',
    )
    const samplePayload = parseJson<Record<string, unknown>>(
      samplePayloadText.value,
      {},
      'Data contoh',
    )
    const basePayload = {
      name: name.value.trim(),
      description: description.value.trim() || undefined,
      channel: channel.value,
      category: category.value,
      locale: locale.value.trim() || undefined,
      subject_template: subjectTemplate.value.trim() || undefined,
      body_template: bodyTemplate.value,
      available_variables: availableVariables,
      sample_payload: samplePayload,
    }

    if (mode.value === 'create') {
      if (!code.value.trim()) throw new Error('Kode wajib diisi.')
      const payload: CreateNotificationTemplatePayload = {
        code: code.value.trim(),
        ...basePayload,
        is_system: isSystem.value,
        is_active: isActive.value,
      }
      await createTemplateMut.mutateAsync(payload)
      resetForm()
      await templatesQuery.refetch()
      return
    }

    if (!selectedTemplate.value) throw new Error('Pilih template terlebih dahulu.')
    const payload: UpdateNotificationTemplatePayload = {
      ...basePayload,
      is_active: isActive.value,
    }
    await updateTemplateMut.mutateAsync({ id: selectedTemplate.value.id, payload })
    await templatesQuery.refetch()
  } catch (error) {
    console.error(error)
    formError.value = error instanceof Error ? error.message : 'Template gagal disimpan.'
  }
}

async function deleteTemplate() {
  if (!selectedTemplate.value) return
  confirmDeleteOpen.value = false
  formError.value = ''
  try {
    await deleteTemplateMut.mutateAsync(selectedTemplate.value.id)
    resetForm()
    await templatesQuery.refetch()
  } catch (error) {
    console.error(error)
    formError.value = 'Template gagal dihapus.'
  }
}

async function previewTemplate() {
  if (!selectedTemplate.value) return
  previewError.value = ''
  try {
    const payload = parseJson<Record<string, unknown>>(
      previewPayloadText.value,
      {},
      'Data pratinjau',
    )
    const rendered = await previewTemplateMut.mutateAsync({
      id: selectedTemplate.value.id,
      payload: {
        payload,
        locale: previewLocale.value.trim() || undefined,
      },
    })
    previewResult.value = {
      subject: rendered.subject,
      body: rendered.body,
      html: rendered.html || undefined,
    }
    previewTab.value = 'html'
  } catch (error) {
    console.error(error)
    previewError.value = error instanceof Error ? error.message : 'Pratinjau gagal dibuat.'
  }
}

function changeOffset(delta: number) {
  const next = offset.value + delta
  if (next < 0) return
  if (next > offset.value && !hasMore.value) return
  offset.value = next
}

const statusLabels: Record<string, string> = {
  draft: 'Draf',
  active: 'Aktif',
  inactive: 'Nonaktif',
  archived: 'Diarsipkan',
}
const channelLabels: Record<string, string> = {
  email: 'Email',
  whatsapp: 'WhatsApp',
  in_app: 'Dalam aplikasi',
  discord: 'Discord',
}

function statusTone(status: string): Tone {
  if (status === 'active') return 'success'
  if (status === 'inactive') return 'warning'
  if (status === 'archived') return 'neutral'
  return 'info'
}

async function toggleActive() {
  isActive.value = !isActive.value
  await saveTemplate()
  if (formError.value) isActive.value = !isActive.value
}
</script>

<template>
  <div class="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
    <BaseCard class="min-w-0 !p-0">
      <div class="flex flex-col gap-4 border-b p-5">
        <div class="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <label class="relative w-full sm:w-64">
            <Search class="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
            <input
              v-model="search"
              type="search"
              placeholder="Cari kode, nama, atau bahasa"
              class="w-full rounded-lg border bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-brand-500 dark:bg-gray-950"
            />
          </label>
          <select
            v-model="channelFilter"
            aria-label="Filter kanal"
            class="w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 dark:bg-gray-950 sm:w-40"
          >
            <option value="all">Semua kanal</option>
            <option value="email">Email</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="in_app">Dalam aplikasi</option>
            <option value="discord">Discord</option>
          </select>
          <select
            v-model="categoryFilter"
            aria-label="Filter kategori"
            class="w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 dark:bg-gray-950 sm:w-44"
          >
            <option value="all">Semua kategori</option>
            <option v-for="c in MAIL_CATEGORIES" :key="c" :value="c">
              {{ MAIL_CATEGORY_LABELS[c] }}
            </option>
          </select>
          <select
            v-model="statusFilter"
            aria-label="Filter status"
            class="w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 dark:bg-gray-950 sm:w-40"
          >
            <option value="all">Semua status</option>
            <option value="draft">Draf</option>
            <option value="active">Aktif</option>
            <option value="inactive">Nonaktif</option>
            <option value="archived">Diarsipkan</option>
          </select>
          <BaseButton variant="secondary" class="sm:ml-auto" @click="resetForm">
            <Plus class="size-4" /> Template baru
          </BaseButton>
        </div>
      </div>

      <div v-if="templatesQuery.isPending.value" class="p-12 text-center text-sm text-gray-500">
        Memuat template...
      </div>
      <div v-else-if="templatesQuery.isError.value" class="p-12 text-center">
        <p class="font-semibold text-red-700">Template gagal dimuat.</p>
        <button class="mt-2 text-sm font-medium text-brand-600" @click="templatesQuery.refetch()">
          Coba lagi
        </button>
      </div>
      <div v-else class="p-5">
        <div class="grid gap-3">
          <article
            v-for="template in filteredTemplates"
            :key="template.id"
            class="cursor-pointer rounded-2xl border p-4 transition hover:border-brand-300 hover:bg-brand-50/30 dark:hover:border-brand-800 dark:hover:bg-brand-950/20"
            :class="
              selectedTemplateId === template.id
                ? 'border-brand-300 bg-brand-50/40 dark:border-brand-800 dark:bg-brand-950/30'
                : 'bg-gray-50 dark:bg-gray-900'
            "
            @click="selectTemplate(template)"
          >
            <div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <h3 class="break-words font-semibold">{{ template.name }}</h3>
                  <StatusBadge
                    :tone="statusTone(template.status)"
                    :label="statusLabels[template.status] ?? template.status"
                  />
                </div>
                <p class="mt-1 break-all text-sm text-gray-500">
                  {{ template.code }} · {{ channelLabels[template.channel] ?? template.channel }} ·
                  {{ template.locale || '-' }}
                </p>
                <p
                  v-if="template.description"
                  class="mt-2 text-sm text-gray-600 dark:text-gray-300"
                >
                  {{ template.description }}
                </p>
              </div>
              <div class="flex shrink-0 flex-wrap items-center gap-2 text-xs text-gray-500">
                <span
                  class="rounded-full bg-white px-2.5 py-1 ring-1 ring-gray-200 dark:bg-gray-950 dark:ring-gray-800"
                >
                  v{{ template.version }}
                </span>
                <span
                  v-if="template.category"
                  class="rounded-full bg-white px-2.5 py-1 ring-1 ring-gray-200 dark:bg-gray-950 dark:ring-gray-800"
                >
                  {{ MAIL_CATEGORY_LABELS[template.category] ?? template.category }}
                </span>
                <span
                  v-if="template.is_system"
                  class="rounded-full bg-brand-50 px-2.5 py-1 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"
                >
                  Sistem
                </span>
              </div>
            </div>
          </article>

          <EmptyState
            v-if="!filteredTemplates.length"
            title="Tidak ada template"
            description="Tidak ada template yang cocok dengan filter Anda."
          />
        </div>
      </div>

      <div class="flex flex-col gap-3 border-t p-5 sm:flex-row sm:items-center sm:justify-between">
        <p class="text-sm tabular-nums text-gray-500">{{ rangeLabel }}</p>
        <div class="flex flex-wrap items-center gap-2">
          <select
            v-model="pageSize"
            aria-label="Baris per halaman"
            class="rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 dark:bg-gray-950"
          >
            <option :value="5">5 / halaman</option>
            <option :value="10">10 / halaman</option>
            <option :value="20">20 / halaman</option>
          </select>
          <BaseButton variant="secondary" :disabled="offset <= 0" @click="changeOffset(-pageSize)">
            Sebelumnya
          </BaseButton>
          <BaseButton variant="secondary" :disabled="!hasMore" @click="changeOffset(pageSize)">
            Berikutnya
          </BaseButton>
        </div>
      </div>
    </BaseCard>

    <BaseCard class="min-w-0 space-y-4 self-start xl:sticky xl:top-6">
      <div class="flex items-start justify-between gap-3">
        <div>
          <h2 class="text-lg font-semibold">
            {{ mode === 'create' ? 'Template baru' : 'Ubah template' }}
          </h2>
          <p class="text-sm text-gray-500">
            {{
              mode === 'create'
                ? 'Isi detail template yang akan dibuat.'
                : 'Ubah template yang dipilih.'
            }}
          </p>
        </div>
      </div>

      <div class="space-y-4">
        <label class="block">
          <span class="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300"
            >Kode</span
          >
          <input
            v-model="code"
            :disabled="mode === 'edit'"
            type="text"
            class="w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-500 disabled:bg-gray-50 dark:bg-gray-950 dark:disabled:bg-gray-900"
            placeholder="auth.password_reset"
          />
        </label>

        <label class="block">
          <span class="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300"
            >Nama</span
          >
          <input
            v-model="name"
            type="text"
            class="w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-500 dark:bg-gray-950"
            placeholder="Reset kata sandi"
          />
        </label>

        <div class="grid gap-3 sm:grid-cols-2">
          <label class="block">
            <span class="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300"
              >Kanal</span
            >
            <select
              v-model="channel"
              class="w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-500 dark:bg-gray-950"
            >
              <option value="email">Email</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="in_app">Dalam aplikasi</option>
              <option value="discord">Discord</option>
            </select>
          </label>
          <label class="block">
            <span class="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300"
              >Bahasa</span
            >
            <input
              v-model="locale"
              type="text"
              class="w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-500 dark:bg-gray-950"
              placeholder="id-ID"
            />
          </label>
        </div>

        <label class="block">
          <span class="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300"
            >Kategori</span
          >
          <select
            v-model="category"
            aria-label="Kategori"
            class="w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-500 dark:bg-gray-950"
          >
            <option v-for="c in MAIL_CATEGORIES" :key="c" :value="c">
              {{ MAIL_CATEGORY_LABELS[c] }}
            </option>
          </select>
          <p v-if="senderInfo" class="mt-1.5 text-xs text-gray-500">{{ senderInfo }}</p>
        </label>

        <label class="block">
          <span class="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300"
            >Deskripsi</span
          >
          <textarea
            v-model="description"
            rows="3"
            class="w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-500 dark:bg-gray-950"
            placeholder="Jelaskan fungsi template ini"
          />
        </label>

        <label class="block">
          <span class="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300"
            >Subjek</span
          >
          <input
            v-model="subjectTemplate"
            type="text"
            class="w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-500 dark:bg-gray-950"
            placeholder="Reset kata sandi untuk {{ name }}"
          />
        </label>

        <label class="block">
          <span class="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300"
            >Isi pesan</span
          >
          <textarea
            v-model="bodyTemplate"
            rows="8"
            class="w-full rounded-lg border bg-white px-3.5 py-2.5 font-mono text-sm outline-none focus:border-brand-500 dark:bg-gray-950"
            placeholder="Halo {{ name }}, ..."
          />
        </label>

        <details class="rounded-xl border bg-gray-50 p-4 dark:bg-gray-900">
          <summary class="cursor-pointer text-sm font-medium text-gray-700 dark:text-gray-300">
            Variabel dan data contoh (JSON)
          </summary>
          <div class="mt-4 space-y-4">
            <label class="block">
              <span class="mb-1.5 block text-xs font-medium text-gray-500">Variabel tersedia</span>
              <textarea
                v-model="availableVariablesText"
                rows="6"
                class="w-full rounded-lg border bg-white px-3.5 py-2.5 font-mono text-sm outline-none focus:border-brand-500 dark:bg-gray-950"
                placeholder="[]"
              />
            </label>
            <label class="block">
              <span class="mb-1.5 block text-xs font-medium text-gray-500">Data contoh</span>
              <textarea
                v-model="samplePayloadText"
                rows="6"
                class="w-full rounded-lg border bg-white px-3.5 py-2.5 font-mono text-sm outline-none focus:border-brand-500 dark:bg-gray-950"
                placeholder="{}"
              />
            </label>
          </div>
        </details>

        <div
          v-if="mode === 'create'"
          class="flex flex-wrap gap-3 rounded-xl border bg-gray-50 p-4 dark:bg-gray-900"
        >
          <label class="flex items-center gap-2 text-sm">
            <input v-model="isActive" type="checkbox" class="rounded border-gray-300" />
            Aktif
          </label>
          <label class="flex items-center gap-2 text-sm">
            <input v-model="isSystem" type="checkbox" class="rounded border-gray-300" />
            Template sistem
          </label>
        </div>

        <p v-if="formError" class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {{ formError }}
        </p>

        <div class="flex flex-wrap gap-3">
          <BaseButton
            v-if="mode === 'create' && auth.can('notification_template.create')"
            class="flex-1 justify-center"
            :disabled="createTemplateMut.isPending.value || updateTemplateMut.isPending.value"
            @click="saveTemplate"
          >
            <RefreshCw
              v-if="createTemplateMut.isPending.value || updateTemplateMut.isPending.value"
              class="size-4 animate-spin"
            />
            <Plus class="size-4" />
            {{ createTemplateMut.isPending.value ? 'Menyimpan...' : 'Buat template' }}
          </BaseButton>
          <BaseButton
            v-else-if="mode === 'edit' && auth.can('notification_template.update')"
            class="flex-1 justify-center"
            :disabled="createTemplateMut.isPending.value || updateTemplateMut.isPending.value"
            @click="saveTemplate"
          >
            <RefreshCw
              v-if="createTemplateMut.isPending.value || updateTemplateMut.isPending.value"
              class="size-4 animate-spin"
            />
            <PenLine class="size-4" />
            {{ updateTemplateMut.isPending.value ? 'Menyimpan...' : 'Simpan' }}
          </BaseButton>
          <BaseButton v-else class="flex-1 justify-center" variant="secondary" disabled>
            Tidak ada izin
          </BaseButton>
          <BaseButton variant="secondary" class="flex-1 justify-center" @click="resetForm">
            Atur ulang
          </BaseButton>
          <BaseButton
            v-if="selectedTemplate && mode === 'edit' && auth.can('notification_template.update')"
            variant="secondary"
            class="w-full justify-center"
            :disabled="updateTemplateMut.isPending.value"
            @click="toggleActive"
          >
            {{ isActive ? 'Nonaktifkan' : 'Aktifkan' }}
          </BaseButton>
          <BaseButton
            v-if="
              selectedTemplate &&
              !selectedTemplate.is_system &&
              auth.can('notification_template.delete')
            "
            variant="danger"
            class="w-full justify-center"
            :disabled="deleteTemplateMut.isPending.value"
            @click="confirmDeleteOpen = true"
          >
            <Trash2 class="size-4" />
            Hapus
          </BaseButton>
        </div>
      </div>

      <div
        v-if="selectedTemplate"
        class="space-y-4 rounded-xl border bg-gray-50 p-4 text-sm dark:bg-gray-900"
      >
        <div class="flex items-center justify-between gap-3">
          <div class="min-w-0">
            <p class="text-xs uppercase tracking-wider text-gray-500">Template dipilih</p>
            <p class="break-all font-semibold">{{ selectedTemplate.code }}</p>
          </div>
          <StatusBadge
            :tone="statusTone(selectedTemplate.status)"
            :label="statusLabels[selectedTemplate.status] ?? selectedTemplate.status"
          />
        </div>
        <div class="grid gap-2">
          <div class="flex items-center justify-between gap-3">
            <span class="text-gray-500">Versi</span>
            <span class="font-medium">{{ selectedTemplate.version }}</span>
          </div>
          <div class="flex items-center justify-between gap-3">
            <span class="text-gray-500">Diperbarui</span>
            <span class="font-medium">{{ formatDate(selectedTemplate.updated_at) }}</span>
          </div>
          <div class="flex items-center justify-between gap-3">
            <span class="text-gray-500">Aktif</span>
            <span class="font-medium">{{ selectedTemplate.is_active ? 'Ya' : 'Tidak' }}</span>
          </div>
        </div>
      </div>

      <div class="space-y-3 rounded-xl border bg-gray-50 p-4 dark:bg-gray-900">
        <div class="flex items-center justify-between gap-3">
          <div>
            <p class="font-semibold">Pratinjau</p>
            <p class="text-xs text-gray-500">Lihat hasil render dengan data contoh.</p>
          </div>
          <BaseButton
            v-if="auth.can('notification_template.preview')"
            variant="secondary"
            :disabled="!selectedTemplate || previewTemplateMut.isPending.value"
            @click="previewTemplate"
          >
            <Sparkles class="size-4" />
            {{ previewTemplateMut.isPending.value ? 'Memproses...' : 'Pratinjau' }}
          </BaseButton>
        </div>

        <label class="block">
          <span class="mb-1.5 block text-xs font-medium text-gray-500">Bahasa</span>
          <input
            v-model="previewLocale"
            type="text"
            class="w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-500 dark:bg-gray-950"
            placeholder="id-ID"
          />
        </label>

        <label class="block">
          <span class="mb-1.5 block text-xs font-medium text-gray-500">Data pratinjau (JSON)</span>
          <textarea
            v-model="previewPayloadText"
            rows="6"
            class="w-full rounded-lg border bg-white px-3.5 py-2.5 font-mono text-sm outline-none focus:border-brand-500 dark:bg-gray-950"
          />
        </label>

        <p v-if="previewError" class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {{ previewError }}
        </p>

        <div v-if="previewResult" class="space-y-3 rounded-xl border bg-white p-4 dark:bg-gray-950">
          <div v-if="previewResult.subject" class="space-y-1">
            <p class="text-xs uppercase tracking-wider text-gray-500">Subjek</p>
            <p class="break-words font-medium">{{ previewResult.subject }}</p>
          </div>
          <div
            v-if="previewResult.html"
            class="flex gap-2"
            role="tablist"
            aria-label="Mode pratinjau"
          >
            <button
              v-for="tab in [
                { id: 'html', label: 'Email (HTML)' },
                { id: 'text', label: 'Teks' },
              ] as const"
              :id="`preview-tab-${tab.id}`"
              :key="tab.id"
              type="button"
              role="tab"
              aria-controls="preview-tabpanel"
              :aria-selected="previewTab === tab.id"
              :class="[
                'rounded-lg px-3 py-1.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-900',
                previewTab === tab.id
                  ? 'bg-brand-500 text-white'
                  : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200',
              ]"
              @click="previewTab = tab.id"
            >
              {{ tab.label }}
            </button>
          </div>
          <div
            id="preview-tabpanel"
            :role="previewResult.html ? 'tabpanel' : undefined"
            :aria-labelledby="previewResult.html ? `preview-tab-${previewTab}` : undefined"
          >
            <iframe
              v-if="previewResult.html && previewTab === 'html'"
              title="Pratinjau email HTML"
              sandbox=""
              :srcdoc="previewResult.html"
              class="h-[560px] w-full rounded-lg border bg-white"
            />
            <div v-else class="space-y-1">
              <p class="text-xs uppercase tracking-wider text-gray-500">Isi pesan</p>
              <pre
                class="whitespace-pre-wrap break-words text-sm text-gray-700 dark:text-gray-200"
                >{{ previewResult.body }}</pre
              >
            </div>
          </div>
        </div>
      </div>
    </BaseCard>

    <ConfirmDialog
      :open="confirmDeleteOpen"
      title="Hapus template"
      :message="`Template &quot;${selectedTemplate?.name ?? ''}&quot; akan dihapus. Tindakan ini tidak bisa dibatalkan.`"
      confirm-label="Hapus"
      tone="danger"
      :loading="deleteTemplateMut.isPending.value"
      @confirm="deleteTemplate"
      @cancel="confirmDeleteOpen = false"
    />
  </div>
</template>
