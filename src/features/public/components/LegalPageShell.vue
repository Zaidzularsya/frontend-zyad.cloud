<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'

import { currentCanonicalUrl, usePageSeo } from '@/composables/usePageSeo'

const props = defineProps<{
  title: string
  updatedAt: string
  docVersion?: string
  summary?: string
}>()

const emit = defineEmits<{
  (event: 'landing-header-mode', mode: 'section' | 'layout'): void
}>()
emit('landing-header-mode', 'section')

const route = useRoute()

usePageSeo(() => {
  const canonical = currentCanonicalUrl(route.path)
  const desc =
    props.summary?.trim() ||
    `${props.title} layanan Zyad Cloud oleh PT Zyad Technovation Indonesia.`
  return {
    title: `${props.title} | Zyad Cloud`,
    description: desc,
    canonical,
    ogImage: 'https://zyad.cloud/branding/og-image.png',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: props.title,
        description: desc,
        url: canonical,
        inLanguage: 'id-ID',
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Beranda', item: currentCanonicalUrl('/') },
          { '@type': 'ListItem', position: 2, name: props.title, item: canonical },
        ],
      },
    ],
  }
})
const contentRef = ref<HTMLElement | null>(null)
const headings = ref<Array<{ id: string; text: string }>>([])
const activeHeadingId = ref('')
const mobileMenuOpen = ref(false)
const YEAR = new Date().getFullYear()

const LEGAL_DOCS = [
  { name: 'legal-terms', to: '/legal/terms', label: 'Syarat & Ketentuan' },
  { name: 'legal-privacy', to: '/legal/privacy', label: 'Kebijakan Privasi' },
  { name: 'legal-refund', to: '/legal/refund', label: 'Kebijakan Refund' },
  { name: 'legal-aup', to: '/legal/aup', label: 'Acceptable Use Policy' },
]

let observer: IntersectionObserver | null = null

function slugify(text: string, idx: number): string {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return base ? `bagian-${base}` : `bagian-${idx + 1}`
}

function buildToc() {
  const container = contentRef.value
  if (!container) return
  const nodes = Array.from(container.querySelectorAll<HTMLHeadingElement>('h2'))
  const items: Array<{ id: string; text: string }> = []
  nodes.forEach((h2, idx) => {
    const text = (h2.textContent || '').trim()
    if (!text) return
    const id = h2.id || slugify(text, idx)
    h2.id = id
    items.push({ id, text })
  })
  headings.value = items
  activeHeadingId.value = items[0]?.id ?? ''

  if (typeof IntersectionObserver !== 'undefined' && nodes.length > 0) {
    observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((e) => e.isIntersecting)
        if (visible?.target.id) {
          activeHeadingId.value = visible.target.id
        }
      },
      { rootMargin: '-96px 0px -70% 0px', threshold: 0 },
    )
    nodes.forEach((h2) => observer?.observe(h2))
  }
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && mobileMenuOpen.value) {
    mobileMenuOpen.value = false
  }
}

onMounted(async () => {
  emit('landing-header-mode', 'section')
  window.addEventListener('keydown', onKeydown)
  await nextTick()
  buildToc()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  observer?.disconnect()
  observer = null
})
</script>

