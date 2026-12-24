<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { AlignCenter, AlignLeft, AlignRight, Link2, SlidersHorizontal } from 'lucide-vue-next'

import type { SiteThemeTokens } from '@/features/landing/shared/theme/branding-theme'

export interface QuickStyleComponent {
  get?: (key: string) => unknown
  getStyle?: () => Record<string, string>
  addStyle?: (style: Record<string, string>) => unknown
  removeStyle?: (prop: string) => unknown
  getAttributes?: () => Record<string, string>
  addAttributes?: (attrs: Record<string, string>) => unknown
}

const props = defineProps<{
  component: QuickStyleComponent | null
  theme: SiteThemeTokens
}>()

const emit = defineEmits<{
  (e: 'switch-advanced'): void
}>()

const styleState = reactive({
  backgroundColor: '',
  color: '',
  textAlign: '',
  fontSize: '',
  fontWeight: '',
  padding: '',
  borderRadius: '',
})

const linkKind = ref<'url' | 'anchor' | 'whatsapp'>('url')
const linkHref = ref('')
const linkNewTab = ref(false)
const waPhone = ref('')
const waMessage = ref('')

const tagName = computed(() => String(props.component?.get?.('tagName') ?? '').toLowerCase())
const isLink = computed(() => tagName.value === 'a')

const friendlyLabel = computed(() => {
  if (!props.component) return ''
  const customName = String(props.component.get?.('name') ?? '').trim()
  if (customName && customName !== 'Box' && customName !== 'Text') return customName
  const map: Record<string, string> = {
    h1: 'Judul Utama (H1)',
    h2: 'Judul Bagian (H2)',
    h3: 'Subjudul (H3)',
    p: 'Paragraf Teks',
    a: 'Tombol / Tautan',
    button: 'Tombol',
    img: 'Gambar',
    section: 'Bagian Halaman',
    div: 'Kontainer',
    ul: 'Daftar',
    blockquote: 'Kutipan',
    body: 'Halaman (Body)',
  }
  return map[tagName.value] ?? 'Elemen Terpilih'
})

const bgSwatches = computed(() => [
  { label: 'Transparan', value: 'transparent' },
  { label: 'Putih', value: '#ffffff' },
  { label: 'Latar Alt', value: props.theme.surfaceAlt },
  { label: 'Gelap', value: props.theme.footerBg },
  { label: 'Utama', value: props.theme.primary },
  { label: 'Aksen', value: props.theme.accent },
])

const textSwatches = computed(() => [
  { label: 'Gelap', value: props.theme.ink },
  { label: 'Abu-abu', value: props.theme.muted },
  { label: 'Putih', value: '#ffffff' },
  { label: 'Utama', value: props.theme.primary },
  { label: 'Aksen', value: props.theme.accent },
])

const FONT_SIZES = [
  { label: 'S', value: '14px' },
  { label: 'M', value: '16px' },
  { label: 'L', value: '20px' },
  { label: 'XL', value: '28px' },
  { label: '2XL', value: '40px' },
]

const FONT_WEIGHTS = [
  { label: 'Normal', value: '400' },
  { label: 'Sedang', value: '600' },
  { label: 'Tebal', value: '700' },
  { label: 'Ekstra', value: '800' },
]

const PADDING_PRESETS = [
  { label: 'Rapat', value: '16px' },
  { label: 'Normal', value: '32px' },
  { label: 'Lega', value: '64px 24px' },
  { label: 'Hero', value: '96px 24px' },
]

const RADIUS_PRESETS = [
  { label: 'Tajam', value: '0px' },
  { label: 'Halus', value: '8px' },
  { label: 'Kartu', value: '16px' },
  { label: 'Kapsul', value: '999px' },
]

