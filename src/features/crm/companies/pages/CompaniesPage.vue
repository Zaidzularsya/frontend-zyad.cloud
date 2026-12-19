<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { Building2, Mail, Pencil, Phone, Plus, RotateCcw, Search, Trash2 } from 'lucide-vue-next'

import PageHeader from '@/components/common/PageHeader.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import QuotaActionButton from '@/features/entitlements/components/QuotaActionButton.vue'
import QuotaLimitBanner from '@/features/entitlements/components/QuotaLimitBanner.vue'
import {
  isQuotaExceededError,
  quotaExceededMessage,
} from '@/features/entitlements/utils/quota-error'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import TextField from '@/components/form/TextField.vue'
import CompanyWorkspaceLink from '@/features/crm/companies/components/CompanyWorkspaceLink.vue'

import type { Company, CompanyPayload } from '@/features/crm/companies/api/companies.api'
import {
  useCompaniesQuery,
  useCreateCompanyMutation,
  useDeleteCompanyMutation,
  useRestoreCompanyMutation,
  useUpdateCompanyMutation,
} from '@/features/crm/companies/api/companies.queries'

const search = ref('')
const page = ref(1)
const perPage = 20

const params = computed(() => ({
  page: page.value,
  per_page: perPage,
  search: search.value || undefined,
}))

const companiesQuery = useCompaniesQuery(params)
const createMutation = useCreateCompanyMutation()
const updateMutation = useUpdateCompanyMutation()
const deleteMutation = useDeleteCompanyMutation()
const restoreMutation = useRestoreCompanyMutation()

const companies = computed(() => companiesQuery.data.value?.data ?? [])
const totalPages = computed(() => companiesQuery.data.value?.meta.total_pages ?? 1)
const totalCompanies = computed(() => companiesQuery.data.value?.meta.total ?? 0)
const currentPage = computed(() => companiesQuery.data.value?.meta.page ?? page.value)

watch(search, () => {
  page.value = 1
})

function changePage(next: number) {
  if (next < 1 || next > totalPages.value) return
  page.value = next
}

const isModalOpen = ref(false)
const editingCompany = ref<Company | null>(null)
const errorMessage = ref('')
const form = reactive<CompanyPayload>({
  name: '',
  industry: '',
  website: '',
  phone: '',
  email: '',
})

function openCreateModal() {
  editingCompany.value = null
  Object.assign(form, { name: '', industry: '', website: '', phone: '', email: '' })
  errorMessage.value = ''
  isModalOpen.value = true
}

function openEditModal(company: Company) {
  editingCompany.value = company
  Object.assign(form, {
    name: company.name,
    industry: company.industry ?? '',
    website: company.website ?? '',
    phone: company.phone ?? '',
    email: company.email ?? '',
  })
  errorMessage.value = ''
  isModalOpen.value = true
}

function closeModal() {
  isModalOpen.value = false
}

function extractError(error: unknown): string {
  if (error && typeof error === 'object' && 'response' in error) {
    const response = (error as { response?: { data?: { message?: string } } }).response
    if (response?.data?.message) return response.data.message
  }
  return 'Terjadi kesalahan, silakan coba lagi.'
}

async function submitForm() {
  errorMessage.value = ''
  try {
    if (editingCompany.value) {
      await updateMutation.mutateAsync({ id: editingCompany.value.id, payload: { ...form } })
    } else {
      await createMutation.mutateAsync({ ...form })
    }
    isModalOpen.value = false
  } catch (error) {
    errorMessage.value = isQuotaExceededError(error)
      ? quotaExceededMessage('company')
      : extractError(error)
  }
}

const deleteTarget = ref<Company | null>(null)

function handleDelete(company: Company) {
  deleteTarget.value = company
}

async function confirmDelete() {
  if (!deleteTarget.value) return
  try {
    await deleteMutation.mutateAsync(deleteTarget.value.id)
  } finally {
    deleteTarget.value = null
  }
}

