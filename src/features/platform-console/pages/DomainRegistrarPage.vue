<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import {
  AlertTriangle,
  Ban,
  Check,
  Globe2,
  Loader2,
  RefreshCw,
  RotateCcw,
  Wallet,
  X,
} from 'lucide-vue-next'

import PageHeader from '@/components/common/PageHeader.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import {
  formatIDR,
  platformDomainRegistrarApi,
  type DomainOrder,
  type DomainStoreTLD,
  type PlatformRegistrarOverview,
} from '@/features/domains/api/domain-store.api'

const overview = ref<PlatformRegistrarOverview | null>(null)
const tlds = ref<DomainStoreTLD[]>([])
const orders = ref<DomainOrder[]>([])
const statusFilter = ref('')
const search = ref('')
const loading = ref(false)
const syncing = ref(false)
const busyId = ref('')
const errorMsg = ref('')
const successMsg = ref('')

const rejectModal = ref<DomainOrder | null>(null)
const rejectForm = reactive({
  reason: '',
  refundMethod: 'settlement_balance' as 'settlement_balance' | 'manual_transfer',
  refundReference: '',
})

const isRejectOrderPaid = computed(
  () => rejectModal.value != null && rejectModal.value.status !== 'pending_payment',
)

const edits = reactive<
  Record<
    string,
    {
      enabled: boolean
      markup_type: 'flat' | 'percent'
      markup_value: number
      min_sld_length: number
    }
  >
>({})

function extractErr(err: unknown) {
  if (typeof err === 'object' && err && 'response' in err) {
    const r = (err as { response?: { data?: { message?: string } } }).response
    if (r?.data?.message) return r.data.message
  }
  return err instanceof Error ? err.message : 'Request gagal diproses.'
}

async function loadAll() {
  loading.value = true
  errorMsg.value = ''
  try {
    const [ovRes, tldRes, ordRes] = await Promise.all([
      platformDomainRegistrarApi.overview(),
      platformDomainRegistrarApi.listTlds(),
      platformDomainRegistrarApi.listOrders({
        status: statusFilter.value || undefined,
        search: search.value || undefined,
        page: 1,
        per_page: 30,
      }),
    ])
    overview.value = ovRes
    tlds.value = tldRes ?? []
    orders.value = ordRes?.items ?? []
    for (const t of tlds.value) {
      edits[t.tld] = {
        enabled: t.enabled,
        markup_type: t.markup_type ?? 'flat',
        markup_value: t.markup_value ?? 25000,
        min_sld_length: t.min_sld_length,
      }
    }
  } catch (err) {
    errorMsg.value = extractErr(err)
  } finally {
    loading.value = false
  }
}

async function syncCosts() {
  syncing.value = true
  errorMsg.value = ''
  successMsg.value = ''
  try {
    const res = await platformDomainRegistrarApi.syncCosts()
    successMsg.value = `Harga modal berhasil disinkronkan untuk ${res.synced} TLD.`
    await loadAll()
  } catch (err) {
    errorMsg.value = extractErr(err)
  } finally {
    syncing.value = false
  }
}

async function saveTld(tld: string) {
  const e = edits[tld]
  if (!e) return
  busyId.value = tld
  errorMsg.value = ''
  successMsg.value = ''
  try {
    await platformDomainRegistrarApi.updateTld(tld, {
      enabled: e.enabled,
      markup_type: e.markup_type,
      markup_value: Number(e.markup_value),
      min_sld_length: Number(e.min_sld_length),
    })
    successMsg.value = `Konfigurasi ${tld} berhasil disimpan.`
    await loadAll()
  } catch (err) {
    errorMsg.value = extractErr(err)
  } finally {
    busyId.value = ''
  }
}

async function retryOrder(orderId: string) {
  busyId.value = orderId
  errorMsg.value = ''
  successMsg.value = ''
  try {
    const res = await platformDomainRegistrarApi.retryOrder(orderId)
    successMsg.value = `Order ${res.domain_name} kini berstatus: ${res.status}.`
    await loadAll()
  } catch (err) {
    errorMsg.value = extractErr(err)
  } finally {
    busyId.value = ''
  }
}