<template>
  <div class="lg-page">
    <a href="#dokumen-legal" class="lg-skip">Lewati ke isi dokumen</a>

    <header class="lg-nav-wrap">
      <nav class="lg-nav" aria-label="Navigasi utama">
        <RouterLink to="/" class="lg-brand">
          <img
            src="/branding/zyad-logo-light.svg"
            alt="Zyad Cloud"
            width="30"
            height="30"
            class="lg-brand__logo"
          />
          <span>Zyad Cloud</span>
        </RouterLink>

        <div class="lg-nav__links">
          <RouterLink to="/" class="lg-nav__link">Beranda</RouterLink>
          <RouterLink to="/#alur-kerja" class="lg-nav__link">Alur Kerja</RouterLink>
          <RouterLink to="/#harga" class="lg-nav__link">Harga</RouterLink>
          <RouterLink to="/#konsultasi" class="lg-nav__link">Konsultasi</RouterLink>
        </div>

        <div class="lg-nav__actions">
          <RouterLink :to="{ name: 'login' }" class="lg-nav__login">Masuk</RouterLink>
          <RouterLink :to="{ name: 'register' }" class="lg-nav__cta">Mulai Gratis</RouterLink>
        </div>

        <button
          type="button"
          class="lg-menu-btn"
          :aria-expanded="mobileMenuOpen"
          aria-controls="lg-mobile-drawer"
          @click="mobileMenuOpen = !mobileMenuOpen"
        >
          {{ mobileMenuOpen ? 'Tutup' : 'Menu' }}
        </button>
      </nav>

      <div v-if="mobileMenuOpen" id="lg-mobile-drawer" class="lg-mobile-drawer">
        <RouterLink to="/" class="lg-mobile-drawer__link" @click="mobileMenuOpen = false">
          Beranda
        </RouterLink>
        <RouterLink
          v-for="doc in LEGAL_DOCS"
          :key="doc.name"
          :to="doc.to"
          class="lg-mobile-drawer__link"
          @click="mobileMenuOpen = false"
        >
          {{ doc.label }}
        </RouterLink>
        <div class="lg-mobile-drawer__actions">
          <RouterLink
            :to="{ name: 'login' }"
            class="lg-btn lg-btn--outline"
            @click="mobileMenuOpen = false"
          >
            Masuk
          </RouterLink>
          <RouterLink
            :to="{ name: 'register' }"
            class="lg-btn lg-btn--primary"
            @click="mobileMenuOpen = false"
          >
            Mulai Gratis
          </RouterLink>
        </div>
      </div>
    </header>

    <section class="lg-hero">
      <div class="lg-hero__wash" aria-hidden="true"></div>
      <div class="lg-container lg-hero__inner">
        <div class="lg-eyebrow">
          <span class="lg-node" aria-hidden="true"></span>
          <span>Dokumen Legal PT Zyad Technovation Indonesia</span>
        </div>

        <h1 class="lg-title">{{ title }}</h1>

        <p v-if="summary" class="lg-summary">{{ summary }}</p>

        <div class="lg-meta">
          <span v-if="docVersion" class="lg-meta-pill">Versi {{ docVersion }}</span>
          <span class="lg-meta-pill">Terakhir diperbarui: {{ updatedAt }}</span>
        </div>

        <nav class="lg-doc-tabs" aria-label="Daftar dokumen legal Zyad Cloud">
          <RouterLink
            v-for="doc in LEGAL_DOCS"
            :key="doc.name"
            :to="doc.to"
            class="lg-doc-tab"
            :class="{ 'is-active': route.name === doc.name }"
            :aria-current="route.name === doc.name ? 'page' : undefined"
          >
            {{ doc.label }}
          </RouterLink>
        </nav>
      </div>
    </section>

    <main id="dokumen-legal" class="lg-main">
      <div class="lg-container lg-layout">
        <aside v-if="headings.length" class="lg-toc-col" aria-label="Daftar isi dokumen">
          <details class="lg-toc-mobile">
            <summary>Daftar Isi ({{ headings.length }} bagian)</summary>
            <ol class="lg-toc-list">
              <li v-for="item in headings" :key="item.id">
                <a :href="`#${item.id}`">{{ item.text }}</a>
              </li>
            </ol>
          </details>

          <div class="lg-toc-desktop">
            <p class="lg-toc-title">Daftar Isi</p>
            <ol class="lg-toc-list">
              <li v-for="item in headings" :key="item.id">
                <a
                  :href="`#${item.id}`"
                  :class="{ 'is-active': activeHeadingId === item.id }"
                  @click="activeHeadingId = item.id"
                >
                  {{ item.text }}
                </a>
              </li>
            </ol>
          </div>
        </aside>

        <article class="lg-article">
          <div ref="contentRef" class="lg-prose">
            <slot />
          </div>

          <section class="lg-contact-box" aria-label="Kontak resmi dokumen legal">
            <div>
              <p class="lg-contact-box__kicker">Butuh klarifikasi atau bantuan legal?</p>
              <h2 class="lg-contact-box__title">Hubungi Tim PT Zyad Technovation Indonesia</h2>
              <p class="lg-contact-box__addr">
                Desa Lumpang, Kec. Karanganyar, Kab. Purbalingga, Jawa Tengah
              </p>
            </div>
            <div class="lg-contact-box__actions">
              <a href="mailto:yulianto@zyad.cloud" class="lg-btn lg-btn--outline">
                yulianto@zyad.cloud
              </a>
              <a
                href="https://wa.me/6289656144397"
                target="_blank"
                rel="noopener noreferrer"
                class="lg-btn lg-btn--primary"
              >
                WhatsApp: +62 89656144397
              </a>
            </div>
          </section>
        </article>
      </div>
    </main>

    <footer class="lg-footer">
      <div class="lg-container lg-footer__grid">
        <div>
          <div class="lg-footer__brand">
            <img
              src="/branding/zyad-logo-dark.svg"
              alt="Zyad Cloud"
              width="28"
              height="28"
              class="lg-footer__logo"
            />
            <span>Zyad Cloud</span>
          </div>
          <p class="lg-footer__desc">
            Platform manajemen bisnis ISP, RT/RW Net, CRM, penagihan berulang, dan landing page
            multi-tenant oleh PT Zyad Technovation Indonesia.
          </p>
          <ul class="lg-footer__contacts">
            <li><a href="mailto:yulianto@zyad.cloud">yulianto@zyad.cloud</a></li>
            <li>
              <a href="https://wa.me/6289656144397" target="_blank" rel="noopener noreferrer">
                WhatsApp: +62 89656144397
              </a>
            </li>
          </ul>
          <p class="lg-footer__copy">© {{ YEAR }} PT Zyad Technovation Indonesia.</p>
        </div>

        <div class="lg-footer__col">
          <p class="lg-footer__col-title">Dokumen Legal</p>
          <ul>
            <li v-for="doc in LEGAL_DOCS" :key="doc.name">
              <RouterLink :to="doc.to">{{ doc.label }}</RouterLink>
            </li>
          </ul>
        </div>

        <div class="lg-footer__col">
          <p class="lg-footer__col-title">Navigasi</p>
          <ul>
            <li><RouterLink to="/">Kembali ke Beranda</RouterLink></li>
            <li><RouterLink :to="{ name: 'company-profile' }">Profil &amp; Jasa IT</RouterLink></li>
            <li><RouterLink :to="{ name: 'login' }">Masuk Workspace</RouterLink></li>
            <li><RouterLink :to="{ name: 'register' }">Daftar Akun Gratis</RouterLink></li>
          </ul>
        </div>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.lg-page {
  min-height: 100vh;
  background: #f7f9fb;
  color: #191c1e;
  font-family:
    'Inter',
    system-ui,
    -apple-system,
    sans-serif;
  overflow-x: clip;
}

