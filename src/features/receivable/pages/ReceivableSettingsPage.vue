<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Mail,
  MessageCircle,
  RotateCcw,
  Send,
  UserCheck,
} from 'lucide-vue-next'

import PageHeader from '@/components/common/PageHeader.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import { useToast } from '@/components/ui/toast'
import type { SendChannel } from '@/features/receivable/api/receivable.api'
import {
  useReceivableSettingsQuery,
  useSendersQuery,
  useUpdateReceivableSettingsMutation,
} from '@/features/receivable/api/receivable.queries'
import { receivableErrorMessage } from '@/features/receivable/utils/errors'
import { useAuthStore } from '@/stores/auth.store'

const auth = useAuthStore()
const toast = useToast()
const canEdit = computed(() => auth.can('receivable.settings'))

const settingsQuery = useReceivableSettingsQuery()
const sendersQuery = useSendersQuery(canEdit)
const senders = computed(() => sendersQuery.data.value ?? [])
const mutation = useUpdateReceivableSettingsMutation()

const leadDays = ref('7')
const termsDays = ref('7')
const channels = ref<SendChannel[]>(['email'])
const senderId = ref('')
// Kosong = tanpa default (form onboarding memakai tanggal hari ini).
const billingDay = ref('')
const errorMessage = ref('')

const leadPresets = ['0', '3', '7', '14'] as const
const termPresets = ['0', '7', '14', '30'] as const

const channelMeta: Record<SendChannel, { label: string; desc: string; icon: typeof Mail }> = {
  email: {
    label: 'Email',
    desc: 'Kirim invoice PDF dan tautan pembayaran ke email pelanggan.',
    icon: Mail,
  },
  whatsapp: {
    label: 'WhatsApp',
    desc: 'Kirim pesan tagihan dan pengingat jatuh tempo via WhatsApp.',
    icon: MessageCircle,
  },
}

function syncFromSaved() {
  const s = settingsQuery.data.value
  if (!s) return
  leadDays.value = String(s.invoice_lead_days)
  termsDays.value = String(s.payment_terms_days)
  channels.value = [...s.default_channels]
  senderId.value = s.default_sender_user_id ?? ''
  billingDay.value = s.default_billing_day ? String(s.default_billing_day) : ''
  errorMessage.value = ''
}

watch(
  () => settingsQuery.data.value,
  () => syncFromSaved(),
  { immediate: true },
)

const isDirty = computed(() => {
  const s = settingsQuery.data.value
  if (!s) return false
  const savedBilling = s.default_billing_day ? String(s.default_billing_day) : ''
  const savedSender = s.default_sender_user_id ?? ''
  const savedChannels = [...s.default_channels].sort().join(',')
  const currentChannels = [...channels.value].sort().join(',')
  return (
    String(leadDays.value) !== String(s.invoice_lead_days) ||
    String(termsDays.value) !== String(s.payment_terms_days) ||
    String(billingDay.value ?? '').trim() !== savedBilling ||
    senderId.value !== savedSender ||
    currentChannels !== savedChannels
  )
})

const selectedSender = computed(() => senders.value.find((s) => s.user_id === senderId.value))

function toggle(channel: SendChannel, on: boolean) {
  const next = new Set(channels.value)
  if (on) next.add(channel)
  else next.delete(channel)
  channels.value = (['email', 'whatsapp'] as const).filter((c) => next.has(c))
}

function parsedBillingDay(): number | null {
  const raw = String(billingDay.value ?? '').trim()
  return raw === '' ? null : Number(raw)
}

function validate(): string | null {
  const lead = Number(leadDays.value)
  const terms = Number(termsDays.value)
  if (!Number.isInteger(lead) || lead < 0 || lead > 60)
    return 'Hari kirim sebelum periode harus 0–60.'
  if (!Number.isInteger(terms) || terms < 0 || terms > 90)
    return 'Termin pembayaran harus 0–90 hari.'
  if (channels.value.length === 0) return 'Pilih minimal satu kanal default.'
  const day = parsedBillingDay()
  if (day !== null && (!Number.isInteger(day) || day < 1 || day > 31))
    return 'Default tanggal tagih harus 1–31.'
  return null
}