function syncFromComponent(comp: QuickStyleComponent | null) {
  if (!comp) return
  const s = comp.getStyle?.() ?? {}
  styleState.backgroundColor = s['background-color'] ?? ''
  styleState.color = s.color ?? ''
  styleState.textAlign = s['text-align'] ?? ''
  styleState.fontSize = s['font-size'] ?? ''
  styleState.fontWeight = s['font-weight'] ?? ''
  styleState.padding = s.padding ?? ''
  styleState.borderRadius = s['border-radius'] ?? ''

  const attrs = comp.getAttributes?.() ?? {}
  const href = attrs.href ?? ''
  linkHref.value = href
  linkNewTab.value = attrs.target === '_blank'

  const waMatch = /^https:\/\/wa\.me\/(\d+)(?:\?text=(.*))?$/i.exec(href)
  if (waMatch) {
    linkKind.value = 'whatsapp'
    waPhone.value = waMatch[1] ?? ''
    try {
      waMessage.value = waMatch[2] ? decodeURIComponent(waMatch[2]) : ''
    } catch {
      waMessage.value = waMatch[2] ?? ''
    }
  } else if (href.startsWith('#')) {
    linkKind.value = 'anchor'
    waPhone.value = ''
    waMessage.value = ''
  } else {
    linkKind.value = 'url'
    waPhone.value = ''
    waMessage.value = ''
  }
}

watch(
  () => props.component,
  (comp) => syncFromComponent(comp),
  { immediate: true },
)

function applyStyle(prop: string, value: string, stateKey: keyof typeof styleState) {
  styleState[stateKey] = value
  if (!props.component) return
  if (!value) {
    props.component.removeStyle?.(prop)
    return
  }
  props.component.addStyle?.({ [prop]: value })
}

function normalizeWhatsAppDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '')
  if (digits.startsWith('0')) return `62${digits.slice(1)}`
  return digits
}

function applyDirectHref(raw: string) {
  linkHref.value = raw
  if (!props.component) return
  const href = linkKind.value === 'anchor' && raw && !raw.startsWith('#') ? `#${raw}` : raw
  props.component.addAttributes?.({ href: href || '#' })
}

function applyNewTab(checked: boolean) {
  linkNewTab.value = checked
  if (!props.component) return
  props.component.addAttributes?.({
    target: checked ? '_blank' : '_self',
    ...(checked ? { rel: 'noopener noreferrer' } : {}),
  })
}

function applyWhatsApp() {
  const digits = normalizeWhatsAppDigits(waPhone.value)
  if (!digits || !props.component) return
  const msg = waMessage.value.trim()
  const href = msg
    ? `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`
    : `https://wa.me/${digits}`
  linkHref.value = href
  linkNewTab.value = true
  props.component.addAttributes?.({
    href,
    target: '_blank',
    rel: 'noopener noreferrer',
  })
}
</script>

