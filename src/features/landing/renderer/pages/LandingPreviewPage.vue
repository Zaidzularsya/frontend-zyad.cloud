<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, Loader2, Rocket, Sparkles } from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import { http } from '@/lib/http'
import { useTenantStore } from '@/stores/tenant.store'
import { landingApi } from '@/features/landing/shared/api/landing.api'
import { publicCatalogApi } from '@/features/public/api/public-catalog.api'
import { hrefForItem } from '@/features/landing/shared/nav/destination'
import { resolveSiteTheme } from '@/features/landing/shared/theme/branding-theme'
import LandingPageRenderer from '../components/LandingPageRenderer.vue'
import GrapesPageRenderer from '../components/GrapesPageRenderer.vue'
import ProThemeRenderer from '../../pro-themes/ProThemeRenderer.vue'
import { parseProThemeConfig, type ProThemeConfig } from '../../pro-themes/pro-theme-config'
import type {
  GrapesChrome,
  GrapesChromeForm,
  GrapesChromeLink,
  GrapesChromePricingPlan,
} from '../grapes/chrome'
import { chromeFormFromAdmin } from '../grapes/chrome'
import { buildGrapesChrome } from '../composables/useGrapesChrome'
import type { LandingPage, LandingSection } from '../../shared/types/landing.types'

type RawRecord = Record<string, unknown>

const route = useRoute()
const router = useRouter()
const tenantStore = useTenantStore()

const loading = ref(true)
const saving = ref(false)
const errorMessage = ref('')
const page = ref<LandingPage | null>(null)
const sections = ref<LandingSection[]>([])
const grapesHtml = ref('')
const grapesCss = ref('')
const grapesChrome = ref<GrapesChrome>({})
const proThemeConfig = ref<ProThemeConfig | null>(null)

const isGrapes = computed(() => page.value?.builder === 'grapesjs')
const isProTheme = computed(() => page.value?.builder === 'pro_theme')

const slug = computed(() => String(route.params.slug || ''))
const mode = computed(() => String(route.query.mode || 'template'))
const pageId = computed(() => String(route.query.pageId || ''))
const returnTo = computed(() => String(route.query.returnTo || '/app/landing-pages'))
const isAdminPreview = computed(() => Boolean(pageId.value))
const isDraftPreview = computed(() => mode.value === 'draft' && Boolean(pageId.value))
const isTemplatePreview = computed(() => mode.value === 'template')

onMounted(() => {
  void loadPreview()
})

async function loadPreview() {
  loading.value = true
  errorMessage.value = ''
  try {
    if (isAdminPreview.value) {
      await loadAdminPreview(pageId.value)
      return
    }

    if (isTemplatePreview.value) {
      const templateId = await resolveTemplateIdBySlug(slug.value)
      if (!templateId) {
        throw new Error('Template page id is required for template preview.')
      }
      await loadAdminPreview(templateId)
      return
    }

    const response = await http.get<{ data: RawRecord } | RawRecord>('/public/landing/resolve', {
      params: { slug: slug.value },
    })
    const result: RawRecord =
      (response.data as { data?: RawRecord }).data ?? (response.data as RawRecord)
    page.value = normalizePage(result, slug.value)
    if (isGrapes.value) {
      grapesHtml.value = pickString(result, 'HTML', 'html', 'Html')
      grapesCss.value = pickString(result, 'CSS', 'css', 'Css')
      grapesChrome.value = buildGrapesChrome(result, page.value.title ?? '')
    } else if (isProTheme.value) {
      const rawProject =
        (result.Project as Record<string, unknown> | undefined) ??
        (result.project as Record<string, unknown> | undefined) ??
        {}
      grapesChrome.value = buildGrapesChrome(result, page.value.title ?? '')
      proThemeConfig.value = parseProThemeConfig(
        rawProject,
        grapesChrome.value.brand?.name || page.value.title || '',
      )
    } else {
      sections.value = normalizeSections(resolveSectionsPayload(result))
    }
  } catch (error) {
    console.error('LandingPreviewPage: failed to load preview', error)
    errorMessage.value = 'Preview tidak dapat dimuat. Pastikan template/page masih tersedia.'
  } finally {
    loading.value = false
  }
}

