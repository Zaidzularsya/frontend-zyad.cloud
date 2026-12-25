<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'

import { http } from '@/lib/http'
import { landingApi, SubmitFormError } from '@/features/landing/shared/api/landing.api'

const props = defineProps<{
  selectedInterest?: string
}>()

const WHATSAPP_NUMBER = '6289656144397'
const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'] as const

const formId = ref('')
const loadingForm = ref(true)
const submitting = ref(false)
const submitted = ref(false)
const submittedVia = ref<'crm' | 'whatsapp'>('crm')
const submitError = ref('')
const waFallbackUrl = ref('')

const values = reactive({
  name: '',
  email: '',
  phone: '',
  company: '',
  subscribers: '',
  interest: '',
  message: '',
  consent: false,
  website: '',
})

const errors = reactive<Record<string, string>>({})

watch(
  () => props.selectedInterest,
  (next) => {
    if (next) values.interest = next
  },
  { immediate: true },
)

onMounted(async () => {
  try {
    const res = await http.get<{
      data?: {
        forms?: Array<{ id?: string; ID?: string }>
        Forms?: Array<{ id?: string; ID?: string }>
      }
      forms?: Array<{ id?: string; ID?: string }>
      Forms?: Array<{ id?: string; ID?: string }>
    }>('/public/landing/resolve?home=1')
    const payload = res.data?.data ?? res.data
    const list = payload?.forms ?? payload?.Forms ?? []
    const first = list[0]
    formId.value = first?.id ?? first?.ID ?? ''
  } catch {
    formId.value = ''
  } finally {
    loadingForm.value = false
  }
})

