<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ChevronDown, ChevronUp, Globe, Loader2, Pencil, Plus, Trash2 } from 'lucide-vue-next'

import {
  buildDestination,
  destinationForApi,
  validateDestinationForm,
  formFromItem,
  hrefForItem,
  normalizeLinkType,
  type NavLinkType,
} from '@/features/landing/shared/nav/destination'
import type { LandingMenuItem } from '@/features/landing/shared/types/landing.types'
import { useLandingChromeStore } from '@/stores/landingChrome'

/**
 * Right-pane editor for a selected `zyad-tenant-footer` component.
 * Only the footer nav items are edited here (tenant-wide, persists immediately
 * to /admin/landing/menus) — brand comes from the same tenant branding edited
 * in the header panel, and copyright/columns are out of scope (see
 * grapes.footer-component.ts doc comment). Removing this component from the
 * canvas is the "don't use a footer" toggle — there is no separate flag.
 */

const chrome = useLandingChromeStore()

// ── Tagline / deskripsi brand di footer (global) ──────────────────────────
const tagline = ref('')
const taglineDirty = ref(false)
watch(
  () => chrome.canvasBranding.tagline,
  (val) => {
    if (!taglineDirty.value) tagline.value = val ?? ''
  },
  { immediate: true },
)
function onTaglineInput(val: string) {
  tagline.value = val
  taglineDirty.value = true
  chrome.setBrandDraft({ tagline: val })
}
async function saveTagline() {
  await chrome.saveBranding({ tagline: tagline.value.trim() })
  if (!chrome.saveError) taglineDirty.value = false
}

// ── Multi-kolom footer (global) ───────────────────────────────────────────
const selectedColumnId = ref('')
const showNewColumn = ref(false)
const newColumnName = ref('')
const editingColumnId = ref('')
const editingColumnName = ref('')

watch(
  () => chrome.footerMenus,
  (menus) => {
    if (!menus.length) {
      selectedColumnId.value = ''
      return
    }
    if (!menus.some((m) => m.id === selectedColumnId.value)) {
      selectedColumnId.value = menus[0]!.id
    }
  },
  { immediate: true, deep: true },
)

const activeMenuId = computed(() => selectedColumnId.value || chrome.footerMenu?.id || '')

const items = computed(() => {
  const list = activeMenuId.value
    ? (chrome.footerItemsByMenu[activeMenuId.value] ?? chrome.footerItems)
    : chrome.footerItems
  return [...list].filter((i) => !i.parent_id).sort((a, b) => a.sort_order - b.sort_order)
})

async function createColumn() {
  const created = await chrome.addFooterColumn(newColumnName.value)
  if (created) {
    selectedColumnId.value = created.id
    newColumnName.value = ''
    showNewColumn.value = false
  }
}

function startRenameColumn(id: string, currentName: string) {
  editingColumnId.value = id
  editingColumnName.value = currentName
}

async function saveRenameColumn() {
  if (!editingColumnId.value || !editingColumnName.value.trim()) return
  await chrome.renameFooterColumn(editingColumnId.value, editingColumnName.value)
  if (!chrome.saveError) {
    editingColumnId.value = ''
    editingColumnName.value = ''
  }
}

async function deleteColumn(id: string) {
  await chrome.removeFooterColumn(id)
}

const showItemForm = ref(false)
const editingId = ref('')
const formError = ref('')
const itemForm = reactive({
  label: '',
  link_type: 'internal_page' as NavLinkType,
  slug: '',
  anchor: '',
  externalUrl: '',
  target: 'self',
})

const previewHref = computed(() =>
  buildDestination({
    link_type: itemForm.link_type,
    slug: itemForm.slug,
    anchor: itemForm.anchor,
    externalUrl: itemForm.externalUrl,
  }),
)

function resetItemForm() {
  editingId.value = ''
  formError.value = ''
  itemForm.label = ''
  itemForm.link_type = 'internal_page'
  itemForm.slug = ''
  itemForm.anchor = ''
  itemForm.externalUrl = ''
  itemForm.target = 'self'
}

function startAdd() {
  resetItemForm()
  showItemForm.value = true
}

function startEdit(item: LandingMenuItem) {
  const f = formFromItem(item)
  editingId.value = item.id
  formError.value = ''
  itemForm.label = item.label
  itemForm.link_type = normalizeLinkType(item.link_type)
  itemForm.slug = f.slug
  itemForm.anchor = f.anchor
  itemForm.externalUrl = f.externalUrl
  itemForm.target = item.target || 'self'
  showItemForm.value = true
}

