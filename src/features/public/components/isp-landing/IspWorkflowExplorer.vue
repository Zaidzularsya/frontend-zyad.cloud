<script setup lang="ts">
import { computed, ref } from 'vue'

interface WorkflowStage {
  id: string
  number: string
  label: string
  title: string
  description: string
  bullets: string[]
  previewKind: 'screenshot' | 'pppoe' | 'isolir'
  screenshotSrc?: string
  screenshotAlt?: string
  urlCaption: string
}

const STAGES: WorkflowStage[] = [
  {
    id: 'web-psb',
    number: '01',
    label: 'Website ISP & Form PSB',
    title: 'Calon pelanggan daftar pasang baru langsung dari website ISP Anda',
    description:
      'Bangun halaman penawaran paket internet di subdomain Zyad atau domain milik sendiri. Setiap pengisian formulir pemasangan langsung masuk ke CRM tanpa salin manual dari chat.',
    bullets: [
      'Menampilkan paket internet langsung dari katalog produk Anda',
      'Formulir daftar pasang baru (PSB) terhubung ke manajemen lead & area layanan',
      'Siap dihubungkan ke domain .id, .co.id, atau .net milik usaha Anda',
    ],
    previewKind: 'screenshot',
    screenshotSrc: '/landing-templates/zyad-marketing/landing-editor.png',
    screenshotAlt: 'Tampilan editor halaman penawaran paket internet di Zyad Cloud',
    urlCaption: 'app.zyad.cloud/app/landing-pages/content',
  },
  {
    id: 'crm-psb',
    number: '02',
    label: 'Pipeline Pasang Baru',
    title: 'Pantau survei, penawaran, dan jadwal teknisi dari satu papan kerja',
    description:
      'Catat seluruh permintaan pemasangan baru dalam tahapan yang rapi. Kirim penawaran PDF ke WhatsApp atau email, lalu ubah menjadi sales order saat pelanggan setuju.',
    bullets: [
      'Papan pipeline visual dari prospek masuk, survei lokasi, sampai terpasang',
      'Kirim penawaran PDF dan terima persetujuan pelanggan secara online',
      'Riwayat catatan teknisi dan tindak lanjut tercatat per pelanggan',
    ],
    previewKind: 'screenshot',
    screenshotSrc: '/landing-templates/zyad-marketing/crm-pipeline.png',
    screenshotAlt: 'Tampilan papan sales pipeline CRM Zyad Cloud',
    urlCaption: 'app.zyad.cloud/app/crm/deals',
  },
  {
    id: 'import-pppoe',
    number: '03',
    label: 'Import Akun PPPoE MikroTik',
    title: 'Tarik pelanggan lama dari RouterOS v6 & v7 tanpa ketik ulang satu per satu',
    description:
      'Hubungkan router MikroTik Anda melalui jalur VPN aman tanpa butuh IP Publik statis. Import seluruh secret PPPoE yang sudah aktif ke database Zyad lalu pasangkan dengan paket tagihannya.',
    bullets: [
      'Mendukung RouterOS v6 (API) dan RouterOS v7 (REST) lewat terowongan VPN',
      'Import massal akun PPPoE beserta profil kecepatan ke data pelanggan',
      'Sinkronisasi dua arah agar data pelanggan dan router selalu sama',
    ],
    previewKind: 'pppoe',
    urlCaption: 'app.zyad.cloud/app/mikrotik/routers',
  },
  {
    id: 'billing-wa',
    number: '04',
    label: 'Tagihan Berulang WA & DOKU',
    title: 'Invoice bulanan terbit dan terkirim otomatis ke WhatsApp pelanggan',
    description:
      'Tidak perlu membuat tagihan setiap awal bulan atau memeriksa mutasi rekening satu per satu. Setiap tagihan membawa tautan pembayaran QRIS dan Virtual Account DOKU yang tercatat otomatis.',
    bullets: [
      'Penjadwalan tagihan berulang per siklus bulanan sesuai kontrak pelanggan',
      'Pengiriman invoice dan pengingat jatuh tempo langsung via WhatsApp',
      'Status invoice berubah otomatis dari Terbit menjadi Lunas saat dibayar',
    ],
    previewKind: 'screenshot',
    screenshotSrc: '/landing-templates/zyad-marketing/billing-invoices.png',
    screenshotAlt: 'Tampilan daftar invoice dan status penagihan Zyad Cloud',
    urlCaption: 'app.zyad.cloud/app/receivable/invoices',
  },
  {
    id: 'auto-isolir',
    number: '05',
    label: 'Auto-Isolir & Halaman /isolir',
    title: 'Tunggakan terisolir tepat waktu dengan halaman pembayaran bermerek ISP Anda',
    description:
      'Saat melewati batas waktu, Zyad otomatis memindahkan profil PPPoE ke profil isolir. Pelanggan yang membuka browser akan melihat halaman isolir dengan logo ISP Anda dan tombol bayar instan.',
    bullets: [
      'Perpindahan profil PPPoE otomatis tanpa memutus pelanggan lain',
      'Halaman /isolir menampilkan logo, nominal tagihan, dan tombol bayar milik ISP Anda',
      'Mendukung tombol buka manual darurat untuk kondisi khusus di lapangan',
    ],
    previewKind: 'isolir',
    urlCaption: 'isp-anda.zyad.cloud/isolir',
  },
  {
    id: 'auto-open',
    number: '06',
    label: 'Auto-Buka & Laporan Piutang',
    title: 'Begitu tagihan lunas, koneksi langsung terbuka dan arus kas tercatat rapi',
    description:
      'Pelanggan tidak perlu kirim bukti transfer tengah malam. Pembayaran online otomatis memulihkan akun PPPoE, memperbarui laporan piutang, dan mencatat saldo siap cair ke rekening usaha Anda.',
    bullets: [
      'Pemulihan akun PPPoE berjalan otomatis setelah konfirmasi pembayaran masuk',
      'Ringkasan tagihan belum lunas, pendapatan bulanan, dan jatuh tempo di beranda',
      'Manajemen saldo pembayaran dan pencairan ke rekening usaha terverifikasi',
    ],
    previewKind: 'screenshot',
    screenshotSrc: '/landing-templates/zyad-marketing/hero-dashboard.png',
    screenshotAlt: 'Tampilan beranda ringkasan tagihan dan operasional Zyad Cloud',
    urlCaption: 'app.zyad.cloud/app/dashboard',
  },
]

