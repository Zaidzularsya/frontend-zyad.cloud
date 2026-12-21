<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import { ArrowLeft, ChevronDown } from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import { useToast } from '@/components/ui/toast'
import { useConfirm } from '@/components/ui/useConfirm'
import {
  useCatalogFeaturesQuery,
  usePackagesQuery,
  useSavePackageMutation,
} from '@/features/catalog/api/catalog.queries'
import PackageCardPreview from '@/features/catalog/components/PackageCardPreview.vue'
import PackageChecks from '@/features/catalog/components/PackageChecks.vue'
import PackageLimitsTable from '@/features/catalog/components/PackageLimitsTable.vue'
import { packageErrorMessage } from '@/features/catalog/utils/errors'
import {
  baseValues,
  buildPackagePayload,
  editableLimits,
  emptyPackage,
  EXTRAS,
  isBaseSet,
  packageIssues,
  packageToForm,
  withTax,
  type PackageForm,
  type PackageIssue,
} from '@/features/catalog/utils/package-form'
import { digitsOnly, formatRupiah } from '@/features/catalog/utils/rupiah'

const route = useRoute()
const router = useRouter()
const toast = useToast()
const { dialog, ask, answer } = useConfirm()
const query = usePackagesQuery()
const features = useCatalogFeaturesQuery(ref(true))
const save = useSavePackageMutation()

const id = String(route.params.id ?? '')
const form = ref<PackageForm | null>(null)
const initialName = ref('')
const sourceId = ref('')
const saved = ref('')
const missing = ref(false)
const tried = ref(false)
const saving = ref(false)
// Tombol tetap terkunci sampai halaman berganti, jadi klik kedua tidak membuat paket kedua.
let finished = false
const serverError = ref('')
const moreOpen = ref(false)
const beforeFix = ref('')
const heading = ref<HTMLElement | null>(null)

const packages = computed(() => query.data.value?.packages ?? [])
const comparablePackages = computed(() => packages.value.filter((p) => p.id !== id))
const base = computed(() => baseValues(query.data.value?.base_sets ?? []))
const copy = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T

// Isian dibentuk sekali. Muat ulang data di latar belakang tidak boleh menimpa yang sedang diketik.
watch(
  [query.data, features.data],
  ([data, defs]) => {
    if (form.value || !data || !defs) return
    if (id) {
      const own = [...data.packages, ...data.base_sets].find((p) => p.id === id)
      if (!own) {
        missing.value = true
        return
      }
      form.value = packageToForm(own)
      initialName.value = own.name
      const others = data.packages.filter((p) => p.id !== id)
      sourceId.value = (others.find((p) => p.system === 'free') ?? others[0])?.id ?? ''
    } else {
      const from = data.packages.find((p) => p.id === route.query.from)
      form.value = emptyPackage(from)
      sourceId.value = from?.id ?? ''
    }
    saved.value = JSON.stringify(form.value)
    void nextTick(() => heading.value?.focus())
  },
  { immediate: true },
)

const isBase = computed(() => (form.value ? isBaseSet(form.value.system) : false))
const source = computed(() => packages.value.find((p) => p.id === sourceId.value))
const compare = computed(() => {
  if (isBase.value) return undefined
  return source.value
    ? { name: source.value.name, form: packageToForm(source.value) }
    : { name: 'Akses dasar', form: emptyPackage() }
})
const limits = computed(() => (form.value ? editableLimits(form.value) : []))
const mainLimits = computed(() => limits.value.filter((l) => l.main))
const otherLimits = computed(() => limits.value.filter((l) => !l.main))
const issues = computed(() =>
  form.value ? packageIssues(form.value, packages.value, base.value) : [],
)
const limitErrors = computed(() => {
  const map: Record<string, string> = {}
  if (!tried.value) return map
  for (const issue of issues.value) {
    if (issue.blocking && !map[issue.field]) map[issue.field] = issue.message
  }
  return map
})
const annualSavings = computed(() => {
  if (!form.value?.monthly || !form.value.sellAnnual || !form.value.annual) return 0
  if (form.value.annual >= form.value.monthly * 12) return 0
  return Math.round((1 - form.value.annual / (form.value.monthly * 12)) * 100)
})
const dirty = computed(() => form.value !== null && JSON.stringify(form.value) !== saved.value)
const taxes = computed(() => [...new Set([0, 11, 12, form.value?.tax ?? 0])].sort((a, b) => a - b))