function cancelItem() {
  resetItemForm()
  showItemForm.value = false
}

async function submitItem() {
  formError.value = ''
  if (!itemForm.label.trim()) {
    formError.value = 'Label wajib diisi.'
    return
  }
  const formInvalid = validateDestinationForm({
    link_type: itemForm.link_type,
    slug: itemForm.slug,
    anchor: itemForm.anchor,
    externalUrl: itemForm.externalUrl,
  })
  if (formInvalid) {
    formError.value = formInvalid
    return
  }
  const destination = destinationForApi({
    link_type: itemForm.link_type,
    slug: itemForm.slug,
    anchor: itemForm.anchor,
    externalUrl: itemForm.externalUrl,
  })
  if (!destination) {
    formError.value = 'Tujuan wajib diisi.'
    return
  }
  if (itemForm.link_type === 'external_link') {
    try {
      new URL(itemForm.externalUrl)
    } catch {
      formError.value = 'URL eksternal harus valid (https://…).'
      return
    }
  }
  const payload = {
    label: itemForm.label.trim(),
    link_type: itemForm.link_type,
    destination,
    target: itemForm.target,
    is_enabled: true,
    parent_id: null,
  }
  if (activeMenuId.value && chrome.footerMenus.length > 0) {
    if (editingId.value)
      await chrome.updateFooterColumnItem(activeMenuId.value, editingId.value, payload)
    else await chrome.addFooterColumnItem(activeMenuId.value, payload)
  } else {
    if (editingId.value) await chrome.updateFooterNavItem(editingId.value, payload)
    else await chrome.addFooterNavItem(payload)
  }
  if (!chrome.saveError) cancelItem()
}

function moveItem(id: string, dir: -1 | 1) {
  if (activeMenuId.value && chrome.footerMenus.length > 0) {
    void chrome.moveFooterColumnItem(activeMenuId.value, id, dir)
    return
  }
  void chrome.moveFooterNavItem(id, dir)
}

function removeItem(id: string) {
  if (activeMenuId.value && chrome.footerMenus.length > 0) {
    void chrome.removeFooterColumnItem(activeMenuId.value, id)
    return
  }
  void chrome.removeFooterNavItem(id)
}
</script>