async function save() {
  errorMessage.value = validate() ?? ''
  if (errorMessage.value) return
  try {
    await mutation.mutateAsync({
      invoice_lead_days: Number(leadDays.value),
      payment_terms_days: Number(termsDays.value),
      default_channels: channels.value,
      default_sender_user_id: senderId.value || undefined,
      // PUT mengganti semua field: selalu dikirim, null menghapus default.
      default_billing_day: parsedBillingDay(),
    })
    toast.success('Pengaturan penagihan disimpan.')
  } catch (error) {
    errorMessage.value = receivableErrorMessage(error, 'Pengaturan gagal disimpan. Coba lagi.')
  }
}

// from_name boleh kosong: tampilkan alamat saja tanpa kurung siku. Undefined (backend lama) = null.
const billingSender = computed(() => settingsQuery.data.value?.platform_email_sender ?? null)
const billingSenderLabel = computed(() => {
  const sender = billingSender.value
  if (!sender) return ''
  return sender.from_name ? `${sender.from_name} <${sender.from_email}>` : sender.from_email
})

// Email lewat pengirim Tagihan tidak butuh pengirim default; peringatan hanya relevan untuk WhatsApp.
const showSenderWarning = computed(
  () => !senderId.value && (!billingSender.value || channels.value.includes('whatsapp')),
)

