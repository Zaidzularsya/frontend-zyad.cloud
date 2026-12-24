import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

import { landingApi } from '@/features/landing/shared/api/landing.api'
import { hrefForItem } from '@/features/landing/shared/nav/destination'
import {
  resolveSiteTheme,
  type SiteThemeTokens,
} from '@/features/landing/shared/theme/branding-theme'
import type {
  LandingBranding,
  LandingMenu,
  LandingMenuItem,
} from '@/features/landing/shared/types/landing.types'

/**
 * Tenant-wide landing "chrome": the header + footer navigation menus
 * (`landing_menus` location=header/footer + items) and the default brand row
 * (`landing_brandings`). These are shared across every page of the tenant, so
 * they live outside the per-page section autosave buffer (`landingBuilder`).
 * Writes persist immediately to their own admin endpoints.
 */

export interface CanvasNavItem {
  id: string
  label: string
  href: string
  target: string
}

export interface MenuItemPayload {
  label: string
  link_type: string
  destination: string
  target: string
  is_enabled: boolean
  parent_id: string | null
  sort_order?: number
}

function apiMessage(error: unknown, fallback: string): string {
  const res = (error as { response?: { data?: { message?: string }; status?: number } })?.response
  if (res?.status === 403) return 'Anda tidak punya izin mengedit navigasi / brand tenant ini.'
  return res?.data?.message ?? fallback
}

function toCanvasNav(items: LandingMenuItem[]): CanvasNavItem[] {
  return items
    .filter((item) => item.is_enabled && !item.parent_id)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((item) => ({
      id: item.id,
      label: item.label,
      href: hrefForItem(item),
      target: item.target === 'new_tab' ? '_blank' : '_self',
    }))
}

