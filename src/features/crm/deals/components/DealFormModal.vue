<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'

import TextField from '@/components/form/TextField.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import DealContactField from '@/features/crm/components/DealContactField.vue'
import type { Deal, DealPayload } from '@/features/crm/deals/api/deals.api'
import CrmTermTooltip from '@/features/crm/deals/components/CrmTermTooltip.vue'
import type { PipelineStage } from '@/features/crm/pipelines/api/pipelines.api'

export interface SimpleOption {
  id: string
  label: string
}

const props = defineProps<{
  open: boolean
  mode: 'create' | 'edit'
  pipelineId: string
  stages: PipelineStage[]
  companies: SimpleOption[]
  owners: SimpleOption[]
  initialDeal?: Deal | null
  submitting: boolean
  errorMessage: string
}>()

const emit = defineEmits<{
  close: []
  submit: [payload: DealPayload]
}>()

const form = reactive<DealPayload>({
  pipeline_id: '',
  stage_id: '',
  title: '',
  value: '',
  company_id: '',
  contact_id: '',
  owner_user_id: '',
  expected_close_date: '',
  decision_maker: '',
  description: '',
})

const validationError = ref('')

const modalTitle = computed(() =>
  props.mode === 'edit' ? 'Ubah Peluang Penjualan (Deal)' : 'Tambah Peluang Penjualan Baru',
)

watch(
  () => [props.open, props.initialDeal, props.pipelineId] as const,
  ([isOpen]) => {
    if (!isOpen) return
    validationError.value = ''
    const deal = props.initialDeal
    if (props.mode === 'edit' && deal) {
      form.pipeline_id = deal.pipeline_id
      form.stage_id = deal.stage_id
      form.title = deal.title
      form.value = deal.value ? String(Math.round(Number(deal.value))) : ''
      form.company_id = deal.company_id ?? ''
      form.contact_id = deal.contact_id ?? ''
      form.owner_user_id = deal.owner_user_id ?? ''
      form.expected_close_date = deal.expected_close_date?.slice(0, 10) ?? ''
      form.decision_maker = deal.decision_maker ?? ''
      form.description = deal.description ?? ''
    } else {
      form.pipeline_id = props.pipelineId
      form.stage_id =
        props.stages.find((s) => !s.is_won && !s.is_lost)?.id ?? props.stages[0]?.id ?? ''
      form.title = ''
      form.value = ''
      form.company_id = ''
      form.contact_id = ''
      form.owner_user_id = ''
      form.expected_close_date = ''
      form.decision_maker = ''
      form.description = ''
    }
  },
  { immediate: true },
)

function onSubmit() {
  validationError.value = ''
  if (!form.title.trim()) {
    validationError.value = 'Nama peluang wajib diisi agar mudah dikenali di papan pipeline.'
    return
  }
  if (!form.stage_id) {
    validationError.value = 'Pilih tahap awal terlebih dahulu.'
    return
  }

  emit('submit', {
    pipeline_id: form.pipeline_id || props.pipelineId,
    stage_id: form.stage_id,
    title: form.title.trim(),
    value: form.value?.trim() || undefined,
    company_id: form.company_id || undefined,
    contact_id: form.contact_id || undefined,
    owner_user_id: form.owner_user_id || undefined,
    expected_close_date: form.expected_close_date || undefined,
    decision_maker: form.decision_maker?.trim() || undefined,
    description: form.description?.trim() || undefined,
  })
}
</script>

<template>
  <BaseModal :open="open" :title="modalTitle" width-class="max-w-xl" @close="emit('close')">
    <form class="space-y-4" @submit.prevent="onSubmit">
      <div>
        <div class="mb-1 flex items-center gap-1.5">
          <span class="text-sm font-medium text-gray-700 dark:text-gray-300">
            Nama Peluang Penjualan (Deal)
          </span>
          <CrmTermTooltip term="deal" />
        </div>
        <TextField
          v-model="form.title"
          name="title"
          label=""
          placeholder="Contoh: Paket Internet Kantor 100 Mbps - PT Maju Bersama"
        />
      </div>

      <div class="grid gap-4 sm:grid-cols-2">
        <TextField
          v-model="form.value"
          name="value"
          label="Estimasi Nilai (Rp)"
          placeholder="Contoh: 3500000"
        />

        <label class="block">
          <span
            class="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-gray-700 dark:text-gray-300"
          >
            Tahap Saat Ini (Stage)
            <CrmTermTooltip term="stage" align="right" />
          </span>
          <select
            v-model="form.stage_id"
            class="w-full rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-gray-700 dark:bg-gray-950"
          >
            <option v-for="s in stages" :key="s.id" :value="s.id">
              {{ s.name }} ({{ s.probability || '0' }}%)
            </option>
          </select>
        </label>
      </div>

      <div class="grid gap-4 sm:grid-cols-2">
        <label class="block">
          <span class="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
            Perusahaan (Opsional)
          </span>
          <select
            v-model="form.company_id"
            class="w-full rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-gray-700 dark:bg-gray-950"
          >
            <option value="">Belum dipilih</option>
            <option v-for="c in companies" :key="c.id" :value="c.id">{{ c.label }}</option>
          </select>
        </label>

        <label class="block">
          <span class="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
            Penanggung Jawab / Owner (Opsional)
          </span>
          <select
            v-model="form.owner_user_id"
            class="w-full rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-gray-700 dark:bg-gray-950"
          >
            <option value="">Otomatis (Anda)</option>
            <option v-for="o in owners" :key="o.id" :value="o.id">{{ o.label }}</option>
          </select>
        </label>
      </div>

      <div class="space-y-1.5">
        <span class="block text-sm font-medium text-gray-700 dark:text-gray-300">
          Kontak Pelanggan (Opsional)
        </span>
        <DealContactField
          :model-value="form.contact_id ?? ''"
          @update:model-value="(id) => (form.contact_id = id)"
        />
        <p class="text-xs text-gray-500 dark:text-gray-400">
          Kontak akan dipakai otomatis jika peluang ini lanjut menjadi penawaran (Quotation) atau
          Sales Order.
        </p>
      </div>

      <div class="grid gap-4 sm:grid-cols-2">
        <label class="block">
          <span class="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
            Target Tanggal Tutup (Opsional)
          </span>
          <input
            v-model="form.expected_close_date"
            type="date"
            class="w-full rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-gray-700 dark:bg-gray-950"
          />
        </label>

        <TextField
          v-model="form.decision_maker"
          name="decision_maker"
          label="Pengambil Keputusan (Opsional)"
          placeholder="Contoh: Ibu Rina (Manajer IT)"
        />
      </div>

      <label class="block">
        <span class="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
          Catatan &amp; Langkah Berikutnya (Next Step)
        </span>
        <textarea
          v-model="form.description"
          rows="3"
          placeholder="Contoh: Kirim proposal harga final dan jadwalkan survei lokasi hari Kamis."
          class="w-full rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-gray-700 dark:bg-gray-950"
        />
      </label>

      <p
        v-if="validationError || errorMessage"
        role="alert"
        class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
      >
        {{ validationError || errorMessage }}
      </p>

      <div class="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <BaseButton type="button" variant="secondary" @click="emit('close')">Batal</BaseButton>
        <BaseButton type="submit" :disabled="submitting">
          {{
            submitting ? 'Menyimpan...' : mode === 'edit' ? 'Simpan Perubahan' : 'Simpan Peluang'
          }}
        </BaseButton>
      </div>
    </form>
  </BaseModal>
</template>
