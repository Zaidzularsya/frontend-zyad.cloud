<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import { useConfirm } from '@/components/ui/useConfirm'
import { useAuthStore } from '@/stores/auth.store'

import type { CatalogCategory, CatalogProduct } from '@/features/catalog/api/catalog.api'
import {
  useCatalogFeaturesQuery,
  useSaveProductMutation,
} from '@/features/catalog/api/catalog.queries'
import ProductEntitlementTable from '@/features/catalog/components/ProductEntitlementTable.vue'
import ProductPublishingSection from '@/features/catalog/components/ProductPublishingSection.vue'
import ProductFeatureFields from '@/features/catalog/components/ProductFeatureFields.vue'
import { catalogErrorMessage, errorCode } from '@/features/catalog/utils/errors'
import { FREQUENCIES } from '@/features/catalog/utils/pricing'
import {
  buildProductPayload,
  emptyProductForm,
  firstProductError,
  productToForm,
  type ProductForm,
  type ProductFormError,
} from '@/features/catalog/utils/product-form'

const props = defineProps<{
  open: boolean
  product: CatalogProduct | null
  categories: CatalogCategory[]
  // 'platform' = katalog org platform: Publikasi + tabel fitur penuh. 'workspace' = katalog
  // tenant: Publikasi (katalog publik tenant) + pilihan fitur hanya bila berizin.
  mode?: 'platform' | 'workspace'
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'saved'): void
}>()

const KINDS = [
  {
    value: 'admin' as const,
    label: 'Administratif',
    description:
      'Harga dan penagihan saja, misalnya internet, jasa, atau sewa. Pelanggan mendapat akses dasar.',
  },
  {
    value: 'features' as const,
    label: 'Dengan fitur',
    description: 'Pelanggan juga mendapat fitur Zyad Cloud yang Anda pilih.',
  },
]
const UNITS = ['pcs', 'unit', 'paket', 'bulan', 'tahun', 'jam', 'hari', 'meter']

const form = ref<ProductForm>(emptyProductForm())
const fieldError = ref<ProductFormError | null>(null)
const errorMessage = ref('')
// Administratif = harga dan penagihan saja. Diturunkan dari ada tidaknya fitur, tidak disimpan sendiri.
const kind = ref<'admin' | 'features'>('admin')
const saved = ref('')
const root = ref<HTMLFormElement | null>(null)
const { dialog, ask, answer } = useConfirm()
const saveMutation = useSaveProductMutation()
const isPlatform = computed(() => props.mode === 'platform')
const canPublish = computed(() => isPlatform.value || props.mode === 'workspace')
const auth = useAuthStore()
// Org non-platform hanya boleh mengatur entitlement bila punya izin khusus (backend 403 tanpa izin).
const canTenantEntitlements = computed(
  () => props.mode === 'workspace' && auth.can('catalog_product.manage_entitlements'),
)
const entitlementsEnabled = computed(() => isPlatform.value || canTenantEntitlements.value)
const featuresQuery = useCatalogFeaturesQuery(entitlementsEnabled)
// Tabel tenant hanya mendukung boolean/integer; decimal/string tidak ditawarkan.
const featureDefs = computed(() => {
  const defs = featuresQuery.data.value ?? []
  return canTenantEntitlements.value
    ? defs.filter((d) => d.value_type === 'boolean' || d.value_type === 'integer')
    : defs
})
const maxByKey = computed(() => {
  const map: Record<string, number> = {}
  for (const d of featureDefs.value) if (d.tenant_max !== undefined) map[d.key] = d.tenant_max
  return map
})

const modalWidth = computed(() =>
  isPlatform.value || (canTenantEntitlements.value && kind.value === 'features')
    ? 'max-w-2xl'
    : 'max-w-xl',
)

const snapshot = () => JSON.stringify([kind.value, form.value])

watch(
  () => props.open,
  (open) => {
    if (!open) return
    form.value = props.product
      ? productToForm(props.product, featureDefs.value)
      : emptyProductForm()
    kind.value = form.value.features.length > 0 ? 'features' : 'admin'
    errorMessage.value = ''
    fieldError.value = null
    saved.value = snapshot()
  },
)