export const useLandingChromeStore = defineStore('landingChrome', () => {
  const branding = ref<LandingBranding | null>(null)

  /**
   * Unsaved brand edits from the builder panel, overlaid on `branding` so the
   * canvas previews the brand name / logo live before "Simpan brand" persists
   * them. Cleared on a successful save (and on reset).
   */
  const brandDraft = ref<{
    company_name?: string
    tagline?: string
    logo_light_url?: string
    logo_dark_url?: string
  }>({})
  const themeDraft = ref<SiteThemeTokens | null>(null)
  const footerMenus = ref<LandingMenu[]>([])
  const footerItemsByMenu = ref<Record<string, LandingMenuItem[]>>({})

  const loading = ref(false)
  const loadError = ref('')
  const saving = ref(false)
  const saveError = ref('')
  const readOnly = ref(false)
  let loadedForOrg = false

  async function run(fn: () => Promise<void>, fallback: string) {
    saving.value = true
    saveError.value = ''
    try {
      await fn()
    } catch (error) {
      saveError.value = apiMessage(error, fallback)
      if (saveError.value.startsWith('Anda tidak punya izin')) readOnly.value = true
    } finally {
      saving.value = false
    }
  }

  /**
   * One `location` (header/footer) menu + its items, with the CRUD actions the
   * builder panels drive. Header and footer are otherwise-identical single
   * tenant-wide menus — this factory is instantiated once per location below
   * instead of duplicating the same create/reorder/add/update/remove logic
   * twice.
   */
  function useMenuGroup(location: 'header' | 'footer', defaultName: string) {
    const menu = ref<LandingMenu | null>(null)
    const items = ref<LandingMenuItem[]>([])

    async function ensureMenu(): Promise<string | null> {
      if (menu.value) return menu.value.id
      saving.value = true
      saveError.value = ''
      try {
        const res = await landingApi.createMenu({ name: defaultName, location, is_active: true })
        menu.value = res.data
        items.value = []
        return res.data.id
      } catch (error) {
        saveError.value = apiMessage(error, `Gagal membuat menu ${location}.`)
        if (apiMessage(error, '').startsWith('Anda tidak punya izin')) readOnly.value = true
        return null
      } finally {
        saving.value = false
      }
    }

    async function reloadItems() {
      if (!menu.value) return
      items.value = (await landingApi.getMenuItems(menu.value.id)).data
    }

    async function addItem(payload: MenuItemPayload) {
      const menuId = await ensureMenu()
      if (!menuId) return
      await run(async () => {
        await landingApi.createMenuItem(menuId, {
          ...payload,
          sort_order: items.value.length * 10 + 10,
        })
        await reloadItems()
      }, `Gagal menambah item menu ${location}.`)
    }

    async function updateItem(id: string, payload: MenuItemPayload) {
      if (!menu.value) return
      await run(async () => {
        await landingApi.updateMenuItem(menu.value!.id, id, payload)
        await reloadItems()
      }, `Gagal menyimpan item menu ${location}.`)
    }

    async function removeItem(id: string) {
      if (!menu.value) return
      await run(async () => {
        await landingApi.deleteMenuItem(menu.value!.id, id)
        await reloadItems()
      }, `Gagal menghapus item menu ${location}.`)
    }

    async function moveItem(id: string, direction: -1 | 1) {
      if (!menu.value) return
      const ordered = [...items.value].sort((a, b) => a.sort_order - b.sort_order)
      const index = ordered.findIndex((i) => i.id === id)
      const target = index + direction
      if (index < 0 || target < 0 || target >= ordered.length) return
      const [moved] = ordered.splice(index, 1)
      if (!moved) return
      ordered.splice(target, 0, moved)
      await run(async () => {
        await landingApi.reorderMenuItems(menu.value!.id, { item_ids: ordered.map((i) => i.id) })
        await reloadItems()
      }, `Gagal mengubah urutan menu ${location}.`)
    }

    return { menu, items, ensureMenu, reloadItems, addItem, updateItem, removeItem, moveItem }
  }

  const header = useMenuGroup('header', 'Header Menu')
  const footer = useMenuGroup('footer', 'Footer Menu')

  const canvasNav = computed<CanvasNavItem[]>(() => toCanvasNav(header.items.value))
  const canvasFooterNav = computed<CanvasNavItem[]>(() => toCanvasNav(footer.items.value))
  const canvasFooterColumns = computed<
    Array<{ id: string; title: string; links: CanvasNavItem[] }>
  >(() => {
    if (footerMenus.value.length > 0) {
      return footerMenus.value
        .filter((m) => m.is_active)
        .map((m) => ({
          id: m.id,
          title: m.name || 'Tautan',
          links: toCanvasNav(footerItemsByMenu.value[m.id] ?? []),
        }))
        .filter((col) => col.links.length > 0)
    }
    const flat = canvasFooterNav.value
    return flat.length
      ? [{ id: footer.menu.value?.id ?? 'default', title: 'Tautan', links: flat }]
      : []
  })

  const canvasBranding = computed(() => {
    const b = branding.value
    const d = brandDraft.value
    const colors = (b?.colors ?? {}) as Record<string, string>
    return {
      companyName: d.company_name ?? b?.company_name ?? '',
      tagline: d.tagline ?? b?.tagline ?? '',
      logoUrl: d.logo_light_url ?? b?.logo_light_url ?? '',
      logoDarkUrl: d.logo_dark_url ?? b?.logo_dark_url ?? '',
      primary: themeDraft.value?.primary || colors.primary || '#0058be',
    }
  })

  const canvasTheme = computed<SiteThemeTokens>(() =>
    themeDraft.value ? { ...themeDraft.value } : resolveSiteTheme(branding.value),
  )

  function setBrandDraft(patch: {
    company_name?: string
    tagline?: string
    logo_light_url?: string
    logo_dark_url?: string
  }) {
    brandDraft.value = { ...brandDraft.value, ...patch }
  }

  function clearBrandDraft() {
    brandDraft.value = {}
  }

  function setThemeDraft(tokens: SiteThemeTokens) {
    themeDraft.value = { ...tokens }
  }

  function clearThemeDraft() {
    themeDraft.value = null
  }

  async function reloadFooterColumn(menuId: string) {
    const res = await landingApi.getMenuItems(menuId)
    footerItemsByMenu.value = { ...footerItemsByMenu.value, [menuId]: res.data }
    if (footer.menu.value?.id === menuId) {
      footer.items.value = res.data
    }
  }

  async function addFooterColumn(name: string): Promise<LandingMenu | null> {
    const trimmed = name.trim()
    if (!trimmed) return null
    let created: LandingMenu | null = null
    await run(async () => {
      const res = await landingApi.createMenu({
        name: trimmed,
        location: 'footer',
        is_active: true,
      })
      created = res.data
      footerMenus.value = [...footerMenus.value, res.data]
      footerItemsByMenu.value = { ...footerItemsByMenu.value, [res.data.id]: [] }
      if (!footer.menu.value) {
        footer.menu.value = res.data
        footer.items.value = []
      }
    }, 'Gagal menambah kolom footer.')
    return created
  }

  async function renameFooterColumn(menuId: string, name: string) {
    const trimmed = name.trim()
    if (!trimmed) return
    await run(async () => {
      const res = await landingApi.updateMenu(menuId, { name: trimmed })
      footerMenus.value = footerMenus.value.map((m) => (m.id === menuId ? res.data : m))
      if (footer.menu.value?.id === menuId) footer.menu.value = res.data
    }, 'Gagal mengubah nama kolom footer.')
  }

  async function removeFooterColumn(menuId: string) {
    await run(async () => {
      await landingApi.deleteMenu(menuId)
      footerMenus.value = footerMenus.value.filter((m) => m.id !== menuId)
      const next = { ...footerItemsByMenu.value }
      delete next[menuId]
      footerItemsByMenu.value = next
      if (footer.menu.value?.id === menuId) {
        const fallback = footerMenus.value[0] ?? null
        footer.menu.value = fallback
        footer.items.value = fallback ? (footerItemsByMenu.value[fallback.id] ?? []) : []
      }
    }, 'Gagal menghapus kolom footer.')
  }

  async function addFooterColumnItem(menuId: string, payload: MenuItemPayload) {
    const existing = footerItemsByMenu.value[menuId] ?? []
    await run(async () => {
      await landingApi.createMenuItem(menuId, {
        ...payload,
        sort_order: existing.length * 10 + 10,
      })
      await reloadFooterColumn(menuId)
    }, 'Gagal menambah item kolom footer.')
  }

  async function updateFooterColumnItem(menuId: string, id: string, payload: MenuItemPayload) {
    await run(async () => {
      await landingApi.updateMenuItem(menuId, id, payload)
      await reloadFooterColumn(menuId)
    }, 'Gagal menyimpan item kolom footer.')
  }

  async function removeFooterColumnItem(menuId: string, id: string) {
    await run(async () => {
      await landingApi.deleteMenuItem(menuId, id)
      await reloadFooterColumn(menuId)
    }, 'Gagal menghapus item kolom footer.')
  }

  async function moveFooterColumnItem(menuId: string, id: string, direction: -1 | 1) {
    const ordered = [...(footerItemsByMenu.value[menuId] ?? [])].sort(
      (a, b) => a.sort_order - b.sort_order,
    )
    const index = ordered.findIndex((i) => i.id === id)
    const target = index + direction
    if (index < 0 || target < 0 || target >= ordered.length) return
    const [moved] = ordered.splice(index, 1)
    if (!moved) return
    ordered.splice(target, 0, moved)
    await run(async () => {
      await landingApi.reorderMenuItems(menuId, { item_ids: ordered.map((i) => i.id) })
      await reloadFooterColumn(menuId)
    }, 'Gagal mengubah urutan item kolom footer.')
  }

  async function load(force = false) {
    if (loadedForOrg && !force) return
    loading.value = true
    loadError.value = ''
    try {
      const [menusRes, brandingRes] = await Promise.all([
        landingApi.getMenus(),
        landingApi.getDefaultBranding(),
      ])
      const findMenu = (location: string) =>
        menusRes.data.find((m) => m.location === location && m.is_active) ??
        menusRes.data.find((m) => m.location === location) ??
        null
      header.menu.value = findMenu('header')
      const allFooterMenus = menusRes.data.filter((m) => m.location === 'footer')
      footerMenus.value = allFooterMenus
      footer.menu.value = findMenu('footer')
      branding.value = brandingRes.data
      const [headerItems, ...footerItemsList] = await Promise.all([
        header.menu.value ? landingApi.getMenuItems(header.menu.value.id) : null,
        ...allFooterMenus.map((m) => landingApi.getMenuItems(m.id)),
      ])
      header.items.value = headerItems?.data ?? []
      const map: Record<string, LandingMenuItem[]> = {}
      allFooterMenus.forEach((m, idx) => {
        map[m.id] = footerItemsList[idx]?.data ?? []
      })
      footerItemsByMenu.value = map
      footer.items.value = footer.menu.value ? (map[footer.menu.value.id] ?? []) : []
      loadedForOrg = true
    } catch (error) {
      loadError.value = apiMessage(error, 'Gagal memuat navigasi & brand.')
    } finally {
      loading.value = false
    }
  }

  async function saveBranding(patch: Partial<LandingBranding>) {
    await run(async () => {
      const current = branding.value
      // Endpoint PUT /admin/landing/branding mengganti seluruh record branding.
      // Selalu gabungkan field yang sudah ada supaya simpan Tema tidak menghapus
      // logo/nama brand, dan simpan Brand/Tagline tidak menghapus Tema.
      const merged: Partial<LandingBranding> = current
        ? {
            company_name: current.company_name,
            tagline: current.tagline,
            logo_light_url: current.logo_light_url,
            logo_dark_url: current.logo_dark_url,
            favicon_url: current.favicon_url,
            social_image_url: current.social_image_url,
            colors: current.colors,
            typography: current.typography,
            shape: current.shape,
            layout: current.layout,
            contact: current.contact,
            social_links: current.social_links,
            ...patch,
          }
        : patch
      const res = await landingApi.updateDefaultBranding(merged)
      branding.value = res.data
      clearBrandDraft()
      clearThemeDraft()
    }, 'Gagal menyimpan brand.')
  }

  async function addFooterNavItemCompat(payload: MenuItemPayload) {
    await footer.addItem(payload)
    if (footer.menu.value) {
      if (!footerMenus.value.some((m) => m.id === footer.menu.value!.id)) {
        footerMenus.value = [...footerMenus.value, footer.menu.value]
      }
      footerItemsByMenu.value = {
        ...footerItemsByMenu.value,
        [footer.menu.value.id]: footer.items.value,
      }
    }
  }

  function reset() {
    header.menu.value = null
    header.items.value = []
    footer.menu.value = null
    footer.items.value = []
    footerMenus.value = []
    footerItemsByMenu.value = {}
    branding.value = null
    brandDraft.value = {}
    themeDraft.value = null
    loadError.value = ''
    saveError.value = ''
    readOnly.value = false
    loadedForOrg = false
  }

  return {
    headerMenu: header.menu,
    navItems: header.items,
    footerMenu: footer.menu,
    footerItems: footer.items,
    footerMenus,
    footerItemsByMenu,
    branding,
    loading,
    loadError,
    saving,
    saveError,
    readOnly,
    canvasNav,
    canvasFooterNav,
    canvasFooterColumns,
    canvasBranding,
    canvasTheme,
    brandDraft,
    setBrandDraft,
    clearBrandDraft,
    setThemeDraft,
    clearThemeDraft,
    load,
    ensureHeaderMenu: header.ensureMenu,
    addNavItem: header.addItem,
    updateNavItem: header.updateItem,
    removeNavItem: header.removeItem,
    moveNavItem: header.moveItem,
    ensureFooterMenu: footer.ensureMenu,
    addFooterNavItem: addFooterNavItemCompat,
    updateFooterNavItem: footer.updateItem,
    removeFooterNavItem: footer.removeItem,
    moveFooterNavItem: footer.moveItem,
    addFooterColumn,
    renameFooterColumn,
    removeFooterColumn,
    addFooterColumnItem,
    updateFooterColumnItem,
    removeFooterColumnItem,
    moveFooterColumnItem,
    saveBranding,
    reset,
  }
})