async function handleRestore(company: Company) {
  await restoreMutation.mutateAsync(company.id)
}

const isSaving = computed(() => createMutation.isPending.value || updateMutation.isPending.value)
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="Companies"
      description="Kelola data perusahaan prospek dan pelanggan tenant."
    >
      <QuotaActionButton
        feature-key="crm.max_companies"
        label="Company Baru"
        upgrade-label="Upgrade untuk tambah company"
        @click="openCreateModal"
      >
        <template #icon><Plus class="size-4" /></template>
      </QuotaActionButton>
    </PageHeader>
    <QuotaLimitBanner feature-key="crm.max_companies" noun="company" />

    <BaseCard class="overflow-hidden !p-0">
      <div
        class="flex flex-col gap-4 border-b border-gray-100 p-5 dark:border-gray-800 lg:flex-row lg:items-center lg:justify-between"
      >
        <label class="relative w-full max-w-sm">
          <Search
            class="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400"
            aria-hidden="true"
          />
          <input
            v-model="search"
            type="search"
            placeholder="Cari nama company..."
            class="w-full rounded-lg border border-gray-200 bg-white py-2 pl-9 pr-3 text-sm outline-none transition-colors focus:border-brand-500 dark:border-gray-800 dark:bg-gray-950"
          />
        </label>
        <span
          class="inline-flex w-fit items-center rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold tabular-nums text-gray-600 dark:bg-gray-800 dark:text-gray-300"
        >
          {{ totalCompanies }} company
        </span>
      </div>

      <div v-if="companiesQuery.isPending.value" class="space-y-3 p-5" aria-busy="true">
        <div
          v-for="n in 4"
          :key="n"
          class="h-12 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-800/70"
        />
      </div>
      <div
        v-else-if="companiesQuery.isError.value"
        class="m-5 rounded-xl border border-red-200 bg-red-50/70 p-8 text-center dark:border-red-900/60 dark:bg-red-950/30"
      >
        <p class="font-semibold text-red-700 dark:text-red-300">Data company tidak dapat dimuat.</p>
        <button
          type="button"
          class="mt-2 text-sm font-medium text-brand-600 hover:underline dark:text-brand-400"
          @click="companiesQuery.refetch()"
        >
          Coba lagi
        </button>
      </div>
      <div v-else-if="companies.length === 0" class="p-12 text-center text-sm text-gray-500">
        <Building2
          class="mx-auto mb-3 size-8 text-gray-300 dark:text-gray-600"
          aria-hidden="true"
        />
        <p class="font-medium text-gray-700 dark:text-gray-300">Belum ada company.</p>
        <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">
          Tambahkan perusahaan prospek atau pelanggan pertama Anda.
        </p>
      </div>
      <div v-else class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead
            class="border-b border-gray-100 bg-gray-50/80 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:border-gray-800 dark:bg-gray-900/60 dark:text-gray-400"
          >
            <tr>
              <th class="px-5 py-3">Nama</th>
              <th class="px-5 py-3">Industri</th>
              <th class="px-5 py-3">Kontak</th>
              <th class="px-5 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
            <tr
              v-for="company in companies"
              :key="company.id"
              class="transition-colors hover:bg-gray-50/70 dark:hover:bg-gray-900/40"
            >
              <td class="px-5 py-3.5">
                <div class="flex items-center gap-3">
                  <span
                    class="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-xs font-bold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300"
                  >
                    {{ company.name.charAt(0).toUpperCase() }}
                  </span>
                  <span class="font-semibold text-gray-900 dark:text-white">{{
                    company.name
                  }}</span>
                </div>
              </td>
              <td class="px-5 py-3.5">
                <span
                  v-if="company.industry"
                  class="inline-flex rounded-md bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                >
                  {{ company.industry }}
                </span>
                <span v-else class="text-gray-400">-</span>
              </td>
              <td class="px-5 py-3.5 text-xs text-gray-600 dark:text-gray-300">
                <div v-if="company.email || company.phone" class="space-y-0.5">
                  <p v-if="company.email" class="flex items-center gap-1.5">
                    <Mail class="size-3.5 text-gray-400" aria-hidden="true" />
                    <span>{{ company.email }}</span>
                  </p>
                  <p v-if="company.phone" class="flex items-center gap-1.5">
                    <Phone class="size-3.5 text-gray-400" aria-hidden="true" />
                    <span>{{ company.phone }}</span>
                  </p>
                </div>
                <span v-else class="text-sm text-gray-400">-</span>
              </td>
              <td class="px-5 py-3.5">
                <div class="flex items-center justify-end gap-2">
                  <BaseButton
                    v-if="!company.deleted_at"
                    variant="outline"
                    @click="openEditModal(company)"
                  >
                    <Pencil class="size-3.5" aria-hidden="true" />
                    Edit
                  </BaseButton>
                  <button
                    v-if="!company.deleted_at"
                    type="button"
                    aria-label="Hapus company"
                    title="Hapus company"
                    class="inline-flex size-9 items-center justify-center rounded-lg border border-gray-200 text-gray-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-brand-500 dark:border-gray-700 dark:text-gray-400 dark:hover:border-red-900 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                    @click="handleDelete(company)"
                  >
                    <Trash2 class="size-4" aria-hidden="true" />
                  </button>
                  <BaseButton v-else variant="secondary" @click="handleRestore(company)">
                    <RotateCcw class="size-4" aria-hidden="true" />
                    Restore
                  </BaseButton>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div
        class="flex flex-col gap-3 border-t border-gray-100 p-5 dark:border-gray-800 sm:flex-row sm:items-center sm:justify-between"
      >
        <p class="text-sm text-gray-500 dark:text-gray-400">
          Halaman {{ currentPage }} dari {{ totalPages }}.
        </p>
        <div class="flex items-center gap-2">
          <BaseButton
            variant="secondary"
            :disabled="currentPage <= 1"
            @click="changePage(currentPage - 1)"
          >
            Sebelumnya
          </BaseButton>
          <BaseButton
            variant="secondary"
            :disabled="currentPage >= totalPages"
            @click="changePage(currentPage + 1)"
          >
            Berikutnya
          </BaseButton>
        </div>
      </div>
    </BaseCard>

    <ConfirmDialog
      :open="!!deleteTarget"
      title="Hapus company?"
      :message="`Company &quot;${deleteTarget?.name ?? ''}&quot; akan dihapus.`"
      confirm-label="Hapus"
      tone="danger"
      :loading="deleteMutation.isPending.value"
      @confirm="confirmDelete"
      @cancel="deleteTarget = null"
    />

    <BaseModal
      :open="isModalOpen"
      :title="editingCompany ? 'Edit Company' : 'Company Baru'"
      @close="closeModal"
    >
      <form class="space-y-4" @submit.prevent="submitForm">
        <TextField
          v-model="form.name"
          name="name"
          label="Nama Company"
          placeholder="PT Contoh Sejahtera"
        />
        <TextField v-model="form.industry" name="industry" label="Industri" placeholder="Retail" />
        <div class="grid grid-cols-2 gap-4">
          <TextField v-model="form.phone" name="phone" label="Telepon" />
          <TextField v-model="form.email" name="email" label="Email" type="email" />
        </div>
        <TextField v-model="form.website" name="website" label="Website" placeholder="https://" />

        <CompanyWorkspaceLink
          v-if="editingCompany"
          :company="editingCompany"
          @changed="closeModal"
        />

        <p v-if="errorMessage" class="text-sm text-red-600">{{ errorMessage }}</p>

        <div class="flex justify-end gap-3 pt-2">
          <BaseButton type="button" variant="secondary" @click="closeModal">Batal</BaseButton>
          <BaseButton type="submit" :disabled="isSaving">
            {{ isSaving ? 'Menyimpan...' : 'Simpan' }}
          </BaseButton>
        </div>
      </form>
    </BaseModal>
  </div>
</template>