async function loadAdminPreview(id: string) {
  const pageResponse = await landingApi.getPage(id)
  page.value = pageResponse.data

  if (pageResponse.data.builder === 'grapesjs' || pageResponse.data.builder === 'pro_theme') {
    const isPlatform = tenantStore.isPlatformOrganization
    const [doc, forms, branding, menus, plans, catalogCategories] = await Promise.all([
      landingApi.getDocument(id),
      loadPreviewForms(id),
      loadPreviewBranding(),
      loadPreviewMenus(),
      loadPreviewPricingPlans(),
      loadPreviewCatalog(isPlatform),
    ])
    grapesHtml.value = doc.data.html
    grapesCss.value = doc.data.css
    const brandName = branding?.company_name || pageResponse.data.title || 'Brand'
    const logoUrl = branding?.logo_light_url || branding?.logo_dark_url || ''
    grapesChrome.value = {
      orgType: isPlatform ? 'platform' : 'customer',
      theme: resolveSiteTheme(branding),
      brand: { name: brandName, logoUrl: logoUrl || undefined },
      nav: menus.headerNav,
      footer: {
        brandName,
        logoUrl: logoUrl || undefined,
        description: branding?.tagline || undefined,
        copyright: `© ${new Date().getFullYear()} ${brandName}`,
        columns: menus.footerColumns,
      },
      pricingPlans: plans,
      catalogCategories,
      forms,
    }
    if (pageResponse.data.builder === 'pro_theme') {
      proThemeConfig.value = parseProThemeConfig(doc.data.project, brandName)
    }
    return
  }

  const sectionResponse = await landingApi.getSections(id)
  sections.value = sectionResponse.data
}

async function loadPreviewBranding() {
  try {
    if (typeof landingApi.getDefaultBranding !== 'function') return null
    const res = await landingApi.getDefaultBranding()
    return res.data
  } catch {
    return null
  }
}

async function loadPreviewMenus(): Promise<{
  headerNav: GrapesChromeLink[]
  footerColumns: { title: string; links: GrapesChromeLink[] }[]
}> {
  try {
    if (
      typeof landingApi.getMenus !== 'function' ||
      typeof landingApi.getMenuItems !== 'function'
    ) {
      return { headerNav: [], footerColumns: [] }
    }
    const menusRes = await landingApi.getMenus({ per_page: 50 })
    const activeMenus = menusRes.data.filter((m) => m.is_active)
    const headerMenu = activeMenus.find((m) => m.location === 'header')
    const footerMenus = activeMenus.filter((m) => m.location === 'footer')

    const mapItems = (
      items: Awaited<ReturnType<typeof landingApi.getMenuItems>>['data'],
    ): GrapesChromeLink[] =>
      items
        .filter((i) => i.is_enabled)
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((i) => ({
          label: i.label,
          href: hrefForItem(i),
          target: i.target,
        }))

    const headerNav = headerMenu
      ? mapItems((await landingApi.getMenuItems(headerMenu.id)).data)
      : []
    const footerColumns = (
      await Promise.all(
        footerMenus.map(async (menu) => {
          const links = mapItems((await landingApi.getMenuItems(menu.id)).data)
          return { title: menu.name || 'Tautan', links }
        }),
      )
    ).filter((col) => col.links.length > 0)

    return { headerNav, footerColumns }
  } catch {
    return { headerNav: [], footerColumns: [] }
  }
}

async function loadPreviewPricingPlans(): Promise<GrapesChromePricingPlan[]> {
  try {
    if (typeof landingApi.getPricingPlans !== 'function') return []
    const res = await landingApi.getPricingPlans({ per_page: 50 })
    return res.data
      .filter((p) => p.is_enabled)
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((p) => ({
        id: p.id,
        name: p.name,
        priceLabel: p.price_label,
        intervalLabel: p.interval_label,
        description: p.description,
        features: p.features,
        ctaLabel: p.cta_label,
        ctaUrl: p.cta_url,
        isFeatured: p.is_featured,
      }))
  } catch {
    return []
  }
}

async function loadPreviewCatalog(isPlatform: boolean) {
  try {
    return isPlatform
      ? await publicCatalogApi.listListings()
      : await publicCatalogApi.listOwnListings()
  } catch {
    return undefined
  }
}

// GET /forms returns each form with its fields (normalised in landing.api.ts).
async function loadPreviewForms(id: string): Promise<GrapesChromeForm[]> {
  try {
    const response = await landingApi.getForms(id)
    return response.data
      .filter((form) => form.is_active)
      .map((form) => chromeFormFromAdmin({ ...form, fields: form.fields ?? [] }))
  } catch (error) {
    // Preview must still render when forms cannot be loaded.
    console.error('LandingPreviewPage: failed to load forms', error)
    return []
  }
}

async function resolveTemplateIdBySlug(templateSlug: string) {
  if (!templateSlug) return ''
  const response = await landingApi.getTemplatePages({ per_page: 100 })
  return response.data.find((template) => template.slug === templateSlug)?.id ?? ''
}

function useThisTemplate() {
  void router.push({
    path: returnTo.value,
    query: { template: slug.value },
  })
}

async function publishDraft() {
  if (!pageId.value) return
  saving.value = true
  errorMessage.value = ''
  try {
    await landingApi.publishPage(pageId.value)
    await loadPreview()
  } catch (error) {
    console.error('LandingPreviewPage: failed to publish', error)
    errorMessage.value = 'Gagal publish draft. Cek kembali section dan konfigurasi halaman.'
  } finally {
    saving.value = false
  }
}

function goBack() {
  void router.push(returnTo.value)
}

function resolveSectionsPayload(result: RawRecord): RawRecord[] {
  const directSections = pickArray(result, 'Sections', 'sections')
  if (directSections.length > 0) return directSections
  const snapshot = pickObject(result, 'Snapshot', 'snapshot')
  return pickArray(snapshot, 'sections', 'Sections')
}