const activeId = ref(STAGES[0]!.id)
const activeStage = computed(() => STAGES.find((s) => s.id === activeId.value) ?? STAGES[0]!)
</script>

<template>
  <div class="wf-grid">
    <div class="wf-list" role="tablist" aria-label="Tahapan alur kerja RT/RW Net di Zyad Cloud">
      <button
        v-for="stage in STAGES"
        :key="stage.id"
        type="button"
        role="tab"
        class="wf-step"
        :class="{ 'is-active': stage.id === activeStage.id }"
        :aria-selected="stage.id === activeStage.id"
        @click="activeId = stage.id"
      >
        <span class="wf-step__num">{{ stage.number }}</span>
        <span class="wf-step__text">{{ stage.label }}</span>
      </button>
    </div>

    <Transition name="wf-swap" mode="out-in">
      <div :key="activeStage.id" class="wf-stage" role="tabpanel">
        <div class="wf-browser">
          <div class="wf-browser__bar">
            <div class="wf-dots" aria-hidden="true"><span></span><span></span><span></span></div>
            <span class="wf-url">{{ activeStage.urlCaption }}</span>
          </div>

          <div v-if="activeStage.previewKind === 'screenshot'" class="wf-shot-wrap">
            <img
              :src="activeStage.screenshotSrc"
              :alt="activeStage.screenshotAlt"
              class="wf-shot"
              loading="lazy"
            />
          </div>

          <div v-else-if="activeStage.previewKind === 'pppoe'" class="wf-mock">
            <div class="wf-mock__head">
              <div>
                <p class="wf-mock__kicker">Import Akun PPPoE</p>
                <p class="wf-mock__title">Router Utama · Terhubung via VPN</p>
              </div>
              <span class="wf-mock__badge">RouterOS v6 &amp; v7</span>
            </div>
            <div class="wf-table" role="table" aria-label="Contoh pratinjau tabel import PPPoE">
              <div class="wf-table__row wf-table__row--head" role="row">
                <span role="columnheader">Secret PPPoE</span>
                <span role="columnheader">Profil Router</span>
                <span role="columnheader">Status Sinkron</span>
              </div>
              <div class="wf-table__row" role="row">
                <span role="cell"><code>pppoe-rumah-01</code></span>
                <span role="cell">paket-20mbps</span>
                <span role="cell" class="wf-pill wf-pill--ok">Siap import</span>
              </div>
              <div class="wf-table__row" role="row">
                <span role="cell"><code>pppoe-rumah-02</code></span>
                <span role="cell">paket-30mbps</span>
                <span role="cell" class="wf-pill wf-pill--ok">Siap import</span>
              </div>
              <div class="wf-table__row" role="row">
                <span role="cell"><code>pppoe-usaha-03</code></span>
                <span role="cell">paket-50mbps</span>
                <span role="cell" class="wf-pill wf-pill--ok">Siap import</span>
              </div>
              <div class="wf-table__row" role="row">
                <span role="cell"><code>pppoe-rumah-04</code></span>
                <span role="cell">isolir-zyad</span>
                <span role="cell" class="wf-pill wf-pill--warn">Terisolir</span>
              </div>
            </div>
            <p class="wf-mock__note">
              Contoh tampilan pemetaan secret PPPoE dari MikroTik ke data pelanggan dan paket
              tagihan.
            </p>
          </div>

          <div v-else class="wf-mock wf-mock--isolir">
            <div class="wf-isolir-card">
              <span class="wf-isolir-brand">Contoh Halaman Isolir ISP Anda</span>
              <h4 class="wf-isolir-title">Layanan Internet Sementara Ditangguhkan</h4>
              <p class="wf-isolir-copy">
                Tagihan bulan berjalan melewati tanggal jatuh tempo. Selesaikan pembayaran agar
                koneksi kembali aktif secara otomatis.
              </p>
              <div class="wf-isolir-summary">
                <div>
                  <span>Paket Layanan</span>
                  <strong>Rumahan 20 Mbps</strong>
                </div>
                <div>
                  <span>Total Tagihan</span>
                  <strong>Rp150.000</strong>
                </div>
              </div>
              <div class="wf-isolir-actions">
                <span class="wf-isolir-btn">Bayar via QRIS / Virtual Account</span>
                <span class="wf-isolir-sub"
                  >Halaman publik tersedia di rute /isolir domain ISP</span
                >
              </div>
            </div>
          </div>
        </div>

        <div class="wf-detail">
          <span class="wf-detail__tag"
            >Tahap {{ activeStage.number }} · {{ activeStage.label }}</span
          >
          <h3 class="wf-detail__title">{{ activeStage.title }}</h3>
          <p class="wf-detail__desc">{{ activeStage.description }}</p>
          <ul class="wf-detail__bullets">
            <li v-for="bullet in activeStage.bullets" :key="bullet">{{ bullet }}</li>
          </ul>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.wf-grid {
  display: grid;
  grid-template-columns: minmax(250px, 320px) minmax(0, 1fr);
  gap: 28px;
  align-items: start;
}

