<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { Calculator, CheckCircle2, Lock, ShieldCheck, UserCheck } from 'lucide-vue-next'

import { useToast } from '@/components/ui/toast'

import { useMyTalentPortalQuery, useUpdateMyTalentApplicationMutation } from '../api/talent.queries'
import { RATE_UNIT_OPTIONS } from '../constants'
import type { TalentRateUnit } from '../types'
import { formatExpectedRate, roleInterestLabel } from '../utils/format'
import { formatRupiah } from '../utils/talent-career-state'

const portalQuery = useMyTalentPortalQuery()
const updateMutation = useUpdateMyTalentApplicationMutation()
const toast = useToast()

const form = reactive({
  expected_rate_amount: '',
  expected_rate_unit: 'per_project' as TalentRateUnit,
  weekly_hours: 16,
  rate_notes: '',
})

const errorMsg = ref('')
const successMsg = ref('')

const application = computed(() => portalQuery.data.value?.application ?? null)

watch(
  application,
  (app) => {
    if (!app) return
    form.expected_rate_amount = String(app.expected_rate_amount || '')
    form.expected_rate_unit = app.expected_rate_unit || 'per_project'
    form.weekly_hours = Math.min(40, Math.max(8, app.weekly_hours || 16))
    form.rate_notes = app.rate_notes || ''
  },
  { immediate: true },
)

const parsedAmount = computed(() => {
  const digits = String(form.expected_rate_amount).replace(/[^\d]/g, '')
  return digits ? Number.parseInt(digits, 10) : 0
})

const formattedInputPreview = computed(() =>
  parsedAmount.value > 0 ? formatRupiah(parsedAmount.value) : 'Rp0',
)

// Real-time Equivalent Rate Simulation (hourly & monthly projection)
const rateSimulation = computed(() => {
  const amount = parsedAmount.value
  const hrsPerWeek = Math.max(8, Number(form.weekly_hours) || 16)
  const hrsPerMonth = hrsPerWeek * 4

  if (amount <= 0) {
    return {
      hourly: 0,
      monthly: 0,
      note: 'Masukkan nominal rate untuk melihat simulasi ekuivalen.',
    }
  }

  if (form.expected_rate_unit === 'per_month') {
    return {
      hourly: Math.round(amount / hrsPerMonth),
      monthly: amount,
      note: `Berdasarkan komitmen ${hrsPerWeek} jam/minggu (~${hrsPerMonth} jam/bulan).`,
    }
  }
  if (form.expected_rate_unit === 'per_week') {
    return {
      hourly: Math.round(amount / hrsPerWeek),
      monthly: amount * 4,
      note: `Proyeksi 4 minggu penuh pada kapasitas ${hrsPerWeek} jam/minggu.`,
    }
  }
  // per_project (estimasi 1 proyek rata-rata 3 minggu pengerjaan)
  const estProjectHours = hrsPerWeek * 3
  return {
    hourly: Math.round(amount / estProjectHours),
    monthly: Math.round((amount / 3) * 4),
    note: `Estimasi berbasis durasi proyek rata-rata 3 minggu (${estProjectHours} jam kerja).`,
  }
})

async function saveRate() {
  errorMsg.value = ''
  successMsg.value = ''
  if (parsedAmount.value <= 0) {
    errorMsg.value = 'Nominal harapan rate harus lebih besar dari Rp0.'
    return
  }
  try {
    await updateMutation.mutateAsync({
      expected_rate_amount: parsedAmount.value,
      expected_rate_unit: form.expected_rate_unit,
      weekly_hours: Number(form.weekly_hours),
      rate_notes: form.rate_notes.trim(),
    })
    successMsg.value = 'Harapan rate freelance dan kapasitas mingguan Anda berhasil diperbarui.'
    toast.success('Harapan rate freelance tersimpan dan diperbarui untuk Super Admin.')
  } catch {
    errorMsg.value = 'Gagal memperbarui rate. Periksa input Anda lalu coba lagi.'
  }
}
</script>

