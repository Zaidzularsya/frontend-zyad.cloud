<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { AlertTriangle, Check, Globe2, Loader2, RefreshCw, RotateCcw, Wallet } from 'lucide-vue-next'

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

const edits = reactive<
  Record<
    string,
    { enabled: boolean; markup_type: 'flat' | 'percent'; markup_value: number; min_sld_length: number }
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

onMounted(loadAll)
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
      <BaseButton variant="outline" :disabled="loading" @click="loadAll">
        Refresh
      </BaseButton>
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
          Saldo tersedia {{ formatIDR(overview.available_balance_idr) }} berada di bawah ambang batas
          {{ formatIDR(overview.min_balance_alert_idr) }}.
        </p>
        <p v-if="overview.awaiting_balance_count > 0">
          Terdapat {{ overview.awaiting_balance_count }} order menunggu saldo deposit. Setelah top-up
          di portal IDCloudHost, klik <strong>Proses Ulang</strong> pada tabel antrean di bawah.
        </p>
        <p v-if="overview.provisioning_failed_count > 0">
          Terdapat {{ overview.provisioning_failed_count }} order gagal provisioning yang perlu
          ditinjau.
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
            <option value="provisioning_failed">Gagal Provisioning</option>
            <option value="paid">Lunas (Antrean)</option>
            <option value="pending_payment">Menunggu Pembayaran</option>
            <option value="completed">Selesai</option>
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
                <p class="text-xs text-gray-500">Modal: {{ formatIDR(ord.cost_grand_total_idr) }}</p>
                <p class="font-medium text-gray-900 dark:text-white">
                  Jual: {{ formatIDR(ord.sell_price_idr) }}
                </p>
              </td>
              <td class="py-3 pr-4">
                <span class="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-800 dark:bg-gray-800 dark:text-gray-200">
                  {{ ord.status }}
                </span>
                <p v-if="ord.last_error" class="mt-1 max-w-xs truncate text-xs text-red-600">
                  {{ ord.last_error }}
                </p>
              </td>
              <td class="py-3 text-right">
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
          Untuk tipe Persen, isi dalam basis point (1000 = 10%, 1500 = 15%). TLD berdokumen KYC
          disiapkan untuk Fase 2.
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
                  class="ml-1 rounded bg-gray-100 px-1.5 py-0.5 text-[11px] font-normal text-gray-500 dark:bg-gray-800"
                >
                  KYC Fase 2
                </span>
              </td>
              <td class="py-2.5 pr-3">
                <input
                  v-if="edits[t.tld]"
                  v-model="edits[t.tld]!.enabled"
                  type="checkbox"
                  :disabled="t.requires_documents"
                />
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
  </div>
</template>
