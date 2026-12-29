<script setup lang="ts">
import { computed, ref } from 'vue'
import { ShieldAlert } from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import { useAuthStore } from '@/stores/auth.store'

import {
  useMyTalentPortalQuery,
  useRequestMyTalentDeletionMutation,
  useUpdateMyTalentApplicationMutation,
} from '../api/talent.queries'
import { formatDateTime } from '../utils/format'

const auth = useAuthStore()
const portalQuery = useMyTalentPortalQuery()
const updateMutation = useUpdateMyTalentApplicationMutation()
const deletionMutation = useRequestMyTalentDeletionMutation()

const confirmDeletion = ref(false)
const feedback = ref('')
const errorText = ref('')

const application = computed(() => portalQuery.data.value?.application ?? null)

async function toggleClientSharing(checked: boolean) {
  feedback.value = ''
  errorText.value = ''
  try {
    await updateMutation.mutateAsync({ consent_client_sharing: checked })
    feedback.value = 'Preferensi persetujuan penawaran profil ke klien telah diperbarui.'
  } catch {
    errorText.value = 'Gagal memperbarui persetujuan data.'
  }
}

async function submitDeletionRequest() {
  feedback.value = ''
  errorText.value = ''
  try {
    await deletionMutation.mutateAsync()
    confirmDeletion.value = false
    feedback.value =
      'Permintaan penghapusan data pribadi Anda telah dicatat di audit log dan akan diproses oleh Super Admin.'
  } catch {
    errorText.value = 'Gagal mencatat permintaan penghapusan data.'
  }
}
</script>

<template>
  <div class="mx-auto max-w-2xl space-y-6 pb-10">
    <div>
      <p class="text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-400">
        Profil Talent
      </p>
      <h1 class="mt-1 text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
        Akun &amp; Privasi Data
      </h1>
      <p class="mt-1 text-sm text-gray-600 dark:text-gray-400">
        Kelola persetujuan pemrosesan data pendaftaran talent Anda sesuai prinsip UU PDP.
      </p>
    </div>

    <section class="rounded-2xl border bg-white p-6 dark:bg-gray-950">
      <h2 class="text-base font-semibold text-gray-900 dark:text-white">Akun Terhubung</h2>
      <dl class="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt class="text-xs text-gray-500 dark:text-gray-400">Nama Akun</dt>
          <dd class="mt-0.5 font-semibold text-gray-900 dark:text-white">{{ auth.user?.name }}</dd>
        </div>
        <div>
          <dt class="text-xs text-gray-500 dark:text-gray-400">Email Google</dt>
          <dd class="mt-0.5 font-semibold text-gray-900 dark:text-white">{{ auth.user?.email }}</dd>
        </div>
      </dl>
    </section>

    <section v-if="application" class="space-y-5 rounded-2xl border bg-white p-6 dark:bg-gray-950">
      <h2 class="text-base font-semibold text-gray-900 dark:text-white">
        Persetujuan Data Pribadi
      </h2>

      <div
        class="rounded-xl bg-gray-50 p-4 text-sm text-gray-700 dark:bg-gray-900 dark:text-gray-300"
      >
        <p class="font-medium text-gray-900 dark:text-white">Data seleksi bootcamp</p>
        <p class="mt-0.5 text-xs text-gray-600 dark:text-gray-400">
          Disetujui pada {{ formatDateTime(application.consent_selection_at) }}.
        </p>
      </div>

      <label
        class="flex items-start gap-3 rounded-xl border p-4 text-sm text-gray-700 dark:text-gray-300"
      >
        <input
          type="checkbox"
          :checked="application.consent_client_sharing"
          :disabled="updateMutation.isPending.value"
          class="mt-0.5 size-4 shrink-0 rounded accent-brand-600"
          @change="toggleClientSharing(($event.target as HTMLInputElement).checked)"
        />
        <span>
          <strong class="block text-gray-900 dark:text-white">
            Penawaran ringkasan profil ke klien proyek
          </strong>
          <span class="mt-0.5 block text-xs text-gray-600 dark:text-gray-400">
            Jika lulus Talent Pool, ringkasan kompetensi (tanpa rate privat dan nomor kontak) boleh
            ditawarkan ke calon klien proyek freelance Zyad Cloud.
          </span>
        </span>
      </label>

      <div class="border-t pt-5">
        <div class="flex items-start gap-3">
          <ShieldAlert class="mt-0.5 size-5 shrink-0 text-red-600" aria-hidden="true" />
          <div class="flex-1">
            <h3 class="text-sm font-semibold text-gray-900 dark:text-white">
              Permintaan Penghapusan Data
            </h3>
            <p class="mt-1 text-xs leading-relaxed text-gray-600 dark:text-gray-400">
              Anda berhak meminta penghapusan data pendaftaran talent Anda kapan saja. Permintaan
              akan dicatat secara resmi di audit log untuk ditindaklanjuti Super Admin.
            </p>

            <p
              v-if="application.data_deletion_requested_at"
              class="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200"
            >
              Permintaan hapus data sudah tercatat pada
              {{ formatDateTime(application.data_deletion_requested_at) }}.
            </p>

            <div v-else class="mt-3">
              <div v-if="!confirmDeletion">
                <BaseButton variant="secondary" @click="confirmDeletion = true">
                  Ajukan Penghapusan Data
                </BaseButton>
              </div>
              <div
                v-else
                class="flex flex-wrap items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 dark:border-red-900/50 dark:bg-red-950/30"
              >
                <span class="text-xs font-medium text-red-900 dark:text-red-200">
                  Konfirmasi kirim permintaan penghapusan data pendaftaran Anda?
                </span>
                <BaseButton
                  :disabled="deletionMutation.isPending.value"
                  @click="submitDeletionRequest"
                >
                  {{ deletionMutation.isPending.value ? 'Mencatat...' : 'Ya, Catat Permintaan' }}
                </BaseButton>
                <BaseButton variant="secondary" @click="confirmDeletion = false">Batal</BaseButton>
              </div>
            </div>
          </div>
        </div>
      </div>

      <p
        v-if="feedback"
        role="status"
        class="rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-sm text-teal-900 dark:border-teal-900/50 dark:bg-teal-950/40 dark:text-teal-200"
      >
        {{ feedback }}
      </p>
      <p
        v-if="errorText"
        role="alert"
        class="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200"
      >
        {{ errorText }}
      </p>
    </section>
  </div>
</template>
