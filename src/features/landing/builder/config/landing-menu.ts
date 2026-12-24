import type { Component } from 'vue'
import {
  BadgeInfo,
  CheckSquare2,
  FileText,
  Inbox,
  ReceiptText,
  Folders,
  LayoutTemplate,
  Globe2,
  Layers3,
  Sparkles,
  SquareMenu,
  Waypoints,
} from 'lucide-vue-next'
import type { RouteRecordRaw } from 'vue-router'

import type { Permission } from '@/types/auth'

export type LandingMenuTone = 'sky' | 'violet' | 'emerald' | 'amber' | 'rose' | 'cyan' | 'slate'

export interface LandingMenuStat {
  label: string
  value: string
}

export interface LandingMenuSection {
  title: string
  items: string[]
}

export interface LandingMenuPageDefinition {
  key: string
  routeNameSuffix: string
  label: string
  description: string
  icon: Component
  tone: LandingMenuTone
  stats: LandingMenuStat[]
  sections: LandingMenuSection[]
  hiddenFromMenu?: boolean
  /** Hanya untuk menu/route prefix `platform-` (mis. kelola Galeri Template). */
  platformOnly?: boolean
  /** Hanya untuk workspace (bukan prefix `platform-`): mis. invoice halaman yang dijual reseller. */
  workspaceOnly?: boolean
  permission?: Permission
}

