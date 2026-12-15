import type { Component } from 'vue'
import {
  Bell,
  Building2,
  Calculator,
  CreditCard,
  ClipboardList,
  FileClock,
  FileMinus,
  FileSignature,
  FileText,
  Flag,
  Globe,
  HardDrive,
  Landmark,
  LayoutDashboard,
  Magnet,
  Network,
  Package,
  Plug,
  Receipt,
  RefreshCw,
  RotateCcw,
  Router as RouterIcon,
  Settings,
  ShieldCheck,
  ShieldOff,
  Users,
  UsersRound,
  Wallet,
  Waypoints,
  Mail,
  MessageCircle,
  Settings2,
  MapPin,
} from 'lucide-vue-next'

import { buildFinanceMenuItems } from '@/features/finance/config/finance-menu'
import { buildLandingManagementMenuItems } from '@/features/landing/builder/config/landing-menu'
import type { Permission } from '@/types/auth'

export interface MenuItem {
  label: string
  route?: string
  icon: Component
  tone?: string
  description?: string
  children?: MenuChildItem[]
  permission?: Permission | Permission[]
  // Entitlement feature key (or keys, any one is enough); the item is hidden when the feature
  // is hidden for the tenant.
  feature?: string | string[]
  // Which live counter the sidebar shows as a badge next to the label.
  badge?: 'social-open-reports'
}

export interface MenuChildItem {
  label: string
  route?: string
  icon?: Component
  tone?: string
  description?: string
  children?: MenuChildItem[]
  permission?: Permission | Permission[]
  feature?: string | string[]
}

export interface MenuGroup {
  label: string
  items: MenuItem[]
}

export const platformMenuGroups: MenuGroup[] = [
  {
    label: 'Platform Control',
    items: [
      { label: 'Overview', route: 'platform-dashboard', icon: LayoutDashboard },
      {
        label: 'Landing Page',
        route: 'platform-landing-pages',
        icon: Globe,
        children: buildLandingManagementMenuItems('platform-landing-pages'),
      },
      { label: 'Members', route: 'platform-users', icon: ShieldCheck },
      {
        label: 'Fitur Platform',
        route: 'platform-features',
        icon: Package,
        description: 'Daftar fitur & kuota yang bisa diberikan produk.',
      },
      {
        label: 'Storage Quota',
        route: 'platform-storage',
        icon: HardDrive,
        description: 'Atur batas kapasitas storage per tenant.',
        permission: 'platform.organization.manage',
      },
      {
        label: 'Moderasi Sosial',
        route: 'platform-social-moderation',
        icon: Flag,
        description: 'Tinjau laporan konten sosial dan kelola karantina foto.',
        permission: 'platform.social.moderate',
        badge: 'social-open-reports',
      },
      {
        label: 'Saldo & Setoran',
        route: 'platform-settlements',
        icon: Landmark,
        description: 'Saldo pembayaran online per organisasi dan pencatatan setoran manual.',
        permission: 'settlement.manage',
      },
      {
        label: 'Settings',
        icon: Settings,
        children: [
          {
            label: 'Notification Templates',
            route: 'platform-notifications',
            icon: Bell,
            description: 'Template & aturan pengiriman notifikasi sistem ke tenant.',
            permission: 'notification_template.read',
          },
          {
            label: 'Audit Logs',
            route: 'platform-audit-logs',
            icon: FileClock,
            description: 'Riwayat aktivitas admin & perubahan data di seluruh platform.',
            permission: 'audit.read',
          },
        ],
      },
    ],
  },
  {
    label: 'CRM',
    items: [
      { label: 'Leads', route: 'platform-crm-leads', icon: Magnet, permission: 'lead.read' },
      {
        label: 'Contacts',
        route: 'platform-crm-contacts',
        icon: Users,
        permission: 'contact.read',
      },
      {
        label: 'Companies',
        route: 'platform-crm-companies',
        icon: Building2,
        permission: 'company.read',
      },
      { label: 'Deals', route: 'platform-crm-deals', icon: Waypoints, permission: 'deal.read' },
      {
        label: 'Pipelines',
        route: 'platform-crm-pipelines',
        icon: Waypoints,
        permission: 'pipeline.read',
      },
      {
        label: 'Activities',
        route: 'platform-crm-activities',
        icon: FileClock,
        permission: 'activity.read',
      },
    ],
  },
  {
    label: 'Sales',
    items: [
      {
        label: 'Produk',
        route: 'platform-crm-products',
        icon: Package,
        permission: 'catalog_product.read',
      },
      {
        label: 'Quotations',
        route: 'platform-crm-quotations',
        icon: FileText,
        permission: 'quotation.read',
      },
      {
        label: 'Sales Orders',
        route: 'platform-sales-orders',
        icon: ClipboardList,
        permission: 'sales_order.read',
      },
      {
        label: 'Contracts',
        route: 'platform-contracts',
        icon: FileSignature,
        permission: 'contract.read',
      },
    ],
  },
  {
    label: 'Billing',
    items: [
      {
        label: 'Invoices',
        route: 'platform-billing-invoices',
        icon: Receipt,
        permission: 'invoice.read',
      },
      {
        label: 'Payments',
        route: 'platform-billing-payments',
        icon: Wallet,
        permission: 'invoice.read',
      },
      {
        label: 'Pengaturan Penagihan',
        route: 'platform-billing-receivable-settings',
        icon: Settings2,
        permission: 'invoice.read',
      },
      {
        label: 'Recurring Billing',
        route: 'platform-billing-recurring',
        icon: RefreshCw,
        permission: 'contract.read',
      },
      {
        label: 'Credit Notes',
        route: 'platform-billing-credit-notes',
        icon: FileMinus,
        description: 'Belum tersedia — placeholder sampai modul backend Credit Notes dibangun.',
      },
      {
        label: 'Refunds',
        route: 'platform-billing-refunds',
        icon: RotateCcw,
        description: 'Belum tersedia — placeholder sampai modul backend Refunds dibangun.',
      },
    ],
  },
  {
    label: 'Finance',
    items: [
      {
        label: 'Finance',
        route: 'platform-finance-dashboard',
        icon: Calculator,
        description: 'Pembukuan double-entry PT Zyad Technovation.',
        children: buildFinanceMenuItems(),
      },
    ],
  },
  {
    label: 'Integrations',
    items: [
      {
        label: 'Integrations',
        route: 'platform-crm-integrations',
        icon: Plug,
        permission: 'integration.read',
      },
      {
        label: 'WhatsApp',
        route: 'platform-whatsapp',
        icon: MessageCircle,
        permission: 'whatsapp.session.read',
      },
      {
        label: 'Pengaturan CRM',
        route: 'platform-crm-settings',
        icon: Settings2,
        permission: 'crm_settings.update',
      },
      { label: 'Area Layanan', route: 'platform-service-areas', icon: MapPin },
      {
        label: 'Akun Email',
        route: 'platform-email-accounts',
        icon: Mail,
        permission: 'email.read',
      },
    ],
  },
]