<template>
  <div class="qs">
    <div v-if="!component" class="qs-empty">
      <p class="qs-empty-title">Belum ada elemen dipilih</p>
      <p class="qs-empty-desc">
        Klik teks, tombol, gambar, atau bagian halaman di kanvas untuk mengubah warna, ukuran, atau
        jaraknya.
      </p>
    </div>

    <template v-else>
      <div class="qs-head">
        <span class="qs-badge">{{ friendlyLabel }}</span>
        <span class="qs-tag">&lt;{{ tagName || 'el' }}&gt;</span>
      </div>

      <!-- Tautan / WhatsApp cepat (khusus tombol & tautan) -->
      <section v-if="isLink" class="qs-sec">
        <p class="qs-sec-title"><Link2 class="size-3.5" /> Tujuan Tombol / Tautan</p>
        <div class="qs-seg">
          <button
            type="button"
            :class="{ 'is-active': linkKind === 'url' }"
            @click="linkKind = 'url'"
          >
            URL
          </button>
          <button
            type="button"
            :class="{ 'is-active': linkKind === 'anchor' }"
            @click="linkKind = 'anchor'"
          >
            Bagian (#)
          </button>
          <button
            type="button"
            :class="{ 'is-active': linkKind === 'whatsapp' }"
            @click="linkKind = 'whatsapp'"
          >
            WhatsApp
          </button>
        </div>

        <template v-if="linkKind === 'whatsapp'">
          <label class="qs-field">
            <span>Nomor WhatsApp</span>
            <input
              v-model="waPhone"
              type="text"
              class="qs-input"
              placeholder="081234567890"
              @input="applyWhatsApp"
            />
          </label>
          <label class="qs-field">
            <span>Pesan Pembuka (opsional)</span>
            <input
              v-model="waMessage"
              type="text"
              class="qs-input"
              placeholder="Halo, saya ingin konsultasi..."
              @input="applyWhatsApp"
            />
          </label>
        </template>

        <template v-else>
          <label class="qs-field">
            <span>{{ linkKind === 'anchor' ? 'ID Bagian Halaman' : 'Alamat Halaman / URL' }}</span>
            <input
              :value="linkHref"
              type="text"
              class="qs-input"
              :placeholder="
                linkKind === 'anchor' ? '#harga atau #konsultasi' : '/harga atau https://...'
              "
              @input="applyDirectHref(($event.target as HTMLInputElement).value)"
            />
          </label>
          <label class="qs-check">
            <input
              type="checkbox"
              :checked="linkNewTab"
              @change="applyNewTab(($event.target as HTMLInputElement).checked)"
            />
            <span>Buka di tab baru</span>
          </label>
        </template>
      </section>

      <!-- Warna Latar -->
      <section class="qs-sec">
        <div class="qs-row-head">
          <p class="qs-sec-title">Warna Latar</p>
          <input
            type="color"
            class="qs-color-pick"
            :value="
              styleState.backgroundColor.startsWith('#') ? styleState.backgroundColor : '#ffffff'
            "
            title="Pilih warna latar bebas"
            @input="
              applyStyle(
                'background-color',
                ($event.target as HTMLInputElement).value,
                'backgroundColor',
              )
            "
          />
        </div>
        <div class="qs-swatches">
          <button
            v-for="s in bgSwatches"
            :key="s.label"
            type="button"
            class="qs-swatch"
            :class="{
              'is-active': styleState.backgroundColor === s.value,
              'is-transparent': s.value === 'transparent',
            }"
            :style="s.value !== 'transparent' ? { background: s.value } : undefined"
            :title="s.label"
            @click="applyStyle('background-color', s.value, 'backgroundColor')"
          />
        </div>
      </section>

      <!-- Warna Teks -->
      <section class="qs-sec">
        <div class="qs-row-head">
          <p class="qs-sec-title">Warna Teks</p>
          <input
            type="color"
            class="qs-color-pick"
            :value="styleState.color.startsWith('#') ? styleState.color : '#0b1f3a'"
            title="Pilih warna teks bebas"
            @input="applyStyle('color', ($event.target as HTMLInputElement).value, 'color')"
          />
        </div>
        <div class="qs-swatches">
          <button
            v-for="s in textSwatches"
            :key="s.label"
            type="button"
            class="qs-swatch"
            :class="{ 'is-active': styleState.color === s.value }"
            :style="{ background: s.value }"
            :title="s.label"
            @click="applyStyle('color', s.value, 'color')"
          />
        </div>
      </section>

      <!-- Tipografi -->
      <section class="qs-sec">
        <p class="qs-sec-title">Teks & Perataan</p>
        <div class="qs-seg">
          <button
            type="button"
            title="Rata kiri"
            :class="{ 'is-active': styleState.textAlign === 'left' }"
            @click="applyStyle('text-align', 'left', 'textAlign')"
          >
            <AlignLeft class="size-3.5" />
          </button>
          <button
            type="button"
            title="Rata tengah"
            :class="{ 'is-active': styleState.textAlign === 'center' }"
            @click="applyStyle('text-align', 'center', 'textAlign')"
          >
            <AlignCenter class="size-3.5" />
          </button>
          <button
            type="button"
            title="Rata kanan"
            :class="{ 'is-active': styleState.textAlign === 'right' }"
            @click="applyStyle('text-align', 'right', 'textAlign')"
          >
            <AlignRight class="size-3.5" />
          </button>
        </div>

        <div class="qs-pills">
          <button
            v-for="sz in FONT_SIZES"
            :key="sz.value"
            type="button"
            class="qs-pill"
            :class="{ 'is-active': styleState.fontSize === sz.value }"
            @click="applyStyle('font-size', sz.value, 'fontSize')"
          >
            {{ sz.label }}
          </button>
        </div>

        <div class="qs-pills qs-pills--4">
          <button
            v-for="w in FONT_WEIGHTS"
            :key="w.value"
            type="button"
            class="qs-pill"
            :class="{ 'is-active': styleState.fontWeight === w.value }"
            @click="applyStyle('font-weight', w.value, 'fontWeight')"
          >
            {{ w.label }}
          </button>
        </div>
      </section>

      <!-- Jarak Dalam (Padding) -->
      <section class="qs-sec">
        <p class="qs-sec-title">Jarak Dalam (Padding)</p>
        <div class="qs-pills qs-pills--4">
          <button
            v-for="p in PADDING_PRESETS"
            :key="p.label"
            type="button"
            class="qs-pill"
            :class="{ 'is-active': styleState.padding === p.value }"
            @click="applyStyle('padding', p.value, 'padding')"
          >
            {{ p.label }}
          </button>
        </div>
      </section>

      <!-- Sudut Membulat -->
      <section class="qs-sec">
        <p class="qs-sec-title">Sudut Membulat</p>
        <div class="qs-pills qs-pills--4">
          <button
            v-for="r in RADIUS_PRESETS"
            :key="r.label"
            type="button"
            class="qs-pill"
            :class="{ 'is-active': styleState.borderRadius === r.value }"
            @click="applyStyle('border-radius', r.value, 'borderRadius')"
          >
            {{ r.label }}
          </button>
        </div>
      </section>

      <button type="button" class="qs-adv-link" @click="emit('switch-advanced')">
        <SlidersHorizontal class="size-3.5" />
        Butuh kontrol detail? Buka CSS Lanjutan
      </button>
    </template>
  </div>
