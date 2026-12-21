<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowRight, Plus } from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import { useToast } from '@/components/ui/toast'
import { useConfirm } from '@/components/ui/useConfirm'
import type { CatalogPackage } from '@/features/catalog/api/catalog.api'
import {
  useDeletePackageMutation,
  usePackagesQuery,
  useRestorePackageMutation,
} from '@/features/catalog/api/catalog.queries'
import { packageErrorMessage } from '@/features/catalog/utils/errors'
import {
  baseValues,
  cardLines,
  editableLimits,
  packageIssues,
  packageToForm,
  shownLimit,
  withTax,
} from '@/features/catalog/utils/package-form'
import { formatRupiah } from '@/features/catalog/utils/rupiah'
import { useAuthStore } from '@/stores/auth.store'

const router = useRouter()
const auth = useAuthStore()
const toast = useToast()
const { dialog, ask, answer } = useConfirm()
const query = usePackagesQuery()
const remove = useDeletePackageMutation()
const restore = useRestorePackageMutation()

const canCreate = computed(() => auth.can('catalog_product.create'))
const canUpdate = computed(() => auth.can('catalog_product.update'))
const canDelete = computed(() => auth.can('catalog_product.delete'))

const packages = computed(() => query.data.value?.packages ?? [])
const base = computed(() => baseValues(query.data.value?.base_sets ?? []))

const summary = computed(() => {
  const published = packages.value.filter((p) => p.is_public).length
  const drafts = packages.value.length - published
  const bases = query.data.value?.base_sets.length ?? 0
  return { published, drafts, bases }
})

const rows = computed(() =>
  packages.value.map((source) => {
    const form = packageToForm(source)
    const monthly = form.monthly ? withTax(form.monthly, form.tax) : null
    const annual = form.sellAnnual && form.annual ? withTax(form.annual, form.tax) : null
    const savingsPercent =
      form.monthly && form.sellAnnual && form.annual && form.annual < form.monthly * 12
        ? Math.round((1 - form.annual / (form.monthly * 12)) * 100)
        : 0
    return {
      source,
      tax: form.tax,
      price: monthly ? formatRupiah(monthly) : null,
      annualPrice: annual ? formatRupiah(annual) : null,
      savingsPercent,
      highlights: cardLines(form, base.value)
        .slice(0, 4)
        .map((line) => ({
          key: line.key,
          extra: line.extra,
          text: line.text.replace(/^Hingga /, ''),
        })),
      issues: packageIssues(form, packages.value, base.value).length,
    }
  }),
)

const baseRows = computed(() =>
  [...(query.data.value?.base_sets ?? [])]
    .sort((a) => (a.system === 'base_tenant' ? -1 : 1))
    .map((source) => {
      const form = packageToForm(source)
      return {
        source,
        for:
          source.system === 'base_tenant'
            ? 'Semua tenant, dan pelanggan tenant selama paket Zyad mereka aktif'
            : 'Pelanggan milik tenant',
        highlights: editableLimits(form)
          .filter((l) => form.limits[l.key] !== undefined)
          .slice(0, 4)
          .map((l) => l.text(shownLimit(l, form.limits[l.key]!)).replace(/^Hingga /, '')),
      }
    }),
)

// "Buat paket" berangkat dari paket terbit yang paling mahal, supaya isinya tidak mulai dari nol.
function create(from?: CatalogPackage) {
  const source = from ?? packages.value.filter((p) => p.is_public).at(-1) ?? packages.value.at(-1)
  void router.push({
    name: 'platform-crm-package-new',
    query: source ? { from: source.id } : undefined,
  })
}

function edit(p: CatalogPackage) {
  void router.push({ name: 'platform-crm-package-edit', params: { id: p.id } })
}

async function removePackage(p: CatalogPackage) {
  const ok = await ask({
    title: `Hapus ${p.name}?`,
    message: 'Paket hilang dari halaman harga. Pelanggan yang sudah membeli tetap memakainya.',
    confirmLabel: 'Hapus paket',
    tone: 'danger',
  })
  if (!ok) return
  try {
    const ids = await remove.mutateAsync(p.id)
    toast.success(`${p.name} dihapus.`, { label: 'Urungkan', run: () => void undo(p.name, ids) })
  } catch (error) {
    toast.error(`${p.name} gagal dihapus. ${packageErrorMessage(error)}`)
  }
}