const inputClass =
  'w-full rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-sm text-gray-900 outline-none transition-colors focus:border-brand-500 disabled:bg-gray-50 disabled:opacity-60 dark:border-gray-800 dark:bg-gray-950 dark:text-white dark:disabled:bg-gray-900'
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="Pengaturan Penagihan"
      description="Default jadwal, termin pembayaran, dan kanal pengiriman otomatis untuk invoice baru."
    />

    <div v-if="settingsQuery.isPending.value" class="grid gap-6 lg:grid-cols-12" aria-busy="true">
      <div class="space-y-5 lg:col-span-8">
        <div
          class="h-64 animate-pulse rounded-2xl border bg-gray-100/80 dark:border-gray-800 dark:bg-gray-900/60"
        />
        <div
          class="h-56 animate-pulse rounded-2xl border bg-gray-100/80 dark:border-gray-800 dark:bg-gray-900/60"
        />
      </div>
      <div class="lg:col-span-4">
        <div
          class="h-60 animate-pulse rounded-2xl border bg-gray-100/80 dark:border-gray-800 dark:bg-gray-900/60"
        />
      </div>
    </div>

    <div
      v-else-if="settingsQuery.isError.value"
      class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50/70 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
    >
      <span>Gagal memuat pengaturan penagihan. Periksa koneksi lalu coba lagi.</span>
      <button
        type="button"
        class="rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-800 dark:bg-gray-900 dark:text-red-300"
        @click="settingsQuery.refetch()"
      >
        Muat ulang
      </button>
    </div>

    <form v-else class="grid items-start gap-6 lg:grid-cols-12" @submit.prevent="save">
      <div class="space-y-5 lg:col-span-8">
        <BaseCard class="space-y-5">
          <div class="flex items-start gap-3 border-b border-gray-100 pb-4 dark:border-gray-800">
            <div
              class="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-400"
            >
              <CalendarClock class="size-5" aria-hidden="true" />
            </div>
            <div>
              <h2 class="text-base font-semibold text-gray-900 dark:text-white">
                Jadwal &amp; Termin Invoice
              </h2>
              <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                Atur waktu penerbitan invoice berulang, jatuh tempo, dan tanggal tagih default.
              </p>
            </div>
          </div>

          <div class="grid gap-5 sm:grid-cols-2">
            <label class="block space-y-1.5 text-sm">
              <span class="font-medium text-gray-700 dark:text-gray-200">
                Kirim invoice berulang sebelum periode
              </span>
              <div class="relative">
                <input
                  v-model="leadDays"
                  name="invoice_lead_days"
                  type="number"
                  min="0"
                  max="60"
                  :disabled="!canEdit"
                  :class="`${inputClass} pr-14 tabular-nums`"
                />
                <span
                  class="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-medium text-gray-400"
                >
                  hari
                </span>
              </div>
              <div v-if="canEdit" class="flex flex-wrap items-center gap-1.5 pt-0.5">
                <button
                  v-for="preset in leadPresets"
                  :key="preset"
                  type="button"
                  class="rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors"
                  :class="
                    String(leadDays) === preset
                      ? 'border-brand-300 bg-brand-50 text-brand-700 dark:border-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                      : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300 hover:text-gray-700 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-400'
                  "
                  @click="leadDays = preset"
                >
                  H-{{ preset }}
                </button>
              </div>
              <span class="block text-xs text-gray-500 dark:text-gray-400">
                Rentang 0–60 hari sebelum periode tagihan dimulai.
              </span>
            </label>

            <label class="block space-y-1.5 text-sm">
              <span class="font-medium text-gray-700 dark:text-gray-200">Termin pembayaran</span>
              <div class="relative">
                <input
                  v-model="termsDays"
                  name="payment_terms_days"
                  type="number"
                  min="0"
                  max="90"
                  :disabled="!canEdit"
                  :class="`${inputClass} pr-14 tabular-nums`"
                />
                <span
                  class="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-medium text-gray-400"
                >
                  hari
                </span>
              </div>
              <div v-if="canEdit" class="flex flex-wrap items-center gap-1.5 pt-0.5">
                <button
                  v-for="preset in termPresets"
                  :key="preset"
                  type="button"
                  class="rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors"
                  :class="
                    String(termsDays) === preset
                      ? 'border-brand-300 bg-brand-50 text-brand-700 dark:border-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                      : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300 hover:text-gray-700 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-400'
                  "
                  @click="termsDays = preset"
                >
                  {{ preset === '0' ? 'Langsung' : `Net ${preset}` }}
                </button>
              </div>
              <span class="block text-xs text-gray-500 dark:text-gray-400">
                Jatuh tempo dihitung dari tanggal terbit + termin (0–90 hari).
              </span>
            </label>
          </div>

          <div class="border-t border-gray-100 pt-5 dark:border-gray-800">
            <label class="block space-y-1.5 text-sm sm:max-w-sm">
              <div class="flex items-center justify-between gap-2">
                <span class="font-medium text-gray-700 dark:text-gray-200">
                  Default tanggal tagih (1–31)
                </span>
                <span class="text-[11px] font-medium text-gray-400">Opsional</span>
              </div>
              <input
                v-model="billingDay"
                name="default_billing_day"
                type="number"
                min="1"
                max="31"
                placeholder="Tanggal hari ini"
                :disabled="!canEdit"
                :class="`${inputClass} tabular-nums`"
              />
              <span class="block text-xs text-gray-500 dark:text-gray-400">
                Nilai awal "Tanggal tagih setiap bulan" saat onboarding pelanggan dari secret PPPoE.
                Tanggal 29–31 otomatis menyesuaikan hari terakhir pada bulan yang lebih pendek.
              </span>
            </label>
          </div>
        </BaseCard>

        <BaseCard class="space-y-5">
          <div class="flex items-start gap-3 border-b border-gray-100 pb-4 dark:border-gray-800">
            <div
              class="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400"
            >
              <Send class="size-5" aria-hidden="true" />
            </div>
            <div>
              <h2 class="text-base font-semibold text-gray-900 dark:text-white">
                Pengiriman &amp; Kanal Otomatis
              </h2>
              <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                Pilih kanal notifikasi default dan akun pengirim saat invoice tidak memiliki PIC.
              </p>
            </div>
          </div>

          <fieldset class="space-y-2.5">
            <legend class="text-sm font-medium text-gray-700 dark:text-gray-200">
              Kanal pengiriman default
            </legend>
            <div class="grid gap-3 sm:grid-cols-2">
              <label
                v-for="c in ['email', 'whatsapp'] as const"
                :key="c"
                class="flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors"
                :class="[
                  channels.includes(c)
                    ? 'border-brand-500 bg-brand-50/40 ring-1 ring-brand-500/20 dark:border-brand-500 dark:bg-brand-950/30'
                    : 'border-gray-200 bg-white hover:border-gray-300 dark:border-gray-800 dark:bg-gray-950 dark:hover:border-gray-700',
                  !canEdit ? 'cursor-not-allowed opacity-70' : '',
                ]"
              >
                <input
                  type="checkbox"
                  :name="`channel-${c}`"
                  :checked="channels.includes(c)"
                  :disabled="!canEdit"
                  class="mt-0.5 size-4 shrink-0 rounded border-gray-300 accent-brand-500"
                  @change="toggle(c, ($event.target as HTMLInputElement).checked)"
                />
                <div class="min-w-0 flex-1">
                  <div
                    class="flex items-center gap-1.5 text-sm font-semibold text-gray-900 dark:text-white"
                  >
                    <component
                      :is="channelMeta[c].icon"
                      class="size-4 text-gray-500 dark:text-gray-400"
                      aria-hidden="true"
                    />
                    <span>{{ channelMeta[c].label }}</span>
                  </div>
                  <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                    {{ channelMeta[c].desc }}
                  </p>
                </div>
              </label>
            </div>
          </fieldset>

          <div class="space-y-2.5 border-t border-gray-100 pt-5 dark:border-gray-800">
            <p
              v-if="billingSender"
              role="note"
              class="break-words rounded-xl border border-brand-200 bg-brand-50 px-3.5 py-3 text-sm text-brand-900 dark:border-brand-800 dark:bg-brand-900 dark:text-brand-100"
            >
              Email invoice dikirim dari <strong class="break-all">{{ billingSenderLabel }}</strong>
              (pengirim Tagihan platform). Pengirim default di bawah hanya dipakai untuk WhatsApp.
              <template v-if="billingSender.reply_to_email">
                Balasan pelanggan masuk ke
                <span class="break-all">{{ billingSender.reply_to_email }}</span
                >.
              </template>
            </p>

            <label class="block space-y-1.5 text-sm">
              <span class="font-medium text-gray-700 dark:text-gray-200">Pengirim default</span>
              <select
                v-model="senderId"
                name="default_sender"
                :disabled="!canEdit"
                :class="inputClass"
              >
                <option value="">Belum diatur</option>
                <option v-for="s in senders" :key="s.user_id" :value="s.user_id">
                  {{ s.name }} ({{ s.email }})
                </option>
              </select>
              <span class="block text-xs text-gray-500 dark:text-gray-400">
                Dipakai bila invoice tidak punya PIC. Pengirim memakai
                {{ billingSender ? 'nomor WhatsApp' : 'mailbox atau nomor WhatsApp' }} miliknya.
              </span>
            </label>

            <div
              v-if="showSenderWarning"
              class="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-3 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300"
            >
              <AlertTriangle class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                Pengirim default belum diatur. Tanpa pengirim, kiriman
                {{ billingSender ? 'WhatsApp otomatis' : 'otomatis' }} untuk invoice tanpa PIC akan
                dicatat gagal dan Anda diberi tahu.
              </span>
            </div>
          </div>
        </BaseCard>

        <div
          v-if="errorMessage"
          role="alert"
          class="rounded-xl border border-red-200 bg-red-50/80 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
        >
          {{ errorMessage }}
        </div>

        <div
          v-if="canEdit"
          class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200/80 bg-white px-5 py-3.5 shadow-xs dark:border-gray-800 dark:bg-gray-950"
        >
          <span class="text-xs text-gray-500 dark:text-gray-400">
            {{
              isDirty
                ? 'Ada perubahan yang belum disimpan.'
                : 'Semua pengaturan sesuai dengan versi tersimpan.'
            }}
          </span>
          <div class="flex items-center gap-2">
            <BaseButton
              v-if="isDirty"
              type="button"
              variant="outline"
              :disabled="mutation.isPending.value"
              @click="syncFromSaved"
            >
              <RotateCcw class="size-3.5" aria-hidden="true" />
              Reset
            </BaseButton>
            <BaseButton type="submit" :disabled="mutation.isPending.value">{{
              mutation.isPending.value ? 'Menyimpan...' : 'Simpan'
            }}</BaseButton>
          </div>
        </div>
        <p v-else class="text-xs text-gray-500 dark:text-gray-400">
          Anda tidak punya izin mengubah pengaturan ini.
        </p>
      </div>

      <aside class="lg:sticky lg:top-24 lg:col-span-4">
        <BaseCard class="space-y-4">
          <div
            class="flex items-center justify-between border-b border-gray-100 pb-3 dark:border-gray-800"
          >
            <h3 class="text-sm font-semibold text-gray-900 dark:text-white">Ringkasan Aturan</h3>
            <StatusBadge
              :tone="isDirty ? 'warning' : 'success'"
              :label="isDirty ? 'Belum disimpan' : 'Aktif'"
            />
          </div>

          <dl class="space-y-3.5 text-xs">
            <div class="flex items-start justify-between gap-3">
              <dt class="text-gray-500 dark:text-gray-400">Terbit berulang</dt>
              <dd class="text-right font-semibold tabular-nums text-gray-900 dark:text-white">
                {{ Number(leadDays) === 0 ? 'Saat hari periode' : `H-${leadDays} sebelum periode` }}
              </dd>
            </div>
            <div class="flex items-start justify-between gap-3">
              <dt class="text-gray-500 dark:text-gray-400">Jatuh tempo</dt>
              <dd class="text-right font-semibold tabular-nums text-gray-900 dark:text-white">
                {{ Number(termsDays) === 0 ? 'Sama dengan tanggal terbit' : `+${termsDays} hari` }}
              </dd>
            </div>
            <div class="flex items-start justify-between gap-3">
              <dt class="text-gray-500 dark:text-gray-400">Tanggal tagih</dt>
              <dd class="text-right font-semibold tabular-nums text-gray-900 dark:text-white">
                {{
                  String(billingDay ?? '').trim()
                    ? `Tanggal ${billingDay} tiap bulan`
                    : 'Mengikuti hari ini'
                }}
              </dd>
            </div>
            <div
              class="flex items-start justify-between gap-3 border-t border-gray-100 pt-3 dark:border-gray-800"
            >
              <dt class="text-gray-500 dark:text-gray-400">Kanal aktif</dt>
              <dd class="flex flex-wrap justify-end gap-1">
                <span
                  v-for="c in channels"
                  :key="c"
                  class="inline-flex items-center gap-1 rounded-md bg-brand-50 px-2 py-0.5 font-semibold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300"
                >
                  <CheckCircle2 class="size-3" aria-hidden="true" />
                  {{ channelMeta[c].label }}
                </span>
                <span
                  v-if="channels.length === 0"
                  class="font-medium text-red-600 dark:text-red-400"
                >
                  Belum dipilih
                </span>
              </dd>
            </div>
            <div class="flex items-start justify-between gap-3">
              <dt class="text-gray-500 dark:text-gray-400">Pengirim default</dt>
              <dd class="text-right">
                <template v-if="selectedSender">
                  <p
                    class="inline-flex items-center gap-1 font-semibold text-gray-900 dark:text-white"
                  >
                    <UserCheck
                      class="size-3.5 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                    {{ selectedSender.name }}
                  </p>
                  <p class="text-[11px] text-gray-500 dark:text-gray-400">
                    {{ selectedSender.email }}
                  </p>
                </template>
                <span v-else class="font-medium text-amber-700 dark:text-amber-400"
                  >Belum diatur</span
                >
              </dd>
            </div>
          </dl>
        </BaseCard>
      </aside>
    </form>
  </div>
</template>
