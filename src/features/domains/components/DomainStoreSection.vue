<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import {
  AlertTriangle,
  Clipboard,
  ExternalLink,
  FileCheck2,
  Globe2,
  KeyRound,
  Loader2,
  RefreshCw,
  Server,
  ShoppingCart,
  X,
} from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import BuyDomainModal from '@/features/domains/components/BuyDomainModal.vue'
import DomainKYCDocumentsModal from '@/features/domains/components/DomainKYCDocumentsModal.vue'
import {
  domainStoreApi,
  formatIDR,
  type DomainOrder,
  type DomainRegistration,
} from '@/features/domains/api/domain-store.api'

const emit = defineEmits<{
  (e: 'domains-changed'): void
}>()

const registrations = ref<DomainRegistration[]>([])
const orders = ref<DomainOrder[]>([])
const loading = ref(false)
const busy = ref(false)
const errorMsg = ref('')
const infoMsg = ref('')
const buyOpen = ref(false)

const nsModal = ref<DomainRegistration | null>(null)
const nsForm = reactive({
  dnsMode: 'zyad_cloudflare' as 'zyad_cloudflare' | 'custom_ns',
  ns1: '',
  ns2: '',
})

const renewModal = ref<DomainRegistration | null>(null)
const renewForm = reactive({
  periodYears: 1,
  accepted: false,
})

const authCodeModal = ref<{ domain: string; code: string; expiresAt?: string | null } | null>(null)
const kycModal = ref<{ registrationId: string; domainName: string } | null>(null)
const cancelOrderModal = ref<DomainOrder | null>(null)
const cancelReason = ref('')

const pendingDocsRegistrations = computed(() =>
  registrations.value.filter((r) => r.status === 'pending_docs'),
)

const KYC_TLDS = new Set(['.co.id', '.or.id', '.sch.id', '.ac.id', '.ponpes.id'])

function isKycRegistration(reg: DomainRegistration) {
  return reg.status === 'pending_docs' || KYC_TLDS.has(reg.tld)
}

function regStatusLabel(status: string) {
  switch (status) {
    case 'active':
      return 'Aktif'
    case 'pending_docs':
      return 'Menunggu Dokumen KYC'
    case 'provisioning':
      return 'Sedang Diproses'
    case 'expiring_soon':
      return 'Segera Berakhir'
    case 'expired':
      return 'Kedaluwarsa'
    case 'redemption':
      return 'Masa Tebus'
    case 'deleted':
      return 'Dihapus'
    case 'transferred_out':
      return 'Dipindahkan'
    default:
      return status
  }
}

function openKycModal(registrationId: string, domainName: string) {
  kycModal.value = { registrationId, domainName }
}

function openCancelOrderModal(ord: DomainOrder) {
  cancelOrderModal.value = ord
  cancelReason.value = ''
}

async function confirmCancelOrder() {
  if (!cancelOrderModal.value) return
  busy.value = true
  errorMsg.value = ''
  infoMsg.value = ''
  try {
    const res = await domainStoreApi.cancelOrder(cancelOrderModal.value.id, {
      reason: cancelReason.value.trim() || undefined,
    })
    infoMsg.value = `Pesanan domain ${res.domain_name} berhasil dibatalkan.`
    cancelOrderModal.value = null
    await loadData()
  } catch (err) {
    errorMsg.value = extractErr(err)
  } finally {
    busy.value = false
  }
}

function extractErr(err: unknown) {
  if (typeof err === 'object' && err && 'response' in err) {
    const r = (err as { response?: { data?: { message?: string } } }).response
    if (r?.data?.message) return r.data.message
  }
  return err instanceof Error ? err.message : 'Permintaan gagal diproses.'
}

function formatDate(v?: string | null) {
  if (!v) return '-'
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(new Date(v))
}

function orderStatusLabel(status: string) {
  switch (status) {
    case 'pending_payment':
      return 'Menunggu Pembayaran'
    case 'paid':
    case 'provisioning':
    case 'awaiting_balance':
      return 'Sedang Diproses'
    case 'pending_docs':
      return 'Menunggu Dokumen'
    case 'completed':
      return 'Aktif'
    case 'provisioning_failed':
      return 'Perlu Bantuan Admin'
    case 'cancelled':
      return 'Dibatalkan'
    case 'refunded':
      return 'Dikembalikan'
    default:
      return status
  }
}

