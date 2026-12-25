import type { RouteRecordRaw } from 'vue-router'

// Fase 1-2: Companies, Contacts, Leads, Pipelines, Deals. Activity/Quotation/
// Invoice tenant-ke-customer pindah ke fitur receivable (features/receivable) — see backend/docs/reference-receivable.md
// "Fase Implementasi".
//
// namePrefix defaults to pathPrefix but can be set separately so the same
// pages can be mounted under a second path (e.g. platform admin's
// /platform/crm/*) without colliding with the tenant route names
// (crm-leads, crm-contacts, ...).
export function buildCrmRoutes(
  pathPrefix: string,
  namePrefix: string = pathPrefix,
): RouteRecordRaw[] {
  return [
    {
      path: `${pathPrefix}/companies`,
      name: `${namePrefix}-companies`,
      component: () => import('@/features/crm/companies/pages/CompaniesPage.vue'),
      meta: { title: 'Companies', permissions: ['company.read'] },
    },
    {
      path: `${pathPrefix}/contacts`,
      name: `${namePrefix}-contacts`,
      component: () => import('@/features/crm/contacts/pages/ContactsPage.vue'),
      meta: { title: 'Contacts', permissions: ['contact.read'] },
    },
    {
      path: `${pathPrefix}/contacts/:id`,
      name: `${namePrefix}-contact-detail`,
      component: () => import('@/features/crm/contacts/pages/ContactDetailPage.vue'),
      meta: { title: 'Detail Contact', permissions: ['contact.read'] },
    },
    {
      path: `${pathPrefix}/leads`,
      name: `${namePrefix}-leads`,
      component: () => import('@/features/crm/leads/pages/LeadsPage.vue'),
      meta: { title: 'Leads', permissions: ['lead.read'] },
    },
    {
      path: `${pathPrefix}/leads/:id`,
      name: `${namePrefix}-lead-detail`,
      component: () => import('@/features/crm/leads/pages/LeadDetailPage.vue'),
      meta: { title: 'Detail Lead', permissions: ['lead.read'] },
    },
    {
      path: `${pathPrefix}/pipelines`,
      name: `${namePrefix}-pipelines`,
      component: () => import('@/features/crm/pipelines/pages/PipelinesPage.vue'),
      meta: { title: 'Pipelines', permissions: ['pipeline.read'] },
    },
    {
      path: `${pathPrefix}/deals`,
      name: `${namePrefix}-deals`,
      component: () => import('@/features/crm/deals/pages/DealsPage.vue'),
      meta: { title: 'Deals', permissions: ['deal.read'] },
    },
    {
      path: `${pathPrefix}/deals/:id`,
      name: `${namePrefix}-deal-detail`,
      component: () => import('@/features/crm/deals/pages/DealDetailPage.vue'),
      meta: { title: 'Detail Deal', permissions: ['deal.read'] },
    },
    {
      path: `${pathPrefix}/activities`,
      name: `${namePrefix}-activities`,
      component: () => import('@/features/crm/activities/pages/ActivitiesPage.vue'),
      meta: { title: 'Activities', permissions: ['activity.read'] },
    },
    {
      path: `${pathPrefix}/quotations`,
      name: `${namePrefix}-quotations`,
      component: () => import('@/features/crm/quotations/pages/QuotationsPage.vue'),
      meta: { title: 'Quotations', permissions: ['quotation.read'] },
    },
    {
      path: `${pathPrefix}/quotations/:id`,
      name: `${namePrefix}-quotation-editor`,
      component: () => import('@/features/crm/quotations/pages/QuotationEditorPage.vue'),
      meta: { title: 'Quotation', permissions: ['quotation.read'] },
    },
    ...productRoutes(pathPrefix, namePrefix),
    {
      path: `${pathPrefix}/integrations`,
      name: `${namePrefix}-integrations`,
      component: () => import('@/features/crm/integrations/pages/IntegrationsPage.vue'),
      meta: { title: 'Integrations', permissions: ['integration.read'] },
    },
  ]
}

// Platform menjual paket: satu form untuk isi, harga, dan kartu harga. Produk lain (untuk penawaran) dan
// katalog tenant tetap memakai tabel produk.
function productRoutes(pathPrefix: string, namePrefix: string): RouteRecordRaw[] {
  const products = () => import('@/features/catalog/pages/ProductsPage.vue')
  if (!namePrefix.startsWith('platform')) {
    return [
      {
        path: `${pathPrefix}/products`,
        name: `${namePrefix}-products`,
        component: products,
        props: { mode: 'workspace' },
        meta: { title: 'Produk', permissions: ['catalog_product.read'] },
      },
    ]
  }
  const menu = `${namePrefix}-products`
  const editor = () => import('@/features/catalog/pages/PackageEditorPage.vue')
  return [
    {
      path: `${pathPrefix}/products`,
      name: `${namePrefix}-products`,
      component: () => import('@/features/catalog/pages/PackagesPage.vue'),
      meta: { title: 'Paket & Harga', permissions: ['catalog_product.read'] },
    },
    {
      path: `${pathPrefix}/products/new`,
      name: `${namePrefix}-package-new`,
      component: editor,
      meta: { title: 'Buat paket', permissions: ['catalog_product.create'], menu },
    },
    {
      path: `${pathPrefix}/products/:id/edit`,
      name: `${namePrefix}-package-edit`,
      component: editor,
      meta: { title: 'Ubah paket', permissions: ['catalog_product.update'], menu },
    },
    {
      path: `${pathPrefix}/products/lainnya`,
      name: `${namePrefix}-products-other`,
      component: products,
      props: { mode: 'platform' },
      meta: { title: 'Produk lain', permissions: ['catalog_product.read'], menu },
    },
  ]
}