export const landingMenuPages: LandingMenuPageDefinition[] = [
  {
    key: 'pages',
    routeNameSuffix: 'pages',
    label: 'Pages',
    description: 'Atur jenis page, metadata, slug, status publikasi, SEO, dan Open Graph image.',
    icon: FileText,
    tone: 'sky',
    stats: [
      { label: 'Page types', value: '6' },
      { label: 'Core fields', value: '8' },
      { label: 'Publish states', value: '2' },
    ],
    sections: [
      {
        title: 'Page variants',
        items: [
          'Company Profile',
          'Product Page',
          'SaaS Landing Page',
          'Pricing Page',
          'Contact Page',
          'Custom Page',
        ],
      },
      {
        title: 'Editable data',
        items: ['Page title', 'Slug', 'Meta title', 'Meta description'],
      },
      {
        title: 'Publishing and SEO',
        items: ['Status: draft / published', 'Layout template', 'SEO', 'Open Graph image'],
      },
    ],
  },
  {
    key: 'content',
    routeNameSuffix: 'content',
    label: 'Content',
    description:
      'Susun section (hero, pricing, FAQ, CTA, dll) di visual builder GrapesJS — termasuk header & footer situs, drag block "Header tenant" / "Footer tenant" dari palette Navigation/Footer.',
    icon: Layers3,
    tone: 'cyan',
    stats: [
      { label: 'Editor', value: 'Visual canvas' },
      { label: 'Kategori blok', value: '8' },
      { label: 'Simpan', value: 'Autosave' },
    ],
    sections: [
      {
        title: 'Palette blok',
        items: [
          'Navigation (Header tenant)',
          'Introduction',
          'Product & Service',
          'Trust & Social Proof',
          'Conversion (Pricing tenant)',
          'Information & Content',
          'Ecosystem',
          'Footer (Footer tenant)',
        ],
      },
      {
        title: 'Canvas',
        items: ['Drag & drop', 'Live preview', 'Undo / redo', 'Autosave + publish'],
      },
    ],
  },
  {
    key: 'templates',
    routeNameSuffix: 'templates',
    label: 'Templates',
    description:
      'Kelola katalog page template dan master section template yang menjadi dasar create page tenant.',
    icon: Sparkles,
    tone: 'violet',
    stats: [
      { label: 'Page templates', value: '32' },
      { label: 'Section masters', value: '256' },
      { label: 'Source tables', value: '2' },
    ],
    hiddenFromMenu: true,
    sections: [
      {
        title: 'Page template source',
        items: ['landing_pages', 'is_template=true', 'Preview', 'Use as draft'],
      },
      {
        title: 'Section template source',
        items: ['landing_section_templates', 'templateSlug', 'sectionKey', 'variant'],
      },
      {
        title: 'Draft flow',
        items: ['Select page template', 'Instantiate section masters', 'Customize content'],
      },
    ],
  },
  {
    key: 'page-templates',
    routeNameSuffix: 'page-templates',
    label: 'Galeri Template',
    description: 'Kelola template halaman yang tampil di galeri editor semua organisasi.',
    icon: LayoutTemplate,
    tone: 'violet',
    stats: [
      { label: 'Sumber', value: 'Bawaan + Admin' },
      { label: 'Status', value: 'Draft / Terbit / Arsip' },
      { label: 'Cakupan', value: 'Semua organisasi' },
    ],
    sections: [
      {
        title: 'Kelola',
        items: ['Preview', 'Terbitkan / Draft', 'Arsipkan / Pulihkan', 'Edit metadata'],
      },
    ],
    permission: 'landing.page_template.manage',
    platformOnly: true,
  },
  {
    key: 'domains',
    routeNameSuffix: 'domains',
    label: 'Domains',
    description: 'Kelola domain, verifikasi DNS, SSL, dan primary domain untuk landing page.',
    icon: Globe2,
    tone: 'emerald',
    stats: [
      { label: 'Domain types', value: '2' },
      { label: 'DNS checks', value: 'TXT' },
      { label: 'SSL states', value: '4' },
    ],
    sections: [
      {
        title: 'Domain setup',
        items: ['Custom domain', 'Workspace subdomain', 'DNS ownership TXT'],
      },
      {
        title: 'Publication routing',
        items: ['Primary domain', 'Landing page binding', 'CNAME and root records'],
      },
      {
        title: 'Operations',
        items: ['Verification status', 'SSL status', 'Disable domain'],
      },
    ],
  },
  {
    key: 'submissions',
    routeNameSuffix: 'submissions',
    label: 'Kiriman Formulir',
    description:
      'Kotak masuk formulir dari halaman situs Anda, tindak lanjut status, dan sinkron ke CRM.',
    icon: Inbox,
    tone: 'amber',
    permission: 'landing.submission.read',
    stats: [
      { label: 'Status CRM', value: '4' },
      { label: 'Per halaman', value: '20' },
    ],
    sections: [
      {
        title: 'Kiriman form',
        items: ['Tanggal', 'Halaman', 'Nama, email, WhatsApp'],
      },
      {
        title: 'Sinkron CRM',
        items: ['Lead dibuat', 'Digabung ke lead', 'Tidak dikirim', 'Gagal + kirim ulang'],
      },
    ],
  },
  {
    key: 'invoices',
    routeNameSuffix: 'invoices',
    label: 'Invoice Halaman',
    description:
      'Invoice halaman yang Anda jual ke pelanggan: salin dan kirim ulang link, perbarui link preview.',
    icon: ReceiptText,
    tone: 'emerald',
    permission: 'landing.page.update',
    workspaceOnly: true,
    stats: [
      { label: 'Status', value: '4' },
      { label: 'Per halaman', value: '20' },
    ],
    sections: [
      {
        title: 'Invoice',
        items: ['Pelanggan', 'Halaman', 'Harga', 'Status pembayaran'],
      },
      {
        title: 'Aksi',
        items: ['Salin link bayar', 'Kirim tagihan via WhatsApp', 'Perbarui link preview'],
      },
    ],
  },
]

const toneRoute = {
  sky: 'bg-gradient-to-br from-sky-500 to-cyan-500',
  violet: 'bg-gradient-to-br from-violet-500 to-fuchsia-500',
  emerald: 'bg-gradient-to-br from-emerald-500 to-teal-500',
  amber: 'bg-gradient-to-br from-amber-500 to-orange-500',
  rose: 'bg-gradient-to-br from-rose-500 to-pink-500',
  cyan: 'bg-gradient-to-br from-cyan-500 to-sky-500',
  slate: 'bg-gradient-to-br from-slate-600 to-gray-700',
} as const

export function getLandingMenuToneClasses(tone: LandingMenuTone) {
  return toneRoute[tone]
}

