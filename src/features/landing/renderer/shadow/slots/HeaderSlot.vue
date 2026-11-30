<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watchEffect } from 'vue'

import {
  readHeaderPresentation,
  safeHref,
  type GrapesChrome,
  type GrapesChromeLink,
} from '../../grapes/chrome'

/**
 * Slot `tenant-nav`. Position classes go on the sentinel element (`host`), not
 * on the <header>, so `position: sticky` works relative to `.zy-page`.
 */
const props = defineProps<{
  host: HTMLElement
  chrome: GrapesChrome
  dataset: Record<string, string>
}>()

const HOST_BASE = 'zyad-tenant-header-host'
const HOST_CLASSES = [
  HOST_BASE,
  `${HOST_BASE}--sticky`,
  `${HOST_BASE}--fixed`,
  `${HOST_BASE}--hidden`,
]

const presentation = computed(() => readHeaderPresentation(props.dataset.zyadHeader ?? null))
const headerHidden = ref(false)
let lastScrollY = 0

// Menu mobile: di bawah 768px nav disembunyikan di balik tombol (CSS), supaya link tidak menumpuk
// vertikal di samping logo dan header sticky tidak memakan seperlima layar.
const navId = `zyad-tenant-nav-${useId()}`
const menuOpen = ref(false)
const toggleRef = ref<HTMLButtonElement | null>(null)
const hasNav = computed(() => (props.chrome.nav ?? []).length > 0)

function toggleMenu() {
  menuOpen.value = !menuOpen.value
}

function onNavClick(event: MouseEvent) {
  if ((event.target as HTMLElement | null)?.closest('a')) menuOpen.value = false
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !menuOpen.value) return
  menuOpen.value = false
  toggleRef.value?.focus()
}

function handleScroll() {
  if (!presentation.value.hideOnScroll) return
  const y = window.scrollY
  const delta = y - lastScrollY
  if (Math.abs(delta) < 4) return
  headerHidden.value = delta > 0 && y > 80
  lastScrollY = y
}

// flush 'sync' keeps the host class in step with scroll state without waiting
// for a render tick (the host lives outside this component's DOM).
watchEffect(
  () => {
    const p = presentation.value
    props.host.classList.add(HOST_BASE)
    props.host.classList.toggle(`${HOST_BASE}--sticky`, p.position === 'sticky')
    props.host.classList.toggle(`${HOST_BASE}--fixed`, p.position === 'fixed')
    props.host.classList.toggle(`${HOST_BASE}--hidden`, p.hideOnScroll && headerHidden.value)
  },
  { flush: 'sync' },
)

onMounted(() => {
  window.addEventListener('scroll', handleScroll, { passive: true })
  window.addEventListener('keydown', handleKeydown)
})
onBeforeUnmount(() => {
  window.removeEventListener('scroll', handleScroll)
  window.removeEventListener('keydown', handleKeydown)
  props.host.classList.remove(...HOST_CLASSES)
  if (!props.host.getAttribute('class')) props.host.removeAttribute('class')
})

const headerClasses = computed(() => {
  const p = presentation.value
  return [
    `zyad-tenant-header--${p.variant}`,
    `zyad-tenant-header--${p.layout}`,
    p.layout === 'grouped' ? `zyad-tenant-header--group-${p.groupAlign}` : '',
    p.container ? 'zyad-tenant-header--container' : '',
  ].filter(Boolean)
})

// CSS custom properties so the shared nav-link rule (and :hover) still applies.
const headerStyleVars = computed(() => ({
  '--zyad-header-brand-color': presentation.value.brandColor,
  '--zyad-header-nav-color': presentation.value.navColor,
}))

function linkTarget(link: GrapesChromeLink): '_blank' | undefined {
  return link.target === 'new_tab' || link.target === '_blank' ? '_blank' : undefined
}
</script>

<template>
  <header class="zyad-tenant-header" :class="headerClasses" :style="headerStyleVars">
    <div class="zyad-tenant-header__inner">
      <a class="zyad-tenant-header__brand" href="/">
        <img
          v-if="chrome.brand?.logoUrl"
          :src="safeHref(chrome.brand.logoUrl)"
          :alt="chrome.brand?.name || ''"
        />
        <span v-if="chrome.brand?.name">{{ chrome.brand.name }}</span>
      </a>
      <button
        v-if="hasNav"
        ref="toggleRef"
        type="button"
        class="zyad-tenant-header__toggle"
        :aria-expanded="menuOpen ? 'true' : 'false'"
        :aria-controls="navId"
        :aria-label="menuOpen ? 'Tutup menu' : 'Buka menu'"
        @click="toggleMenu"
      >
        <span class="zyad-tenant-header__toggle-bar" aria-hidden="true"></span>
        <span class="zyad-tenant-header__toggle-bar" aria-hidden="true"></span>
        <span class="zyad-tenant-header__toggle-bar" aria-hidden="true"></span>
      </button>
      <nav
        :id="navId"
        class="zyad-tenant-header__nav"
        :class="{ 'is-open': menuOpen }"
        aria-label="Navigasi utama"
        @click="onNavClick"
      >
        <a
          v-for="(link, i) in chrome.nav ?? []"
          :key="i"
          :href="safeHref(link.href)"
          :target="linkTarget(link)"
          :rel="linkTarget(link) ? 'noopener noreferrer' : undefined"
        >
          {{ link.label }}
        </a>
      </nav>
      <a
        v-if="presentation.showAction && (presentation.actionLabel || presentation.actionUrl)"
        class="zyad-tenant-header__action"
        :href="safeHref(presentation.actionUrl)"
      >
        {{ presentation.actionLabel || 'Masuk' }}
      </a>
    </div>
  </header>
</template>