// Landing sub-pages follow landing.enabled, except Domains which is gated by domain.enabled
// on the backend (organization domain service) and must stay reachable on its own, and
// Invoice Halaman which only workspaces allowed to sell pages (landing.page_activation) get.
const LANDING_CHILD_FEATURE: Record<string, string> = {
  'landing-pages-domains': 'domain.enabled',
  'landing-pages-invoices': 'landing.page_activation',
}

function tagCustomerLandingChildren(children: MenuChildItem[]): MenuChildItem[] {
  return children.map((child) => ({
    ...child,
    feature: LANDING_CHILD_FEATURE[child.route ?? ''] ?? 'landing.enabled',
  }))
}

// Menu kartu organisasi (kiri-bawah sidebar workspace): langganan, tagihan platform ke tenant, dan
// saldo/rekening. Dipisah dari group Billing yang khusus piutang tenant ke pelanggannya.
export const customerOrganizationMenuItems: MenuChildItem[] = [
  { label: 'Langganan & pemakaian', route: 'billing', icon: CreditCard },
  {
    label: 'Tagihan',
    route: 'billing-bills',
    icon: FileText,
    permission: 'organization.billing.read',
  },
  {
    label: 'Saldo & rekening',
    route: 'org-balance',
    icon: Landmark,
    permission: 'settlement.read',
  },
]