// Di layar pendek (mis. 768 px) atau HP daftar pemeriksaan ada di bawah lipatan; baris aksi membawanya ke sana.
function showChecks() {
  const list = document.getElementById('pkg-checks')
  if (!list) return
  const aside = list.closest('aside')
  const isSticky = aside && getComputedStyle(aside).position === 'sticky'
  if (isSticky && aside.parentElement) {
    const parentRect = aside.parentElement.getBoundingClientRect()
    const asideRect = aside.getBoundingClientRect()
    const listRect = list.getBoundingClientRect()
    const gridBottom = window.scrollY + parentRect.bottom
    const fromBottom = asideRect.bottom - listRect.bottom
    const safeBottom = window.innerHeight - 96
    const showBottomY = gridBottom - fromBottom - safeBottom
    const showTopY = gridBottom - (asideRect.bottom - listRect.top) - 96
    window.scrollTo({ top: Math.max(0, Math.min(showBottomY, showTopY)), behavior: 'smooth' })
  } else {
    list.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }
  list.querySelector('button')?.focus({ preventScroll: true })
}

function fieldError(field: string): string {
  if (!tried.value) return ''
  return issues.value.find((i) => i.blocking && i.field === field)?.message ?? ''
}

const FIELD_IDS: Record<string, string> = {
  name: 'pkg-name',
  price: 'pkg-price',
  annual: 'pkg-annual',
}
async function openField(field: string) {
  if (otherLimits.value.some((l) => l.key === field)) moreOpen.value = true
  await nextTick()
  const el = document.getElementById(FIELD_IDS[field] ?? field)
  el?.focus({ preventScroll: true })
  el?.scrollIntoView({ block: 'center' })
}

function setLimit(key: string, value: number | undefined) {
  if (!form.value) return
  if (value === undefined) delete form.value.limits[key]
  else form.value.limits[key] = value
  delete form.value.texts[key]
  beforeFix.value = ''
}

function setExtra(key: string, event: Event) {
  if (!form.value) return
  if ((event.target as HTMLInputElement).checked) form.value.extras[key] = true
  else delete form.value.extras[key]
  beforeFix.value = ''
}

function setText(key: string, value: string | undefined) {
  if (!form.value) return
  if (value === undefined) delete form.value.texts[key]
  else form.value.texts[key] = value
}

function setMoney(field: 'monthly' | 'annual', event: Event) {
  if (!form.value) return
  const input = event.target as HTMLInputElement
  const digits = digitsOnly(input.value, 10)
  form.value[field] = digits ? Number(digits) : null
  input.value = money(form.value[field])
}
const money = (value: number | null) => (value === null ? '' : value.toLocaleString('id-ID'))

async function toggleAnnual(event: Event) {
  if (!form.value) return
  form.value.sellAnnual = (event.target as HTMLInputElement).checked
  if (form.value.sellAnnual) await openField('annual')
}

function applyFix(issue: PackageIssue) {
  if (!form.value) return
  const { limits, extras, texts } = form.value
  const snapshot = JSON.stringify({ limits, extras, texts })
  issue.fix?.apply(form.value)
  beforeFix.value = snapshot
}

function undoFix() {
  if (form.value && beforeFix.value) Object.assign(form.value, JSON.parse(beforeFix.value))
  beforeFix.value = ''
}

