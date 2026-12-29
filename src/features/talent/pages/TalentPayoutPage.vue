<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Copy,
  CreditCard,
  Lock,
  ShieldCheck,
} from 'lucide-vue-next'

import { useToast } from '@/components/ui/toast'
import { useAuthStore } from '@/stores/auth.store'

import { useTalentBatchContext } from '../composables/useTalentBatchContext'
import {
  INDONESIAN_BANKS,
  careerState,
  ensureCareerStateLoaded,
  formatRupiah,
  maskAccountNumber,
  persistCareerState,
} from '../utils/talent-career-state'

const auth = useAuthStore()
const toast = useToast()
const { masterProfile } = useTalentBatchContext()

watch(
  () => [auth.user?.id, masterProfile.value?.full_name] as const,
  ([uid, name]) => ensureCareerStateLoaded(uid, name),
  { immediate: true },
)

const form = reactive({
  bankName: careerState.bankAccount.bankName,
  accountNumber: careerState.bankAccount.accountNumber,
  accountHolder: careerState.bankAccount.accountHolder,
  npwpOrNik: careerState.bankAccount.npwpOrNik,
})

watch(
  () => careerState.bankAccount,
  (acc) => {
    form.bankName = acc.bankName
    form.accountNumber = acc.accountNumber
    form.accountHolder = acc.accountHolder
    form.npwpOrNik = acc.npwpOrNik
  },
  { deep: true },
)

const formError = ref('')

const ktpName = computed(() => (masterProfile.value?.full_name || '').trim())
const hasHolderNameMismatch = computed(() => {
  if (!ktpName.value || !form.accountHolder.trim()) return false
  return ktpName.value.toLowerCase() !== form.accountHolder.trim().toLowerCase()
})

const paidHistory = computed(() => careerState.contracts.filter((c) => c.status === 'lulus_cair'))

function handleAccountNumberInput(e: Event) {
  const input = e.target as HTMLInputElement
  const digitsOnly = input.value.replace(/[^\d]/g, '')
  form.accountNumber = digitsOnly
}

function saveBankAccount() {
  formError.value = ''
  const digits = form.accountNumber.replace(/[^\d]/g, '')
  if (digits.length < 8) {
    formError.value = 'Nomor rekening harus berisi minimal 8 digit angka.'
    return
  }
  if (form.accountHolder.trim().length < 3) {
    formError.value = 'Masukkan nama pemilik rekening yang valid.'
    return
  }

  careerState.bankAccount = {
    bankName: form.bankName,
    accountNumber: digits,
    accountHolder: form.accountHolder.trim(),
    npwpOrNik: form.npwpOrNik.replace(/[^\d.-]/g, '').trim(),
    verified: !hasHolderNameMismatch.value,
    updatedAt: new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date()),
  }
  persistCareerState(auth.user?.id)
  toast.success('Rekening penerima berhasil disimpan dan tersinkronisasi ke Riwayat Kontrak.')
}

async function copyAccountNumber() {
  if (!careerState.bankAccount.accountNumber) return
  try {
    await navigator.clipboard.writeText(careerState.bankAccount.accountNumber)
    toast.success('Nomor rekening berhasil disalin.')
  } catch {
    toast.success(`Nomor rekening: ${careerState.bankAccount.accountNumber}`)
  }
}
</script>