<template>
  <div class="hp">
    <div class="hp-head-row">
      <p class="hp-title">Footer</p>
      <span class="hp-scope hp-scope--global">
        <Globe class="size-3" />
        Global (semua halaman)
      </span>
    </div>
    <p v-if="chrome.readOnly" class="hp-note">
      Anda tidak punya izin mengedit navigasi / brand tenant.
    </p>
    <p v-if="chrome.loadError" class="hp-error">{{ chrome.loadError }}</p>
    <p v-if="chrome.saveError" class="hp-error">{{ chrome.saveError }}</p>

    <details class="hp-sec" open>
      <summary>Kolom &amp; Navigasi<ChevronDown class="hp-chev" /></summary>
      <div class="hp-body">
        <p class="hp-hint">
          Hapus block ini dari kanvas kalau halaman ini tidak perlu footer tenant.
        </p>

        <!-- Pemilih & pengelola kolom footer -->
        <div v-if="chrome.footerMenus.length > 0" class="hp-cols">
          <div class="hp-col-tabs">
            <button
              v-for="col in chrome.footerMenus"
              :key="col.id"
              type="button"
              class="hp-col-tab"
              :class="{ 'is-active': activeMenuId === col.id }"
              @click="selectedColumnId = col.id"
            >
              {{ col.name }}
            </button>
          </div>
          <div v-if="activeMenuId" class="hp-col-bar">
            <template v-if="editingColumnId === activeMenuId">
              <input
                v-model="editingColumnName"
                type="text"
                class="hp-input"
                placeholder="Nama kolom"
              />
              <button
                type="button"
                class="hp-mini-btn"
                :disabled="chrome.saving"
                @click="saveRenameColumn"
              >
                Simpan
              </button>
            </template>
            <template v-else>
              <button
                type="button"
                class="hp-mini-btn"
                :disabled="chrome.readOnly"
                @click="
                  startRenameColumn(
                    activeMenuId,
                    chrome.footerMenus.find((m) => m.id === activeMenuId)?.name || '',
                  )
                "
              >
                Ubah nama kolom
              </button>
              <button
                v-if="chrome.footerMenus.length > 1"
                type="button"
                class="hp-mini-btn hp-mini-btn--danger"
                :disabled="chrome.readOnly || chrome.saving"
                @click="deleteColumn(activeMenuId)"
              >
                Hapus kolom
              </button>
            </template>
          </div>
        </div>

        <ul v-if="items.length" class="hp-items">
          <li v-for="(item, idx) in items" :key="item.id" class="hp-item">
            <span class="hp-item-main">
              <span class="hp-item-label">{{ item.label }}</span>
              <span class="hp-item-dest">{{ hrefForItem(item) || '-' }}</span>
            </span>
            <span class="hp-item-actions">
              <button
                type="button"
                title="Naik"
                :disabled="idx === 0 || chrome.saving"
                @click="moveItem(item.id, -1)"
              >
                <ChevronUp class="size-3.5" />
              </button>
              <button
                type="button"
                title="Turun"
                :disabled="idx === items.length - 1 || chrome.saving"
                @click="moveItem(item.id, 1)"
              >
                <ChevronDown class="size-3.5" />
              </button>
              <button type="button" title="Edit" @click="startEdit(item)">
                <Pencil class="size-3.5" />
              </button>
              <button
                type="button"
                title="Hapus"
                :disabled="chrome.saving"
                @click="removeItem(item.id)"
              >
                <Trash2 class="size-3.5" />
              </button>
            </span>
          </li>
        </ul>
        <p v-else class="hp-empty">Belum ada item navigasi footer.</p>

        <div v-if="!showItemForm" class="hp-row-btns">
          <button type="button" class="hp-btn" :disabled="chrome.readOnly" @click="startAdd">
            <Plus class="size-3.5" /> Tambah item
          </button>
          <button
            v-if="!showNewColumn"
            type="button"
            class="hp-btn hp-btn--ghost"
            :disabled="chrome.readOnly"
            @click="showNewColumn = true"
          >
            <Plus class="size-3.5" /> Tambah kolom
          </button>
        </div>

        <div v-if="showNewColumn" class="hp-form">
          <label class="hp-label">
            Nama kolom baru
            <input
              v-model="newColumnName"
              type="text"
              class="hp-input"
              placeholder="Produk / Perusahaan / Legal"
            />
          </label>
          <div class="hp-form-actions">
            <button
              type="button"
              class="hp-btn"
              :disabled="chrome.saving || !newColumnName.trim()"
              @click="createColumn"
            >
              Buat kolom
            </button>
            <button type="button" class="hp-btn hp-btn--ghost" @click="showNewColumn = false">
              Batal
            </button>
          </div>
        </div>

        <div v-if="showItemForm" class="hp-form">
          <label class="hp-label">
            Label
            <input v-model="itemForm.label" type="text" class="hp-input" placeholder="Kebijakan" />
          </label>
          <label class="hp-label">
            Jenis tautan
            <select v-model="itemForm.link_type" class="hp-input">
              <option value="internal_page">Halaman internal</option>
              <option value="anchor">Anchor (#bagian)</option>
              <option value="external_link">URL eksternal</option>
              <option value="button">Tombol</option>
            </select>
          </label>
          <label v-if="itemForm.link_type === 'anchor'" class="hp-label">
            Anchor
            <input v-model="itemForm.anchor" type="text" class="hp-input" placeholder="faq" />
          </label>
          <label v-else-if="itemForm.link_type === 'external_link'" class="hp-label">
            URL
            <input
              v-model="itemForm.externalUrl"
              type="url"
              class="hp-input"
              placeholder="https://…"
            />
          </label>
          <label v-else class="hp-label">
            Slug halaman
            <input v-model="itemForm.slug" type="text" class="hp-input" placeholder="privacy" />
          </label>
          <p class="hp-hint">Tujuan: {{ previewHref || '—' }}</p>
          <p v-if="formError" class="hp-error">{{ formError }}</p>
          <div class="hp-form-actions">
            <button type="button" class="hp-btn" :disabled="chrome.saving" @click="submitItem">
              {{ editingId ? 'Simpan' : 'Tambah' }}
            </button>
            <button type="button" class="hp-btn hp-btn--ghost" @click="cancelItem">Batal</button>
          </div>
        </div>
      </div>
    </details>

    <details class="hp-sec">
      <summary>Deskripsi Brand<ChevronDown class="hp-chev" /></summary>
      <div class="hp-body">
        <label class="hp-label">
          Tagline / deskripsi singkat footer
          <textarea
            :value="tagline"
            rows="3"
            class="hp-input"
            placeholder="Deskripsi singkat bisnis yang tampil di bawah logo footer."
            :disabled="chrome.readOnly"
            @input="onTaglineInput(($event.target as HTMLTextAreaElement).value)"
          />
        </label>
        <button
          type="button"
          class="hp-btn"
          :disabled="!taglineDirty || chrome.saving || chrome.readOnly"
          @click="saveTagline"
        >
          <Loader2 v-if="chrome.saving" class="size-3.5 animate-spin" />
          Simpan deskripsi
        </button>
      </div>
    </details>
  </div>
</template>

<style scoped>
.hp {
  padding: 12px 12px 24px;
  font-size: 12px;
  color: #475569;
}
.hp-head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 10px;
}
.hp-head-row .hp-title {
  margin: 0;
}
.hp-scope {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 600;
  white-space: nowrap;
}
.hp-scope--global {
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1d4ed8;
}
.hp-cols {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.hp-col-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.hp-col-tab {
  padding: 4px 8px;
  border-radius: 6px;
  border: 1px solid #cbd5e1;
  background: #fff;
  color: #334155;
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
}
.hp-col-tab.is-active {
  background: #0058be;
  border-color: #0058be;
  color: #fff;
}
.hp-col-bar {
  display: flex;
  align-items: center;
  gap: 6px;
}
.hp-mini-btn {
  padding: 3px 7px;
  border-radius: 5px;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #334155;
  font-size: 11px;
  cursor: pointer;
}
.hp-mini-btn--danger {
  color: #dc2626;
  border-color: #fecaca;
  background: #fef2f2;
}
.hp-row-btns {
  display: flex;
  gap: 6px;
}
.hp-row-btns .hp-btn {
  flex: 1;
}
.hp-title {
  margin: 0 0 10px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: #94a3b8;
}
.hp-note {
  margin: 0 0 10px;
  padding: 6px 8px;
  border-radius: 6px;
  background: #fff7ed;
  color: #b45309;
}
.hp-error {
  margin: 6px 0;
  color: #dc2626;
}
.hp-sec {
  border-top: 1px solid #f1f5f9;
}
.hp-sec > summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 2px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  color: #64748b;
  cursor: pointer;
  list-style: none;
}
.hp-sec > summary::-webkit-details-marker {
  display: none;
}
.hp-chev {
  width: 14px;
  height: 14px;
  transition: transform 0.15s ease;
}
.hp-sec[open] > summary .hp-chev {
  transform: rotate(180deg);
}
.hp-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 2px 2px 12px;
}
.hp-label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 11px;
  color: #64748b;
}
.hp-input {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 7px 9px;
  font-size: 12px;
  color: #0f172a;
  background: #ffffff;
}
.hp-input:focus {
  outline: none;
  border-color: #0369a1;
  box-shadow: 0 0 0 3px rgba(3, 105, 161, 0.12);
}
.hp-hint {
  margin: 0;
  font-size: 11px;
  color: #94a3b8;
}
.hp-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 12px;
  border: 0;
  border-radius: 8px;
  background: #0369a1;
  color: #ffffff;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.hp-btn:disabled {
  opacity: 0.5;
  cursor: default;
}
.hp-btn--ghost {
  background: #f1f5f9;
  color: #475569;
}
.hp-form,
.hp-form-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.hp-form-actions {
  flex-direction: row;
}
.hp-items {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.hp-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 8px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
}
.hp-item-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.hp-item-label {
  font-size: 12px;
  font-weight: 600;
  color: #1e293b;
}
.hp-item-dest {
  font-size: 10px;
  color: #94a3b8;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.hp-item-actions {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
}
.hp-item-actions button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #94a3b8;
  cursor: pointer;
}
.hp-item-actions button:hover:not(:disabled) {
  background: #f1f5f9;
  color: #0369a1;
}
.hp-item-actions button:disabled {
  opacity: 0.4;
  cursor: default;
}
.hp-empty {
  margin: 0;
  font-size: 11px;
  color: #94a3b8;
  font-style: italic;
}
</style>