function buildWhatsAppHref(customIntro?: string): string {
  const lines = [
    customIntro ||
      'Halo tim Zyad Cloud, saya ingin menjadwalkan demo untuk bisnis RT/RW Net / ISP.',
    values.name.trim() ? `Nama: ${values.name.trim()}` : '',
    values.company.trim() ? `Usaha / ISP: ${values.company.trim()}` : '',
    values.subscribers ? `Estimasi pelanggan: ${values.subscribers}` : '',
    values.interest.trim() ? `Minat: ${values.interest.trim()}` : '',
    values.message.trim() ? `Catatan: ${values.message.trim()}` : '',
  ].filter(Boolean)
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`
}

function validate(): boolean {
  Object.keys(errors).forEach((k) => {
    errors[k] = ''
  })
  let ok = true
  if (!values.name.trim()) {
    errors.name = 'Nama lengkap wajib diisi.'
    ok = false
  }
  if (!values.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
    errors.email = 'Masukkan alamat email yang valid.'
    ok = false
  }
  if (!values.phone.trim()) {
    errors.phone = 'Nomor WhatsApp wajib diisi.'
    ok = false
  }
  if (!values.consent) {
    errors.consent = 'Centang persetujuan pemrosesan data terlebih dahulu.'
    ok = false
  }
  return ok
}

function buildContext(): Record<string, string> {
  const params = new URLSearchParams(window.location.search)
  const ctx: Record<string, string> = {}
  if (document.referrer) ctx.referrer = document.referrer
  for (const key of UTM_KEYS) {
    const val = params.get(key)
    if (val) ctx[key] = val
  }
  return ctx
}

let attemptKey: string | null = null

async function onSubmit() {
  if (submitting.value) return
  submitError.value = ''
  if (!validate()) return

  if (!formId.value) {
    waFallbackUrl.value = buildWhatsAppHref()
    submittedVia.value = 'whatsapp'
    submitted.value = true
    window.open(waFallbackUrl.value, '_blank', 'noopener,noreferrer')
    return
  }

  submitting.value = true
  attemptKey ??= crypto.randomUUID()
  try {
    const fields: Record<string, unknown> = {
      name: values.name.trim(),
      email: values.email.trim(),
      phone: values.phone.trim(),
      consent: true,
      page_url: window.location.href,
    }
    if (values.company.trim()) fields.company = values.company.trim()
    if (values.interest.trim()) fields.interest = values.interest.trim()
    const noteParts = [
      values.subscribers ? `Estimasi pelanggan PPPoE: ${values.subscribers}` : '',
      values.message.trim(),
    ].filter(Boolean)
    if (noteParts.length) fields.message = noteParts.join(' | ')

    await landingApi.submitPublicForm(
      formId.value,
      {
        fields,
        consent: true,
        website: values.website,
        context: buildContext(),
      },
      attemptKey,
    )
    attemptKey = null
    submittedVia.value = 'crm'
    waFallbackUrl.value = buildWhatsAppHref()
    submitted.value = true
  } catch (err) {
    if (err instanceof SubmitFormError && err.status === 429) {
      submitError.value = 'Terlalu banyak percobaan pengiriman. Silakan coba beberapa menit lagi.'
    } else {
      submitError.value =
        'Pesan belum berhasil terkirim ke sistem. Anda bisa mencoba lagi atau lanjut lewat WhatsApp.'
      waFallbackUrl.value = buildWhatsAppHref()
    }
  } finally {
    submitting.value = false
  }
}

function resetForm() {
  submitted.value = false
  submitError.value = ''
  values.message = ''
}
</script>

<template>
  <div class="con-grid">
    <div class="con-aside">
      <div class="con-eyebrow">
        <span class="con-node" aria-hidden="true"></span>
        <span>Konsultasi &amp; Demo Langsung</span>
      </div>
      <h2 class="con-title">Bicarakan kondisi jaringan dan target RT/RW Net Anda</h2>
      <p class="con-copy">
        Ceritakan versi RouterOS MikroTik, estimasi jumlah pelanggan PPPoE, dan alur penagihan yang
        sedang Anda pakai. Tim kami bantu hitung paket yang pas dan tunjukkan alur kerjanya secara
        langsung.
      </p>

      <ul class="con-points">
        <li>Demo langsung alur PSB, import PPPoE, tagihan WA, sampai auto-isolir</li>
        <li>Rekomendasi migrasi pelanggan lama tanpa mengganggu koneksi aktif</li>
        <li>Pendampingan konfigurasi VPN MikroTik dan domain website ISP Anda</li>
      </ul>

      <a
        :href="
          buildWhatsAppHref(
            'Halo tim Zyad Cloud, saya ingin konsultasi sistem billing & auto-isolir RT/RW Net.',
          )
        "
        target="_blank"
        rel="noopener noreferrer"
        class="con-wa-btn"
      >
        Chat Langsung via WhatsApp
      </a>
    </div>

    <div class="con-card">
      <div v-if="submitted" class="con-success" role="status" aria-live="polite">
        <h3 class="con-success__title">
          {{
            submittedVia === 'crm'
              ? 'Permintaan konsultasi Anda sudah kami terima'
              : 'Lanjutkan percakapan di WhatsApp'
          }}
        </h3>
        <p class="con-success__copy">
          {{
            submittedVia === 'crm'
              ? 'Tim Zyad Cloud akan menghubungi nomor WhatsApp atau email yang Anda daftarkan untuk menjadwalkan sesi demo.'
              : 'Data konsultasi Anda sudah disiapkan di pesan WhatsApp. Klik tombol di bawah jika tab WhatsApp belum terbuka.'
          }}
        </p>
        <div class="con-success__actions">
          <a
            :href="waFallbackUrl || buildWhatsAppHref()"
            target="_blank"
            rel="noopener noreferrer"
            class="con-submit"
          >
            Buka WhatsApp Sekarang
          </a>
          <button type="button" class="con-reset-btn" @click="resetForm">Kirim pesan lain</button>
        </div>
      </div>

      <form v-else class="con-form" novalidate @submit.prevent="onSubmit">
        <input
          v-model="values.website"
          type="text"
          name="website"
          tabindex="-1"
          autocomplete="off"
          class="con-honeypot"
          aria-hidden="true"
        />

        <div class="con-row">
          <label class="con-field">
            <span>Nama lengkap *</span>
            <input
              v-model="values.name"
              type="text"
              autocomplete="name"
              placeholder="Nama Anda"
              :aria-invalid="Boolean(errors.name)"
              required
            />
            <span v-if="errors.name" class="con-err" role="alert">{{ errors.name }}</span>
          </label>

          <label class="con-field">
            <span>No. WhatsApp *</span>
            <input
              v-model="values.phone"
              type="tel"
              autocomplete="tel"
              placeholder="08xxxxxxxxxx"
              :aria-invalid="Boolean(errors.phone)"
              required
            />
            <span v-if="errors.phone" class="con-err" role="alert">{{ errors.phone }}</span>
          </label>
        </div>

        <div class="con-row">
          <label class="con-field">
            <span>Email *</span>
            <input
              v-model="values.email"
              type="email"
              autocomplete="email"
              placeholder="nama@usaha-isp.id"
              :aria-invalid="Boolean(errors.email)"
              required
            />
            <span v-if="errors.email" class="con-err" role="alert">{{ errors.email }}</span>
          </label>

          <label class="con-field">
            <span>Nama ISP / RT-RW Net</span>
            <input
              v-model="values.company"
              type="text"
              autocomplete="organization"
              placeholder="Nama usaha jaringan Anda"
            />
          </label>
        </div>

        <div class="con-row">
          <label class="con-field">
            <span>Estimasi pelanggan aktif</span>
            <select v-model="values.subscribers">
              <option value="">Pilih rentang pelanggan</option>
              <option value="Baru mulai (< 50 pelanggan)">Baru mulai (&lt; 50 pelanggan)</option>
              <option value="50 - 250 pelanggan">50 sampai 250 pelanggan</option>
              <option value="251 - 1.000 pelanggan">251 sampai 1.000 pelanggan</option>
              <option value="Di atas 1.000 pelanggan">Di atas 1.000 pelanggan</option>
            </select>
          </label>

          <label class="con-field">
            <span>Kebutuhan utama</span>
            <input
              v-model="values.interest"
              type="text"
              placeholder="Billing, Auto-Isolir, Website ISP"
            />
          </label>
        </div>

        <label class="con-field">
          <span>Catatan tambahan (opsional)</span>
          <textarea
            v-model="values.message"
            rows="3"
            placeholder="Misalnya: jumlah router MikroTik, versi RouterOS, atau kebutuhan domain sendiri"
          ></textarea>
        </label>

        <label class="con-consent">
          <input v-model="values.consent" type="checkbox" :aria-invalid="Boolean(errors.consent)" />
          <span>
            Saya menyetujui data di atas diproses untuk keperluan demo dan konsultasi sesuai
            <RouterLink :to="{ name: 'legal-privacy' }">Kebijakan Privasi</RouterLink>.
          </span>
        </label>
        <span v-if="errors.consent" class="con-err" role="alert">{{ errors.consent }}</span>

        <div v-if="submitError" class="con-alert" role="alert">
          <p>{{ submitError }}</p>
          <a
            v-if="waFallbackUrl"
            :href="waFallbackUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="con-alert__link"
          >
            Lanjutkan lewat WhatsApp
          </a>
        </div>

        <button type="submit" class="con-submit" :disabled="submitting || loadingForm">
          {{ submitting ? 'Mengirim permintaan...' : 'Jadwalkan Demo Gratis' }}
        </button>
      </form>
    </div>
  </div>
</template>

<style scoped>
.con-grid {
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
  gap: 36px;
  align-items: start;
}

.con-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
  font-size: 13px;
  font-weight: 700;
  color: #0058be;
}

.con-node {
  width: 9px;
  height: 9px;
  border-radius: 999px;
  background: #22d3ee;
}

.con-title {
  margin: 0 0 14px;
  font-size: clamp(26px, 3.2vw, 36px);
  line-height: 1.2;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: #0b1f3a;
}

.con-copy {
  margin: 0 0 20px;
  font-size: 15.5px;
  line-height: 1.65;
  color: #475569;
  max-width: 54ch;
}

.con-points {
  margin: 0 0 24px;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-size: 14.5px;
  color: #191c1e;
}

.con-points li {
  position: relative;
  padding-left: 22px;
}

.con-points li::before {
  content: '\2713';
  position: absolute;
  left: 0;
  color: #0058be;
  font-weight: 700;
}

.con-wa-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 46px;
  padding: 11px 20px;
  border-radius: 10px;
  border: 1px solid #0b1f3a;
  background: #ffffff;
  color: #0b1f3a;
  font-size: 14.5px;
  font-weight: 600;
  text-decoration: none;
  transition: background-color 150ms ease;
}

.con-wa-btn:hover {
  background: #edf2f7;
}

.con-wa-btn:focus-visible {
  outline: 2px solid #0058be;
  outline-offset: 2px;
}

.con-card {
  padding: 28px;
  border-radius: 16px;
  border: 1px solid #d5dde5;
  background: #ffffff;
  box-shadow: 0 18px 36px -20px rgba(11, 31, 58, 0.14);
}

.con-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.con-honeypot {
  position: absolute;
  left: -9999px;
  width: 1px;
  height: 1px;
  opacity: 0;
}

.con-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.con-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  font-size: 13px;
  font-weight: 600;
  color: #0b1f3a;
}

.con-field input,
.con-field select,
.con-field textarea {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  min-height: 44px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #191c1e;
  font: inherit;
  font-size: 14px;
  font-weight: 400;
}

.con-field textarea {
  min-height: 88px;
  resize: vertical;
}

.con-field input:focus-visible,
.con-field select:focus-visible,
.con-field textarea:focus-visible {
  outline: 2px solid #0058be;
  outline-offset: 1px;
  border-color: #0058be;
}

.con-consent {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  font-size: 13px;
  line-height: 1.5;
  color: #475569;
  cursor: pointer;
}

.con-consent input {
  width: 18px;
  height: 18px;
  margin-top: 2px;
  flex-shrink: 0;
}

.con-consent a {
  color: #0058be;
  text-decoration: underline;
}

.con-err {
  font-size: 12.5px;
  font-weight: 500;
  color: #b91c1c;
}

.con-alert {
  padding: 12px 14px;
  border-radius: 10px;
  border: 1px solid #fecaca;
  background: #fef2f2;
  color: #b91c1c;
  font-size: 13.5px;
}

.con-alert p {
  margin: 0 0 6px;
}

.con-alert__link {
  color: #0058be;
  font-weight: 600;
  text-decoration: underline;
}

.con-submit {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 48px;
  padding: 12px 20px;
  border-radius: 10px;
  border: 1px solid #0058be;
  background: #0058be;
  color: #ffffff;
  font-size: 15px;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  transition: background-color 150ms ease;
}

.con-submit:hover:not(:disabled) {
  background: #004799;
}

.con-submit:disabled {
  opacity: 0.6;
  cursor: wait;
}

.con-submit:focus-visible {
  outline: 2px solid #0058be;
  outline-offset: 2px;
}

.con-success {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px 4px;
}

.con-success__title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: #0b1f3a;
}

.con-success__copy {
  margin: 0;
  font-size: 14.5px;
  line-height: 1.6;
  color: #475569;
}

.con-success__actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 8px;
}

.con-reset-btn {
  min-height: 44px;
  padding: 10px 16px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0b1f3a;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

@media (max-width: 900px) {
  .con-grid {
    grid-template-columns: 1fr;
    gap: 24px;
  }
}

@media (max-width: 600px) {
  .con-card {
    padding: 20px;
  }

  .con-row {
    grid-template-columns: 1fr;
  }
}
</style>
