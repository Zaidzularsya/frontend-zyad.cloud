<script setup lang="ts">
import { computed } from 'vue'
// Core entry + hanya tipe chart yang dipakai (lihat LeadGrowthChart); import
// apexcharts/* juga harus terdaftar di vite optimizeDeps.
import VueApexCharts from 'vue3-apexcharts/core'
import 'apexcharts/bar'
import type { ApexOptions } from 'apexcharts'

import { formatCurrency } from '@/lib/utils'
import { useAppStore } from '@/stores/app.store'

const props = defineProps<{ data: { month: string; amount: number }[] }>()

const appStore = useAppStore()

const palette = computed(() =>
  appStore.darkMode
    ? { bar: '#38bdf8', text: '#9ca3af', grid: '#1f2937' }
    : { bar: '#0369a1', text: '#6b7280', grid: '#e5e7eb' },
)

// Sumbu Y diringkas (Rp 42 jt) agar tidak melebar di layar kecil.
function compactRupiah(value: number): string {
  if (value >= 1_000_000_000) return `Rp ${Math.round(value / 100_000_000) / 10} M`
  if (value >= 1_000_000) return `Rp ${Math.round(value / 100_000) / 10} jt`
  return formatCurrency(value)
}

const series = computed(() => [
  { name: 'Pendapatan', data: props.data.map((p) => ({ x: p.month, y: p.amount })) },
])

const options = computed<ApexOptions>(() => {
  const reducedMotion =
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  return {
    chart: {
      type: 'bar',
      toolbar: { show: false },
      zoom: { enabled: false },
      fontFamily: 'Inter, "Segoe UI", sans-serif',
      foreColor: palette.value.text,
      background: 'transparent',
      animations: { enabled: !reducedMotion, speed: 250 },
    },
    colors: [palette.value.bar],
    xaxis: {
      type: 'category',
      labels: { rotate: 0, hideOverlappingLabels: true, style: { fontSize: '11px' } },
      axisBorder: { color: palette.value.grid },
      axisTicks: { show: false },
      tooltip: { enabled: false },
    },
    yaxis: {
      min: 0,
      forceNiceScale: true,
      labels: { style: { fontSize: '11px' }, formatter: (v: number) => compactRupiah(v) },
    },
    grid: { borderColor: palette.value.grid, strokeDashArray: 3, padding: { left: 4, right: 8 } },
    plotOptions: { bar: { columnWidth: '55%', borderRadius: 3, borderRadiusApplication: 'end' } },
    fill: { type: 'solid', opacity: 0.9 },
    dataLabels: { enabled: false },
    legend: { show: false },
    tooltip: {
      theme: appStore.darkMode ? 'dark' : 'light',
      y: { formatter: (v: number) => formatCurrency(v) },
    },
  }
})
</script>

<template>
  <VueApexCharts type="bar" height="260" :options="options" :series="series" />
</template>
