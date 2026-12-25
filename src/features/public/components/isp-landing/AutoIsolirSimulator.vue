<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'

interface SimStep {
  id: 'active' | 'billed' | 'isolated' | 'restored'
  shortLabel: string
  timeLabel: string
  routerProfile: string
  routerStateLabel: string
  routerStateTone: 'ok' | 'warn' | 'danger'
  invoiceStatus: string
  invoiceTone: 'ok' | 'warn' | 'danger'
  waTitle: string
  waMessage: string
  isolirStatus: string
  summary: string
}

const STEPS: SimStep[] = [
  {
    id: 'active',
    shortLabel: '1. Aktif',
    timeLabel: 'Tgl 15 · 09:00',
    routerProfile: 'paket-20mbps',
    routerStateLabel: 'PPPoE Aktif',
    routerStateTone: 'ok',
    invoiceStatus: 'Belum jatuh tempo',
    invoiceTone: 'ok',
    waTitle: 'WhatsApp Gateway Siaga',
    waMessage: 'Jadwal tagihan otomatis aktif untuk siklus penagihan tanggal 20 setiap bulan.',
    isolirStatus: 'Akses internet normal tanpa pengalihan',
    summary: 'Akun PPPoE tersinkronisasi antara database pelanggan Zyad dan RouterOS MikroTik.',
  },
  {
    id: 'billed',
    shortLabel: '2. Tagihan WA',
    timeLabel: 'Tgl 17 · 08:00',
    routerProfile: 'paket-20mbps',
    routerStateLabel: 'PPPoE Aktif',
    routerStateTone: 'ok',
    invoiceStatus: 'Menunggu pembayaran',
    invoiceTone: 'warn',
    waTitle: 'Tagihan Terkirim via WhatsApp',
    waMessage:
      'Halo Pelanggan, tagihan internet 20 Mbps sebesar Rp150.000 jatuh tempo tgl 20. Bayar instan lewat QRIS atau VA di tautan invoice Anda.',
    isolirStatus: 'Pengingat H-3 dan H-1 terkirim otomatis',
    summary: 'Invoice bulanan terbit otomatis lengkap dengan tautan pembayaran online DOKU.',
  },
  {
    id: 'isolated',
    shortLabel: '3. Auto-Isolir',
    timeLabel: 'Tgl 21 · 00:05',
    routerProfile: 'isolir-zyad',
    routerStateLabel: 'Profil Isolir Aktif',
    routerStateTone: 'danger',
    invoiceStatus: 'Jatuh tempo (terisolir)',
    invoiceTone: 'danger',
    waTitle: 'Notifikasi Isolir Otomatis',
    waMessage:
      'Layanan sementara dialihkan ke halaman isolir karena melewati jatuh tempo. Lunasi tagihan agar koneksi kembali aktif otomatis.',
    isolirStatus: 'Browser pelanggan dialihkan ke halaman /isolir bermerek ISP Anda',
    summary:
      'Zyad memindahkan secret PPPoE ke profil isolir tanpa restart router dan tanpa mengganggu pelanggan lain.',
  },
  {
    id: 'restored',
    shortLabel: '4. Lunas & Buka',
    timeLabel: 'Tgl 21 · 07:14',
    routerProfile: 'paket-20mbps',
    routerStateLabel: 'PPPoE Dipulihkan',
    routerStateTone: 'ok',
    invoiceStatus: 'Lunas (QRIS DOKU)',
    invoiceTone: 'ok',
    waTitle: 'Bukti Lunas Terkirim',
    waMessage:
      'Pembayaran Rp150.000 telah diterima otomatis via QRIS. Profil PPPoE Anda sudah dikembalikan ke paket 20 Mbps.',
    isolirStatus: 'Koneksi aktif kembali secara otomatis tanpa tunggu admin',
    summary:
      'Begitu webhook pembayaran DOKU masuk, invoice langsung tercatat lunas dan secret PPPoE kembali aktif.',
  },
]

const activeIndex = ref(0)
const playing = ref(false)
let timer: ReturnType<typeof setInterval> | null = null

const currentStep = computed(() => STEPS[activeIndex.value] ?? STEPS[0]!)

function stopAutoplay() {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
  playing.value = false
}

function selectStep(index: number) {
  stopAutoplay()
  activeIndex.value = index
}