// Registry fitur bisa tiba setelah form dibuka; baris yang sudah dimuat perlu nilai bertipe.
// Isian lain yang sudah diketik tidak disentuh.
watch(featureDefs, (defs) => {
  if (!props.open || !props.product || !entitlementsEnabled.value) return
  const untouched = saved.value === snapshot()
  form.value = { ...form.value, features: productToForm(props.product, defs).features }
  if (untouched) saved.value = snapshot()
})

async function requestClose() {
  // Escape juga sampai ke sini saat dialog konfirmasi terbuka; dialog yang menanganinya.
  if (dialog.open || saveMutation.isPending.value) return
  if (snapshot() !== saved.value) {
    const ok = await ask({
      title: 'Buang perubahan?',
      message: 'Isian yang belum disimpan akan hilang.',
      confirmLabel: 'Buang perubahan',
      cancelLabel: 'Lanjut mengisi',
      tone: 'danger',
    })
    if (!ok) return
  }
  emit('close')
}

async function showFieldError(error: ProductFormError) {
  fieldError.value = error
  await nextTick()
  const target =
    error.field === 'features'
      ? (root.value?.querySelector<HTMLElement>('#product-features [aria-invalid="true"]') ??
        root.value?.querySelector<HTMLElement>('#product-features input') ??
        root.value?.querySelector<HTMLElement>('#product-features button'))
      : root.value?.querySelector<HTMLElement>(`[name="${error.field}"]`)
  target?.focus()
}

const errorOf = (field: string) =>
  fieldError.value?.field === field ? fieldError.value.message : ''

async function submit() {
  if (saveMutation.isPending.value) return
  const administrative = canTenantEntitlements.value && kind.value === 'admin'
  const platformOpts = {
    platform: isPlatform.value,
    listing: props.mode === 'workspace',
    // Tanpa defs yang berhasil dimuat, features tidak dikirim (data stale bisa menimpa/403).
    // Administratif selalu mengirim daftar kosong.
    entitlements: administrative || (canTenantEntitlements.value && featuresQuery.isSuccess.value),
    featureDefs: featureDefs.value,
    maxByKey: maxByKey.value,
  }
  const value: ProductForm = administrative
    ? { ...form.value, features: [], incompleteQuota: [] }
    : form.value
  errorMessage.value = ''
  fieldError.value = null
  let invalid = firstProductError(value, platformOpts)
  if (!invalid && canTenantEntitlements.value && !administrative && value.features.length === 0) {
    invalid = {
      field: 'features',
      message: featuresQuery.isSuccess.value
        ? 'Pilih minimal satu fitur, atau ganti jenisnya ke Administratif.'
        : 'Daftar fitur belum dimuat. Coba lagi, atau ganti jenisnya ke Administratif.',
    }
  }
  if (invalid) {
    await showFieldError(invalid)
    return
  }
  try {
    await saveMutation.mutateAsync({
      id: props.product?.id,
      payload: buildProductPayload(value, {
        editing: Boolean(props.product),
        ...platformOpts,
      }),
    })
    emit('saved')
  } catch (error) {
    const message = catalogErrorMessage(error)
    if (errorCode(error) === 'PRODUCT_LISTING_EXISTS')
      await showFieldError({ field: 'listing_code', message })
    else errorMessage.value = message
  }
}

const inputClass =
  'min-h-11 w-full rounded-xl border border-gray-500 bg-white px-3 py-2 text-base outline-none transition-colors placeholder:text-gray-500 focus:border-brand-500 focus-visible:ring-3 focus-visible:ring-brand-500/60 aria-invalid:border-2 aria-invalid:border-red-600 dark:border-gray-500 dark:bg-gray-950 dark:placeholder:text-gray-400 dark:focus:border-brand-400 dark:focus-visible:ring-brand-300/70 dark:aria-invalid:border-red-400'
const errorClass = 'block text-sm font-medium text-red-700 dark:text-red-300'
const helperClass = 'block text-xs text-gray-600 dark:text-gray-400'
const choiceClass = 'flex min-h-11 cursor-pointer items-center gap-2.5 text-sm'
const radioInputClass =
  'size-5 shrink-0 accent-brand-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500'
