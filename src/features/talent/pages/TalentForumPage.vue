<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowRight, Lock } from 'lucide-vue-next'

import { useAuthStore } from '@/stores/auth.store'

import { useMyBatchContentQuery } from '../api/talent.queries'
import BatchSocialFeed from '../components/BatchSocialFeed.vue'
import { useTalentBatchContext } from '../composables/useTalentBatchContext'
import { roleInterestLabel } from '../utils/format'

const router = useRouter()
const auth = useAuthStore()
const { selectedEntry, masterProfile, selectBatch, access } = useTalentBatchContext()

const batchId = computed(() => selectedEntry.value?.batch.id ?? '')
const batchContentQuery = useMyBatchContentQuery(() => batchId.value)
const posts = computed(() => batchContentQuery.data.value?.announcements ?? [])

const officialAnnouncementCount = computed(
  () => posts.value.filter((p) => !p.category || p.category === 'pengumuman').length,
)

const isLocked = computed(() => Boolean(selectedEntry.value?.isProgramLocked))
const isReadOnly = computed(() => access.value.forum !== 'write')

const currentUserName = computed(
  () =>
    selectedEntry.value?.application?.full_name ||
    masterProfile.value?.full_name ||
    auth.user?.name ||
    'Peserta',
)
const currentUserRole = computed(() =>
  selectedEntry.value?.application
    ? roleInterestLabel(selectedEntry.value.application.role_interest)
    : 'Peserta Bootcamp',
)

const errorMessage = computed(() =>
  batchContentQuery.isError.value ? 'Gagal memuat feed forum & pengumuman batch saat ini.' : '',
)

const readOnlyNotice = computed(() => {
  const label = selectedEntry.value?.badgeLabel
  return access.value.forum === 'official'
    ? `Status Anda ${label}. Yang tampil hanya pengumuman resmi. Forum diskusi terbuka untuk peserta yang diterima.`
    : `Status Anda ${label}. Diskusi tetap bisa dibaca, tetapi tidak bisa ditambah.`
})

function handleEnroll() {
  if (!selectedEntry.value) return
  selectBatch(selectedEntry.value.batch.id)
  if (masterProfile.value) {
    void router.push({ name: 'talent-reenroll', params: { batchId: selectedEntry.value.batch.id } })
  } else {
    void router.push({ name: 'talent-onboarding' })
  }
}
</script>

<template>
  <div class="w-full space-y-6 pb-14" data-testid="talent-forum-page">
    <!-- LIGHT ARCHITECTURAL SKY-MINT HERO -->
    <section
      class="rounded-2xl border border-sky-200/70 bg-gradient-to-br from-[#F0F9FF] via-[#F8FCFE] to-[#ECFDF5] p-6 shadow-2xs sm:p-7 dark:border-sky-900/50 dark:from-[#0F1D32] dark:via-[#102238] dark:to-[#0D252C]"
    >
      <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div class="min-w-0 space-y-1.5">
          <p class="text-xs font-bold tracking-wide text-[#0A5378] uppercase dark:text-sky-300">
            {{ selectedEntry?.batch.title || 'Bootcamp Zero to Project' }}
          </p>
          <h1 class="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white">
            Forum &amp; Pengumuman Batch
          </h1>
          <p class="text-sm text-slate-600 dark:text-slate-300">
            Ruang diskusi teknis Solution Engineer &amp; QA, tanya-jawab kendala tugas, showcase
            progres, dan pengumuman resmi mentor.
          </p>
        </div>

        <div
          class="flex shrink-0 items-center gap-3 text-xs text-slate-600 tabular-nums dark:text-slate-300"
        >
          <span
            ><strong class="text-slate-950 dark:text-white">{{ posts.length }}</strong>
            kiriman</span
          >
          <span aria-hidden="true">·</span>
          <span
            ><strong class="text-slate-950 dark:text-white">{{ officialAnnouncementCount }}</strong>
            pengumuman resmi</span
          >
        </div>
      </div>
    </section>

    <!-- LOCKED STATE -->
    <section
      v-if="isLocked && selectedEntry"
      class="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-950"
    >
      <Lock class="mx-auto size-7 text-slate-400" aria-hidden="true" />
      <h2 class="mt-3 text-base font-bold text-slate-950 dark:text-white">
        Daftar {{ selectedEntry.shortLabel }} untuk Bergabung di Forum Batch
      </h2>
      <p class="mx-auto mt-1 max-w-md text-sm text-slate-600 dark:text-slate-400">
        Diskusi peserta dan pengumuman resmi batch akan terbuka setelah pendaftaran Anda aktif.
      </p>
      <button
        type="button"
        class="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0A5378] px-5 text-sm font-semibold text-white transition hover:bg-[#084260]"
        @click="handleEnroll"
      >
        <span>Daftar {{ selectedEntry.shortLabel }}</span>
        <ArrowRight class="size-4" aria-hidden="true" />
      </button>
    </section>

    <!-- UNIFIED LIVE SOCIAL MEDIA FEED -->
    <BatchSocialFeed
      v-else
      :batch-id="batchId"
      :posts="posts"
      mode="talent"
      :current-user-id="auth.user?.id || ''"
      :current-user-name="currentUserName"
      :current-user-role="currentUserRole"
      :is-read-only="isReadOnly"
      :read-only-notice="readOnlyNotice"
      :loading="batchContentQuery.isLoading.value"
      :error-message="errorMessage"
    />
  </div>
</template>