<template>
  <div class="w-full space-y-6 pb-14" data-testid="talent-payout-page">
    <!-- LIGHT ARCHITECTURAL SKY-MINT HERO -->
    <section
      class="rounded-2xl border border-sky-200/70 bg-gradient-to-br from-[#F0F9FF] via-[#F8FCFE] to-[#ECFDF5] p-6 shadow-2xs sm:p-7 dark:border-sky-900/50 dark:from-[#0E1E36] dark:via-[#0F2335] dark:to-[#0C292A]"
    >
      <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div class="min-w-0 space-y-1.5">
          <p class="text-xs font-bold tracking-wide text-[#0A5378] uppercase dark:text-sky-300">
            Profil Talent Global · Data Privat Pencairan
          </p>
          <h1 class="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white">
            Rekening &amp; Pembayaran
          </h1>
          <p class="max-w-2xl text-sm text-slate-600 dark:text-slate-300">
            Kelola rekening bank utama untuk pencairan kompensasi proyek lulus QA serta pantau
            riwayat transfer masuk.
          </p>
        </div>

        <div
          class="inline-flex shrink-0 items-center gap-2 rounded-xl border border-sky-200/80 bg-white/90 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-200"
        >
          <Lock class="size-3.5 text-[#0A5378] dark:text-sky-300" aria-hidden="true" />
          <span>Data rekening tersimpan privat &amp; terenkripsi</span>
        </div>
      </div>
    </section>

    <!-- WIDE 7/5 GRID -->
    <div class="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
      <!-- LEFT (7 COLS): PAYOUT BANK FORM -->
      <form
        class="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-7 xl:col-span-7 dark:border-slate-800 dark:bg-slate-950"
        @submit.prevent="saveBankAccount"
      >
        <div class="border-b border-slate-100 pb-4 dark:border-slate-800">
          <h2 class="text-base font-bold text-slate-950 dark:text-white">
            Formulir Rekening Penerima Utama
          </h2>
          <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Gunakan rekening atas nama pribadi sesuai KTP agar proses verifikasi pencairan berjalan
            lancar.
          </p>
        </div>

        <p
          v-if="formError"
          role="alert"
          class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
        >
          {{ formError }}
        </p>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div class="space-y-1.5">
            <label for="payout-bank" class="block text-sm font-bold text-slate-900 dark:text-white">
              Bank Penerima
            </label>
            <select
              id="payout-bank"
              v-model="form.bankName"
              data-testid="payout-bank-select"
              class="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option v-for="bank in INDONESIAN_BANKS" :key="bank" :value="bank">
                {{ bank }}
              </option>
            </select>
          </div>

          <div class="space-y-1.5">
            <label
              for="payout-number"
              class="block text-sm font-bold text-slate-900 dark:text-white"
            >
              Nomor Rekening (Hanya Digit)
            </label>
            <input
              id="payout-number"
              :value="form.accountNumber"
              type="text"
              inputmode="numeric"
              data-testid="payout-number-input"
              placeholder="Contoh: 5210489384"
              class="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold tabular-nums focus:border-[#0284C7] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              @input="handleAccountNumberInput"
            />
          </div>
        </div>

        <div class="space-y-1.5">
          <label for="payout-holder" class="block text-sm font-bold text-slate-900 dark:text-white">
            Nama Pemilik Rekening
          </label>
          <input
            id="payout-holder"
            v-model="form.accountHolder"
            type="text"
            data-testid="payout-holder-input"
            placeholder="Nama lengkap sesuai buku tabungan / mobile banking"
            class="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm focus:border-[#0284C7] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />

          <!-- Soft automatic mismatch warning against KTP name in Data Diri -->
          <div
            v-if="hasHolderNameMismatch"
            data-testid="payout-name-mismatch-warning"
            class="mt-2 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
          >
            <AlertTriangle class="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
            <span>
              Nama pemilik rekening berbeda dengan nama KTP di Data Diri (<strong>{{
                ktpName
              }}</strong
              >). Pencairan tetap dapat diproses setelah verifikasi tambahan oleh tim finance.
            </span>
          </div>
        </div>

        <div class="space-y-1.5">
          <label for="payout-npwp" class="block text-sm font-bold text-slate-900 dark:text-white">
            NPWP / NIK Pemadanan (Opsional · Untuk PPh 21 Freelance)
          </label>
          <input
            id="payout-npwp"
            v-model="form.npwpOrNik"
            type="text"
            placeholder="16 digit NIK atau 15 digit NPWP"
            class="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm tabular-nums focus:border-[#0284C7] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Digunakan sebagai data bukti potong PPh 21 untuk pencairan kompensasi proyek freelance.
          </p>
        </div>

        <div class="flex justify-end pt-1">
          <button
            type="submit"
            data-testid="save-payout-btn"
            class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0A5378] px-6 text-sm font-semibold text-white transition hover:bg-[#084260]"
          >
            <CheckCircle2 class="size-4" aria-hidden="true" />
            <span>Simpan Rekening</span>
          </button>
        </div>
      </form>

      <!-- RIGHT (5 COLS): SKY-MINT ACTIVE ACCOUNT CARD + SYNCED PAYOUT HISTORY -->
      <aside class="min-w-0 space-y-5 xl:col-span-5">
        <!-- Active Primary Account Card (Architectural Sky-Mint) -->
        <section
          data-testid="active-bank-card"
          class="rounded-2xl border border-sky-200/80 bg-gradient-to-br from-[#F0F9FF] via-white to-[#ECFDF5] p-6 shadow-2xs dark:border-sky-900/50 dark:from-[#0E1E36] dark:via-slate-950 dark:to-[#0C292A]"
        >
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 text-xs font-bold text-[#0A5378] dark:text-sky-300">
              <CreditCard class="size-4" aria-hidden="true" />
              <span>Rekening Aktif Utama</span>
            </div>
            <span
              class="inline-flex items-center gap-1 text-xs font-bold"
              :class="
                careerState.bankAccount.verified
                  ? 'text-[#0D7A70] dark:text-teal-300'
                  : 'text-amber-700 dark:text-amber-300'
              "
            >
              <ShieldCheck class="size-3.5" aria-hidden="true" />
              <span>{{
                careerState.bankAccount.verified ? 'Terverifikasi' : 'Menunggu Verifikasi'
              }}</span>
            </span>
          </div>

          <p class="mt-4 text-sm font-bold text-slate-900 dark:text-white">
            {{ careerState.bankAccount.bankName }}
          </p>

          <div class="mt-1 flex items-center justify-between gap-2">
            <p
              class="font-mono text-2xl font-bold tracking-wider text-slate-950 tabular-nums dark:text-white"
            >
              {{ maskAccountNumber(careerState.bankAccount.accountNumber) }}
            </p>
            <button
              type="button"
              aria-label="Salin nomor rekening"
              class="inline-flex min-h-9 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              @click="copyAccountNumber"
            >
              <Copy class="size-3.5" aria-hidden="true" />
              <span>Salin</span>
            </button>
          </div>

          <p class="mt-3 text-xs text-slate-600 dark:text-slate-300">
            a.n.
            <strong class="text-slate-950 dark:text-white">{{
              careerState.bankAccount.accountHolder
            }}</strong>
            <template v-if="careerState.bankAccount.updatedAt">
              · Diperbarui {{ careerState.bankAccount.updatedAt }}
            </template>
          </p>
        </section>

        <!-- Synced Payout Transfer History -->
        <section
          class="rounded-2xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-950"
        >
          <div
            class="flex items-center justify-between gap-2 border-b border-slate-100 pb-3.5 dark:border-slate-800"
          >
            <h2 class="text-sm font-bold text-slate-950 dark:text-white">
              Riwayat Pencairan Kompensasi
            </h2>
            <RouterLink
              :to="{ name: 'talent-contracts' }"
              class="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] hover:underline dark:text-sky-300"
            >
              <span>Kontrak &amp; SPK</span>
              <ArrowRight class="size-3" aria-hidden="true" />
            </RouterLink>
          </div>

          <div v-if="paidHistory.length === 0" class="py-6 text-center text-xs text-slate-500">
            Belum ada pencairan proyek yang tercatat.
          </div>

          <div v-else class="mt-3.5 space-y-3">
            <div
              v-for="item in paidHistory"
              :key="`pay-${item.id}`"
              class="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/60"
            >
              <div class="min-w-0">
                <p class="truncate text-xs font-bold text-slate-950 dark:text-white">
                  {{ item.projectTitle }}
                </p>
                <p class="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {{ item.spkNumber }} · {{ item.paidAt }}
                </p>
              </div>
              <span
                class="shrink-0 text-sm font-bold text-[#0D7A70] tabular-nums dark:text-teal-300"
              >
                +{{ formatRupiah(item.compensationAmount) }}
              </span>
            </div>
          </div>
        </section>
      </aside>
    </div>
  </div>
</template>