async function loadData() {
  loading.value = true
  errorMsg.value = ''
  try {
    const [regRes, ordRes] = await Promise.all([
      domainStoreApi.listRegistrations(),
      domainStoreApi.listOrders({ page: 1, per_page: 10 }),
    ])
    registrations.value = regRes ?? []
    orders.value = ordRes?.items ?? []
  } catch (err) {
    // Graceful hide if tenant lacks domain_store.read permission
    const status = (err as { response?: { status?: number } })?.response?.status
    if (status !== 403 && status !== 404) {
      errorMsg.value = extractErr(err)
    }
  } finally {
    loading.value = false
  }
}

function openNSModal(reg: DomainRegistration) {
  nsModal.value = reg
  nsForm.dnsMode = reg.dns_mode
  nsForm.ns1 = reg.nameservers[0] ?? ''
  nsForm.ns2 = reg.nameservers[1] ?? ''
}

async function saveNameservers() {
  if (!nsModal.value) return
  busy.value = true
  errorMsg.value = ''
  try {
    await domainStoreApi.updateNameservers(nsModal.value.id, {
      dns_mode: nsForm.dnsMode,
      nameservers:
        nsForm.dnsMode === 'custom_ns'
          ? [nsForm.ns1.trim(), nsForm.ns2.trim()].filter(Boolean)
          : undefined,
    })
    infoMsg.value = `Nameserver ${nsModal.value.domain_name} berhasil diperbarui.`
    nsModal.value = null
    await loadData()
  } catch (err) {
    errorMsg.value = extractErr(err)
  } finally {
    busy.value = false
  }
}

function openRenewModal(reg: DomainRegistration) {
  renewModal.value = reg
  renewForm.periodYears = 1
  renewForm.accepted = false
}

async function submitRenew() {
  if (!renewModal.value || !renewForm.accepted) return
  busy.value = true
  errorMsg.value = ''
  try {
    const res = await domainStoreApi.createRenewOrder(renewModal.value.id, {
      period_years: renewForm.periodYears,
      accepted_non_refundable: true,
    })
    renewModal.value = null
    infoMsg.value = `Tagihan perpanjangan ${res.domain_name} berhasil dibuat.`
    if (res.payment_url) {
      window.open(res.payment_url, '_blank', 'noopener,noreferrer')
    }
    await loadData()
  } catch (err) {
    errorMsg.value = extractErr(err)
  } finally {
    busy.value = false
  }
}

async function requestAuthCode(reg: DomainRegistration) {
  busy.value = true
  errorMsg.value = ''
  try {
    const res = await domainStoreApi.getAuthCode(reg.id)
    authCodeModal.value = {
      domain: res.domain,
      code: res.auth_code,
      expiresAt: res.expires_at,
    }
  } catch (err) {
    errorMsg.value = extractErr(err)
  } finally {
    busy.value = false
  }
}

async function copyCode(val: string) {
  await navigator.clipboard.writeText(val)
  infoMsg.value = 'EPP Auth Code disalin ke clipboard.'
}

function onOrdered() {
  void loadData()
  emit('domains-changed')
}

onMounted(loadData)
</script>