export const customerMenuGroups: MenuGroup[] = [
  {
    label: 'Workspace',
    items: [
      {
        label: 'Landing Page',
        route: 'landing-pages',
        icon: Globe,
        children: tagCustomerLandingChildren(buildLandingManagementMenuItems('landing-pages')),
      },
      { label: 'Team & Roles', route: 'users', icon: ShieldCheck, permission: 'user.read' },
      { label: 'Area Layanan', route: 'service-areas', icon: MapPin },
    ],
  },
  {
    label: 'Storage',
    items: [
      {
        label: 'Files',
        route: 'storage',
        icon: HardDrive,
        permission: 'storage.object.read',
      },
    ],
  },
  {
    label: 'CRM',
    items: [
      {
        label: 'Leads',
        route: 'crm-leads',
        feature: 'crm.enabled',
        icon: Magnet,
        permission: 'lead.read',
      },
      {
        label: 'Contacts',
        route: 'crm-contacts',
        feature: 'crm.enabled',
        icon: Users,
        permission: 'contact.read',
      },
      {
        label: 'Companies',
        route: 'crm-companies',
        feature: 'crm.enabled',
        icon: Building2,
        permission: 'company.read',
      },
      {
        label: 'Deals',
        route: 'crm-deals',
        feature: 'crm.enabled',
        icon: Waypoints,
        permission: 'deal.read',
      },
      {
        label: 'Pipelines',
        route: 'crm-pipelines',
        feature: 'crm.enabled',
        icon: Waypoints,
        permission: 'pipeline.read',
      },
      {
        label: 'Activities',
        route: 'crm-activities',
        feature: 'crm.enabled',
        icon: FileClock,
        permission: 'activity.read',
      },
    ],
  },
  {
    label: 'Sales',
    items: [
      {
        label: 'Produk',
        route: 'crm-products',
        // Backend: /app/catalog mewajibkan salah satu dari kedua fitur ini.
        feature: ['crm.enabled', 'receivable.enabled'],
        icon: Package,
        permission: 'catalog_product.read',
      },
      {
        label: 'Quotations',
        route: 'crm-quotations',
        feature: 'crm.enabled',
        icon: FileText,
        permission: 'quotation.read',
      },
      {
        label: 'Sales Orders',
        route: 'sales-orders',
        feature: 'crm.enabled',
        icon: ClipboardList,
        permission: 'sales_order.read',
      },
      {
        label: 'Contracts',
        route: 'contracts',
        feature: 'receivable.enabled',
        icon: FileSignature,
        permission: 'contract.read',
      },
    ],
  },
  {
    label: 'Billing',
    items: [
      {
        label: 'Invoices',
        route: 'billing-invoices',
        feature: 'receivable.enabled',
        icon: Receipt,
        permission: 'invoice.read',
      },
      {
        label: 'Payments',
        route: 'billing-payments',
        feature: 'receivable.enabled',
        icon: Wallet,
        permission: 'invoice.read',
      },
      {
        label: 'Recurring Billing',
        route: 'billing-recurring',
        feature: 'receivable.enabled',
        icon: RefreshCw,
        permission: 'contract.read',
      },
      {
        label: 'Credit Notes',
        route: 'billing-credit-notes',
        feature: 'receivable.enabled',
        icon: FileMinus,
        description: 'Belum tersedia — placeholder sampai modul backend Credit Notes dibangun.',
      },
      {
        label: 'Refunds',
        route: 'billing-refunds',
        feature: 'receivable.enabled',
        icon: RotateCcw,
        description: 'Belum tersedia — placeholder sampai modul backend Refunds dibangun.',
      },
      {
        label: 'Pengaturan',
        route: 'billing-receivable-settings',
        feature: 'receivable.enabled',
        icon: Settings2,
        permission: 'invoice.read',
      },
    ],
  },
  {
    label: 'Jaringan',
    items: [
      {
        label: 'Ringkasan',
        route: 'mikrotik',
        icon: Network,
        permission: 'mikrotik_router.read',
        feature: 'mikrotik.enabled',
      },
      {
        label: 'Router',
        route: 'mikrotik-routers',
        icon: RouterIcon,
        permission: 'mikrotik_router.read',
        feature: 'mikrotik.enabled',
      },
      {
        label: 'Akun PPPoE',
        route: 'mikrotik-accounts',
        icon: UsersRound,
        permission: 'mikrotik_secret.read',
        feature: 'mikrotik.enabled',
      },
      {
        label: 'Isolir',
        route: 'mikrotik-isolation',
        icon: ShieldOff,
        permission: 'mikrotik_task.read',
        feature: 'mikrotik.enabled',
      },
    ],
  },
  {
    label: 'Integrations',
    items: [
      {
        label: 'Integrations',
        route: 'crm-integrations',
        feature: 'crm.enabled',
        icon: Plug,
        permission: 'integration.read',
      },
      {
        label: 'WhatsApp',
        route: 'whatsapp',
        feature: 'whatsapp.enabled',
        icon: MessageCircle,
        permission: 'whatsapp.session.read',
      },
      {
        label: 'Pengaturan CRM',
        route: 'crm-settings',
        feature: 'crm.enabled',
        icon: Settings2,
        permission: 'crm_settings.update',
      },
      {
        label: 'Akun Email',
        route: 'email-accounts',
        // Backend: /app/mailboxes mewajibkan salah satu dari kedua fitur ini.
        feature: ['crm.enabled', 'receivable.enabled'],
        icon: Mail,
        permission: 'email.read',
      },
    ],
  },
]