</script>

<template>
  <BaseModal
    :open="open"
    :title="product ? 'Ubah produk' : 'Tambah produk'"
    :width-class="modalWidth"
    @close="requestClose"
  >
    <form ref="root" novalidate class="space-y-5" @submit.prevent="submit">
      <fieldset v-if="canTenantEntitlements" class="space-y-2.5">
        <legend class="mb-1 text-sm font-semibold text-gray-950 dark:text-gray-50">
          Apa yang Anda jual?
        </legend>
        <div class="grid gap-2.5 sm:grid-cols-2">
          <label
            v-for="option in KINDS"
            :key="option.value"
            class="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors"
            :class="
              kind === option.value
                ? 'border-brand-500 bg-brand-50/50 dark:border-brand-400 dark:bg-brand-950/40'
                : 'border-gray-200 hover:border-gray-300 dark:border-gray-800 dark:hover:border-gray-700'
            "
          >
            <input
              v-model="kind"
              type="radio"
              name="kind"
              :value="option.value"
              class="mt-0.5"
              :class="radioInputClass"
            />
            <span>
              <b class="block text-sm font-semibold text-gray-950 dark:text-gray-50">
                {{ option.label }}
              </b>
              <span class="mt-0.5 block text-xs leading-relaxed text-gray-600 dark:text-gray-400">
                {{ option.description }}
              </span>
            </span>
          </label>
        </div>

        <ProductFeatureFields
          v-if="kind === 'features'"
          id="product-features"
          v-model="form"
          :defs="featureDefs"
          :max-by-key="maxByKey"
          :loading="featuresQuery.isPending.value"
          :failed="featuresQuery.isError.value"
          :error="errorOf('features')"
          @retry="featuresQuery.refetch()"
        />
      </fieldset>

      <label class="block space-y-1.5 text-sm">
        <span class="font-semibold"
          >Nama <span class="text-red-600 dark:text-red-400">*</span></span
        >
        <input
          v-model="form.name"
          name="name"
          :class="inputClass"
          maxlength="200"
          :aria-invalid="!!errorOf('name')"
          :aria-describedby="errorOf('name') ? 'prod-name-error' : undefined"
        />
        <span v-if="errorOf('name')" id="prod-name-error" :class="errorClass" role="alert">
          {{ errorOf('name') }}
        </span>
      </label>

      <div class="grid gap-4 sm:grid-cols-2">
        <label class="block space-y-1.5 text-sm">
          <span class="font-semibold">SKU</span>
          <input v-model="form.sku" name="sku" :class="inputClass" maxlength="64" />
        </label>
        <label class="block space-y-1.5 text-sm">
          <span class="font-semibold">Kategori</span>
          <select
            v-model="form.categoryId"
            name="category"
            :class="inputClass"
            :aria-invalid="!!errorOf('category')"
            :aria-describedby="errorOf('category') ? 'prod-cat-error' : undefined"
          >
            <option value="">Tanpa kategori</option>
            <option v-for="category in categories" :key="category.id" :value="category.id">
              {{ category.name }}
            </option>
          </select>
          <span v-if="errorOf('category')" id="prod-cat-error" :class="errorClass" role="alert">
            {{ errorOf('category') }}
          </span>
        </label>
      </div>

      <div class="grid gap-4 sm:grid-cols-3">
        <label class="block space-y-1.5 text-sm">
          <span class="font-semibold">Satuan</span>
          <input
            v-model="form.unit"
            name="unit"
            list="catalog-units"
            :class="inputClass"
            maxlength="30"
          />
          <datalist id="catalog-units">
            <option v-for="unit in UNITS" :key="unit" :value="unit" />
          </datalist>
        </label>
        <label class="block space-y-1.5 text-sm">
          <span class="font-semibold">Harga dasar</span>
          <input
            v-model="form.basePrice"
            name="base_price"
            inputmode="decimal"
            placeholder="350.000"
            class="tabular-nums"
            :class="inputClass"
            :aria-invalid="!!errorOf('base_price')"
            :aria-describedby="errorOf('base_price') ? 'prod-price-error' : undefined"
          />
          <span v-if="errorOf('base_price')" id="prod-price-error" :class="errorClass" role="alert">
            {{ errorOf('base_price') }}
          </span>
        </label>
        <label class="block space-y-1.5 text-sm">
          <span class="font-semibold">Pajak %</span>
          <input
            v-model="form.taxPercent"
            name="tax_percent"
            inputmode="decimal"
            class="tabular-nums"
            :class="inputClass"
            :aria-invalid="!!errorOf('tax_percent')"
            :aria-describedby="errorOf('tax_percent') ? 'prod-tax-error' : undefined"
          />
          <span v-if="errorOf('tax_percent')" id="prod-tax-error" :class="errorClass" role="alert">
            {{ errorOf('tax_percent') }}
          </span>
          <span :class="helperClass">PPN umumnya 11 atau 12</span>
        </label>
      </div>

      <fieldset class="space-y-2 rounded-xl border border-gray-200 p-4 dark:border-gray-800">
        <legend class="px-1 text-sm font-semibold text-gray-950 dark:text-gray-50">
          Penagihan
        </legend>
        <div class="flex flex-wrap gap-x-6 gap-y-1">
          <label :class="choiceClass">
            <input
              v-model="form.chargeType"
              type="radio"
              name="charge_type"
              value="one_time"
              :class="radioInputClass"
            />
            Sekali bayar
          </label>
          <label :class="choiceClass">
            <input
              v-model="form.chargeType"
              type="radio"
              name="charge_type"
              value="recurring"
              :class="radioInputClass"
            />
            Berulang
          </label>
        </div>
        <label v-if="form.chargeType === 'recurring'" class="block space-y-1.5 pb-1 text-sm">
          <span class="font-semibold">Frekuensi</span>
          <select v-model="form.frequency" name="billing_frequency" :class="inputClass">
            <option v-for="f in FREQUENCIES" :key="f.value" :value="f.value">{{ f.label }}</option>
          </select>
        </label>
        <div class="flex flex-wrap gap-x-6 gap-y-1">
          <label :class="choiceClass">
            <input
              v-model="form.paymentTiming"
              type="radio"
              name="payment_timing"
              value="prepaid"
              :class="radioInputClass"
            />
            Prabayar
          </label>
          <label :class="choiceClass">
            <input
              v-model="form.paymentTiming"
              type="radio"
              name="payment_timing"
              value="postpaid"
              :class="radioInputClass"
            />
            Pascabayar
          </label>
        </div>
        <p :class="helperClass">
          Pascabayar: ditagih setelah layanan diterima atau di akhir periode.
        </p>
      </fieldset>

      <ProductPublishingSection
        v-if="canPublish"
        v-model="form"
        :defs="featureDefs"
        :listing-error="errorOf('listing_code') || errorOf('listing_order')"
        :show-features="false"
      />
      <ProductEntitlementTable v-if="isPlatform" v-model="form" :defs="featureDefs" />
      <p v-if="isPlatform && errorOf('features')" :class="errorClass" role="alert">
        {{ errorOf('features') }}
      </p>

      <label class="block space-y-1.5 text-sm">
        <span class="font-semibold">Deskripsi</span>
        <textarea
          v-model="form.description"
          name="description"
          rows="3"
          maxlength="5000"
          :class="inputClass"
        />
      </label>

      <label :class="choiceClass">
        <input v-model="form.isActive" type="checkbox" name="is_active" :class="radioInputClass" />
        Aktif (bisa dipilih di penawaran)
      </label>

      <p v-if="errorMessage" :class="errorClass" role="alert">{{ errorMessage }}</p>

      <div class="flex justify-end gap-3 border-t border-gray-200 pt-4 dark:border-gray-800">
        <BaseButton type="button" variant="outline" class="min-h-11" @click="requestClose">
          Batal
        </BaseButton>
        <BaseButton type="submit" class="min-h-11" :disabled="saveMutation.isPending.value">
          {{ saveMutation.isPending.value ? 'Menyimpan...' : 'Simpan' }}
        </BaseButton>
      </div>
    </form>
  </BaseModal>
  <ConfirmDialog v-bind="dialog" @confirm="answer(true)" @cancel="answer(false)" />
</template>