</template>

<style scoped>
.qs {
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  color: #1e293b;
  font-size: 12px;
}
.qs-empty {
  padding: 20px 12px;
  border-radius: 10px;
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
  text-align: center;
}
.qs-empty-title {
  margin: 0 0 6px;
  font-size: 12px;
  font-weight: 700;
  color: #0f172a;
}
.qs-empty-desc {
  margin: 0;
  font-size: 11px;
  line-height: 1.5;
  color: #64748b;
}
.qs-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.qs-badge {
  font-size: 12px;
  font-weight: 700;
  color: #0f172a;
}
.qs-tag {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 4px;
  background: #f1f5f9;
  color: #64748b;
}
.qs-sec {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid #e2e8f0;
}
.qs-row-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.qs-sec-title {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #64748b;
}
.qs-color-pick {
  width: 22px;
  height: 22px;
  padding: 0;
  border: 1px solid #cbd5e1;
  border-radius: 5px;
  background: transparent;
  cursor: pointer;
}
.qs-swatches {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.qs-swatch {
  width: 26px;
  height: 26px;
  border-radius: 7px;
  border: 1px solid rgba(15, 23, 42, 0.16);
  cursor: pointer;
  padding: 0;
}
.qs-swatch.is-transparent {
  background: linear-gradient(135deg, #fff 44%, #ef4444 45%, #ef4444 55%, #fff 56%);
}
.qs-swatch.is-active {
  outline: 2px solid #0058be;
  outline-offset: 2px;
}
.qs-seg {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 3px;
  padding: 3px;
  border-radius: 8px;
  background: #f1f5f9;
}
.qs-seg button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 5px 6px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #475569;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}
.qs-seg button.is-active {
  background: #fff;
  color: #0058be;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
}
.qs-pills {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 4px;
}
.qs-pills--4 {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}
.qs-pill {
  padding: 5px 4px;
  border-radius: 6px;
  border: 1px solid #cbd5e1;
  background: #fff;
  color: #334155;
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
}
.qs-pill.is-active {
  background: #0058be;
  border-color: #0058be;
  color: #fff;
}
.qs-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 11px;
  color: #475569;
}
.qs-input {
  width: 100%;
  padding: 6px 8px;
  border-radius: 6px;
  border: 1px solid #cbd5e1;
  background: #fff;
  color: #0f172a;
  font-size: 12px;
}
.qs-check {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: #475569;
}
.qs-adv-link {
  margin-top: 4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #334155;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}
.qs-adv-link:hover {
  border-color: #cbd5e1;
  background: #f1f5f9;
}
</style>