.lg-skip {
  position: absolute;
  left: -9999px;
  top: 12px;
  z-index: 100;
  padding: 10px 16px;
  border-radius: 10px;
  background: #0b1f3a;
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
}

.lg-skip:focus {
  left: 16px;
}

.lg-container {
  max-width: 1180px;
  margin: 0 auto;
  padding: 0 24px;
}

/* Navbar */
.lg-nav-wrap {
  position: sticky;
  top: 0;
  z-index: 40;
  padding: 14px 20px 0;
}

.lg-nav {
  max-width: 1180px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 14px 10px 20px;
  border-radius: 999px;
  border: 1px solid rgba(203, 213, 225, 0.85);
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(12px);
  box-shadow: 0 10px 28px -16px rgba(11, 31, 58, 0.2);
}

.lg-brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  text-decoration: none;
  color: #0b1f3a;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.lg-brand__logo {
  display: block;
  width: 30px;
  height: 30px;
  object-fit: contain;
}

.lg-nav__links {
  display: flex;
  align-items: center;
  gap: 6px;
}

.lg-nav__link {
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 14px;
  font-weight: 500;
  color: #475569;
  text-decoration: none;
}

.lg-nav__link:hover {
  background: #f1f5f9;
  color: #0b1f3a;
}

.lg-nav__actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.lg-nav__login {
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  padding: 6px 14px;
  border-radius: 999px;
  font-size: 14px;
  font-weight: 600;
  color: #0b1f3a;
  text-decoration: none;
}

.lg-nav__login:hover {
  background: #f1f5f9;
}

.lg-nav__cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 40px;
  padding: 8px 18px;
  border-radius: 999px;
  background: #0058be;
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
}

.lg-nav__cta:hover {
  background: #004799;
}

