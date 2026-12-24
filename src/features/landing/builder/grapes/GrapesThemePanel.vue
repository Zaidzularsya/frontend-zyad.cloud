<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { Globe, Loader2, RotateCcw } from 'lucide-vue-next'

import {
  DEFAULT_SITE_THEME,
  FONT_OPTIONS,
  RADIUS_OPTIONS,
  THEME_PRESETS,
  patchBrandingWithTheme,
  type SiteThemePreset,
  type SiteThemeTokens,
} from '@/features/landing/shared/theme/branding-theme'
import { useLandingChromeStore } from '@/stores/landingChrome'

const chrome = useLandingChromeStore()

const form = reactive<SiteThemeTokens>({ ...DEFAULT_SITE_THEME })
const dirty = ref(false)
const savedNotice = ref(false)

watch(
  () => chrome.canvasTheme,
  (theme) => {
    if (dirty.value) return
    Object.assign(form, theme)
  },
  { immediate: true, deep: true },
)

function touch<K extends keyof SiteThemeTokens>(key: K, value: SiteThemeTokens[K]) {
  form[key] = value
  dirty.value = true
  savedNotice.value = false
  chrome.setThemeDraft({ ...form })
}

function applyPreset(preset: SiteThemePreset) {
  Object.assign(form, preset.tokens)
  dirty.value = true
  savedNotice.value = false
  chrome.setThemeDraft({ ...form })
}

function resetToDefault() {
  Object.assign(form, DEFAULT_SITE_THEME)
  dirty.value = true
  savedNotice.value = false
  chrome.setThemeDraft({ ...form })
}

async function saveTheme() {
  const patch = patchBrandingWithTheme(chrome.branding, { ...form })
  await chrome.saveBranding(patch)
  if (!chrome.saveError) {
    dirty.value = false
    savedNotice.value = true
    window.setTimeout(() => (savedNotice.value = false), 3000)
  }
}
</script>

