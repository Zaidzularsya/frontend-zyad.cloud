<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import {
  CheckCircle2,
  ExternalLink,
  Globe2,
  Loader2,
  Search,
  ShieldCheck,
  X,
} from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import {
  domainStoreApi,
  formatIDR,
  type DomainCheckItem,
  type DomainOrder,
  type DomainStoreTLD,
  type RegistrantProfile,
} from '@/features/domains/api/domain-store.api'

const props = defineProps<{
  open: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'ordered', order: DomainOrder): void
}>()

const step = ref<'search' | 'checkout' | 'payment'>('search')
const tlds = ref<DomainStoreTLD[]>([])
const profiles = ref<RegistrantProfile[]>([])
const query = ref('')
const checking = ref(false)
const submitting = ref(false)
const errorMsg = ref('')
const results = ref<DomainCheckItem[]>([])
const selectedItem = ref<DomainCheckItem | null>(null)
const createdOrder = ref<DomainOrder | null>(null)

const checkoutForm = reactive({
  periodYears: 1,
  dnsMode: 'zyad_cloudflare' as 'zyad_cloudflare' | 'custom_ns',
  customNS1: '',
  customNS2: '',
  selectedProfileId: '',
  useNewProfile: false,
  contactType: 'organization' as 'individual' | 'organization',
  name: '',
  organizationName: '',
  email: '',
  phone: '',
  street: '',
  city: '',
  state: '',
  postalCode: '',
  acceptedNonRefundable: false,
})

const totalEstimate = computed(() => {
  if (!selectedItem.value?.sell_price_idr) return 0
  return selectedItem.value.sell_price_idr * checkoutForm.periodYears
})

function extractErr(err: unknown) {
  if (typeof err === 'object' && err && 'response' in err) {
    const r = (err as { response?: { data?: { message?: string } } }).response
    if (r?.data?.message) return r.data.message
  }
  return err instanceof Error ? err.message : 'Permintaan gagal diproses.'
}

async function initData() {
  errorMsg.value = ''
  try {
    const [tldRes, profRes] = await Promise.all([
      domainStoreApi.listTlds(),
      domainStoreApi.listRegistrantProfiles(),
    ])
    tlds.value = tldRes ?? []
    profiles.value = profRes ?? []
    const firstProfile = profiles.value[0]
    if (firstProfile) {
      checkoutForm.selectedProfileId = firstProfile.id
      checkoutForm.useNewProfile = false
    } else {
      checkoutForm.useNewProfile = true
    }
  } catch (err) {
    errorMsg.value = extractErr(err)
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      step.value = 'search'
      selectedItem.value = null
      createdOrder.value = null
      checkoutForm.acceptedNonRefundable = false
      void initData()
    }
  },
)

async function runSearch() {
  const q = query.value.trim()
  if (!q) {
    errorMsg.value = 'Masukkan nama domain yang ingin Anda cari.'
    return
  }
  checking.value = true
  errorMsg.value = ''
  try {
    const res = await domainStoreApi.checkDomains({ query: q })
    results.value = res ?? []
  } catch (err) {
    errorMsg.value = extractErr(err)
  } finally {
    checking.value = false
  }
}

function chooseDomain(item: DomainCheckItem) {
  selectedItem.value = item
  checkoutForm.periodYears = item.min_years || 1
  checkoutForm.acceptedNonRefundable = false
  errorMsg.value = ''
  step.value = 'checkout'
}

