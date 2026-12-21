<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'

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
const rows = computed(() =>
  packages.value.map((source) => {
    const form = packageToForm(source)
    return {
      source,
      price: form.monthly ? formatRupiah(withTax(form.monthly, form.tax)) : null,
      contents: cardLines(form, base.value)
        .slice(0, 4)
        .map((line) => line.text.replace(/^Hingga /, ''))
        .join(', '),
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
        contents: editableLimits(form)
          .filter((l) => form.limits[l.key] !== undefined)
          .slice(0, 4)
          .map((l) => l.text(shownLimit(l, form.limits[l.key]!)).replace(/^Hingga /, ''))
          .join(', '),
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
  'min-h-11 rounded px-1 text-sm font-semibold text-brand-500 underline underline-offset-4 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-brand-300 dark:hover:text-brand-200'
</script>

<template>
  <div class="mx-auto max-w-6xl">
    <header class="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">Paket & Harga</h1>
        <p class="mt-1 text-gray-600 dark:text-gray-400">
          Paket yang bisa dibeli calon pelanggan di zyad.cloud.
        </p>
      </div>
      <BaseButton v-if="canCreate && query.isSuccess.value" class="min-h-11" @click="create()">
        Buat paket
      </BaseButton>
    </header>

    <div
      v-if="query.isPending.value"
      class="border-t border-gray-300 py-14 dark:border-gray-700"
      role="status"
    >
      <h2 class="text-lg font-semibold">Memuat paket</h2>
      <p class="mt-1 text-gray-600 dark:text-gray-400">Mengambil daftar paket dan harganya.</p>
    </div>
    <div
      v-else-if="query.isError.value"
      class="border-t border-gray-300 py-14 dark:border-gray-700"
      role="alert"
    >
      <h2 class="text-lg font-semibold">Daftar paket gagal dimuat</h2>
      <p class="mt-1 mb-4 max-w-prose text-gray-600 dark:text-gray-400">
        Server tidak menjawab. Paket yang sudah terbit tidak berubah.
      </p>
      <BaseButton variant="outline" class="min-h-11" @click="query.refetch()"
        >Muat ulang</BaseButton
      >
    </div>
    <template v-else>
      <div v-if="rows.length === 0" class="border-t border-gray-300 py-14 dark:border-gray-700">
        <h2 class="text-lg font-semibold">Belum ada paket</h2>
        <p class="mt-1 max-w-prose text-gray-600 dark:text-gray-400">
          Buat paket pertama supaya calon pelanggan bisa melihat harga dan membeli sendiri.
        </p>
      </div>
      <ul v-else class="border-b border-gray-300 dark:border-gray-700">
        <li
          v-for="row in rows"
          :key="row.source.id"
          class="grid items-center sm:grid-cols-[minmax(0,1fr)_auto] gap-x-7 gap-y-2 border-t border-gray-300 py-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1.6fr)_13rem] dark:border-gray-700"
        >
          <div>
            <p class="text-lg font-semibold">{{ row.source.name }}</p>
            <p class="text-sm text-gray-600 dark:text-gray-400">
              {{ row.source.is_public ? 'Tampil di halaman harga' : 'Draf, belum tampil' }}
            </p>
          </div>
          <div class="sm:text-right xl:text-left">
            <p class="text-lg font-semibold tabular-nums">
              {{ row.price ?? (row.source.system ? 'Gratis' : 'Belum ada harga') }}
            </p>
            <p class="text-sm text-gray-600 dark:text-gray-400">
              {{
                row.price
                  ? 'per bulan, termasuk pajak'
                  : row.source.system
                    ? 'untuk semua akun baru'
                    : ''
              }}
            </p>
          </div>
          <div class="text-sm sm:col-span-2 xl:col-span-1">
            <p>{{ row.contents }}</p>
            <p v-if="row.issues" class="font-semibold text-amber-800 dark:text-amber-300">
              {{ row.issues }} hal perlu dicek
            </p>
          </div>
          <div class="flex items-center gap-3 sm:col-span-2 xl:col-span-1">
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
              :class="textButton"
              :aria-label="`Hapus ${row.source.name}`"
              @click="removePackage(row.source)"
            >
              Hapus
            </button>
          </div>
        </li>
      </ul>

      <section v-if="baseRows.length" class="mt-12" aria-labelledby="base-title">
        <h2 id="base-title" class="text-lg font-semibold">Akses dasar</h2>
        <p class="mt-1 mb-4 max-w-prose text-gray-600 dark:text-gray-400">
          Selalu didapat, apa pun yang dibeli. Paket yang tidak mengatur suatu batas memakai angka
          di sini.
        </p>
        <ul class="border-b border-gray-300 dark:border-gray-700">
          <li
            v-for="row in baseRows"
            :key="row.source.id"
            class="flex flex-wrap items-center gap-x-7 gap-y-2 border-t border-gray-300 py-4 dark:border-gray-700"
          >
            <div class="min-w-0 flex-1 basis-64">
              <p class="font-semibold">{{ row.source.name }}</p>
              <p class="text-sm text-gray-600 dark:text-gray-400">{{ row.for }}</p>
            </div>
            <p class="min-w-0 flex-1 basis-64 text-sm">{{ row.contents }}</p>
            <BaseButton
              v-if="canUpdate"
              variant="outline"
              class="min-h-11"
              :aria-label="`Ubah ${row.source.name}`"
              @click="edit(row.source)"
            >
              Ubah
            </BaseButton>
          </li>
        </ul>
      </section>

      <RouterLink
        :to="{ name: 'platform-crm-products-other' }"
        class="mt-8 inline-flex items-center"
        :class="textButton"
      >
        Produk lain untuk penawaran dan invoice
      </RouterLink>
    </template>

    <ConfirmDialog v-bind="dialog" @confirm="answer(true)" @cancel="answer(false)" />
  </div>
</template>