.wf-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.wf-step {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 52px;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid #e0e3e5;
  background: #ffffff;
  color: #475569;
  font-size: 14px;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
  transition:
    border-color 150ms ease,
    background-color 150ms ease,
    color 150ms ease;
}

.wf-step:hover {
  border-color: #94a3b8;
  color: #0b1f3a;
  transform: translateX(3px);
}

.wf-step.is-active {
  border-color: #0058be;
  background: #eff6ff;
  color: #0b1f3a;
  transform: translateX(4px);
}

.wf-swap-enter-active,
.wf-swap-leave-active {
  transition:
    opacity 220ms ease,
    transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.wf-swap-enter-from {
  opacity: 0;
  transform: translateY(10px);
}

.wf-swap-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

@media (prefers-reduced-motion: reduce) {
  .wf-step:hover,
  .wf-step.is-active {
    transform: none;
  }

  .wf-swap-enter-active,
  .wf-swap-leave-active {
    transition: none;
  }
}

.wf-step:focus-visible {
  outline: 2px solid #0058be;
  outline-offset: 2px;
}

.wf-step__num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: #f1f5f9;
  color: #475569;
  font-size: 12px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
}

.wf-step.is-active .wf-step__num {
  background: #0058be;
  color: #ffffff;
}

.wf-stage {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.wf-browser {
  border-radius: 16px;
  border: 1px solid #d5dde5;
  background: #ffffff;
  overflow: hidden;
  box-shadow: 0 18px 36px -18px rgba(11, 31, 58, 0.14);
}

.wf-browser__bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  background: #f7f9fb;
  border-bottom: 1px solid #e0e3e5;
}

.wf-dots {
  display: flex;
  gap: 6px;
}

.wf-dots span {
  width: 9px;
  height: 9px;
  border-radius: 999px;
  background: #cbd5e1;
}

