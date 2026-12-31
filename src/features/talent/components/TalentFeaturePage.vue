<script setup lang="ts">
import type { Component } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'

// Halaman portal yang datanya belum tersedia: jelaskan sebabnya dan beri satu langkah lanjut.
defineProps<{
  title: string
  subtitle: string
  icon: Component
  emptyTitle: string
  emptyText: string
  actionLabel: string
  actionTo: RouteLocationRaw
}>()
</script>

<template>
  <div class="w-full space-y-6 pb-14">
    <header>
      <h1 class="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white">
        {{ title }}
      </h1>
      <p class="mt-1.5 max-w-2xl text-sm text-slate-600 dark:text-slate-300">{{ subtitle }}</p>
    </header>

    <section
      data-testid="talent-feature-empty"
      class="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-950"
    >
      <component :is="icon" class="size-6 text-[#0369A1] dark:text-sky-300" aria-hidden="true" />
      <h2 class="mt-3 text-base font-bold text-slate-950 dark:text-white">{{ emptyTitle }}</h2>
      <p class="mt-1 max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        {{ emptyText }}
      </p>
      <RouterLink
        :to="actionTo"
        class="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[#0369A1] px-5 text-sm font-semibold text-white transition hover:bg-[#075985]"
      >
        {{ actionLabel }}
      </RouterLink>
    </section>

    <slot />
  </div>
</template>
