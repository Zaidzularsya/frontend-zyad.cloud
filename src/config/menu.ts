import type { Component } from 'vue'
import {
  Award,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  Calculator,
  CalendarClock,
  CalendarRange,
  CheckCircle2,
  CheckSquare,
  CreditCard,
  ClipboardList,
  FileClock,
  FileSignature,
  FileText,
  Flag,
  FolderKanban,
  Globe,
  GraduationCap,
  HardDrive,
  History,
  Inbox,
  Layers3,
  LayoutTemplate,
  Landmark,
  LayoutDashboard,
  Magnet,
  MessageSquare,
  Network,
  Package,
  Receipt,
  ReceiptText,
  RefreshCw,
  Send,
  Router as RouterIcon,
  Settings,
  ShieldCheck,
  ShieldOff,
  Sparkles,
  UserRound,
  Users,
  UsersRound,
  Wallet,
  Waypoints,
  Wrench,
  Mail,
  MessageCircle,
  Settings2,
  MapPin,
} from 'lucide-vue-next'

import { buildFinanceMenuItems } from '@/features/finance/config/finance-menu'
import type { Permission } from '@/types/auth'

export type SidebarBadgeKey =
  | 'social-open-reports'
  | 'notification-failed'
  | 'payout-pending'
  | 'tenant-overdue-invoices'
  | 'mikrotik-unhealthy-routers'
  | 'mikrotik-failed-tasks'
  | 'tenant-new-submissions'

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
  badge?: SidebarBadgeKey
  // Talent portal: item depends on currently selected batch in header switcher.
  batchScoped?: boolean
  // Talent portal: highlights and launches the streamlined re-enrollment flow.
  reenrollAction?: boolean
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
    label: '',
    items: [
      {
        label: 'Beranda',
        route: 'platform-dashboard',
        icon: LayoutDashboard,
        permission: 'platform.console.access',
      },
    ],
  },
  {
    label: 'Operasional',
    items: [
      {
        label: 'Tenant',
        route: 'platform-tenants',
        icon: Building2,
        permission: 'platform.organization.read',
      },
      {
        label: 'Pengguna',
        route: 'platform-users',
        icon: ShieldCheck,
        description: 'Semua akun di Zyad Cloud, lintas tenant.',
        permission: 'user.read',
      },
      {
        label: 'Moderasi Konten',
        route: 'platform-social-moderation',
        icon: Flag,
        description: 'Tinjau laporan konten sosial dan kelola karantina foto.',
        permission: 'platform.social.moderate',
        badge: 'social-open-reports',
      },
      {
        label: 'Riwayat Pengiriman',
        route: 'platform-notification-logs',
        icon: Bell,
        permission: 'notification_log.read',
        badge: 'notification-failed',
      },
      {
        label: 'Audit Log',
        route: 'platform-audit-logs',
        icon: FileClock,
        description: 'Riwayat aktivitas admin & perubahan data di seluruh platform.',
        permission: 'audit.read',
      },
    ],
  },
  {
    label: 'Talent & Bootcamp',
    items: [
      {
        label: 'Pendaftar Talent',
        route: 'platform-talent-applications',
        icon: GraduationCap,
        description: 'Tinjau pendaftar bootcamp, harapan rate freelance, dan status seleksi.',
        permission: 'platform.talent.read',
      },
      {
        label: 'Batch Bootcamp',
        route: 'platform-talent-batches',
        icon: CalendarRange,
        description: 'Kelola pembukaan pendaftaran dan kuota batch Zero to Project.',
        permission: 'platform.talent.read',
      },
    ],
  },
  {
    label: 'Produk & Paket',
    items: [
      {
        label: 'Paket & Harga',
        route: 'platform-crm-products',
        icon: Package,
        permission: 'catalog_product.read',
      },
      {
        label: 'Fitur & Kuota',
        route: 'platform-features',
        icon: Settings2,
        description: 'Daftar fitur & kuota yang bisa diberikan produk.',
        permission: 'platform.product.feature.read',
      },
      {
        label: 'Galeri Template',
        route: 'platform-landing-pages-page-templates',
        icon: LayoutTemplate,
        permission: 'landing.page_template.manage',
      },
    ],
  },
  {
    label: 'Penjualan',
    items: [
      { label: 'Leads', route: 'platform-crm-leads', icon: Magnet, permission: 'lead.read' },
      { label: 'Deal', route: 'platform-crm-deals', icon: Waypoints, permission: 'deal.read' },
      { label: 'Kontak', route: 'platform-crm-contacts', icon: Users, permission: 'contact.read' },
      {
        label: 'Perusahaan',
        route: 'platform-crm-companies',
        icon: Building2,
        permission: 'company.read',
      },
      {
        label: 'Aktivitas',
        route: 'platform-crm-activities',
        icon: FileClock,
        permission: 'activity.read',
      },
      {
        label: 'Quotation',
        route: 'platform-crm-quotations',
        icon: FileText,
        permission: 'quotation.read',
      },
      {
        label: 'Sales Order',
        route: 'platform-sales-orders',
        icon: ClipboardList,
        permission: 'sales_order.read',
      },
      {
        label: 'Kontrak',
        route: 'platform-contracts',
        icon: FileSignature,
        permission: 'contract.read',
      },
    ],
  },
  {
    label: 'Keuangan',
    items: [
      {
        label: 'Invoice',
        route: 'platform-billing-invoices',
        icon: Receipt,
        permission: 'invoice.read',
      },
      {
        label: 'Pembayaran',
        route: 'platform-billing-payments',
        icon: Wallet,
        permission: 'invoice.read',
      },
      {
        label: 'Tagihan Berulang',
        route: 'platform-billing-recurring',
        icon: RefreshCw,
        permission: 'invoice.read',
      },
      {
        label: 'Dana Tenant',
        route: 'platform-settlements',
        icon: Landmark,
        description: 'Saldo pembayaran online per organisasi dan pencatatan setoran manual.',
        // Backend /platform/settlements* mensyaratkan settlement.manage.
        permission: 'settlement.manage',
        badge: 'payout-pending',
      },
      {
        label: 'Pembukuan',
        // Tanpa route: induk ber-route tanpa permission tetap tampil walau semua child terfilter.
        icon: Calculator,
        description: 'Pembukuan double-entry PT Zyad Technovation.',
        children: buildFinanceMenuItems(),
      },
    ],
  },
  {
    label: 'Situs Zyad',
    items: [
      {
        label: 'Halaman',
        route: 'platform-landing-pages-pages',
        icon: FileText,
        permission: 'landing.page.read',
      },
      {
        label: 'Konten',
        route: 'platform-landing-pages-content',
        icon: Layers3,
        permission: 'landing.page.update',
      },
      {
        label: 'Domain',
        route: 'platform-landing-pages-domains',
        icon: Globe,
        permission: 'landing.domain.read',
      },
      {
        label: 'Kiriman Formulir',
        route: 'platform-landing-pages-submissions',
        icon: Inbox,
        permission: 'landing.submission.read',
      },
    ],
  },
  {
    label: 'Pengaturan',
    items: [
      { label: 'Tim & Peran', route: 'platform-team', icon: UsersRound, permission: 'role.read' },
      {
        label: 'Reseller Domain',
        route: 'platform-domain-registrar',
        icon: Globe,
        permission: 'platform.domain_registrar.read',
      },
      {
        label: 'Kanal Notifikasi',
        icon: Bell,
        children: [
          {
            label: 'Email & Pengirim',
            route: 'platform-mail-senders',
            icon: Send,
            permission: 'platform.mail.sender.read',
          },
          {
            label: 'WhatsApp Sistem',
            route: 'platform-whatsapp',
            icon: MessageCircle,
            permission: 'whatsapp.session.read',
          },
          {
            label: 'Template Pesan',
            route: 'platform-notification-templates',
            icon: Mail,
            permission: 'notification_template.read',
          },
        ],
      },
      {
        label: 'Penjualan',
        icon: Settings,
        children: [
          {
            label: 'Pipeline',
            route: 'platform-crm-pipelines',
            icon: Waypoints,
            permission: 'pipeline.update',
          },
          {
            label: 'Pengaturan CRM',
            route: 'platform-crm-settings',
            icon: Settings2,
            permission: 'crm_settings.update',
          },
          {
            label: 'Area Layanan',
            route: 'platform-service-areas',
            icon: MapPin,
            permission: 'service_area.manage',
          },
        ],
      },
      {
        label: 'Penagihan',
        route: 'platform-billing-receivable-settings',
        icon: Settings2,
        permission: 'receivable.settings',
      },
    ],
  },
]

