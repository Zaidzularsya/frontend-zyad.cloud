<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'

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
const dirty = computed(() => form.value !== null && JSON.stringify(form.value) !== saved.value)
const taxes = computed(() => [...new Set([0, 11, 12, form.value?.tax ?? 0])].sort((a, b) => a - b))

// Di layar pendek atau HP daftar pemeriksaan ada di bawah lipatan; baris aksi membawanya ke sana.
function showChecks() {
  const list = document.getElementById('pkg-checks')
  list?.scrollIntoView({ block: 'center' })
  list?.querySelector('button')?.focus({ preventScroll: true })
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
  const next = packages.value.find((p) => p.id === select.value)
  if (!next) return
  const contents = (f: PackageForm) => JSON.stringify([f.limits, f.extras, f.texts])
  if (contents(form.value) !== contents(emptyPackage(source.value))) {
    select.value = sourceId.value
    const ok = await ask({
      title: 'Ganti isi paket?',
      message: `Batas dan fitur yang sudah Anda ubah akan diganti dengan isi ${next.name}. Nama dan harga tetap.`,
      confirmLabel: 'Ganti isi',
    })
    if (!ok) return
  }
  const { limits, extras, texts, rest } = emptyPackage(next)
  Object.assign(form.value, { limits, extras, texts, rest })
  sourceId.value = next.id
  beforeFix.value = ''
}