<template>
  <BaseCard class="space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="text-base font-semibold text-gray-900 dark:text-white">
          Registrasi Domain Zyad
        </h2>
        <p class="text-sm text-gray-500 dark:text-gray-400">
          Beli dan perpanjang domain .id atau .com langsung dari Zyad dengan DNS dan HTTPS otomatis.
        </p>
      </div>
      <div class="flex items-center gap-2">
        <BaseButton variant="outline" size="sm" :disabled="loading" @click="loadData">
          <Loader2 v-if="loading" class="h-4 w-4 animate-spin" />
          <RefreshCw v-else class="h-4 w-4" />
          Muat Ulang
        </BaseButton>
        <BaseButton size="sm" @click="buyOpen = true">
          <ShoppingCart class="h-4 w-4" />
          Beli Domain Baru
        </BaseButton>
      </div>
    </div>

    <div
      v-if="errorMsg"
      class="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300"
    >
      {{ errorMsg }}
    </div>
    <div
      v-if="infoMsg"
      class="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300"
    >
      {{ infoMsg }}
    </div>

    <div
      v-if="pendingDocsRegistrations.length > 0"
      class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
    >
      <div class="flex items-start gap-2.5">
        <AlertTriangle class="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <div>
          <p class="font-semibold">
            {{ pendingDocsRegistrations.length }} domain menunggu dokumen verifikasi KYC PANDI
          </p>
          <p class="text-xs">
            Unggah syarat identitas dan legalitas agar registrar dapat mengaktifkan domain Anda.
          </p>
        </div>
      </div>
      <BaseButton
        size="sm"
        @click="
          openKycModal(pendingDocsRegistrations[0]!.id, pendingDocsRegistrations[0]!.domain_name)
        "
      >
        <FileCheck2 class="h-4 w-4" />
        Unggah KYC
      </BaseButton>
    </div>

    <!-- Registered domains -->
    <div v-if="registrations.length > 0" class="overflow-x-auto">
      <table class="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
        <thead>
          <tr class="text-left text-xs font-medium uppercase tracking-wide text-gray-500">
            <th class="py-2 pr-4">Domain</th>
            <th class="py-2 pr-4">Status</th>
            <th class="py-2 pr-4">Mode DNS</th>
            <th class="py-2 pr-4">Masa Aktif</th>
            <th class="py-2 text-right">Aksi</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100 dark:divide-gray-800/70">
          <tr v-for="reg in registrations" :key="reg.id">
            <td class="py-3 pr-4 font-semibold text-gray-900 dark:text-white">
              <div class="flex items-center gap-2">
                <Globe2 class="h-4 w-4 text-brand-600" />
                {{ reg.domain_name }}
              </div>
            </td>
            <td class="py-3 pr-4">
              <span
                class="rounded-full px-2.5 py-0.5 text-xs font-medium"
                :class="
                  reg.status === 'active'
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                "
              >
                {{ regStatusLabel(reg.status) }}
              </span>
            </td>
            <td class="py-3 pr-4 text-gray-600 dark:text-gray-300">
              {{ reg.dns_mode === 'zyad_cloudflare' ? 'Auto-DNS Zyad' : 'Nameserver Kustom' }}
            </td>
            <td class="py-3 pr-4 text-gray-600 dark:text-gray-300">
              {{ formatDate(reg.expires_at) }}
            </td>
            <td class="py-3 text-right">
              <div class="inline-flex flex-wrap justify-end gap-1.5">
                <BaseButton
                  v-if="isKycRegistration(reg)"
                  size="sm"
                  :variant="reg.status === 'pending_docs' ? 'primary' : 'outline'"
                  :disabled="busy"
                  @click="openKycModal(reg.id, reg.domain_name)"
                >
                  <FileCheck2 class="h-3.5 w-3.5" />
                  {{ reg.status === 'pending_docs' ? 'Unggah KYC' : 'Dokumen KYC' }}
                </BaseButton>
                <BaseButton
                  size="sm"
                  variant="outline"
                  :disabled="busy"
                  @click="openRenewModal(reg)"
                >
                  Perpanjang
                </BaseButton>
                <BaseButton size="sm" variant="outline" :disabled="busy" @click="openNSModal(reg)">
                  <Server class="h-3.5 w-3.5" />
                  NS
                </BaseButton>
                <BaseButton
                  size="sm"
                  variant="outline"
                  :disabled="busy"
                  @click="requestAuthCode(reg)"
                >
                  <KeyRound class="h-3.5 w-3.5" />
                  EPP
                </BaseButton>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p
      v-else-if="!loading"
      class="rounded-xl border border-dashed border-gray-200 px-4 py-5 text-sm text-gray-500 dark:border-gray-800 dark:text-gray-400"
    >
      Belum ada domain yang dibeli melalui Zyad Cloud. Klik <strong>Beli Domain Baru</strong> untuk
      mencari nama domain usaha Anda.
    </p>

    <!-- Recent orders -->
    <div
      v-if="orders.length > 0"
      class="space-y-2 border-t border-gray-200 pt-4 dark:border-gray-800"
    >
      <h3 class="text-xs font-semibold uppercase tracking-wide text-gray-500">
        Pesanan Domain Terbaru
      </h3>
      <div
        class="divide-y divide-gray-100 rounded-xl border border-gray-200 dark:divide-gray-800 dark:border-gray-800"
      >
        <div
          v-for="ord in orders"
          :key="ord.id"
          class="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm"
        >
          <div class="min-w-0">
            <div>
              <span class="font-medium text-gray-900 dark:text-white">{{ ord.domain_name }}</span>
              <span class="ml-2 text-xs text-gray-500">
                {{ ord.action === 'renew' ? 'Perpanjangan' : 'Registrasi' }}
                {{ ord.period_years }} thn
              </span>
            </div>
            <p
              v-if="(ord.status === 'cancelled' || ord.status === 'refunded') && ord.last_error"
              class="mt-0.5 text-xs text-gray-500 dark:text-gray-400"
            >
              {{ ord.last_error }}
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-3">
            <span class="font-medium text-gray-800 dark:text-gray-200">
              {{ formatIDR(ord.sell_price_idr) }}
            </span>
            <span
              class="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs text-gray-700 dark:bg-gray-800 dark:text-gray-300"
            >
              {{ orderStatusLabel(ord.status) }}
            </span>
            <a
              v-if="ord.status === 'pending_payment' && ord.payment_url"
              :href="ord.payment_url"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"
            >
              Bayar
              <ExternalLink class="h-3.5 w-3.5" />
            </a>
            <button
              v-if="ord.status === 'pending_payment'"
              type="button"
              class="text-xs font-medium text-red-600 hover:underline dark:text-red-400"
              :disabled="busy"
              @click="openCancelOrderModal(ord)"
            >
              Batalkan
            </button>
            <button
              v-else-if="ord.status === 'pending_docs' && ord.registration_id"
              type="button"
              class="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:underline dark:text-amber-300"
              @click="openKycModal(ord.registration_id, ord.domain_name)"
            >
              Unggah KYC
            </button>
          </div>
        </div>
      </div>
    </div>

    <BuyDomainModal :open="buyOpen" @close="buyOpen = false" @ordered="onOrdered" />

    <DomainKYCDocumentsModal
      :open="Boolean(kycModal)"
      :registration-id="kycModal?.registrationId ?? ''"
      :domain-name="kycModal?.domainName ?? ''"
      @close="kycModal = null"
      @updated="loadData"
    />

    <!-- Cancel Unpaid Order Modal -->
    <div
      v-if="cancelOrderModal"
      class="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-order-title"
    >
      <div class="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl dark:bg-gray-900">
        <div class="flex items-center justify-between">
          <h3 id="cancel-order-title" class="text-base font-semibold text-gray-900 dark:text-white">
            Batalkan Pesanan {{ cancelOrderModal.domain_name }}
          </h3>
          <button
            type="button"
            class="grid size-10 place-items-center rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
            aria-label="Tutup"
            @click="cancelOrderModal = null"
          >
            <X class="h-5 w-5" />
          </button>
        </div>
        <p class="text-sm text-gray-600 dark:text-gray-300">
          Tagihan yang belum dibayar akan dibatalkan sehingga tautan pembayaran tidak dapat dipakai
          lagi.
        </p>
        <label class="block space-y-1 text-xs font-medium text-gray-700 dark:text-gray-300">
          <span>Alasan pembatalan (opsional)</span>
          <input
            v-model="cancelReason"
            type="text"
            maxlength="300"
            placeholder="Misal: ingin mengganti nama domain"
            class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950 dark:text-white"
          />
        </label>
        <div class="flex justify-end gap-2">
          <BaseButton variant="outline" :disabled="busy" @click="cancelOrderModal = null">
            Kembali
          </BaseButton>
          <BaseButton :disabled="busy" @click="confirmCancelOrder">
            <Loader2 v-if="busy" class="h-4 w-4 animate-spin" />
            Ya, Batalkan
          </BaseButton>
        </div>
      </div>
    </div>

    <!-- Renew Modal -->
    <div
      v-if="renewModal"
      class="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/60 p-4"
    >
      <div class="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl dark:bg-gray-900">
        <div class="flex items-center justify-between">
          <h3 class="text-base font-semibold text-gray-900 dark:text-white">
            Perpanjang {{ renewModal.domain_name }}
          </h3>
          <button type="button" @click="renewModal = null">
            <X class="h-5 w-5 text-gray-500" />
          </button>
        </div>
        <select
          v-model.number="renewForm.periodYears"
          class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950 dark:text-white"
        >
          <option v-for="yr in 5" :key="yr" :value="yr">{{ yr }} tahun</option>
        </select>
        <label class="flex items-start gap-2 text-xs text-gray-600 dark:text-gray-300">
          <input v-model="renewForm.accepted" type="checkbox" class="mt-0.5" />
          <span
            >Saya setuju bahwa perpanjangan domain tidak dapat dibatalkan setelah diproses.</span
          >
        </label>
        <div class="flex justify-end gap-2">
          <BaseButton variant="outline" @click="renewModal = null">Batal</BaseButton>
          <BaseButton :disabled="busy || !renewForm.accepted" @click="submitRenew">
            Buat Tagihan
          </BaseButton>
        </div>
      </div>
    </div>

    <!-- Nameserver Modal -->
    <div
      v-if="nsModal"
      class="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/60 p-4"
    >
      <div class="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl dark:bg-gray-900">
        <div class="flex items-center justify-between">
          <h3 class="text-base font-semibold text-gray-900 dark:text-white">
            Nameserver {{ nsModal.domain_name }}
          </h3>
          <button type="button" @click="nsModal = null"><X class="h-5 w-5 text-gray-500" /></button>
        </div>
        <select
          v-model="nsForm.dnsMode"
          class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950 dark:text-white"
        >
          <option value="zyad_cloudflare">Auto-DNS Zyad Cloud (Cloudflare)</option>
          <option value="custom_ns">Nameserver Kustom</option>
        </select>
        <div v-if="nsForm.dnsMode === 'custom_ns'" class="space-y-2">
          <input
            v-model="nsForm.ns1"
            type="text"
            placeholder="ns1.example.com"
            class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950 dark:text-white"
          />
          <input
            v-model="nsForm.ns2"
            type="text"
            placeholder="ns2.example.com"
            class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950 dark:text-white"
          />
        </div>
        <div class="flex justify-end gap-2">
          <BaseButton variant="outline" @click="nsModal = null">Batal</BaseButton>
          <BaseButton :disabled="busy" @click="saveNameservers">Simpan</BaseButton>
        </div>
      </div>
    </div>

    <!-- EPP Code Modal -->
    <div
      v-if="authCodeModal"
      class="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/60 p-4"
    >
      <div class="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl dark:bg-gray-900">
        <div class="flex items-center justify-between">
          <h3 class="text-base font-semibold text-gray-900 dark:text-white">
            EPP Auth Code ({{ authCodeModal.domain }})
          </h3>
          <button type="button" @click="authCodeModal = null">
            <X class="h-5 w-5 text-gray-500" />
          </button>
        </div>
        <div
          class="flex items-center justify-between gap-2 rounded-lg bg-gray-100 px-3 py-2.5 font-mono text-sm dark:bg-gray-800"
        >
          <span class="truncate">{{ authCodeModal.code }}</span>
          <button
            type="button"
            class="inline-flex items-center gap-1 text-xs font-sans font-medium text-brand-600"
            @click="copyCode(authCodeModal.code)"
          >
            <Clipboard class="h-4 w-4" />
            Salin
          </button>
        </div>
        <p class="text-xs text-gray-500">
          Gunakan kode ini jika Anda ingin memindahkan domain ke registrar lain. Simpan secara
          rahasia.
        </p>
        <div class="flex justify-end">
          <BaseButton @click="authCodeModal = null">Tutup</BaseButton>
        </div>
      </div>
    </div>
  </BaseCard>
</template>