function toggleAutoplay() {
  if (playing.value) {
    stopAutoplay()
    return
  }
  playing.value = true
  activeIndex.value = 0
  timer = setInterval(() => {
    if (activeIndex.value >= STEPS.length - 1) {
      stopAutoplay()
      return
    }
    activeIndex.value += 1
  }, 2100)
}

onBeforeUnmount(stopAutoplay)
</script>

<template>
  <div class="sim-shell" aria-label="Simulasi interaktif alur tagihan dan auto-isolir MikroTik">
    <div class="sim-topbar">
      <div class="sim-topbar__left">
        <span class="sim-node" aria-hidden="true"></span>
        <span class="sim-topbar__title">Simulasi Alur MikroTik &amp; Billing</span>
      </div>
      <div class="sim-topbar__meta">
        <span class="sim-chip-meta">RouterOS v6 / v7 · VPN</span>
        <button type="button" class="sim-play-btn" :aria-pressed="playing" @click="toggleAutoplay">
          {{ playing ? 'Hentikan' : 'Jalankan Simulasi' }}
        </button>
      </div>
    </div>

    <div class="sim-steps" role="tablist" aria-label="Tahap simulasi auto-isolir">
      <button
        v-for="(step, idx) in STEPS"
        :key="step.id"
        type="button"
        role="tab"
        class="sim-step-btn"
        :class="{ 'is-active': idx === activeIndex }"
        :aria-selected="idx === activeIndex"
        @click="selectStep(idx)"
      >
        {{ step.shortLabel }}
      </button>
    </div>

    <div class="sim-progress" aria-hidden="true">
      <div
        class="sim-progress__bar"
        :style="{ width: `${((activeIndex + 1) / STEPS.length) * 100}%` }"
      ></div>
    </div>

    <Transition name="sim-swap" mode="out-in">
      <div :key="currentStep.id" class="sim-body" role="tabpanel">
        <div class="sim-row-head">
          <div>
            <p class="sim-kicker">Contoh pelanggan simulasi</p>
            <p class="sim-sub-name">Pelanggan Rumahan 20 Mbps · <code>pppoe-pelanggan-01</code></p>
          </div>
          <span class="sim-time">{{ currentStep.timeLabel }}</span>
        </div>

        <div class="sim-cards">
          <div class="sim-card">
            <div class="sim-card__head">
              <span class="sim-card__label">Status Router MikroTik</span>
              <span class="sim-status" :class="`sim-status--${currentStep.routerStateTone}`">
                {{ currentStep.routerStateLabel }}
              </span>
            </div>
            <div class="sim-kv">
              <span>Profil PPPoE</span>
              <strong class="sim-mono">{{ currentStep.routerProfile }}</strong>
            </div>
            <p class="sim-card__note">{{ currentStep.isolirStatus }}</p>
          </div>

          <div class="sim-card">
            <div class="sim-card__head">
              <span class="sim-card__label">Status Invoice &amp; Pembayaran</span>
              <span class="sim-status" :class="`sim-status--${currentStep.invoiceTone}`">
                {{ currentStep.invoiceStatus }}
              </span>
            </div>
            <div class="sim-kv">
              <span>Nominal Bulanan</span>
              <strong class="sim-mono">Rp150.000</strong>
            </div>
            <p class="sim-card__note">Metode: QRIS, Virtual Account, atau pencatatan kas manual.</p>
          </div>
        </div>

        <div class="sim-wa-box">
          <div class="sim-wa-box__head">
            <span class="sim-wa-dot" aria-hidden="true"></span>
            <strong>{{ currentStep.waTitle }}</strong>
          </div>
          <p class="sim-wa-box__msg">{{ currentStep.waMessage }}</p>
        </div>

        <p class="sim-footnote">{{ currentStep.summary }}</p>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.sim-shell {
  border-radius: 16px;
  border: 1px solid #d5dde5;
  background: #ffffff;
  box-shadow: 0 24px 48px -18px rgba(11, 31, 58, 0.16);
  overflow: hidden;
  color: #191c1e;
}

.sim-topbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 14px 18px;
  background: #0b1f3a;
  color: #ffffff;
}

.sim-topbar__left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.sim-node {
  width: 9px;
  height: 9px;
  border-radius: 999px;
  background: #22d3ee;
  flex-shrink: 0;
}