async function submitOrder() {
  if (!selectedItem.value) return
  if (!checkoutForm.acceptedNonRefundable) {
    errorMsg.value = 'Centang persetujuan kebijakan non-refundable terlebih dahulu.'
    return
  }
  submitting.value = true
  errorMsg.value = ''
  try {
    const payload: Parameters<typeof domainStoreApi.createRegisterOrder>[0] = {
      domain_name: selectedItem.value.domain,
      period_years: checkoutForm.periodYears,
      dns_mode: checkoutForm.dnsMode,
      accepted_non_refundable: true,
    }
    if (checkoutForm.dnsMode === 'custom_ns') {
      payload.custom_nameservers = [checkoutForm.customNS1, checkoutForm.customNS2]
        .map((s) => s.trim())
        .filter(Boolean)
    }
    if (!checkoutForm.useNewProfile && checkoutForm.selectedProfileId) {
      payload.registrant_profile_id = checkoutForm.selectedProfileId
    } else {
      payload.registrant_profile = {
        contact_type: checkoutForm.contactType,
        name: checkoutForm.name.trim(),
        organization_name: checkoutForm.organizationName.trim(),
        email: checkoutForm.email.trim(),
        phone: checkoutForm.phone.trim(),
        street: checkoutForm.street.trim(),
        city: checkoutForm.city.trim(),
        state: checkoutForm.state.trim(),
        postal_code: checkoutForm.postalCode.trim(),
        country_code: 'ID',
        is_default: true,
      }
    }

    const res = await domainStoreApi.createRegisterOrder(payload)
    createdOrder.value = res
    step.value = 'payment'
    emit('ordered', res)
  } catch (err) {
    errorMsg.value = extractErr(err)
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div
    v-if="open"
    class="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/60 p-4"
    role="dialog"
    aria-modal="true"
    aria-labelledby="buy-domain-title"
  >
    <div
      class="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl dark:border-gray-800 dark:bg-gray-900"
    >
      <div
        class="flex items-center justify-between border-b border-gray-200 px-6 py-4 dark:border-gray-800"
      >
        <div>
          <h2 id="buy-domain-title" class="text-lg font-semibold text-gray-900 dark:text-white">
            Beli Domain Baru
          </h2>
          <p class="text-xs text-gray-500 dark:text-gray-400">
            Domain yang dibeli langsung tersambung ke situs Anda dengan HTTPS otomatis.
          </p>
        </div>
        <button
          type="button"
          class="grid size-10 place-items-center rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
          aria-label="Tutup"
          @click="emit('close')"
        >
          <X class="h-5 w-5" />
        </button>
      </div>

      <div class="flex-1 space-y-5 overflow-y-auto px-6 py-5">
        <div
          v-if="errorMsg"
          class="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          {{ errorMsg }}
        </div>

        <!-- Step 1: Search -->
        <template v-if="step === 'search'">
          <form class="flex flex-col gap-3 sm:flex-row" @submit.prevent="runSearch">
            <label class="relative flex-1">
              <Search
                class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
              />
              <input
                v-model="query"
                type="text"
                placeholder="Ketik nama usaha atau domain, mis. usahakita atau usahakita.id"
                class="w-full rounded-lg border border-gray-300 bg-white py-2.5 pl-9 pr-3 text-sm text-gray-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              />
            </label>
            <BaseButton type="submit" :disabled="checking" class="min-h-[42px]">
              <Loader2 v-if="checking" class="h-4 w-4 animate-spin" />
              <Search v-else class="h-4 w-4" />
              Cek Ketersediaan
            </BaseButton>
          </form>

          <div v-if="tlds.length > 0" class="flex flex-wrap gap-2">
            <span
              v-for="t in tlds"
              :key="t.tld"
              class="inline-flex items-center gap-1 rounded-md border border-gray-200 bg-gray-50 px-2.5 py-1 text-xs font-medium text-gray-700 dark:border-gray-800 dark:bg-gray-800/70 dark:text-gray-300"
            >
              <span>{{ t.tld }}</span>
              <span
                v-if="t.requires_documents"
                class="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300"
              >
                KYC
              </span>
              <span v-if="t.estimated_sell_price_idr" class="text-gray-500 dark:text-gray-400">
                mulai {{ formatIDR(t.estimated_sell_price_idr) }}
              </span>
            </span>
          </div>

          <div
            v-if="results.length > 0"
            class="divide-y divide-gray-200 rounded-xl border border-gray-200 dark:divide-gray-800 dark:border-gray-800"
          >
            <div
              v-for="item in results"
              :key="item.domain"
              class="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <Globe2 class="h-4 w-4 shrink-0 text-brand-600" />
                  <span class="truncate font-semibold text-gray-900 dark:text-white">
                    {{ item.domain }}
                  </span>
                  <span
                    v-if="item.purchasable"
                    class="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                  >
                    Tersedia
                  </span>
                  <span
                    v-if="item.purchasable && item.requires_documents"
                    class="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                  >
                    Perlu KYC
                  </span>
                  <span
                    v-else-if="item.is_premium"
                    class="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                  >
                    Premium
                  </span>
                  <span
                    v-else
                    class="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-400"
                  >
                    Tidak Tersedia
                  </span>
                </div>
                <p
                  v-if="!item.purchasable && item.description"
                  class="mt-0.5 text-xs text-gray-500"
                >
                  {{ item.description }}
                </p>
              </div>
              <div class="flex items-center gap-3">
                <div v-if="item.purchasable" class="text-right">
                  <p class="text-sm font-bold text-gray-900 dark:text-white">
                    {{ formatIDR(item.sell_price_idr) }}
                  </p>
                  <p class="text-xs text-gray-500">/ tahun</p>
                </div>
                <BaseButton v-if="item.purchasable" size="sm" @click="chooseDomain(item)">
                  Pilih
                </BaseButton>
              </div>
            </div>
          </div>

          <div
            v-else-if="!checking"
            class="rounded-xl border border-dashed border-gray-300 px-4 py-8 text-center text-sm text-gray-500 dark:border-gray-700 dark:text-gray-400"
          >
            Cari nama domain pilihan Anda untuk melihat ketersediaan dan harga final dalam Rupiah.
          </div>
        </template>

        <!-- Step 2: Registrant & DNS -->
        <template v-else-if="step === 'checkout' && selectedItem">
          <div
            class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50/50 p-4 dark:border-brand-900/50 dark:bg-brand-950/30"
          >
            <div>
              <p class="text-xs font-medium text-brand-700 dark:text-brand-300">Domain dipilih</p>
              <p class="text-base font-bold text-gray-900 dark:text-white">
                {{ selectedItem.domain }}
              </p>
            </div>
            <div class="flex items-center gap-3">
              <select
                v-model.number="checkoutForm.periodYears"
                class="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white"
              >
                <option v-for="yr in selectedItem.max_years" :key="yr" :value="yr">
                  {{ yr }} tahun
                </option>
              </select>
              <div class="text-right">
                <p class="text-sm font-bold text-gray-900 dark:text-white">
                  {{ formatIDR(totalEstimate) }}
                </p>
                <p class="text-xs text-gray-500">Termasuk PPN</p>
              </div>
            </div>
          </div>

          <div
            v-if="selectedItem.requires_documents"
            class="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"
          >
            <p class="font-semibold">Syarat Dokumen KYC PANDI untuk {{ selectedItem.tld }}</p>
            <p>
              Setelah pembayaran lunas, Anda perlu mengunggah dokumen berikut di halaman
              <strong>Domain Saya</strong> agar domain dapat diverifikasi dan diaktifkan:
            </p>
            <ul
              v-if="selectedItem.required_doc_types && selectedItem.required_doc_types.length > 0"
              class="list-disc space-y-0.5 pl-5"
            >
              <li v-for="dt in selectedItem.required_doc_types" :key="dt.code">
                {{ dt.label }} (PDF/JPG/PNG, maks {{ dt.max_size_mb || 10 }} MB)
              </li>
            </ul>
          </div>

          <div class="space-y-3">
            <h3 class="text-sm font-semibold text-gray-900 dark:text-white">
              Pengaturan DNS & HTTPS
            </h3>
            <div class="grid gap-3 sm:grid-cols-2">
              <label
                class="flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-sm"
                :class="
                  checkoutForm.dnsMode === 'zyad_cloudflare'
                    ? 'border-brand-500 bg-brand-50/40 dark:bg-brand-950/20'
                    : 'border-gray-200 dark:border-gray-800'
                "
              >
                <input
                  v-model="checkoutForm.dnsMode"
                  type="radio"
                  value="zyad_cloudflare"
                  class="mt-1"
                />
                <span>
                  <span class="block font-medium text-gray-900 dark:text-white">
                    Otomatis ke Zyad Cloud
                  </span>
                  <span class="text-xs text-gray-500">
                    DNS dan sertifikat HTTPS diatur otomatis begitu pembayaran lunas.
                  </span>
                </span>
              </label>
              <label
                class="flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-sm"
                :class="
                  checkoutForm.dnsMode === 'custom_ns'
                    ? 'border-brand-500 bg-brand-50/40 dark:bg-brand-950/20'
                    : 'border-gray-200 dark:border-gray-800'
                "
              >
                <input v-model="checkoutForm.dnsMode" type="radio" value="custom_ns" class="mt-1" />
                <span>
                  <span class="block font-medium text-gray-900 dark:text-white">
                    Nameserver Kustom
                  </span>
                  <span class="text-xs text-gray-500">
                    Gunakan nameserver DNS sendiri (minimal 2 host).
                  </span>
                </span>
              </label>
            </div>
            <div v-if="checkoutForm.dnsMode === 'custom_ns'" class="grid gap-3 sm:grid-cols-2">
              <input
                v-model="checkoutForm.customNS1"
                type="text"
                placeholder="ns1.example.com"
                class="rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              />
              <input
                v-model="checkoutForm.customNS2"
                type="text"
                placeholder="ns2.example.com"
                class="rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              />
            </div>
          </div>

          <div class="space-y-3">
            <div class="flex items-center justify-between">
              <h3 class="text-sm font-semibold text-gray-900 dark:text-white">
                Data Pemilik Domain (WHOIS)
              </h3>
              <button
                v-if="profiles.length > 0"
                type="button"
                class="text-xs font-medium text-brand-600 hover:underline"
                @click="checkoutForm.useNewProfile = !checkoutForm.useNewProfile"
              >
                {{ checkoutForm.useNewProfile ? 'Pilih profil tersimpan' : '+ Profil baru' }}
              </button>
            </div>

            <select
              v-if="!checkoutForm.useNewProfile && profiles.length > 0"
              v-model="checkoutForm.selectedProfileId"
              class="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950 dark:text-white"
            >
              <option v-for="p in profiles" :key="p.id" :value="p.id">
                {{ p.name }} ({{ p.organization_name || p.email }}) - {{ p.city }}
              </option>
            </select>

            <div v-else class="grid gap-3 sm:grid-cols-2">
              <select
                v-model="checkoutForm.contactType"
                class="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              >
                <option value="organization">Perusahaan / Organisasi</option>
                <option value="individual">Perorangan</option>
              </select>
              <input
                v-model="checkoutForm.name"
                type="text"
                placeholder="Nama lengkap penanggung jawab"
                class="rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              />
              <input
                v-model="checkoutForm.organizationName"
                type="text"
                placeholder="Nama perusahaan / usaha (opsional)"
                class="rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              />
              <input
                v-model="checkoutForm.email"
                type="email"
                placeholder="Email aktif (untuk verifikasi ICANN)"
                class="rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              />
              <input
                v-model="checkoutForm.phone"
                type="text"
                placeholder="Nomor telepon / WhatsApp (+62...)"
                class="rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              />
              <input
                v-model="checkoutForm.city"
                type="text"
                placeholder="Kota / Kabupaten"
                class="rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              />
              <input
                v-model="checkoutForm.street"
                type="text"
                placeholder="Alamat lengkap jalan"
                class="rounded-lg border border-gray-300 px-3 py-2 text-sm sm:col-span-2 dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              />
              <input
                v-model="checkoutForm.state"
                type="text"
                placeholder="Provinsi"
                class="rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              />
              <input
                v-model="checkoutForm.postalCode"
                type="text"
                placeholder="Kode pos"
                class="rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              />
            </div>
          </div>

          <label
            class="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200"
          >
            <input v-model="checkoutForm.acceptedNonRefundable" type="checkbox" class="mt-0.5" />
            <span>
              Saya memahami bahwa pendaftaran nama domain ke registry bersifat final dan tidak dapat
              dibatalkan atau dikembalikan dananya setelah diproses.
            </span>
          </label>
        </template>

        <!-- Step 3: Payment Ready -->
        <template v-else-if="step === 'payment' && createdOrder">
          <div class="space-y-4 py-4 text-center">
            <span
              class="mx-auto grid size-12 place-items-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
            >
              <CheckCircle2 class="h-6 w-6" />
            </span>
            <div>
              <h3 class="text-base font-semibold text-gray-900 dark:text-white">
                Pesanan Domain Berhasil Dibuat
              </h3>
              <p class="mt-1 text-sm text-gray-500">
                Selesaikan pembayaran sebesar
                <strong class="text-gray-900 dark:text-white">{{
                  formatIDR(createdOrder.sell_price_idr)
                }}</strong>
                untuk mengaktifkan <strong>{{ createdOrder.domain_name }}</strong
                >.
              </p>
              <p
                v-if="selectedItem?.requires_documents"
                class="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200"
              >
                Setelah pembayaran berhasil, kembali ke halaman <strong>Domain Saya</strong> lalu
                klik <strong>Unggah KYC</strong> untuk melengkapi dokumen verifikasi
                {{ selectedItem.tld }}.
              </p>
            </div>
            <div class="flex flex-wrap justify-center gap-3">
              <a
                v-if="createdOrder.payment_url"
                :href="createdOrder.payment_url"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-700"
              >
                Bayar Sekarang
                <ExternalLink class="h-4 w-4" />
              </a>
              <BaseButton variant="outline" @click="emit('close')">Tutup</BaseButton>
            </div>
          </div>
        </template>
      </div>

      <div
        v-if="step === 'checkout'"
        class="flex items-center justify-between border-t border-gray-200 px-6 py-4 dark:border-gray-800"
      >
        <BaseButton variant="outline" :disabled="submitting" @click="step = 'search'">
          Kembali
        </BaseButton>
        <BaseButton
          :disabled="submitting || !checkoutForm.acceptedNonRefundable"
          @click="submitOrder"
        >
          <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
          <ShieldCheck v-else class="h-4 w-4" />
          Lanjutkan ke Pembayaran
        </BaseButton>
      </div>
    </div>
  </div>
</template>