async function changeSource(event: Event) {
  if (!form.value) return
  const select = event.target as HTMLSelectElement
  const nextId = select.value
  const next = nextId ? packages.value.find((p) => p.id === nextId) : undefined
  if (nextId && !next) return
  const nextName = next?.name ?? 'Akses dasar'
  const contents = (f: PackageForm) => JSON.stringify([f.limits, f.extras, f.texts])
  if (contents(form.value) !== contents(emptyPackage(source.value))) {
    select.value = sourceId.value
    const ok = await ask({
      title: 'Ganti isi paket?',
      message: `Batas dan fitur yang sudah Anda ubah akan diganti dengan isi ${nextName}. Nama dan harga tetap.`,
      confirmLabel: 'Ganti isi',
    })
    if (!ok) return
  }
  const { limits, extras, texts, rest } = emptyPackage(next)
  Object.assign(form.value, { limits, extras, texts, rest })
  sourceId.value = next?.id ?? ''
  beforeFix.value = ''
}

async function submit(publish: boolean) {
  if (!form.value || saving.value) return
  tried.value = true
  serverError.value = ''
  // Draf boleh tanpa harga bulanan, tetapi tetap menolak isian yang pasti ditolak backend.
  const stop = issues.value.find(
    (i) => i.blocking && (publish || isBase.value || i.field !== 'price'),
  )
  if (stop) {
    await openField(stop.field)
    return
  }
  saving.value = true
  try {
    const warnings = publish && !isBase.value ? issues.value.filter((i) => !i.blocking) : []
    if (warnings.length) {
      const ok = await ask({
        title: form.value.isPublic ? 'Tetap simpan?' : 'Tetap terbitkan?',
        message: `Masih ada ${warnings.length} hal perlu dicek: ${warnings.map((w) => w.title).join('; ')}.`,
        confirmLabel: form.value.isPublic ? 'Simpan' : 'Terbitkan',
        cancelLabel: 'Periksa lagi',
      })
      if (!ok) return
    }
    const next = { ...copy(form.value), isPublic: publish && !isBase.value }
    const active = new Set((features.data.value ?? []).map((f) => f.key))
    const result = await save.mutateAsync({ id, payload: buildPackagePayload(next, active) })
    finished = true
    toast.success(
      isBase.value
        ? `${result.name} disimpan. ${result.synced ?? 0} workspace diperbarui.`
        : publish
          ? `${result.name} tampil di halaman harga.`
          : `${result.name} disimpan sebagai draf.`,
    )
    await router.push({ name: 'platform-crm-products' })
  } catch (error) {
    serverError.value = packageErrorMessage(error)
  } finally {
    saving.value = false
  }
}

onBeforeRouteLeave(async () => {
  if (finished) return true
  if (saving.value) return false
  if (!dirty.value) return true
  return ask({
    title: 'Buang perubahan?',
    message: 'Isian yang belum disimpan akan hilang.',
    confirmLabel: 'Buang perubahan',
    cancelLabel: 'Lanjut mengisi',
    tone: 'danger',
  })
})
function warnUnload(event: BeforeUnloadEvent) {
  if (dirty.value && !finished) event.preventDefault()
}
onMounted(() => window.addEventListener('beforeunload', warnUnload))
onBeforeUnmount(() => window.removeEventListener('beforeunload', warnUnload))

function retry() {
  void query.refetch()
  void features.refetch()
}

const field =
  'min-h-11 w-full rounded-xl border bg-white px-3 py-2 text-base outline-none transition-colors placeholder:text-gray-500 focus-visible:ring-3 focus-visible:ring-brand-500/60 dark:bg-gray-950 dark:placeholder:text-gray-400 dark:focus-visible:ring-brand-300/70'
const border = (invalid: boolean) =>
  invalid
    ? 'border-2 border-red-600 dark:border-red-400'
    : 'border-gray-500 focus:border-brand-500 dark:border-gray-500 dark:focus:border-brand-400'
const muted = 'text-gray-600 dark:text-gray-400'
const cardSection =
  'rounded-2xl border border-gray-200/90 bg-white p-5 shadow-xs sm:p-6 dark:border-gray-800 dark:bg-gray-900'
const link =
  'inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-sm font-semibold text-brand-500 underline underline-offset-4 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-brand-300 dark:hover:text-brand-200'
</script>