.wf-url {
  font-size: 12px;
  color: #475569;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.wf-shot-wrap {
  background: #f7f9fb;
}

.wf-shot {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 16 / 10;
  object-fit: cover;
  object-position: top left;
}

.wf-mock {
  padding: 24px;
  background: #ffffff;
}

.wf-mock__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 16px;
}

.wf-mock__kicker {
  margin: 0 0 2px;
  font-size: 12px;
  font-weight: 600;
  color: #0058be;
}

.wf-mock__title {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  color: #0b1f3a;
}

.wf-mock__badge {
  font-size: 12px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 999px;
  background: #ccfbf1;
  color: #0f5132;
}

.wf-table {
  border: 1px solid #e0e3e5;
  border-radius: 12px;
  overflow: hidden;
}

.wf-table__row {
  display: grid;
  grid-template-columns: 1.2fr 1fr 0.9fr;
  gap: 12px;
  align-items: center;
  padding: 11px 14px;
  font-size: 13px;
  border-top: 1px solid #edf0f3;
  color: #191c1e;
}

.wf-table__row--head {
  border-top: 0;
  background: #f7f9fb;
  font-size: 12px;
  font-weight: 700;
  color: #475569;
}

.wf-table__row code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
}

.wf-pill {
  display: inline-flex;
  justify-self: start;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
}

.wf-pill--ok {
  background: #ccfbf1;
  color: #0f5132;
}

.wf-pill--warn {
  background: #fee2e2;
  color: #b91c1c;
}

.wf-mock__note {
  margin: 12px 0 0;
  font-size: 12.5px;
  color: #475569;
}

.wf-mock--isolir {
  background: #f7f9fb;
  padding: 28px 20px;
}

.wf-isolir-card {
  max-width: 480px;
  margin: 0 auto;
  padding: 24px;
  border-radius: 16px;
  border: 1px solid #d5dde5;
  background: #ffffff;
}

.wf-isolir-brand {
  display: inline-block;
  margin-bottom: 10px;
  font-size: 12px;
  font-weight: 700;
  color: #0058be;
}

.wf-isolir-title {
  margin: 0 0 8px;
  font-size: 19px;
  font-weight: 700;
  color: #0b1f3a;
}

.wf-isolir-copy {
  margin: 0 0 16px;
  font-size: 14px;
  line-height: 1.55;
  color: #475569;
}

.wf-isolir-summary {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  padding: 14px;
  border-radius: 12px;
  background: #f7f9fb;
  border: 1px solid #e0e3e5;
  margin-bottom: 16px;
}

.wf-isolir-summary span {
  display: block;
  font-size: 12px;
  color: #475569;
  margin-bottom: 2px;
}

.wf-isolir-summary strong {
  font-size: 15px;
  color: #0b1f3a;
  font-variant-numeric: tabular-nums;
}

.wf-isolir-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.wf-isolir-btn {
  display: block;
  text-align: center;
  padding: 11px 16px;
  border-radius: 10px;
  background: #0058be;
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
}

.wf-isolir-sub {
  text-align: center;
  font-size: 12px;
  color: #475569;
}

.wf-detail {
  padding: 4px 2px 0;
}

.wf-detail__tag {
  display: inline-block;
  margin-bottom: 8px;
  font-size: 13px;
  font-weight: 600;
  color: #0058be;
}

.wf-detail__title {
  margin: 0 0 10px;
  font-size: clamp(20px, 2.2vw, 24px);
  line-height: 1.3;
  font-weight: 700;
  color: #0b1f3a;
}

.wf-detail__desc {
  margin: 0 0 14px;
  font-size: 15px;
  line-height: 1.6;
  color: #475569;
  max-width: 65ch;
}

.wf-detail__bullets {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 8px;
}

.wf-detail__bullets li {
  position: relative;
  padding-left: 22px;
  font-size: 14.5px;
  line-height: 1.5;
  color: #191c1e;
}

.wf-detail__bullets li::before {
  content: '\2713';
  position: absolute;
  left: 0;
  color: #0058be;
  font-weight: 700;
}

@media (max-width: 900px) {
  .wf-grid {
    grid-template-columns: 1fr;
    gap: 20px;
  }

  .wf-list {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 540px) {
  .wf-list {
    grid-template-columns: 1fr;
  }

  .wf-table__row {
    grid-template-columns: 1fr 1fr;
  }

  .wf-table__row span:last-child {
    grid-column: 1 / -1;
  }
}
</style>