function pagesForPrefix(routePrefix: string) {
  const isPlatformRoute = routePrefix.startsWith('platform-')
  return landingMenuPages.filter((page) =>
    isPlatformRoute ? !page.workspaceOnly : !page.platformOnly,
  )
}

export function buildLandingManagementMenuItems(routePrefix: string) {
  return pagesForPrefix(routePrefix)
    .filter((page) => !page.hiddenFromMenu)
    .map((page) => ({
      label: page.label,
      route: `${routePrefix}-${page.routeNameSuffix}`,
      icon: page.icon,
      tone: page.tone,
      description: page.description,
      permission: page.permission,
    }))
}

export function buildLandingManagementRoutes(routePrefix: string): RouteRecordRaw[] {
  const isPlatformRoute = routePrefix.startsWith('platform-')

  return pagesForPrefix(routePrefix).map((page) => ({
    path: `${routePrefix}/${page.routeNameSuffix}`,
    name: `${routePrefix}-${page.routeNameSuffix}`,
    component:
      page.key === 'pages'
        ? () => import('../pages/LandingPagesManagementPage.vue')
        : page.key === 'content'
          ? () => import('../pages/LandingContentPage.vue')
          : page.key === 'templates'
            ? () => import('../pages/LandingTemplatesManagementPage.vue')
            : page.key === 'domains'
              ? () => import('@/features/domains/pages/DomainManagementPage.vue')
              : page.key === 'submissions'
                ? () => import('../pages/LandingSubmissionsPage.vue')
                : page.key === 'page-templates'
                  ? () => import('../pages/LandingPageTemplatesPage.vue')
                  : page.key === 'invoices'
                    ? () => import('@/features/landing/activation/pages/ActivationInvoicesPage.vue')
                    : () => import('../pages/LandingMenuDetailPage.vue'),
    props:
      page.key === 'pages'
        ? {
            title: isPlatformRoute ? 'Platform Landing Pages' : 'Landing Pages',
            description: isPlatformRoute
              ? 'Kelola page, create slug, status publish, dan unpublish untuk landing page platform.'
              : 'Kelola page, create slug, status publish, dan unpublish untuk landing page workspace.',
            mode: isPlatformRoute ? 'platform' : 'workspace',
            parentRouteName: routePrefix,
          }
        : page.key === 'content'
          ? {
              title: isPlatformRoute ? 'Platform Landing Content' : 'Content',
              description:
                'Susun section (hero, pricing, FAQ, CTA, dll), urutan, dan isi konten tiap page.',
              mode: isPlatformRoute ? 'platform' : 'workspace',
              parentRouteName: routePrefix,
            }
          : page.key === 'templates'
            ? {
                title: isPlatformRoute ? 'Platform Landing Templates' : 'Landing Templates',
                description:
                  'Lihat page template dan master section template yang dipakai flow create landing page.',
                mode: isPlatformRoute ? 'platform' : 'workspace',
                parentRouteName: routePrefix,
              }
            : page.key === 'domains'
              ? {
                  title: isPlatformRoute ? 'Landing Domain Bindings' : 'Domains',
                  description: isPlatformRoute
                    ? 'Kelola domain yang tersedia dan binding domain ke landing page pada platform landing page management.'
                    : 'Kelola domain, subdomain, verifikasi DNS, SSL, dan primary domain untuk landing page workspace.',
                  mode: isPlatformRoute ? 'platform' : 'workspace',
                  parentRouteName: routePrefix,
                }
              : page.key === 'submissions' ||
                  page.key === 'page-templates' ||
                  page.key === 'invoices'
                ? {}
                : {
                    definition: page,
                    parentRouteName: routePrefix,
                    parentLabel: 'Landing Page',
                  },
    meta: {
      title: page.label,
      ...(page.permission ? { permissions: [page.permission] } : {}),
    },
  }))
}

export const landingManagementTopIcon = Sparkles
export const landingManagementMenuIcon = SquareMenu
export const landingManagementNavIcon = Waypoints
export const landingManagementInfoIcon = BadgeInfo
export const landingManagementFolderIcon = Folders
export const landingManagementCheckIcon = CheckSquare2