<template>
  <div class="mx-auto max-w-6xl">
    <RouterLink :to="{ name: 'platform-crm-products' }" :class="link">
      <ArrowLeft class="size-4 shrink-0" aria-hidden="true" />
      Kembali ke daftar paket
    </RouterLink>

    <div
      v-if="missing"
      class="mt-4 rounded-2xl border border-gray-200 bg-white p-8 dark:border-gray-800 dark:bg-gray-900"
    >
      <h1 class="text-2xl font-bold tracking-tight">Paket tidak ditemukan</h1>
      <p class="mt-1" :class="muted">
        Paket ini mungkin sudah dihapus. Pilih paket lain dari daftar.
      </p>
    </div>

    <div
      v-else-if="query.isError.value || features.isError.value"
      class="mt-4 rounded-2xl border border-red-200 bg-white p-8 dark:border-red-900/60 dark:bg-gray-900"
      role="alert"
    >
      <h1 class="text-2xl font-bold tracking-tight text-red-800 dark:text-red-300">
        Form paket gagal dimuat
      </h1>
      <p class="mt-1 mb-4" :class="muted">Server tidak menjawab. Belum ada yang berubah.</p>
      <BaseButton variant="outline" class="min-h-11" @click="retry">Muat ulang</BaseButton>
    </div>

    <div
      v-else-if="!form"
      class="mt-4 rounded-2xl border border-gray-200 bg-white p-8 dark:border-gray-800 dark:bg-gray-900"
      role="status"
    >
      <h1 class="text-2xl font-bold tracking-tight">Memuat form paket</h1>
      <p class="mt-1" :class="muted">Mengambil isi paket dan daftar fitur.</p>
    </div>

    <template v-else>
      <header class="mt-2 mb-6">
        <div class="flex flex-wrap items-center gap-2.5">
          <h1
            ref="heading"
            tabindex="-1"
            class="text-2xl font-bold tracking-tight text-gray-950 outline-none dark:text-gray-50"
          >
            {{ id ? `Ubah ${initialName}` : 'Buat paket' }}
          </h1>
          <span
            v-if="isBase"
            class="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700 dark:bg-brand-950/70 dark:text-brand-300"
          >
            Akses dasar
          </span>
          <span
            v-else-if="form.isPublic"
            class="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800 dark:bg-teal-950/70 dark:text-teal-300"
          >
            <span class="size-1.5 rounded-full bg-teal-500" aria-hidden="true" />
            Tayang
          </span>
          <span
            v-else
            class="inline-flex items-center gap-1.5 rounded-full bg-gray-200/80 px-2.5 py-0.5 text-xs font-semibold text-gray-700 dark:bg-gray-800 dark:text-gray-300"
          >
            <span class="size-1.5 rounded-full bg-gray-400" aria-hidden="true" />
            Draf
          </span>
        </div>

        <p
          v-if="id"
          class="mt-3 max-w-3xl rounded-xl border border-brand-200/80 bg-brand-50/60 px-4 py-2.5 text-sm text-brand-950 dark:border-brand-900/70 dark:bg-brand-950/40 dark:text-brand-200"
        >
          {{
            isBase
              ? 'Perubahan langsung berlaku untuk semua workspace yang memakai akses dasar ini. Paket yang mengatur angkanya sendiri tidak berubah.'
              : 'Perubahan berlaku untuk pembelian baru. Pelanggan lama tetap memakai isi paket saat mereka membeli.'
          }}
        </p>
      </header>

      <div
        class="grid items-start gap-7 pb-8"
        :class="isBase ? 'max-w-2xl' : 'xl:grid-cols-[minmax(0,1fr)_22rem]'"
      >
        <form novalidate class="space-y-5" @submit.prevent>
          <section :class="cardSection" class="space-y-4">
            <h2 class="text-base font-bold tracking-tight text-gray-950 dark:text-gray-50">
              {{ isBase ? 'Identitas akses dasar' : 'Identitas paket' }}
            </h2>

            <label v-if="!id && packages.length" class="block">
              <span class="mb-1.5 block text-sm font-semibold">Salin isi dari</span>
              <select :value="sourceId" :class="[field, border(false)]" @change="changeSource">
                <option value="">Akses dasar</option>
                <option v-for="p in packages" :key="p.id" :value="p.id">{{ p.name }}</option>
              </select>
            </label>

            <div>
              <label for="pkg-name" class="mb-1.5 block text-sm font-semibold">
                {{ isBase ? 'Nama' : 'Nama paket' }}
              </label>
              <input
                id="pkg-name"
                v-model="form.name"
                maxlength="60"
                autocomplete="off"
                placeholder="Nama yang dilihat pembeli"
                :aria-invalid="!!fieldError('name')"
                aria-describedby="pkg-name-error"
                :class="[field, border(!!fieldError('name'))]"
              />
              <p
                id="pkg-name-error"
                class="mt-1.5 text-sm font-medium text-red-700 empty:hidden dark:text-red-300"
              >
                {{ fieldError('name') }}
              </p>
            </div>

            <label v-if="!isBase" class="block">
              <span class="mb-1.5 block text-sm font-semibold">Cocok untuk siapa</span>
              <textarea
                v-model="form.description"
                maxlength="160"
                rows="3"
                placeholder="Satu kalimat, tampil di bawah nama paket"
                :class="[field, border(false)]"
              />
            </label>
          </section>

          <section v-if="form.system === 'free'" :class="cardSection">
            <h2 class="text-base font-bold tracking-tight text-gray-950 dark:text-gray-50">
              Harga
            </h2>
            <p class="mt-1.5 text-sm" :class="muted">
              Paket ini gratis dan diberikan ke semua akun baru, jadi harganya tidak bisa diubah.
            </p>
          </section>

          <section v-else-if="!isBase" :class="cardSection">
            <h2 class="text-base font-bold tracking-tight text-gray-950 dark:text-gray-50">
              Harga & periode
            </h2>
            <div class="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label for="pkg-price" class="mb-1.5 block text-sm font-semibold">
                  Per bulan, sebelum pajak
                </label>
                <div class="relative">
                  <span class="absolute top-1/2 left-3 -translate-y-1/2 text-sm" :class="muted">
                    Rp
                  </span>
                  <input
                    id="pkg-price"
                    :value="money(form.monthly)"
                    inputmode="numeric"
                    autocomplete="off"
                    :aria-invalid="!!fieldError('price')"
                    aria-describedby="pkg-price-error pkg-total"
                    class="!pl-10 tabular-nums"
                    :class="[field, border(!!fieldError('price'))]"
                    @input="setMoney('monthly', $event)"
                  />
                </div>
                <p
                  id="pkg-price-error"
                  class="mt-1.5 text-sm font-medium text-red-700 empty:hidden dark:text-red-300"
                >
                  {{ fieldError('price') }}
                </p>
              </div>
              <label class="block">
                <span class="mb-1.5 block text-sm font-semibold">Pajak</span>
                <select v-model.number="form.tax" :class="[field, border(false)]">
                  <option v-for="t in taxes" :key="t" :value="t">
                    {{ t ? `${t}%` : 'Tanpa pajak' }}
                  </option>
                </select>
              </label>
            </div>

            <p
              id="pkg-total"
              class="mt-4 rounded-xl bg-gray-50 px-3.5 py-2.5 text-sm tabular-nums dark:bg-gray-950/70"
            >
              <template v-if="form.monthly">
                Pembeli membayar
                <b class="font-semibold text-gray-950 dark:text-gray-50">{{
                  formatRupiah(withTax(form.monthly, form.tax))
                }}</b>
                per bulan{{ form.tax > 0 ? ` (termasuk pajak ${form.tax}%)` : ' (tanpa pajak)' }}.
              </template>
              <span v-else :class="muted">Harga akhir muncul setelah Anda mengisi harga.</span>
            </p>

            <div
              class="mt-4 rounded-xl border p-3.5 transition-colors"
              :class="
                form.sellAnnual
                  ? 'border-brand-300 bg-brand-50/40 dark:border-brand-800 dark:bg-brand-950/30'
                  : 'border-gray-200 dark:border-gray-800'
              "
            >
              <label class="flex min-h-11 cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  :checked="form.sellAnnual"
                  class="size-5 shrink-0 accent-brand-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
                  @change="toggleAnnual"
                />
                <b class="text-sm font-semibold">Jual juga per tahun</b>
              </label>
              <div v-if="form.sellAnnual" class="mt-2 sm:w-2/3">
                <label for="pkg-annual" class="mb-1.5 block text-sm font-semibold">
                  Per tahun, sebelum pajak
                </label>
                <div class="relative">
                  <span class="absolute top-1/2 left-3 -translate-y-1/2 text-sm" :class="muted">
                    Rp
                  </span>
                  <input
                    id="pkg-annual"
                    :value="money(form.annual)"
                    inputmode="numeric"
                    autocomplete="off"
                    :aria-invalid="!!fieldError('annual')"
                    aria-describedby="pkg-annual-error"
                    class="!pl-10 tabular-nums"
                    :class="[field, border(!!fieldError('annual'))]"
                    @input="setMoney('annual', $event)"
                  />
                </div>
                <p
                  id="pkg-annual-error"
                  class="mt-1.5 text-sm font-medium text-red-700 empty:hidden dark:text-red-300"
                >
                  {{ fieldError('annual') }}
                </p>
                <p
                  v-if="form.annual"
                  class="mt-2 text-xs tabular-nums text-gray-600 dark:text-gray-400"
                >
                  Pembeli membayar
                  <b class="font-semibold text-gray-900 dark:text-gray-100">{{
                    formatRupiah(withTax(form.annual, form.tax))
                  }}</b>
                  per tahun.
                  <span
                    v-if="annualSavings > 0"
                    class="ml-1 inline-flex rounded-full bg-teal-50 px-2 py-0.5 font-semibold text-teal-800 dark:bg-teal-950 dark:text-teal-300"
                  >
                    Hemat {{ annualSavings }}%
                  </span>
                </p>
              </div>
            </div>
          </section>

          <section :class="cardSection">
            <div class="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 class="text-base font-bold tracking-tight text-gray-950 dark:text-gray-50">
                  Batas pemakaian
                </h2>
                <p class="mt-1 max-w-prose text-sm" :class="muted">
                  <template v-if="isBase">
                    Angka yang didapat setiap workspace. Isian yang boleh kosong berarti tanpa
                    batas.
                  </template>
                  <template v-else>
                    CRM, landing page, tagihan, dan WhatsApp selalu didapat. Di sini Anda mengatur
                    seberapa banyak. Kosongkan isian untuk memakai angka yang tertulis samar.
                  </template>
                </p>
              </div>
              <label
                v-if="id && !isBase && comparablePackages.length"
                class="flex items-center gap-2 text-sm"
              >
                <span class="shrink-0 font-medium" :class="muted">Bandingkan:</span>
                <select
                  v-model="sourceId"
                  aria-label="Paket pembanding"
                  class="min-h-11 rounded-xl border border-gray-500 bg-white px-2.5 py-1.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-brand-500/60 dark:border-gray-500 dark:bg-gray-950"
                >
                  <option value="">Akses dasar</option>
                  <option v-for="p in comparablePackages" :key="p.id" :value="p.id">
                    {{ p.name }}
                  </option>
                </select>
              </label>
            </div>

            <PackageLimitsTable
              :limits="isBase ? limits : mainLimits"
              :form="form"
              :base="base"
              :compare="compare"
              :errors="limitErrors"
              @change="setLimit"
            />

            <details
              v-if="!isBase"
              class="mt-3 border-t border-gray-200/80 pt-2 dark:border-gray-800"
              :open="moreOpen"
              @toggle="moreOpen = ($event.target as HTMLDetailsElement).open"
            >
              <summary class="cursor-pointer list-none" :class="link">
                <ChevronDown
                  class="size-4 shrink-0 transition-transform"
                  :class="{ 'rotate-180': moreOpen }"
                  aria-hidden="true"
                />
                {{ moreOpen ? 'Tutup' : 'Atur' }} {{ otherLimits.length }} batas lainnya
              </summary>
              <div class="mt-3">
                <PackageLimitsTable
                  :limits="otherLimits"
                  :form="form"
                  :base="base"
                  :compare="compare"
                  :errors="limitErrors"
                  @change="setLimit"
                />
              </div>
            </details>
          </section>

          <section v-if="!isBase" :class="cardSection">
            <h2 class="text-base font-bold tracking-tight text-gray-950 dark:text-gray-50">
              Fitur tambahan
            </h2>
            <p class="mt-1 mb-4 text-sm" :class="muted">
              Tidak termasuk akses dasar. Centang kalau paket ini memberikannya.
            </p>
            <div class="space-y-2.5">
              <label
                v-for="extra in EXTRAS"
                :key="extra.key"
                class="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors"
                :class="
                  form.extras[extra.key]
                    ? 'border-brand-500 bg-brand-50/50 dark:border-brand-400 dark:bg-brand-950/40'
                    : 'border-gray-200 hover:border-gray-300 dark:border-gray-800 dark:hover:border-gray-700'
                "
              >
                <input
                  :id="extra.key"
                  type="checkbox"
                  :checked="!!form.extras[extra.key]"
                  class="mt-0.5 size-5 shrink-0 accent-brand-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
                  @change="setExtra(extra.key, $event)"
                />
                <span>
                  <b class="block text-sm font-semibold text-gray-950 dark:text-gray-50">
                    {{ extra.name }}
                  </b>
                  <span class="block text-sm" :class="muted">{{ extra.description }}</span>
                </span>
              </label>
            </div>
          </section>
        </form>

        <aside v-if="!isBase" aria-label="Pratinjau" class="space-y-5 xl:sticky xl:top-22">
          <div>
            <p
              class="mb-2 text-xs font-semibold tracking-wider text-gray-500 uppercase dark:text-gray-400"
            >
              Yang dilihat pembeli
            </p>
            <PackageCardPreview :form="form" :base="base" @text="setText" />
          </div>
          <PackageChecks
            id="pkg-checks"
            :issues="issues"
            :undoable="!!beforeFix"
            @open="openField"
            @fix="applyFix"
            @undo="undoFix"
          />
        </aside>

        <PackageChecks
          v-else-if="issues.length"
          id="pkg-checks"
          :issues="issues"
          :undoable="false"
          @open="openField"
        />
      </div>

      <div
        class="sticky bottom-3 z-20 mt-6 rounded-2xl border border-gray-200 bg-white/95 px-4 py-3 shadow-lg shadow-gray-900/10 backdrop-blur sm:px-5 dark:border-gray-700 dark:bg-gray-900/95 dark:shadow-black/40"
      >
        <p
          v-if="serverError"
          role="alert"
          class="mb-2 text-sm font-semibold text-red-700 dark:text-red-300"
        >
          Belum tersimpan. {{ serverError }}
        </p>
        <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <div class="mr-auto flex flex-wrap items-center gap-x-3 text-sm max-sm:w-full">
            <button
              v-if="issues.length"
              type="button"
              class="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-sm font-semibold text-amber-800 underline underline-offset-4 hover:text-amber-900 focus-visible:outline-2 focus-visible:outline-amber-600 dark:text-amber-300 dark:hover:text-amber-200"
              @click="showChecks"
            >
              <span class="size-2 rounded-full bg-amber-500" aria-hidden="true" />
              {{ issues.length }} hal perlu dicek
            </button>
            <span v-if="dirty" class="max-sm:hidden" :class="muted">
              Ada perubahan yang belum disimpan.
            </span>
          </div>
          <BaseButton
            v-if="!form.system"
            variant="outline"
            class="min-h-11 max-sm:flex-1"
            :disabled="saving"
            @click="submit(false)"
          >
            {{ form.isPublic ? 'Jadikan draf' : 'Simpan draf' }}
          </BaseButton>
          <BaseButton class="min-h-11 max-sm:flex-1" :disabled="saving" @click="submit(true)">
            {{
              saving ? 'Menyimpan...' : form.isPublic || isBase ? 'Simpan perubahan' : 'Terbitkan'
            }}
          </BaseButton>
        </div>
      </div>
    </template>

    <ConfirmDialog v-bind="dialog" @confirm="answer(true)" @cancel="answer(false)" />
  </div>
</template>