async function undo(name: string, ids: string[]) {
  try {
    await restore.mutateAsync(ids)
    toast.success(`${name} dikembalikan.`)
  } catch {
    toast.error(`${name} gagal dikembalikan. Muat ulang halaman, lalu buat lagi bila perlu.`)
  }
}

const textButton =
  'inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold text-brand-500 underline underline-offset-4 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-brand-300 dark:hover:bg-brand-950/60 dark:hover:text-brand-200'
const dangerTextButton =
  'inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold text-red-700 underline underline-offset-4 hover:bg-red-50 hover:text-red-800 focus-visible:outline-2 focus-visible:outline-red-600 dark:text-red-300 dark:hover:bg-red-950/60 dark:hover:text-red-200'
</script>

<template>
  <div class="mx-auto max-w-6xl space-y-8">
    <header class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-gray-950 dark:text-gray-50">
          Paket & Harga
        </h1>
        <p class="mt-1 text-gray-600 dark:text-gray-400">
          Paket yang bisa dibeli calon pelanggan di zyad.cloud.
        </p>
        <div
          v-if="query.isSuccess.value && packages.length"
          class="mt-3 flex flex-wrap items-center gap-2 text-xs font-medium"
        >
          <span
            class="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-1 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300"
          >
            <span class="size-1.5 rounded-full bg-teal-500" aria-hidden="true" />
            {{ summary.published }} tayang
          </span>
          <span
            v-if="summary.drafts"
            class="inline-flex items-center gap-1.5 rounded-full bg-gray-200/80 px-2.5 py-1 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
          >
            <span class="size-1.5 rounded-full bg-gray-400" aria-hidden="true" />
            {{ summary.drafts }} draf
          </span>
          <span
            v-if="summary.bases"
            class="inline-flex items-center rounded-full bg-brand-50 px-2.5 py-1 text-brand-700 dark:bg-brand-950/70 dark:text-brand-300"
          >
            {{ summary.bases }} akses dasar
          </span>
        </div>
      </div>
      <BaseButton v-if="canCreate && query.isSuccess.value" class="min-h-11" @click="create()">
        <Plus class="size-4" aria-hidden="true" />
        Buat paket
      </BaseButton>
    </header>

    <div
      v-if="query.isPending.value"
      class="rounded-2xl border border-gray-200 bg-white p-8 dark:border-gray-800 dark:bg-gray-900"
      role="status"
    >
      <h2 class="text-lg font-semibold">Memuat paket</h2>
      <p class="mt-1 text-gray-600 dark:text-gray-400">Mengambil daftar paket dan harganya.</p>
    </div>

    <div
      v-else-if="query.isError.value"
      class="rounded-2xl border border-red-200 bg-white p-8 dark:border-red-900/60 dark:bg-gray-900"
      role="alert"
    >
      <h2 class="text-lg font-semibold text-red-800 dark:text-red-300">
        Daftar paket gagal dimuat
      </h2>
      <p class="mt-1 mb-4 max-w-prose text-gray-600 dark:text-gray-400">
        Server tidak menjawab. Paket yang sudah terbit tidak berubah.
      </p>
      <BaseButton variant="outline" class="min-h-11" @click="query.refetch()">
        Muat ulang
      </BaseButton>
    </div>

    <template v-else>
      <div
        v-if="rows.length === 0"
        class="rounded-2xl border border-dashed border-gray-300 bg-white p-10 dark:border-gray-700 dark:bg-gray-900"
      >
        <h2 class="text-lg font-semibold">Belum ada paket</h2>
        <p class="mt-1 max-w-prose text-gray-600 dark:text-gray-400">
          Buat paket pertama supaya calon pelanggan bisa melihat harga dan membeli sendiri.
        </p>
        <BaseButton v-if="canCreate" class="mt-5 min-h-11" @click="create()">
          <Plus class="size-4" aria-hidden="true" />
          Buat paket pertama
        </BaseButton>
      </div>

      <ul v-else class="space-y-3.5">
        <li
          v-for="row in rows"
          :key="row.source.id"
          class="relative overflow-hidden rounded-2xl border bg-white p-5 transition-all sm:p-6 dark:bg-gray-900"
          :class="
            row.source.is_public
              ? 'border-gray-200/90 shadow-xs hover:border-brand-300 hover:shadow-sm dark:border-gray-800 dark:hover:border-brand-700'
              : 'border-dashed border-gray-300 bg-white/80 hover:border-gray-400 dark:border-gray-700 dark:bg-gray-900/70 dark:hover:border-gray-600'
          "
        >
          <div
            v-if="row.source.is_public && !row.source.system"
            class="absolute inset-y-0 left-0 w-1"
            style="background: linear-gradient(180deg, #0ea5e9 0%, #2dd4bf 100%)"
            aria-hidden="true"
          />

          <div
            class="grid items-center gap-x-6 gap-y-4 sm:grid-cols-[minmax(0,1fr)_auto] xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,1.65fr)_auto]"
          >
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <button
                  v-if="canUpdate"
                  type="button"
                  class="rounded text-left text-lg font-bold tracking-tight text-gray-950 hover:text-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:text-gray-50 dark:hover:text-brand-300"
                  @click="edit(row.source)"
                >
                  {{ row.source.name }}
                </button>
                <p v-else class="text-lg font-bold tracking-tight text-gray-950 dark:text-gray-50">
                  {{ row.source.name }}
                </p>
                <span
                  v-if="row.source.system === 'free'"
                  class="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700 dark:bg-brand-950/70 dark:text-brand-300"
                >
                  Bawaan
                </span>
              </div>
              <div class="mt-1.5 flex flex-wrap items-center gap-2">
                <span
                  v-if="row.source.is_public"
                  class="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800 dark:bg-teal-950/70 dark:text-teal-300"
                >
                  <span class="size-1.5 rounded-full bg-teal-500" aria-hidden="true" />
                  Tampil di halaman harga
                </span>
                <span
                  v-else
                  class="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-semibold text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                >
                  <span class="size-1.5 rounded-full bg-gray-400" aria-hidden="true" />
                  Draf, belum tampil
                </span>
              </div>
            </div>

            <div class="sm:text-right xl:text-left">
              <p
                class="text-xl font-bold tracking-tight tabular-nums text-gray-950 dark:text-gray-50"
              >
                {{ row.price ?? (row.source.system ? 'Gratis' : 'Belum ada harga') }}
              </p>
              <p class="mt-0.5 text-xs text-gray-600 dark:text-gray-400">
                {{
                  row.price
                    ? row.tax > 0
                      ? 'per bulan, termasuk pajak'
                      : 'per bulan'
                    : row.source.system
                      ? 'untuk semua akun baru'
                      : 'isi harga untuk diterbitkan'
                }}
              </p>
              <p
                v-if="row.annualPrice"
                class="mt-1 flex flex-wrap items-center gap-1.5 text-xs tabular-nums text-gray-600 sm:justify-end xl:justify-start dark:text-gray-400"
              >
                <span>{{ row.annualPrice }} / tahun</span>
                <span
                  v-if="row.savingsPercent > 0"
                  class="rounded-full bg-teal-50 px-2 py-0.5 font-semibold text-teal-800 dark:bg-teal-950/70 dark:text-teal-300"
                >
                  Hemat {{ row.savingsPercent }}%
                </span>
              </p>
            </div>

            <div class="space-y-2 sm:col-span-2 xl:col-span-1">
              <div class="flex flex-wrap gap-1.5">
                <span
                  v-for="item in row.highlights"
                  :key="item.key"
                  class="rounded-lg px-2.5 py-1 text-xs font-medium"
                  :class="
                    item.extra
                      ? 'bg-brand-50 text-brand-700 dark:bg-brand-950/70 dark:text-brand-300'
                      : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200'
                  "
                >
                  {{ item.text }}
                </span>
              </div>
              <button
                v-if="row.issues && canUpdate"
                type="button"
                class="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-amber-600 dark:bg-amber-950/70 dark:text-amber-200 dark:hover:bg-amber-900/70"
                @click="edit(row.source)"
              >
                <span class="size-1.5 rounded-full bg-amber-500" aria-hidden="true" />
                {{ row.issues }} hal perlu dicek
              </button>
              <p
                v-else-if="row.issues"
                class="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 dark:bg-amber-950/70 dark:text-amber-200"
              >
                <span class="size-1.5 rounded-full bg-amber-500" aria-hidden="true" />
                {{ row.issues }} hal perlu dicek
              </p>
            </div>

            <div
              class="flex flex-wrap items-center gap-1.5 sm:col-span-2 xl:col-span-1 xl:justify-end"
            >
              <BaseButton
                v-if="canUpdate"
                variant="outline"
                class="min-h-11"
                :aria-label="`Ubah ${row.source.name}`"
                @click="edit(row.source)"
              >
                Ubah
              </BaseButton>
              <button
                v-if="canCreate"
                type="button"
                :class="textButton"
                :aria-label="`Salin ${row.source.name}`"
                @click="create(row.source)"
              >
                Salin
              </button>
              <button
                v-if="canDelete && !row.source.system"
                type="button"
                :class="dangerTextButton"
                :aria-label="`Hapus ${row.source.name}`"
                @click="removePackage(row.source)"
              >
                Hapus
              </button>
            </div>
          </div>
        </li>
      </ul>

      <section
        v-if="baseRows.length"
        class="rounded-2xl border border-gray-200 bg-gray-100/60 p-5 sm:p-6 dark:border-gray-800 dark:bg-gray-900/50"
        aria-labelledby="base-title"
      >
        <div class="mb-4">
          <p
            class="text-xs font-semibold tracking-wider text-brand-600 uppercase dark:text-brand-300"
          >
            Fondasi akses
          </p>
          <h2 id="base-title" class="mt-0.5 text-lg font-bold tracking-tight">Akses dasar</h2>
          <p class="mt-1 max-w-prose text-sm text-gray-600 dark:text-gray-400">
            Selalu didapat, apa pun yang dibeli. Paket yang tidak mengatur suatu batas memakai angka
            di sini.
          </p>
        </div>

        <ul class="grid gap-3.5 md:grid-cols-2">
          <li
            v-for="row in baseRows"
            :key="row.source.id"
            class="flex flex-col justify-between gap-4 rounded-xl border border-gray-200/90 bg-white p-4 sm:p-5 dark:border-gray-800 dark:bg-gray-900"
          >
            <div>
              <div class="flex items-start justify-between gap-3">
                <div>
                  <p class="font-semibold text-gray-950 dark:text-gray-50">
                    {{ row.source.name }}
                  </p>
                  <p class="mt-0.5 text-sm text-gray-600 dark:text-gray-400">{{ row.for }}</p>
                </div>
                <BaseButton
                  v-if="canUpdate"
                  variant="outline"
                  class="min-h-11 shrink-0"
                  :aria-label="`Ubah ${row.source.name}`"
                  @click="edit(row.source)"
                >
                  Ubah
                </BaseButton>
              </div>
              <div class="mt-3 flex flex-wrap gap-1.5">
                <span
                  v-for="item in row.highlights"
                  :key="item"
                  class="rounded-lg bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700 dark:bg-gray-800 dark:text-gray-200"
                >
                  {{ item }}
                </span>
              </div>
            </div>
          </li>
        </ul>
      </section>

      <div
        class="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gray-200 bg-white px-5 py-4 dark:border-gray-800 dark:bg-gray-900"
      >
        <div>
          <p class="font-semibold text-gray-900 dark:text-gray-100">Produk di luar paket</p>
          <p class="text-sm text-gray-600 dark:text-gray-400">
            Kelola produk satuan, jasa, atau add-on yang dipakai di penawaran dan invoice.
          </p>
        </div>
        <RouterLink
          :to="{ name: 'platform-crm-products-other' }"
          class="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-brand-500 underline underline-offset-4 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-brand-300 dark:hover:bg-brand-950/60 dark:hover:text-brand-200"
        >
          Produk lain untuk penawaran dan invoice
          <ArrowRight class="size-4 shrink-0" aria-hidden="true" />
        </RouterLink>
      </div>
    </template>

    <ConfirmDialog v-bind="dialog" @confirm="answer(true)" @cancel="answer(false)" />
  </div>
</template>