<template>
  <div class="w-full space-y-6 pb-14" data-testid="talent-rate-page">
    <!-- LIGHT ARCHITECTURAL SKY-MINT HERO -->
    <section
      class="rounded-2xl border border-sky-200/70 bg-gradient-to-br from-[#F0F9FF] via-[#F8FCFE] to-[#ECFDF5] p-6 shadow-2xs sm:p-7 dark:border-sky-900/50 dark:from-[#0E1E36] dark:via-[#0F2335] dark:to-[#0C292A]"
    >
      <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div class="min-w-0 space-y-1.5">
          <p class="text-xs font-bold tracking-wide text-[#0A5378] uppercase dark:text-sky-300">
            Profil Talent Global · Data Privat
          </p>
          <h1 class="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white">
            Harapan Rate Freelance
          </h1>
          <p class="max-w-2xl text-sm text-slate-600 dark:text-slate-300">
            Atur ekspektasi kompensasi (per proyek, per minggu, atau per bulan) dan kapasitas jam
            kerja mingguan untuk pencocokan penugasan proyek.
          </p>
        </div>

        <div
          class="inline-flex shrink-0 items-center gap-2 rounded-xl border border-sky-200/80 bg-white/90 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-200"
        >
          <Lock class="size-3.5 text-[#0A5378] dark:text-sky-300" aria-hidden="true" />
          <span>Privat · Hanya terlihat oleh Anda &amp; Super Admin</span>
        </div>
      </div>
    </section>

    <div
      v-if="portalQuery.isPending.value"
      class="h-64 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-900"
    />

    <div
      v-else-if="!application"
      class="rounded-2xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-950"
    >
      <p class="text-sm font-bold text-slate-950 dark:text-white">
        Lengkapi formulir onboarding terlebih dahulu sebelum mengatur rate terpisah.
      </p>
      <RouterLink
        :to="{ name: 'talent-onboarding' }"
        class="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[#0A5378] px-5 text-sm font-semibold text-white hover:bg-[#084260]"
      >
        Buka Formulir Onboarding
      </RouterLink>
    </div>

    <!-- WIDE 7/5 LAYOUT -->
    <div v-else class="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
      <!-- LEFT (7 COLS): RATE FORM & EQUIVALENT CALCULATOR -->
      <form
        class="space-y-6 rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-7 xl:col-span-7 dark:border-slate-800 dark:bg-slate-950"
        @submit.prevent="saveRate"
      >
        <!-- Rate Unit Selector -->
        <div>
          <span class="block text-sm font-bold text-slate-900 dark:text-white">
            Satuan Rate Freelance
          </span>
          <div class="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label
              v-for="opt in RATE_UNIT_OPTIONS"
              :key="opt.value"
              class="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-semibold transition"
              :class="
                form.expected_rate_unit === opt.value
                  ? 'border-[#0A5378] bg-[#F0F9FF] text-[#0A5378] ring-1 ring-[#0A5378]/20 dark:border-sky-500 dark:bg-sky-950/50 dark:text-sky-200'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
              "
            >
              <input
                v-model="form.expected_rate_unit"
                type="radio"
                name="rate_unit"
                :value="opt.value"
                class="size-4 accent-[#0A5378]"
              />
              <span>{{ opt.label }}</span>
            </label>
          </div>
        </div>

        <!-- Nominal Input + Weekly Hours Slider -->
        <div class="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div class="space-y-1.5">
            <label for="rate-amount" class="block text-sm font-bold text-slate-900 dark:text-white">
              Nominal Harapan Rate (Rp)
            </label>
            <input
              id="rate-amount"
              v-model="form.expected_rate_amount"
              type="text"
              inputmode="numeric"
              required
              data-testid="rate-amount-input"
              class="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-bold tabular-nums focus:border-[#0284C7] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            <p class="text-xs font-semibold text-[#0A5378] tabular-nums dark:text-sky-300">
              Terbaca: {{ formattedInputPreview }}
            </p>
          </div>

          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <label
                for="rate-hours-slider"
                class="text-sm font-bold text-slate-900 dark:text-white"
              >
                Ketersediaan Jam / Minggu
              </label>
              <span class="text-sm font-bold text-[#0D7A70] tabular-nums dark:text-teal-300">
                {{ form.weekly_hours }} jam/mgg
              </span>
            </div>
            <input
              id="rate-hours-slider"
              v-model.number="form.weekly_hours"
              type="range"
              min="8"
              max="40"
              step="1"
              data-testid="rate-hours-slider"
              class="mt-2 h-2 w-full cursor-pointer accent-[#0A5378]"
            />
            <div class="flex justify-between text-[11px] text-slate-400 tabular-nums">
              <span>8 jam/mgg</span>
              <span>20 jam/mgg</span>
              <span>40 jam/mgg</span>
            </div>
          </div>
        </div>

        <!-- Real-Time Equivalent Rate Simulation Box -->
        <div
          data-testid="rate-simulation-box"
          class="rounded-2xl border border-sky-200/80 bg-[#F0F9FF]/65 p-4 sm:p-5 dark:border-sky-900/50 dark:bg-sky-950/30"
        >
          <div class="flex items-center gap-2 text-xs font-bold text-[#0A5378] dark:text-sky-300">
            <Calculator class="size-4" aria-hidden="true" />
            <span>Simulasi Ekuivalen Rate (Real-Time)</span>
          </div>
          <div class="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div class="rounded-xl bg-white p-3.5 dark:bg-slate-950">
              <p class="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Estimasi Ekuivalen per Jam
              </p>
              <p class="mt-1 text-lg font-bold text-slate-950 tabular-nums dark:text-white">
                {{ formatRupiah(rateSimulation.hourly) }}
                <span class="text-xs font-normal text-slate-500">/ jam</span>
              </p>
            </div>
            <div class="rounded-xl bg-white p-3.5 dark:bg-slate-950">
              <p class="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Proyeksi Bulanan (4 Minggu)
              </p>
              <p class="mt-1 text-lg font-bold text-[#0D7A70] tabular-nums dark:text-teal-300">
                {{ formatRupiah(rateSimulation.monthly) }}
                <span class="text-xs font-normal text-slate-500">/ bulan</span>
              </p>
            </div>
          </div>
          <p class="mt-2.5 text-xs text-slate-600 dark:text-slate-300">
            {{ rateSimulation.note }}
          </p>
        </div>

        <!-- Preferences & Constraints -->
        <div class="space-y-1.5">
          <label for="rate-notes" class="block text-sm font-bold text-slate-900 dark:text-white">
            Preferensi Proyek &amp; Batasan Jadwal
          </label>
          <textarea
            id="rate-notes"
            v-model="form.rate_notes"
            rows="3"
            maxlength="1000"
            placeholder="Contoh: Fokus proyek dashboard web & integrasi API; tersedia penuh malam hari (19.00-22.00 WIB) dan akhir pekan."
            class="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#0284C7] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>

        <p
          v-if="errorMsg"
          role="alert"
          class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
        >
          {{ errorMsg }}
        </p>
        <p
          v-if="successMsg"
          role="status"
          class="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs font-medium text-[#0D7A70] dark:border-teal-900/60 dark:bg-teal-950/50 dark:text-teal-200"
        >
          {{ successMsg }}
        </p>

        <div class="flex justify-end">
          <button
            type="submit"
            :disabled="updateMutation.isPending.value"
            data-testid="save-rate-btn"
            class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0A5378] px-6 text-sm font-semibold text-white transition hover:bg-[#084260] disabled:opacity-60"
          >
            <CheckCircle2 class="size-4" aria-hidden="true" />
            <span>{{
              updateMutation.isPending.value ? 'Menyimpan...' : 'Simpan Harapan Rate'
            }}</span>
          </button>
        </div>
      </form>

      <!-- RIGHT (5 COLS): QA COMPENSATION POLICY + SUPER ADMIN PREVIEW -->
      <aside class="min-w-0 space-y-5 xl:col-span-5">
        <section
          class="rounded-2xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-950"
        >
          <div class="flex items-center gap-2 text-sm font-bold text-slate-950 dark:text-white">
            <ShieldCheck class="size-4 text-[#0D7A70]" aria-hidden="true" />
            <span>Standar Kualitas &amp; Kompensasi Proyek</span>
          </div>
          <ul class="mt-3.5 space-y-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            <li class="flex items-start gap-2">
              <CheckCircle2 class="mt-0.5 size-3.5 shrink-0 text-[#0D7A70]" aria-hidden="true" />
              <span
                >Harapan rate bersifat privat dan tidak pernah dipublikasikan pada Portofolio
                Talent.</span
              >
            </li>
            <li class="flex items-start gap-2">
              <CheckCircle2 class="mt-0.5 size-3.5 shrink-0 text-[#0D7A70]" aria-hidden="true" />
              <span
                >Kompensasi proyek berlaku untuk hasil proyek yang mendapatkan
                <strong>nilai QA baik dan benar-benar dapat digunakan</strong>.</span
              >
            </li>
            <li class="flex items-start gap-2">
              <CheckCircle2 class="mt-0.5 size-3.5 shrink-0 text-[#0D7A70]" aria-hidden="true" />
              <span
                >Nominal dan lingkup kerja selalu disepakati secara transparan dalam dokumen SPK
                digital sebelum proyek dimulai.</span
              >
            </li>
          </ul>
        </section>

        <section
          data-testid="rate-admin-preview-card"
          class="rounded-2xl border border-slate-200/80 bg-slate-50/75 p-6 dark:border-slate-800 dark:bg-slate-900/60"
        >
          <div
            class="flex items-center gap-2 text-xs font-bold tracking-wide text-[#0A5378] uppercase dark:text-sky-300"
          >
            <UserCheck class="size-4" aria-hidden="true" />
            <span>Ringkasan yang Dilihat Super Admin</span>
          </div>

          <dl class="mt-4 space-y-3 text-sm">
            <div
              class="flex items-center justify-between gap-2 border-b border-slate-200/70 pb-2.5 dark:border-slate-800"
            >
              <dt class="text-xs text-slate-500 dark:text-slate-400">Fokus Peran</dt>
              <dd class="font-semibold text-slate-950 dark:text-white">
                {{ roleInterestLabel(application.role_interest) }}
              </dd>
            </div>
            <div
              class="flex items-center justify-between gap-2 border-b border-slate-200/70 pb-2.5 dark:border-slate-800"
            >
              <dt class="text-xs text-slate-500 dark:text-slate-400">Ekspektasi Rate</dt>
              <dd class="font-bold text-[#0D7A70] tabular-nums dark:text-teal-300">
                {{ formatExpectedRate(parsedAmount, form.expected_rate_unit) }}
              </dd>
            </div>
            <div class="flex items-center justify-between gap-2">
              <dt class="text-xs text-slate-500 dark:text-slate-400">Kapasitas Mingguan</dt>
              <dd class="font-semibold text-slate-950 tabular-nums dark:text-white">
                {{ form.weekly_hours }} jam / minggu
              </dd>
            </div>
          </dl>
        </section>
      </aside>
    </div>
  </div>
</template>
