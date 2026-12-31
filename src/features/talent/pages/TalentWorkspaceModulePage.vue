<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'

import { env } from '@/config/env'

const FAQ = [
  {
    q: 'Kenapa materi dan tugas terkunci?',
    a: 'Isi batch hanya terbuka untuk akun yang terdaftar di batch tersebut. Pilih batch lalu daftar jika pendaftarannya masih dibuka.',
  },
  {
    q: 'Belum lolos di satu batch, apakah harus registrasi ulang?',
    a: 'Tidak. Profil dan dokumen Anda dipakai lagi saat mendaftar batch berikutnya.',
  },
  {
    q: 'Bisakah saya mengubah tugas yang sudah dikumpulkan?',
    a: 'Bisa, selama belum dinilai dan batch belum ditutup. Jika mentor meminta revisi, perbaiki lalu kumpulkan lagi.',
  },
  {
    q: 'Di mana nilai dan catatan mentor?',
    a: 'Buka tugasnya di Tugas & Proyek. Untuk batch yang sudah selesai, lihat Riwayat & Evaluasi Batch.',
  },
] as const

const route = useRoute()
const isSupport = computed(() => route.name === 'talent-support')
const supportEmail = env.VITE_SUPPORT_EMAIL
</script>

<template>
  <div class="w-full max-w-3xl space-y-6 pb-14">
    <template v-if="isSupport">
      <header>
        <h1 class="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white">
          Hubungi Support
        </h1>
        <p class="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
          Untuk kendala akun, pendaftaran, atau akses materi.
        </p>
      </header>
      <section
        class="rounded-2xl border border-slate-200/80 bg-white p-6 text-sm sm:p-8 dark:border-slate-800 dark:bg-slate-950"
      >
        <template v-if="supportEmail">
          <p class="text-slate-600 dark:text-slate-300">
            Sertakan nama batch dan tangkapan layar jika ada pesan error.
          </p>
          <a
            :href="`mailto:${supportEmail}`"
            class="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[#0369A1] px-5 font-semibold text-white hover:bg-[#075985]"
          >
            Kirim email ke {{ supportEmail }}
          </a>
        </template>
        <template v-else>
          <p class="text-slate-600 dark:text-slate-300">
            Alamat support belum dicantumkan di portal. Cek pengumuman batch untuk info kontak dari
            tim.
          </p>
          <RouterLink
            :to="{ name: 'talent-forum' }"
            class="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[#0369A1] px-5 font-semibold text-white hover:bg-[#075985]"
          >
            Buka Forum &amp; Pengumuman
          </RouterLink>
        </template>
      </section>
    </template>

    <template v-else>
      <header>
        <h1 class="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white">
          Pusat Bantuan
        </h1>
        <p class="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
          Jawaban singkat seputar batch, tugas, dan penilaian.
        </p>
      </header>
      <dl
        class="divide-y divide-slate-200 rounded-2xl border border-slate-200/80 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950"
      >
        <div v-for="item in FAQ" :key="item.q" class="p-5 sm:p-6">
          <dt class="text-base font-bold text-slate-950 dark:text-white">{{ item.q }}</dt>
          <dd class="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {{ item.a }}
          </dd>
        </div>
      </dl>
    </template>
  </div>
</template>