.sim-topbar__title {
  font-size: 13px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.sim-topbar__meta {
  display: flex;
  align-items: center;
  gap: 10px;
}

.sim-chip-meta {
  font-size: 12px;
  color: #cbd5e1;
  font-variant-numeric: tabular-nums;
}

.sim-play-btn {
  min-height: 36px;
  padding: 6px 12px;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.24);
  background: rgba(255, 255, 255, 0.1);
  color: #ffffff;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color 150ms ease,
    border-color 150ms ease;
}

.sim-play-btn:hover {
  background: rgba(255, 255, 255, 0.18);
  border-color: rgba(255, 255, 255, 0.4);
}

.sim-play-btn:focus-visible {
  outline: 2px solid #22d3ee;
  outline-offset: 2px;
}

.sim-steps {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
  padding: 12px 16px;
  background: #f7f9fb;
  border-bottom: 1px solid #e0e3e5;
}

.sim-step-btn {
  min-height: 44px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid transparent;
  background: transparent;
  color: #475569;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color 150ms ease,
    color 150ms ease,
    border-color 150ms ease;
}

.sim-step-btn:hover {
  background: #eef3f7;
  color: #0b1f3a;
}

.sim-step-btn.is-active {
  background: #ffffff;
  border-color: #0058be;
  color: #0058be;
  box-shadow: 0 2px 8px rgba(0, 88, 190, 0.1);
}

.sim-step-btn:focus-visible {
  outline: 2px solid #0058be;
  outline-offset: 2px;
}

.sim-progress {
  height: 3px;
  background: #e6ebf0;
  overflow: hidden;
}

.sim-progress__bar {
  height: 100%;
  background: linear-gradient(100deg, #0058be 0%, #0ea5e9 55%, #14b8a6 100%);
  transition: width 320ms cubic-bezier(0.22, 1, 0.36, 1);
}

.sim-swap-enter-active,
.sim-swap-leave-active {
  transition:
    opacity 200ms ease,
    transform 200ms ease;
}

.sim-swap-enter-from {
  opacity: 0;
  transform: translateY(8px);
}

.sim-swap-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

@media (prefers-reduced-motion: reduce) {
  .sim-progress__bar,
  .sim-swap-enter-active,
  .sim-swap-leave-active {
    transition: none;
  }
}

.sim-body {
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.sim-row-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.sim-kicker {
  margin: 0 0 2px;
  font-size: 12px;
  font-weight: 600;
  color: #475569;
}

.sim-sub-name {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: #0b1f3a;
}

.sim-sub-name code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  padding: 2px 6px;
  border-radius: 6px;
  background: #f1f5f9;
  color: #0b1f3a;
}

.sim-time {
  font-size: 12px;
  font-weight: 600;
  color: #475569;
  padding: 4px 10px;
  border-radius: 999px;
  background: #f1f5f9;
  font-variant-numeric: tabular-nums;
}

.sim-cards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.sim-card {
  padding: 14px;
  border-radius: 12px;
  border: 1px solid #e0e3e5;
  background: #fbfcfd;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.sim-card__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.sim-card__label {
  font-size: 12px;
  font-weight: 600;
  color: #475569;
}

.sim-status {
  font-size: 12px;
  font-weight: 600;
  padding: 3px 9px;
  border-radius: 999px;
}

.sim-status--ok {
  background: #ccfbf1;
  color: #0f5132;
}

.sim-status--warn {
  background: #fef3c7;
  color: #92400e;
}

.sim-status--danger {
  background: #fee2e2;
  color: #b91c1c;
}

.sim-kv {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  font-size: 13px;
  color: #475569;
}

.sim-mono {
  color: #0b1f3a;
  font-size: 14px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.sim-card__note {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.45;
  color: #475569;
}

.sim-wa-box {
  padding: 13px 15px;
  border-radius: 12px;
  border: 1px solid #b8e6df;
  background: #f0fdfa;
}

.sim-wa-box__head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: #0b5c54;
  margin-bottom: 4px;
}

.sim-wa-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: #14b8a6;
  flex-shrink: 0;
}

.sim-wa-box__msg {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  color: #191c1e;
}

.sim-footnote {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.5;
  color: #475569;
}

@media (max-width: 640px) {
  .sim-steps {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .sim-cards {
    grid-template-columns: 1fr;
  }

  .sim-play-btn {
    min-height: 44px;
  }
}
</style>