async function submit(publish: boolean) {
  if (!form.value || saving.value) return
  tried.value = true
  serverError.value = ''
  // Draf cukup punya nama; penerbitan butuh semua yang wajib.
  const stop = issues.value.find(
    (i) => i.blocking && (publish || isBase.value || i.field === 'name'),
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
  'min-h-11 w-full rounded-lg border bg-white px-3 py-2 text-base outline-none placeholder:text-gray-600 focus-visible:ring-3 focus-visible:ring-brand-500/60 dark:bg-gray-900 dark:placeholder:text-gray-400 dark:focus-visible:ring-brand-300/70'
const border = (invalid: boolean) =>
  invalid ? 'border-2 border-red-600 dark:border-red-400' : 'border-gray-500'
const muted = 'text-gray-600 dark:text-gray-400'
const section = 'border-t border-gray-300 py-7 dark:border-gray-700'
const link =
  'inline-flex min-h-11 items-center rounded font-semibold text-brand-500 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-brand-300'
</script>

<template>
  <div class="mx-auto max-w-6xl">
    <RouterLink :to="{ name: 'platform-crm-products' }" :class="link">
      Kembali ke daftar paket
    </RouterLink>

    <div v-if="missing" class="py-10">
      <h1 class="text-2xl font-bold tracking-tight">Paket tidak ditemukan</h1>
      <p class="mt-1" :class="muted">
        Paket ini mungkin sudah dihapus. Pilih paket lain dari daftar.
      </p>
    </div>
    <div v-else-if="query.isError.value || features.isError.value" class="py-10" role="alert">
      <h1 class="text-2xl font-bold tracking-tight">Form paket gagal dimuat</h1>
      <p class="mt-1 mb-4" :class="muted">Server tidak menjawab. Belum ada yang berubah.</p>
      <BaseButton variant="outline" class="min-h-11" @click="retry">Muat ulang</BaseButton>
    </div>
    <div v-else-if="!form" class="py-10" role="status">
      <h1 class="text-2xl font-bold tracking-tight">Memuat form paket</h1>
      <p class="mt-1" :class="muted">Mengambil isi paket dan daftar fitur.</p>
    </div>

    <template v-else>
      <h1 ref="heading" tabindex="-1" class="text-2xl font-bold tracking-tight outline-none">
        {{ id ? `Ubah ${JSON.parse(saved).name}` : 'Buat paket' }}
      </h1>
      <p v-if="id" class="mt-1 max-w-prose" :class="muted">
        {{
          isBase
            ? 'Perubahan langsung berlaku untuk semua workspace yang memakai akses dasar ini. Paket yang mengatur angkanya sendiri tidak berubah.'
            : 'Perubahan berlaku untuk pembelian baru. Pelanggan lama tetap memakai isi paket saat mereka membeli.'
        }}
      </p>

      <div
        class="grid items-start gap-x-12"
        :class="isBase ? 'max-w-2xl' : 'xl:grid-cols-[minmax(0,1fr)_21rem]'"
      >
        <form novalidate @submit.prevent>
          <section class="space-y-4 pt-5 pb-7">
            <label v-if="!id && packages.length" class="block">
              <span class="mb-1.5 block font-semibold">Salin isi dari</span>
              <select :value="sourceId" :class="[field, border(false)]" @change="changeSource">
                <option v-if="!sourceId" value="">Akses dasar</option>
                <option v-for="p in packages" :key="p.id" :value="p.id">{{ p.name }}</option>
              </select>
            </label>
            <div>
              <label for="pkg-name" class="mb-1.5 block font-semibold">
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
                class="mt-1.5 text-sm text-red-700 empty:hidden dark:text-red-300"
              >
                {{ fieldError('name') }}
              </p>
            </div>
            <label v-if="!isBase" class="block">
              <span class="mb-1.5 block font-semibold">Cocok untuk siapa</span>
              <textarea
                v-model="form.description"
                maxlength="160"
                rows="2"
                placeholder="Satu kalimat, tampil di bawah nama paket"
                :class="[field, border(false)]"
              />
            </label>
          </section>

          <section v-if="form.system === 'free'" :class="section">
            <h2 class="text-lg font-semibold">Harga</h2>
            <p :class="muted">
              Paket ini gratis dan diberikan ke semua akun baru, jadi harganya tidak bisa diubah.
            </p>
          </section>
          <section v-else-if="!isBase" :class="section">
            <h2 class="text-lg font-semibold">Harga</h2>
            <div class="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label for="pkg-price" class="mb-1.5 block font-semibold">
                  Per bulan, sebelum pajak
                </label>
                <div class="relative">
                  <span class="absolute top-1/2 left-3 -translate-y-1/2" :class="muted">Rp</span>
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
                  class="mt-1.5 text-sm text-red-700 empty:hidden dark:text-red-300"
                >
                  {{ fieldError('price') }}
                </p>
              </div>
              <label class="block">
                <span class="mb-1.5 block font-semibold">Pajak</span>
                <select v-model.number="form.tax" :class="[field, border(false)]">
                  <option v-for="t in taxes" :key="t" :value="t">
                    {{ t ? `${t}%` : 'Tanpa pajak' }}
                  </option>
                </select>
              </label>
            </div>
            <p id="pkg-total" class="mt-3 tabular-nums">
              <template v-if="form.monthly">
                Pembeli membayar <b>{{ formatRupiah(withTax(form.monthly, form.tax)) }}</b> per
                bulan.
              </template>
              <span v-else :class="muted">Harga akhir muncul setelah Anda mengisi harga.</span>
            </p>
            <label class="mt-2 flex min-h-11 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                :checked="form.sellAnnual"
                class="size-5.5 shrink-0 accent-brand-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
                @change="toggleAnnual"
              />
              <b class="font-semibold">Jual juga per tahun</b>
            </label>
            <div v-if="form.sellAnnual" class="mt-1 sm:w-1/2 sm:pr-2">
              <label for="pkg-annual" class="mb-1.5 block font-semibold">
                Per tahun, sebelum pajak
              </label>
              <div class="relative">
                <span class="absolute top-1/2 left-3 -translate-y-1/2" :class="muted">Rp</span>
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
                class="mt-1.5 text-sm text-red-700 empty:hidden dark:text-red-300"
              >
                {{ fieldError('annual') }}
              </p>
            </div>
          </section>

          <section :class="section">
            <h2 class="text-lg font-semibold">Batas pemakaian</h2>
            <p class="mt-0.5 mb-4 max-w-prose" :class="muted">
              <template v-if="isBase">
                Angka yang didapat setiap workspace. Isian yang boleh kosong berarti tanpa batas.
              </template>
              <template v-else>
                CRM, landing page, tagihan, dan WhatsApp selalu didapat. Di sini Anda mengatur
                seberapa banyak. Kosongkan isian untuk memakai angka yang tertulis samar.
              </template>
            </p>
            <PackageLimitsTable
              :limits="isBase ? limits : mainLimits"
              :form="form"
              :base="base"
              :compare="compare"
              @change="setLimit"
            />
            <details
              v-if="!isBase"
              class="mt-2"
              :open="moreOpen"
              @toggle="moreOpen = ($event.target as HTMLDetailsElement).open"
            >
              <summary class="cursor-pointer" :class="link">
                {{ moreOpen ? 'Tutup' : 'Atur' }} {{ otherLimits.length }} batas lainnya
              </summary>
              <PackageLimitsTable
                :limits="otherLimits"
                :form="form"
                :base="base"
                :compare="compare"
                @change="setLimit"
              />
            </details>
          </section>

          <section v-if="!isBase" :class="section">
            <h2 class="text-lg font-semibold">Fitur tambahan</h2>
            <p class="mt-0.5 mb-2" :class="muted">
              Tidak termasuk akses dasar. Centang kalau paket ini memberikannya.
            </p>
            <label
              v-for="extra in EXTRAS"
              :key="extra.key"
              class="flex min-h-11 cursor-pointer items-start gap-3 py-2.5"
            >
              <input
                :id="extra.key"
                type="checkbox"
                :checked="!!form.extras[extra.key]"
                class="mt-0.5 size-5.5 shrink-0 accent-brand-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
                @change="setExtra(extra.key, $event)"
              />
              <span>
                <b class="block font-semibold">{{ extra.name }}</b>
                <span class="text-sm" :class="muted">{{ extra.description }}</span>
              </span>
            </label>
          </section>
        </form>

        <aside
          v-if="!isBase"
          aria-label="Pratinjau"
          class="pt-5 pb-7 xl:sticky xl:top-20 xl:max-h-[calc(100vh-10rem)] xl:overflow-y-auto"
        >
          <p class="mb-1.5 font-semibold">Yang dilihat pembeli</p>
          <PackageCardPreview :form="form" :base="base" @text="setText" />
          <PackageChecks
            id="pkg-checks"
            class="mt-5"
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
        class="sticky bottom-0 z-20 -mx-4 mt-4 -mb-4 border-t border-gray-300 bg-white px-4 py-3 sm:-mx-6 sm:-mb-6 sm:px-6 lg:-mx-8 lg:-mb-8 lg:px-8 dark:border-gray-700 dark:bg-gray-950"
      >
        <p
          v-if="serverError"
          role="alert"
          class="mb-2 text-sm font-semibold text-red-700 dark:text-red-300"
        >
          Belum tersimpan. {{ serverError }}
        </p>
        <div class="flex flex-wrap items-center gap-x-2.5">
          <div class="mr-auto flex flex-wrap items-center gap-x-3 text-sm max-sm:w-full">
            <button v-if="issues.length" type="button" :class="link" @click="showChecks">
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