function normalizePage(result: RawRecord, fallbackSlug: string): LandingPage {
  const rawPage = pickObject(result, 'Page', 'page')
  return {
    id: pickString(rawPage, 'id', 'ID'),
    name: pickString(rawPage, 'name', 'Name', 'title', 'Title'),
    title: pickString(rawPage, 'title', 'Title', 'name', 'Name'),
    slug: pickString(rawPage, 'slug', 'Slug') || fallbackSlug,
    page_type: 'campaign',
    builder: (pickString(rawPage, 'builder', 'Builder') as LandingPage['builder']) || 'sections',
    status: 'published',
    visibility: 'public',
    locale: 'id-ID',
    timezone: 'Asia/Jakarta',
    is_homepage: false,
    is_template: isTemplatePreview.value,
    published_version: 1,
    created_at: '',
    updated_at: '',
    seo: pickObject(rawPage, 'seo', 'SEO'),
  }
}

function normalizeSections(rawSections: RawRecord[]): LandingSection[] {
  return rawSections.map((section, index) => ({
    id: pickString(section, 'id', 'ID') || `${index}`,
    key: pickString(section, 'key', 'Key', 'section_key', 'SectionKey'),
    type: pickString(section, 'type', 'Type', 'section_type', 'SectionType'),
    name: pickString(section, 'name', 'Name'),
    sort_order: pickNumber(section, 'sort_order', 'SortOrder') || index + 1,
    is_enabled: pickBoolean(section, ['is_enabled', 'IsEnabled'], true),
    content: pickObject(section, 'content', 'Content'),
    style: pickObject(section, 'style', 'Style'),
    created_at: pickString(section, 'created_at', 'CreatedAt'),
    updated_at: pickString(section, 'updated_at', 'UpdatedAt'),
    variant: pickString(section, 'variant', 'Variant') || undefined,
  }))
}

function pickString(record: RawRecord, ...keys: string[]) {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'string' && value) return value
  }
  return ''
}

function pickNumber(record: RawRecord, ...keys: string[]) {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'number') return value
  }
  return 0
}

function pickBoolean(record: RawRecord, keys: string[], fallback: boolean) {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'boolean') return value
  }
  return fallback
}

function pickObject(record: RawRecord, ...keys: string[]): RawRecord {
  for (const key of keys) {
    const value = record[key]
    if (value && typeof value === 'object' && !Array.isArray(value)) return value as RawRecord
  }
  return {}
}

function pickArray(record: RawRecord, ...keys: string[]): RawRecord[] {
  for (const key of keys) {
    const value = record[key]
    if (Array.isArray(value)) return value as RawRecord[]
  }
  return []
}
</script>

<template>
  <div class="min-h-screen bg-white">
    <div
      class="fixed left-0 right-0 top-0 z-50 border-b border-gray-200/80 bg-white/90 px-4 py-3 shadow-sm backdrop-blur"
    >
      <div class="mx-auto flex max-w-7xl items-center justify-between gap-3">
        <button
          class="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100"
          @click="goBack"
        >
          <ArrowLeft class="size-4" />
          Back
        </button>
        <div class="min-w-0 text-center">
          <p class="truncate text-sm font-bold text-gray-900">
            {{ page?.title || 'Landing preview' }}
          </p>
          <p class="text-xs text-gray-500">
            {{ isDraftPreview ? 'Draft preview' : 'Template preview' }}
          </p>
        </div>
        <BaseButton v-if="isTemplatePreview" @click="useThisTemplate">
          <Sparkles class="size-4" />
          Use this template
        </BaseButton>
        <BaseButton v-else :disabled="saving" @click="publishDraft">
          <Loader2 v-if="saving" class="size-4 animate-spin" />
          <Rocket v-else class="size-4" />
          Publish
        </BaseButton>
      </div>
    </div>

    <div v-if="loading" class="flex min-h-screen items-center justify-center pt-20">
      <Loader2 class="size-8 animate-spin text-brand-500" />
    </div>
    <div v-else-if="errorMessage" class="flex min-h-screen items-center justify-center px-6 pt-20">
      <div class="max-w-md rounded-xl border bg-white p-6 text-center shadow-sm">
        <p class="font-semibold text-gray-900">Preview gagal dimuat</p>
        <p class="mt-2 text-sm text-gray-500">{{ errorMessage }}</p>
      </div>
    </div>
    <div v-else class="pt-16">
      <ProThemeRenderer
        v-if="page && isProTheme && proThemeConfig"
        :config="proThemeConfig"
        :chrome="grapesChrome"
        :org-type="grapesChrome.orgType || 'customer'"
      />
      <GrapesPageRenderer
        v-else-if="page && isGrapes"
        :html="grapesHtml"
        :css="grapesCss"
        :chrome="grapesChrome"
        :title="page.title"
      />
      <LandingPageRenderer v-else-if="page" :page="page" :sections="sections" />
    </div>
  </div>
</template>