<template>
  <div class="tp">
    <div class="tp-head">
      <p class="tp-title">Tema Situs</p>
      <span class="tp-scope">
        <Globe class="size-3" />
        Global (semua halaman)
      </span>
    </div>
    <p class="tp-desc">
      Warna, font, dan sudut tombol di sini otomatis dipakai oleh Header, Footer, Pricing, serta
      seluruh halaman situs Anda.
    </p>

    <p v-if="chrome.readOnly" class="tp-note">Anda tidak punya izin mengubah tema situs ini.</p>
    <p v-if="chrome.saveError" class="tp-error">{{ chrome.saveError }}</p>
    <p v-if="savedNotice" class="tp-ok">Tema situs tersimpan dan aktif di semua halaman.</p>

    <section class="tp-sec">
      <p class="tp-sec-title">Preset Palet Siap Pakai</p>
      <div class="tp-presets">
        <button
          v-for="preset in THEME_PRESETS"
          :key="preset.id"
          type="button"
          class="tp-preset"
          :disabled="chrome.readOnly"
          :title="preset.description"
          @click="applyPreset(preset)"
        >
          <span class="tp-swatches">
            <span class="tp-dot" :style="{ background: preset.tokens.primary }"></span>
            <span class="tp-dot" :style="{ background: preset.tokens.accent }"></span>
            <span class="tp-dot" :style="{ background: preset.tokens.footerBg }"></span>
          </span>
          <span class="tp-preset-name">{{ preset.name }}</span>
        </button>
      </div>
    </section>

    <section class="tp-sec">
      <p class="tp-sec-title">Warna Utama</p>
      <div class="tp-colors">
        <label class="tp-color-row">
          <span>Warna Utama (CTA)</span>
          <span class="tp-color-ctl">
            <input
              type="color"
              :value="form.primary"
              :disabled="chrome.readOnly"
              @input="touch('primary', ($event.target as HTMLInputElement).value)"
            />
            <code>{{ form.primary }}</code>
          </span>
        </label>
        <label class="tp-color-row">
          <span>Warna Aksen</span>
          <span class="tp-color-ctl">
            <input
              type="color"
              :value="form.accent"
              :disabled="chrome.readOnly"
              @input="touch('accent', ($event.target as HTMLInputElement).value)"
            />
            <code>{{ form.accent }}</code>
          </span>
        </label>
        <label class="tp-color-row">
          <span>Latar Halaman</span>
          <span class="tp-color-ctl">
            <input
              type="color"
              :value="form.surface"
              :disabled="chrome.readOnly"
              @input="touch('surface', ($event.target as HTMLInputElement).value)"
            />
            <code>{{ form.surface }}</code>
          </span>
        </label>
        <label class="tp-color-row">
          <span>Teks Utama</span>
          <span class="tp-color-ctl">
            <input
              type="color"
              :value="form.ink"
              :disabled="chrome.readOnly"
              @input="touch('ink', ($event.target as HTMLInputElement).value)"
            />
            <code>{{ form.ink }}</code>
          </span>
        </label>
        <label class="tp-color-row">
          <span>Latar Footer</span>
          <span class="tp-color-ctl">
            <input
              type="color"
              :value="form.footerBg"
              :disabled="chrome.readOnly"
              @input="touch('footerBg', ($event.target as HTMLInputElement).value)"
            />
            <code>{{ form.footerBg }}</code>
          </span>
        </label>
      </div>
    </section>

    <section class="tp-sec">
      <p class="tp-sec-title">Tipografi & Bentuk</p>
      <label class="tp-field">
        <span>Font Judul</span>
        <select
          :value="form.fontHeading"
          class="tp-select"
          :disabled="chrome.readOnly"
          @change="touch('fontHeading', ($event.target as HTMLSelectElement).value)"
        >
          <option v-for="f in FONT_OPTIONS" :key="f.value" :value="f.value">{{ f.label }}</option>
        </select>
      </label>
      <label class="tp-field">
        <span>Font Isi</span>
        <select
          :value="form.fontBody"
          class="tp-select"
          :disabled="chrome.readOnly"
          @change="touch('fontBody', ($event.target as HTMLSelectElement).value)"
        >
          <option v-for="f in FONT_OPTIONS" :key="f.value" :value="f.value">{{ f.label }}</option>
        </select>
      </label>
      <div class="tp-field">
        <span>Sudut Tombol & Kartu</span>
        <div class="tp-pills">
          <button
            v-for="r in RADIUS_OPTIONS"
            :key="r.value"
            type="button"
            class="tp-pill"
            :class="{ 'is-active': form.radius === r.value }"
            :disabled="chrome.readOnly"
            @click="touch('radius', r.value)"
          >
            {{ r.label.split(' ')[0] }}
          </button>
        </div>
      </div>
    </section>

    <div class="tp-footer">
      <button
        type="button"
        class="tp-btn tp-btn--primary"
        :disabled="chrome.readOnly || chrome.saving || !dirty"
        @click="saveTheme"
      >
        <Loader2 v-if="chrome.saving" class="size-3.5 animate-spin" />
        Simpan Tema Situs
      </button>
      <button
        type="button"
        class="tp-btn tp-btn--ghost"
        title="Kembalikan ke tema standar"
        :disabled="chrome.readOnly || chrome.saving"
        @click="resetToDefault"
      >
        <RotateCcw class="size-3.5" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.tp {
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  color: #1e293b;
  font-size: 12px;
}
.tp-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.tp-title {
  margin: 0;
  font-size: 13px;
  font-weight: 700;
  color: #0f172a;
}
.tp-scope {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  border-radius: 999px;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1d4ed8;
  font-size: 10px;
  font-weight: 600;
  white-space: nowrap;
}
.tp-desc {
  margin: 0;
  font-size: 11px;
  line-height: 1.5;
  color: #64748b;
}
.tp-note {
  margin: 0;
  padding: 8px;
  border-radius: 6px;
  background: #f1f5f9;
  color: #475569;
  font-size: 11px;
}
.tp-error {
  margin: 0;
  padding: 8px;
  border-radius: 6px;
  background: #fef2f2;
  color: #b91c1c;
  font-size: 11px;
}
.tp-ok {
  margin: 0;
  padding: 8px;
  border-radius: 6px;
  background: #ecfdf5;
  color: #047857;
  font-size: 11px;
}
.tp-sec {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid #e2e8f0;
}
.tp-sec-title {
  margin: 0;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #64748b;
}
.tp-presets {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}
.tp-preset {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 5px;
  padding: 8px;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  background: #fff;
  cursor: pointer;
  text-align: left;
  transition:
    border-color 0.15s,
    background 0.15s;
}
.tp-preset:hover:not(:disabled) {
  border-color: #0ea5e9;
  background: #f0f9ff;
}
.tp-swatches {
  display: inline-flex;
  gap: 4px;
}
.tp-dot {
  width: 14px;
  height: 14px;
  border-radius: 999px;
  border: 1px solid rgba(15, 23, 42, 0.14);
}
.tp-preset-name {
  font-size: 11px;
  font-weight: 600;
  color: #0f172a;
}
.tp-colors {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.tp-color-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: #334155;
}
.tp-color-ctl {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.tp-color-ctl input[type='color'] {
  width: 24px;
  height: 24px;
  padding: 0;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  background: transparent;
  cursor: pointer;
}
.tp-color-ctl code {
  font-size: 11px;
  color: #64748b;
  min-width: 56px;
}
.tp-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 11px;
  font-weight: 500;
  color: #475569;
}
.tp-select {
  width: 100%;
  padding: 6px 8px;
  border-radius: 6px;
  border: 1px solid #cbd5e1;
  background: #fff;
  color: #0f172a;
  font-size: 12px;
}
.tp-pills {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 4px;
}
.tp-pill {
  padding: 5px 4px;
  border-radius: 6px;
  border: 1px solid #cbd5e1;
  background: #fff;
  color: #334155;
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
}
.tp-pill.is-active {
  background: #0058be;
  border-color: #0058be;
  color: #fff;
}
.tp-footer {
  display: flex;
  gap: 6px;
  padding-top: 8px;
  border-top: 1px solid #e2e8f0;
}
.tp-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 10px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.tp-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.tp-btn--primary {
  flex: 1;
  border: 0;
  background: #0058be;
  color: #fff;
}
.tp-btn--ghost {
  border: 1px solid #cbd5e1;
  background: #fff;
  color: #475569;
}
</style>