function openRejectModal(ord: DomainOrder) {
  rejectModal.value = ord
  rejectForm.reason = ''
  rejectForm.refundMethod = 'settlement_balance'
  rejectForm.refundReference = ''
}

async function submitRejectOrder() {
  if (!rejectModal.value) return
  const reason = rejectForm.reason.trim()
  if (reason.length < 3) {
    errorMsg.value = 'Alasan penolakan atau pembatalan wajib diisi minimal 3 karakter.'
    return
  }
  const ord = rejectModal.value
  busyId.value = ord.id
  errorMsg.value = ''
  successMsg.value = ''
  try {
    const res = await platformDomainRegistrarApi.cancelOrder(ord.id, {
      reason,
      refund_method: ord.status === 'pending_payment' ? undefined : rejectForm.refundMethod,
      refund_reference:
        ord.status !== 'pending_payment' && rejectForm.refundMethod === 'manual_transfer'
          ? rejectForm.refundReference.trim() || undefined
          : undefined,
    })
    rejectModal.value = null
    if (res.status === 'refunded') {
      successMsg.value =
        rejectForm.refundMethod === 'settlement_balance'
          ? `Order ${res.domain_name} ditolak dan ${formatIDR(res.sell_price_idr)} dikreditkan otomatis ke Saldo Organisasi tenant.`
          : `Order ${res.domain_name} ditolak dan ditandai refund manual.`
    } else {
      successMsg.value = `Order ${res.domain_name} berhasil dibatalkan.`
    }
    await loadAll()
  } catch (err) {
    errorMsg.value = extractErr(err)
  } finally {
    busyId.value = ''
  }
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && rejectModal.value) {
    rejectModal.value = null
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  void loadAll()
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="Reseller Domain"
      description="Pantau saldo deposit IDCloudHost, atur markup harga per TLD, dan proses ulang order domain."
    >
      <BaseButton variant="outline" :disabled="syncing" @click="syncCosts">
        <Loader2 v-if="syncing" class="h-4 w-4 animate-spin" />
        <RefreshCw v-else class="h-4 w-4" />
        Sinkron Harga Modal
      </BaseButton>
      <BaseButton variant="outline" :disabled="loading" @click="loadAll"> Refresh </BaseButton>
    </PageHeader>

    <div
      v-if="errorMsg"
      class="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
    >
      {{ errorMsg }}
    </div>
    <div
      v-if="successMsg"
      class="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
    >
      {{ successMsg }}
    </div>

    <!-- Action Needed Banner -->
    <div
      v-if="
        overview &&
        (overview.balance_low ||
          overview.awaiting_balance_count > 0 ||
          overview.provisioning_failed_count > 0)
      "
      class="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
    >
      <AlertTriangle class="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
      <div class="space-y-1">
        <p class="font-semibold">Perlu perhatian operasional registrar</p>
        <p v-if="overview.balance_low">
          Saldo tersedia {{ formatIDR(overview.available_balance_idr) }} berada di bawah ambang
          batas {{ formatIDR(overview.min_balance_alert_idr) }}.
        </p>
        <p v-if="overview.awaiting_balance_count > 0">
          Terdapat {{ overview.awaiting_balance_count }} order menunggu saldo deposit. Setelah
          top-up di portal IDCloudHost, klik <strong>Proses Ulang</strong> pada tabel antrean di
          bawah.
        </p>
        <p v-if="overview.provisioning_failed_count > 0">
          Terdapat {{ overview.provisioning_failed_count }} order gagal provisioning yang perlu
          ditinjau.
        </p>
        <p v-if="(overview.pending_docs_count ?? 0) > 0">
          Terdapat {{ overview.pending_docs_count }} domain berstatus menunggu verifikasi dokumen
          KYC PANDI.
        </p>
      </div>
    </div>

    <!-- KPI strip -->
    <div v-if="overview" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <BaseCard class="!p-4">
        <div class="flex items-center gap-3">
          <span class="grid size-10 place-items-center rounded-lg bg-brand-50 text-brand-600">
            <Wallet class="h-5 w-5" />
          </span>
          <div>
            <p class="text-xs text-gray-500">Saldo Deposit ({{ overview.driver }})</p>
            <p class="text-xl font-bold text-gray-900 dark:text-white">
              {{ formatIDR(overview.available_balance_idr) }}
            </p>
          </div>
        </div>
      </BaseCard>
      <BaseCard class="!p-4">
        <p class="text-xs text-gray-500">Menunggu Saldo / Gagal</p>
        <p class="mt-1 text-2xl font-bold text-gray-900 dark:text-white">
          {{ overview.awaiting_balance_count + overview.provisioning_failed_count }}
        </p>
      </BaseCard>
      <BaseCard class="!p-4">
        <div class="flex items-center gap-3">
          <span class="grid size-10 place-items-center rounded-lg bg-emerald-50 text-emerald-600">
            <Globe2 class="h-5 w-5" />
          </span>
          <div>
            <p class="text-xs text-gray-500">Domain Aktif</p>
            <p class="text-2xl font-bold text-gray-900 dark:text-white">
              {{ overview.active_registrations_count }}
            </p>
          </div>
        </div>
      </BaseCard>
      <BaseCard class="!p-4">
        <p class="text-xs text-gray-500">Kedaluwarsa ≤ 30 Hari</p>
        <p class="mt-1 text-2xl font-bold text-gray-900 dark:text-white">
          {{ overview.expiring_soon_count }}
        </p>
      </BaseCard>
    </div>

    <!-- Order queue -->
    <BaseCard class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 class="text-base font-semibold text-gray-900 dark:text-white">Antrean Order Domain</h2>
        <div class="flex flex-wrap items-center gap-2">
          <select
            v-model="statusFilter"
            class="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm dark:border-gray-700 dark:bg-gray-950 dark:text-white"
            @change="loadAll"
          >
            <option value="">Semua status</option>
            <option value="awaiting_balance">Menunggu Saldo</option>
            <option value="pending_docs">Menunggu Dokumen KYC</option>
            <option value="provisioning_failed">Gagal Provisioning</option>
            <option value="paid">Lunas (Antrean)</option>
            <option value="pending_payment">Menunggu Pembayaran</option>
            <option value="completed">Selesai</option>
            <option value="cancelled">Dibatalkan</option>
            <option value="refunded">Dikembalikan (Refund)</option>
          </select>
          <input
            v-model="search"
            type="search"
            placeholder="Cari domain atau tenant..."
            class="rounded-lg border border-gray-300 px-3 py-1.5 text-sm dark:border-gray-700 dark:bg-gray-950 dark:text-white"
            @keyup.enter="loadAll"
          />
        </div>
      </div>

      <div v-if="orders.length > 0" class="overflow-x-auto">
        <table class="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
          <thead>
            <tr class="text-left text-xs font-medium uppercase text-gray-500">
              <th class="py-2 pr-4">Domain</th>
              <th class="py-2 pr-4">Tenant</th>
              <th class="py-2 pr-4">Modal / Jual</th>
              <th class="py-2 pr-4">Status</th>
              <th class="py-2 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-800/70">
            <tr v-for="ord in orders" :key="ord.id">
              <td class="py-3 pr-4">
                <p class="font-semibold text-gray-900 dark:text-white">{{ ord.domain_name }}</p>
                <p class="text-xs text-gray-500">{{ ord.action }} · {{ ord.period_years }} thn</p>
              </td>
              <td class="py-3 pr-4 text-gray-700 dark:text-gray-300">
                {{ ord.organization_name || ord.organization_id }}
              </td>
              <td class="py-3 pr-4">
                <p class="text-xs text-gray-500">
                  Modal: {{ formatIDR(ord.cost_grand_total_idr) }}
                </p>
                <p class="font-medium text-gray-900 dark:text-white">
                  Jual: {{ formatIDR(ord.sell_price_idr) }}
                </p>
              </td>
              <td class="py-3 pr-4">
                <span
                  class="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-800 dark:bg-gray-800 dark:text-gray-200"
                >
                  {{ ord.status }}
                </span>
                <p v-if="ord.last_error" class="mt-1 max-w-xs truncate text-xs text-red-600">
                  {{ ord.last_error }}
                </p>
              </td>
              <td class="py-3 text-right">
                <div class="inline-flex flex-wrap justify-end gap-1.5">
                  <BaseButton
                    v-if="
                      ord.status === 'awaiting_balance' ||
                      ord.status === 'provisioning_failed' ||
                      ord.status === 'paid'
                    "
                    size="sm"
                    :disabled="busyId === ord.id"
                    @click="retryOrder(ord.id)"
                  >
                    <Loader2 v-if="busyId === ord.id" class="h-3.5 w-3.5 animate-spin" />
                    <RotateCcw v-else class="h-3.5 w-3.5" />
                    Proses Ulang
                  </BaseButton>
                  <BaseButton
                    v-if="
                      ord.status === 'pending_payment' ||
                      ord.status === 'awaiting_balance' ||
                      ord.status === 'provisioning_failed' ||
                      ord.status === 'paid'
                    "
                    size="sm"
                    variant="outline"
                    :disabled="busyId === ord.id"
                    @click="openRejectModal(ord)"
                  >
                    <Ban class="h-3.5 w-3.5" />
                    {{ ord.status === 'pending_payment' ? 'Batalkan' : 'Tolak & Refund' }}
                  </BaseButton>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-else class="py-6 text-center text-sm text-gray-500">Belum ada order domain.</p>
    </BaseCard>

    <!-- TLD Catalog & Markup -->
    <BaseCard class="space-y-4">
      <div>
        <h2 class="text-base font-semibold text-gray-900 dark:text-white">
          Katalog TLD & Aturan Markup
        </h2>
        <p class="text-xs text-gray-500">
          Untuk tipe Persen, isi dalam basis point (1000 = 10%, 1500 = 15%). TLD bertanda Perlu KYC
          meminta dokumen verifikasi PANDI setelah tenant menyelesaikan pembayaran.
        </p>
      </div>
      <div class="overflow-x-auto">
        <table class="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
          <thead>
            <tr class="text-left text-xs font-medium uppercase text-gray-500">
              <th class="py-2 pr-3">TLD</th>
              <th class="py-2 pr-3">Aktif</th>
              <th class="py-2 pr-3">Modal Terakhir</th>
              <th class="py-2 pr-3">Tipe Markup</th>
              <th class="py-2 pr-3">Nilai Markup</th>
              <th class="py-2 pr-3">Est. Harga Jual</th>
              <th class="py-2 text-right">Simpan</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-800/70">
            <tr v-for="t in tlds" :key="t.tld">
              <td class="py-2.5 pr-3 font-semibold text-gray-900 dark:text-white">
                {{ t.tld }}
                <span
                  v-if="t.requires_documents"
                  class="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                >
                  Perlu KYC
                </span>
              </td>
              <td class="py-2.5 pr-3">
                <input v-if="edits[t.tld]" v-model="edits[t.tld]!.enabled" type="checkbox" />
              </td>
              <td class="py-2.5 pr-3 text-gray-600 dark:text-gray-300">
                {{ formatIDR(t.cached_register_cost_idr) }}
              </td>
              <td class="py-2.5 pr-3">
                <select
                  v-if="edits[t.tld]"
                  v-model="edits[t.tld]!.markup_type"
                  class="rounded border border-gray-300 bg-white px-2 py-1 text-xs dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                >
                  <option value="flat">Flat (Rp)</option>
                  <option value="percent">Persen (bps)</option>
                </select>
              </td>
              <td class="py-2.5 pr-3">
                <input
                  v-if="edits[t.tld]"
                  v-model.number="edits[t.tld]!.markup_value"
                  type="number"
                  min="0"
                  class="w-28 rounded border border-gray-300 px-2 py-1 text-xs dark:border-gray-700 dark:bg-gray-950 dark:text-white"
                />
              </td>
              <td class="py-2.5 pr-3 font-medium text-gray-900 dark:text-white">
                {{ formatIDR(t.estimated_sell_price_idr) }}
              </td>
              <td class="py-2.5 text-right">
                <BaseButton
                  size="sm"
                  variant="outline"
                  :disabled="busyId === t.tld"
                  @click="saveTld(t.tld)"
                >
                  <Check class="h-3.5 w-3.5" />
                  Simpan
                </BaseButton>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </BaseCard>

    <!-- Reject / Cancel Order Modal -->
    <div
      v-if="rejectModal"
      class="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reject-order-title"
    >
      <div class="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-xl dark:bg-gray-900">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h3
              id="reject-order-title"
              class="text-base font-semibold text-gray-900 dark:text-white"
            >
              {{ isRejectOrderPaid ? 'Tolak Pengajuan & Refund Dana' : 'Batalkan Order Domain' }}
            </h3>
            <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
              {{ rejectModal.domain_name }} ·
              {{ rejectModal.organization_name || rejectModal.organization_id }} ·
              {{ formatIDR(rejectModal.sell_price_idr) }}
            </p>
          </div>
          <button
            type="button"
            class="grid size-10 shrink-0 place-items-center rounded-lg text-gray-500 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-brand-500 dark:hover:bg-gray-800"
            aria-label="Tutup modal tolak order"
            @click="rejectModal = null"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <div v-if="isRejectOrderPaid" class="space-y-2.5">
          <p class="text-xs font-semibold text-gray-700 dark:text-gray-300">
            Metode Pengembalian Dana ({{ formatIDR(rejectModal.sell_price_idr) }})
          </p>
          <label
            class="flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-sm"
            :class="
              rejectForm.refundMethod === 'settlement_balance'
                ? 'border-brand-500 bg-brand-50/40 dark:bg-brand-950/20'
                : 'border-gray-200 dark:border-gray-800'
            "
          >
            <input
              v-model="rejectForm.refundMethod"
              type="radio"
              value="settlement_balance"
              class="mt-1"
            />
            <span>
              <span class="block font-medium text-gray-900 dark:text-white">
                Kredit ke Saldo Organisasi (Otomatis)
              </span>
              <span class="text-xs text-gray-500 dark:text-gray-400">
                Dana langsung tercatat sebagai penyesuaian positif di Saldo Organisasi tenant untuk
                dicairkan ke rekening payout.
              </span>
            </span>
          </label>
          <label
            class="flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-sm"
            :class="
              rejectForm.refundMethod === 'manual_transfer'
                ? 'border-brand-500 bg-brand-50/40 dark:bg-brand-950/20'
                : 'border-gray-200 dark:border-gray-800'
            "
          >
            <input
              v-model="rejectForm.refundMethod"
              type="radio"
              value="manual_transfer"
              class="mt-1"
            />
            <span>
              <span class="block font-medium text-gray-900 dark:text-white">
                Refund Manual (Transfer Bank)
              </span>
              <span class="text-xs text-gray-500 dark:text-gray-400">
                Order ditandai refunded tanpa mengubah ledger saldo; pengembalian dana diproses via
                transfer bank manual oleh tim finance.
              </span>
            </span>
          </label>
          <label
            v-if="rejectForm.refundMethod === 'manual_transfer'"
            class="block space-y-1 text-xs font-medium text-gray-700 dark:text-gray-300"
          >
            <span>Referensi transfer / catatan finance (opsional)</span>
            <input
              v-model="rejectForm.refundReference"
              type="text"
              maxlength="120"
              placeholder="Misal: TRF-BCA-20261224-01"
              class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950 dark:text-white"
            />
          </label>
        </div>

        <label class="block space-y-1 text-xs font-medium text-gray-700 dark:text-gray-300">
          <span>Alasan penolakan / pembatalan (wajib)</span>
          <textarea
            v-model="rejectForm.reason"
            rows="3"
            maxlength="300"
            placeholder="Jelaskan alasan pembatalan atau penolakan pengajuan domain ini"
            class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
          />
        </label>

        <div class="flex justify-end gap-2 pt-1">
          <BaseButton variant="outline" class="min-h-[44px]" @click="rejectModal = null">
            Batal
          </BaseButton>
          <BaseButton
            class="min-h-[44px]"
            :disabled="busyId === rejectModal.id || rejectForm.reason.trim().length < 3"
            @click="submitRejectOrder"
          >
            <Loader2 v-if="busyId === rejectModal.id" class="h-4 w-4 animate-spin" />
            <Ban v-else class="h-4 w-4" />
            {{ isRejectOrderPaid ? 'Tolak & Proses Refund' : 'Batalkan Order' }}
          </BaseButton>
        </div>
      </div>
    </div>
  </div>
</template>
