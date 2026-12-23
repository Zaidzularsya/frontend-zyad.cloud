<script setup lang="ts">
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  FileText,
  Handshake,
  PhoneCall,
  Plus,
  X,
  XCircle,
} from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import CrmTermTooltip from '@/features/crm/deals/components/CrmTermTooltip.vue'
import { EXAMPLE_DEALS_FOR_GUIDE, formatDealCurrency } from '@/features/crm/deals/utils/pipeline-ux'

defineProps<{
  hasDeals: boolean
  canCreate: boolean
}>()

defineEmits<{
  dismiss: []
  createFirst: []
}>()

const flowSteps = [
  {
    label: 'Prospek',
    icon: Compass,
    tone: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
  },
  {
    label: 'Kontak',
    icon: PhoneCall,
    tone: 'bg-sky-50 text-sky-800 dark:bg-sky-950/70 dark:text-sky-200',
  },
  {
    label: 'Proposal',
    icon: FileText,
    tone: 'bg-brand-50 text-brand-700 dark:bg-brand-950/70 dark:text-brand-200',
  },
  {
    label: 'Negosiasi',
    icon: Handshake,
    tone: 'bg-amber-50 text-amber-800 dark:bg-amber-950/70 dark:text-amber-200',
  },
  {
    label: 'Menang',
    icon: CheckCircle2,
    tone: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200',
  },
  {
    label: 'Kalah',
    icon: XCircle,
    tone: 'bg-red-50 text-red-700 dark:bg-red-950/70 dark:text-red-200',
  },
]

const guideSteps = [
  {
    number: '1',
    title: 'Catat setiap peluang masuk',
    body: 'Tambahkan calon pembeli beserta perkiraan nilai transaksi dan catatan tindak lanjut.',
  },
  {
    number: '2',
    title: 'Geser kartu saat progres maju',
    body: 'Seret kartu ke tahap berikutnya (atau pilih lewat menu tahap) setiap kali komunikasi berlanjut.',
  },
  {
    number: '3',
    title: 'Tutup sebagai Menang atau Kalah',
    body: 'Tandai hasil akhir agar Anda tahu total penjualan berhasil dan alasan jika belum deal.',
  },
]
</script>

<template>
  <section
    aria-label="Panduan Sales Pipeline"
    class="rounded-2xl border border-brand-200/80 bg-white p-5 shadow-xs dark:border-brand-900/60 dark:bg-gray-900"
  >
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="max-w-2xl space-y-1">
        <div class="flex flex-wrap items-center gap-1.5">
          <h2 class="text-base font-semibold text-gray-900 dark:text-gray-100">
            Apa itu Sales Pipeline?
          </h2>
          <CrmTermTooltip term="pipeline" />
        </div>
        <p class="text-sm text-gray-600 dark:text-gray-300">
          Sales Pipeline adalah papan pantau untuk melihat semua calon pembeli yang sedang Anda
          proses, mulai dari baru bertanya sampai resmi membeli, supaya tidak ada follow-up yang
          terlewat.
        </p>
      </div>

      <button
        type="button"
        aria-label="Sembunyikan panduan Sales Pipeline"
        class="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-600 outline-none transition-colors hover:bg-gray-50 focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
        @click="$emit('dismiss')"
      >
        <X class="size-3.5" aria-hidden="true" />
        Sembunyikan panduan
      </button>
    </div>

    <!-- Mini diagram alur pipeline -->
    <div
      class="mt-4 rounded-xl border border-gray-100 bg-gray-50/80 p-3.5 dark:border-gray-800 dark:bg-gray-950/60"
    >
      <p class="mb-2.5 text-xs font-semibold text-gray-700 dark:text-gray-300">
        Alur umum perjalanan pelanggan:
      </p>
      <div
        class="flex flex-wrap items-center gap-1.5"
        role="list"
        aria-label="Diagram alur tahapan pipeline"
      >
        <template v-for="(step, idx) in flowSteps" :key="step.label">
          <span
            role="listitem"
            class="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
            :class="step.tone"
          >
            <component :is="step.icon" class="size-3.5 shrink-0" aria-hidden="true" />
            {{ step.label }}
          </span>
          <ArrowRight
            v-if="idx < flowSteps.length - 2"
            class="size-3.5 shrink-0 text-gray-400"
            aria-hidden="true"
          />
          <span
            v-else-if="idx === flowSteps.length - 2"
            class="px-0.5 text-xs font-semibold text-gray-400"
            aria-hidden="true"
          >
            /
          </span>
        </template>
      </div>
    </div>

    <!-- 3 langkah singkat -->
    <ol class="mt-4 grid gap-3 sm:grid-cols-3">
      <li
        v-for="step in guideSteps"
        :key="step.number"
        class="flex items-start gap-3 rounded-xl border border-gray-100 bg-gray-50/50 p-3 dark:border-gray-800 dark:bg-gray-950/40"
      >
        <span
          class="grid size-6 shrink-0 place-items-center rounded-full bg-brand-600 text-xs font-bold text-white"
        >
          {{ step.number }}
        </span>
        <div class="min-w-0">
          <p class="text-sm font-semibold text-gray-900 dark:text-gray-100">{{ step.title }}</p>
          <p class="mt-0.5 text-xs leading-relaxed text-gray-600 dark:text-gray-400">
            {{ step.body }}
          </p>
        </div>
      </li>
    </ol>

    <!-- Contoh kartu peluang (jelas bertanda Contoh) -->
    <div
      v-if="!hasDeals"
      class="mt-4 flex flex-col gap-3 rounded-xl border border-dashed border-gray-300 bg-gray-50/60 p-3.5 dark:border-gray-700 dark:bg-gray-950/50 lg:flex-row lg:items-center lg:justify-between"
    >
      <div class="min-w-0 space-y-2">
        <div class="flex flex-wrap items-center gap-2">
          <span
            class="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-200 dark:ring-amber-900"
          >
            Contoh ilustrasi
          </span>
          <p class="text-xs text-gray-600 dark:text-gray-300">
            Begini tampilan kartu peluang saat sudah terisi:
          </p>
        </div>
        <div class="grid gap-2.5 sm:grid-cols-2">
          <div
            v-for="sample in EXAMPLE_DEALS_FOR_GUIDE"
            :key="sample.title"
            class="rounded-lg border border-gray-200 bg-white p-3 text-xs dark:border-gray-800 dark:bg-gray-900"
          >
            <div class="flex items-center justify-between gap-2">
              <p class="truncate font-semibold text-gray-900 dark:text-gray-100">
                {{ sample.title }}
              </p>
              <span class="shrink-0 font-semibold text-brand-700 dark:text-brand-300">
                {{ sample.probability }}
              </span>
            </div>
            <p class="mt-0.5 text-gray-500 dark:text-gray-400">
              {{ sample.company }} · {{ formatDealCurrency(sample.value) }}
            </p>
            <p class="mt-1.5 text-[11px] text-gray-600 dark:text-gray-300">
              Langkah berikut: {{ sample.nextStep }}
            </p>
          </div>
        </div>
      </div>

      <div v-if="canCreate" class="shrink-0">
        <BaseButton @click="$emit('createFirst')">
          <Plus class="size-4" aria-hidden="true" />
          Buat Peluang Pertama
        </BaseButton>
      </div>
    </div>
  </section>
</template>