// route name -> permission menu, dipakai router untuk meta.permissions agar URL langsung
// mendapat Akses Ditolak untuk peran yang tidak melihat item menunya.
function collectRoutePermissions(
  nodes: readonly (MenuItem | MenuChildItem)[],
  out: Record<string, Permission | Permission[]>,
) {
  for (const node of nodes) {
    if (node.route && node.permission) out[node.route] = node.permission
    if (node.children) collectRoutePermissions(node.children, out)
  }
}

export const platformRoutePermissions: Record<string, Permission | Permission[]> = (() => {
  const out: Record<string, Permission | Permission[]> = {}
  for (const group of platformMenuGroups) collectRoutePermissions(group.items, out)
  return out
})()

// Menu kartu organisasi (kiri-bawah sidebar workspace): langganan, tagihan platform ke tenant, dan
// saldo/rekening. Dipisah dari grup Penagihan yang khusus piutang tenant ke pelanggannya.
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
    label: '',
    items: [
      {
        label: 'Beranda',
        route: 'dashboard',
        icon: LayoutDashboard,
      },
    ],
  },
  {
    label: 'Penjualan',
    items: [
      {
        label: 'Leads',
        route: 'crm-leads',
        feature: 'crm.enabled',
        icon: Magnet,
        permission: 'lead.read',
      },
      {
        label: 'Deal',
        route: 'crm-deals',
        feature: 'crm.enabled',
        icon: Waypoints,
        permission: 'deal.read',
      },
      {
        label: 'Kontak',
        route: 'crm-contacts',
        feature: 'crm.enabled',
        icon: Users,
        permission: 'contact.read',
      },
      {
        label: 'Perusahaan',
        route: 'crm-companies',
        feature: 'crm.enabled',
        icon: Building2,
        permission: 'company.read',
      },
      {
        label: 'Aktivitas',
        route: 'crm-activities',
        feature: 'crm.enabled',
        icon: FileClock,
        permission: 'activity.read',
      },
      {
        label: 'Produk & Paket',
        route: 'crm-products',
        // Backend: /app/catalog mewajibkan salah satu dari kedua fitur ini.
        feature: ['crm.enabled', 'receivable.enabled'],
        icon: Package,
        permission: 'catalog_product.read',
      },
      {
        label: 'Quotation',
        route: 'crm-quotations',
        feature: 'crm.enabled',
        icon: FileText,
        permission: 'quotation.read',
      },
      {
        label: 'Sales Order',
        route: 'sales-orders',
        feature: 'crm.enabled',
        icon: ClipboardList,
        permission: 'sales_order.read',
      },
      {
        label: 'Kontrak',
        route: 'contracts',
        feature: 'receivable.enabled',
        icon: FileSignature,
        permission: 'contract.read',
      },
    ],
  },
  {
    label: 'Penagihan',
    items: [
      {
        label: 'Invoice',
        route: 'billing-invoices',
        feature: 'receivable.enabled',
        icon: Receipt,
        permission: 'invoice.read',
        badge: 'tenant-overdue-invoices',
      },
      {
        label: 'Pembayaran',
        route: 'billing-payments',
        feature: 'receivable.enabled',
        icon: Wallet,
        permission: 'invoice.read',
      },
      {
        label: 'Tagihan Berulang',
        route: 'billing-recurring',
        feature: 'receivable.enabled',
        icon: RefreshCw,
        permission: 'contract.read',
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
        badge: 'mikrotik-unhealthy-routers',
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
        badge: 'mikrotik-failed-tasks',
      },
    ],
  },
  {
    label: 'Situs & File',
    items: [
      {
        label: 'Halaman',
        route: 'landing-pages-pages',
        feature: 'landing.enabled',
        icon: FileText,
      },
      {
        label: 'Konten',
        route: 'landing-pages-content',
        feature: 'landing.enabled',
        icon: Layers3,
      },
      {
        label: 'Domain',
        route: 'landing-pages-domains',
        feature: 'domain.enabled',
        icon: Globe,
      },
      {
        label: 'Kiriman Formulir',
        route: 'landing-pages-submissions',
        feature: 'landing.enabled',
        icon: Inbox,
        permission: 'landing.submission.read',
        badge: 'tenant-new-submissions',
      },
      {
        label: 'Invoice Halaman',
        route: 'landing-pages-invoices',
        feature: 'landing.page_activation',
        icon: ReceiptText,
        permission: 'landing.page.update',
      },
      {
        label: 'File & Media',
        route: 'storage',
        icon: HardDrive,
        permission: 'storage.object.read',
      },
    ],
  },
  {
    label: 'Pengaturan',
    items: [
      {
        label: 'Tim & Peran',
        route: 'users',
        icon: ShieldCheck,
        permission: 'user.read',
      },
      {
        label: 'Area Layanan',
        route: 'service-areas',
        icon: MapPin,
      },
      {
        label: 'Kanal Komunikasi',
        icon: MessageCircle,
        children: [
          {
            label: 'WhatsApp',
            route: 'whatsapp',
            feature: 'whatsapp.enabled',
            icon: MessageCircle,
            permission: 'whatsapp.session.read',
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
      {
        label: 'Penjualan',
        icon: Settings,
        children: [
          {
            label: 'Pipeline',
            route: 'crm-pipelines',
            feature: 'crm.enabled',
            icon: Waypoints,
            permission: 'pipeline.read',
          },
          {
            label: 'Pengaturan CRM',
            route: 'crm-settings',
            feature: 'crm.enabled',
            icon: Settings2,
            permission: 'crm_settings.update',
          },
        ],
      },
      {
        label: 'Penagihan',
        route: 'billing-receivable-settings',
        feature: 'receivable.enabled',
        icon: Settings2,
        permission: 'invoice.read',
      },
    ],
  },
]

export const talentMenuGroups: MenuGroup[] = [
  {
    label: 'Ringkasan',
    items: [
      {
        label: 'Dashboard Bootcamp',
        route: 'talent-dashboard',
        icon: LayoutDashboard,
        description: 'Ringkasan status batch aktif, riwayat, dan batch terbuka.',
      },
    ],
  },
  {
    label: 'Program Bootcamp',
    items: [
      {
        label: 'Status Pendaftaran',
        route: 'talent-status',
        icon: CheckCircle2,
        batchScoped: true,
        description: 'Peta tahapan bootcamp, onboarding kondisional, materi, dan tugas.',
      },
      {
        label: 'Kurikulum & Materi',
        route: 'talent-curriculum',
        icon: BookOpen,
        batchScoped: true,
        description: 'Modul pembelajaran 8 minggu fondasi hingga proyek tim.',
      },
      {
        label: 'Jadwal & Sesi Live',
        route: 'talent-schedule',
        icon: CalendarClock,
        batchScoped: true,
        description: 'Agenda sesi mentoring, review progres, dan asesmen.',
      },
      {
        label: 'Tugas & Proyek',
        route: 'talent-tasks',
        icon: Layers3,
        batchScoped: true,
        description: 'Pengumpulan tugas modul, asesmen, dan proyek internal pertama.',
      },
      {
        label: 'Presensi',
        route: 'talent-attendance',
        icon: CheckSquare,
        batchScoped: true,
        description: 'Rekap kehadiran sesi live dan progres modul mingguan.',
      },
      {
        label: 'Forum & Pengumuman',
        route: 'talent-forum',
        icon: MessageSquare,
        batchScoped: true,
        description: 'Pengumuman resmi batch dan ruang diskusi peserta.',
      },
      {
        label: 'Riwayat & Evaluasi Batch',
        route: 'talent-history',
        icon: History,
        description: 'Arsip batch sebelumnya, catatan evaluasi, dan checklist perbaikan.',
      },
      {
        label: 'Daftar Batch Berikutnya',
        icon: Sparkles,
        reenrollAction: true,
        description: 'Daftar ke periode batch baru memakai Profil Master tanpa daftar ulang.',
      },
    ],
  },
  {
    label: 'Karier & Proyek Freelance',
    items: [
      {
        label: 'Portofolio Talent',
        route: 'talent-portfolio',
        icon: FolderKanban,
        description: 'Kumpulan studi kasus dan artefak proyek lulus QA.',
      },
      {
        label: 'Proyek Tersedia',
        route: 'talent-projects',
        icon: Briefcase,
        description: 'Kesempatan proyek internal dan klien bagi lulusan Talent Pool.',
      },
      {
        label: 'Riwayat Proyek & Kontrak',
        route: 'talent-contracts',
        icon: FileSignature,
        description: 'Catatan penugasan freelance, hasil QA, dan kontrak.',
      },
      {
        label: 'Sertifikat Kelulusan',
        route: 'talent-certificates',
        icon: Award,
        description: 'Sertifikat resmi penyelesaian Bootcamp Zero to Project.',
      },
    ],
  },
  {
    label: 'Profil Talent',
    items: [
      {
        label: 'Data Diri & Kontak',
        route: 'talent-profile',
        icon: UserRound,
        description: 'Profil master identitas, WhatsApp aktif, dan domisili.',
      },
      {
        label: 'Keahlian & Tools',
        route: 'talent-skills',
        icon: Wrench,
        description: 'Profil kompetensi peran Solution Engineer & QA.',
      },
      {
        label: 'Rate Freelance',
        route: 'talent-rate',
        icon: Wallet,
        description: 'Atur harapan rate per proyek, per minggu, atau per bulan.',
      },
      {
        label: 'Rekening & Pembayaran',
        route: 'talent-payout',
        icon: CreditCard,
        description: 'Rekening pencairan proyek freelance lulus QA.',
      },
    ],
  },
]

export const customerRoutePermissions: Record<string, Permission | Permission[]> = (() => {
  const out: Record<string, Permission | Permission[]> = {}
  for (const group of customerMenuGroups) collectRoutePermissions(group.items, out)
  return out
})()