.lg-menu-btn {
  display: none;
  align-items: center;
  justify-content: center;
  min-width: 72px;
  min-height: 44px;
  padding: 8px 14px;
  border-radius: 999px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0b1f3a;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

.lg-mobile-drawer {
  max-width: 1180px;
  margin: 10px auto 0;
  padding: 16px;
  border-radius: 16px;
  border: 1px solid #d5dde5;
  background: #ffffff;
  box-shadow: 0 20px 40px -20px rgba(11, 31, 58, 0.25);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.lg-mobile-drawer__link {
  display: flex;
  align-items: center;
  min-height: 44px;
  padding: 8px 12px;
  border-radius: 10px;
  font-size: 14.5px;
  font-weight: 600;
  color: #0b1f3a;
  text-decoration: none;
}

.lg-mobile-drawer__actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 10px;
  padding-top: 12px;
  border-top: 1px solid #e0e3e5;
}

/* Hero */
.lg-hero {
  position: relative;
  padding: 44px 0 36px;
  border-bottom: 1px solid #e2e8f0;
  background: #ffffff;
}

.lg-hero__wash {
  position: absolute;
  inset: -60px 0 0 0;
  background:
    radial-gradient(50% 80% at 12% 10%, rgba(14, 165, 233, 0.11) 0%, transparent 65%),
    radial-gradient(45% 80% at 88% 15%, rgba(45, 212, 191, 0.11) 0%, transparent 65%);
  pointer-events: none;
}

.lg-hero__inner {
  position: relative;
}

.lg-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
  font-size: 13px;
  font-weight: 700;
  color: #0058be;
}

.lg-node {
  width: 9px;
  height: 9px;
  border-radius: 999px;
  background: #22d3ee;
}

.lg-title {
  margin: 0 0 12px;
  font-size: clamp(28px, 3.6vw, 44px);
  line-height: 1.14;
  font-weight: 800;
  letter-spacing: -0.025em;
  color: #0b1f3a;
}

.lg-summary {
  margin: 0 0 16px;
  max-width: 64ch;
  font-size: 15.5px;
  line-height: 1.6;
  color: #475569;
}

.lg-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 22px;
}

.lg-meta-pill {
  display: inline-flex;
  align-items: center;
  padding: 5px 12px;
  border-radius: 999px;
  border: 1px solid #d5dde5;
  background: #f7f9fb;
  font-size: 12.5px;
  font-weight: 600;
  color: #475569;
}

.lg-doc-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.lg-doc-tab {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 8px 16px;
  border-radius: 10px;
  border: 1px solid #d5dde5;
  background: #ffffff;
  color: #475569;
  font-size: 13.5px;
  font-weight: 600;
  text-decoration: none;
  transition:
    border-color 150ms ease,
    background-color 150ms ease,
    color 150ms ease;
}

.lg-doc-tab:hover {
  border-color: #94a3b8;
  color: #0b1f3a;
}

.lg-doc-tab.is-active {
  border-color: #0b1f3a;
  background: #0b1f3a;
  color: #ffffff;
}

/* Main Reading Layout */
.lg-main {
  padding: 40px 0 72px;
}

.lg-layout {
  display: grid;
  grid-template-columns: minmax(220px, 270px) minmax(0, 1fr);
  gap: 32px;
  align-items: start;
}

.lg-toc-desktop {
  position: sticky;
  top: 96px;
  max-height: calc(100vh - 120px);
  overflow-y: auto;
  padding: 20px;
  border-radius: 16px;
  border: 1px solid #d5dde5;
  background: #ffffff;
}

.lg-toc-mobile {
  display: none;
  padding: 14px 16px;
  border-radius: 12px;
  border: 1px solid #d5dde5;
  background: #ffffff;
}

.lg-toc-mobile summary {
  font-size: 14px;
  font-weight: 700;
  color: #0b1f3a;
  cursor: pointer;
}

.lg-toc-title {
  margin: 0 0 12px;
  font-size: 13px;
  font-weight: 700;
  color: #0b1f3a;
}

.lg-toc-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.lg-toc-list a {
  display: block;
  padding: 6px 10px;
  border-radius: 8px;
  font-size: 13px;
  line-height: 1.4;
  color: #475569;
  text-decoration: none;
  transition:
    background-color 150ms ease,
    color 150ms ease;
}

.lg-toc-list a:hover {
  background: #f1f5f9;
  color: #0b1f3a;
}

.lg-toc-list a.is-active {
  background: #eff6ff;
  color: #0058be;
  font-weight: 600;
}

.lg-article {
  display: flex;
  flex-direction: column;
  gap: 24px;
  min-width: 0;
}

.lg-prose {
  padding: 36px 40px;
  border-radius: 16px;
  border: 1px solid #d5dde5;
  background: #ffffff;
  font-size: 15px;
  line-height: 1.75;
  color: #334155;
}

.lg-prose :deep(p) {
  margin: 0 0 16px;
  max-width: 68ch;
}

.lg-prose :deep(h2) {
  margin: 34px 0 12px;
  padding-top: 22px;
  border-top: 1px solid #edf2f7;
  font-size: 20px;
  line-height: 1.3;
  font-weight: 700;
  color: #0b1f3a;
  scroll-margin-top: 96px;
}

.lg-prose :deep(h2:first-of-type) {
  margin-top: 24px;
}

.lg-prose :deep(ul),
.lg-prose :deep(ol) {
  margin: 0 0 16px;
  padding-left: 22px;
  max-width: 68ch;
}

.lg-prose :deep(ul) {
  list-style: disc;
}

.lg-prose :deep(ol) {
  list-style: decimal;
}

.lg-prose :deep(li) {
  margin-bottom: 6px;
}

.lg-prose :deep(strong) {
  color: #0b1f3a;
  font-weight: 600;
}

.lg-prose :deep(a) {
  color: #0058be;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 3px;
}

/* Contact Box */
.lg-contact-box {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 28px 32px;
  border-radius: 16px;
  border: 1px solid #d5dde5;
  background: #ffffff;
}

.lg-contact-box__kicker {
  margin: 0 0 4px;
  font-size: 13px;
  font-weight: 700;
  color: #0058be;
}

.lg-contact-box__title {
  margin: 0 0 6px;
  font-size: 19px;
  font-weight: 700;
  color: #0b1f3a;
}

.lg-contact-box__addr {
  margin: 0;
  font-size: 14px;
  color: #475569;
}

.lg-contact-box__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.lg-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 10px 18px;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
}

.lg-btn--primary {
  border: 1px solid #0058be;
  background: #0058be;
  color: #ffffff;
}

.lg-btn--primary:hover {
  background: #004799;
}

.lg-btn--outline {
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0b1f3a;
}

.lg-btn--outline:hover {
  background: #f1f5f9;
}

/* Footer */
.lg-footer {
  background: #071529;
  color: #cbd5e1;
  padding: 48px 0;
}

.lg-footer__grid {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) repeat(2, minmax(0, 0.85fr));
  gap: 28px;
}

.lg-footer__brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-size: 16px;
  font-weight: 700;
  color: #ffffff;
  margin-bottom: 10px;
}

.lg-footer__logo {
  display: block;
  width: 28px;
  height: 28px;
  object-fit: contain;
}

.lg-footer__desc {
  margin: 0 0 12px;
  max-width: 44ch;
  font-size: 14px;
  line-height: 1.6;
  color: #cbd5e1;
}

.lg-footer__copy {
  margin: 0;
  font-size: 13px;
  color: #94a3b8;
}

.lg-footer__col-title {
  margin: 0 0 10px;
  font-size: 13.5px;
  font-weight: 700;
  color: #ffffff;
}

.lg-footer__contacts {
  margin: 0 0 14px;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.lg-footer__contacts a {
  display: inline-flex;
  align-items: center;
  min-height: 28px;
  font-size: 14px;
  font-weight: 500;
  color: #e2e8f0;
  text-decoration: none;
}

.lg-footer__contacts a:hover {
  color: #ffffff;
  text-decoration: underline;
}

.lg-footer__contacts a:focus-visible {
  outline: 2px solid #22d3ee;
  outline-offset: 2px;
}

.lg-footer__col ul {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.lg-footer__col a {
  display: inline-flex;
  align-items: center;
  min-height: 32px;
  font-size: 14px;
  color: #cbd5e1;
  text-decoration: none;
}

.lg-footer__col a:hover {
  color: #ffffff;
  text-decoration: underline;
}

.lg-brand:focus-visible,
.lg-nav__link:focus-visible,
.lg-nav__login:focus-visible,
.lg-nav__cta:focus-visible,
.lg-menu-btn:focus-visible,
.lg-doc-tab:focus-visible,
.lg-toc-list a:focus-visible,
.lg-btn:focus-visible,
.lg-footer__col a:focus-visible {
  outline: 2px solid #0058be;
  outline-offset: 2px;
}

@media (max-width: 960px) {
  .lg-layout {
    grid-template-columns: 1fr;
    gap: 20px;
  }

  .lg-toc-desktop {
    display: none;
  }

  .lg-toc-mobile {
    display: block;
  }

  .lg-toc-mobile .lg-toc-list {
    margin-top: 10px;
  }
}

@media (max-width: 820px) {
  .lg-nav__links,
  .lg-nav__actions {
    display: none;
  }

  .lg-menu-btn {
    display: inline-flex;
  }
}

@media (max-width: 640px) {
  .lg-container {
    padding: 0 16px;
  }

  .lg-prose {
    padding: 24px 20px;
  }

  .lg-contact-box {
    padding: 22px 20px;
  }

  .lg-footer__grid {
    grid-template-columns: 1fr;
  }
}
</style>
