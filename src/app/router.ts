import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

import { env, isTalentHost } from '@/config/env'
import { clearDynamicJsonLd, setRobotsMeta } from '@/composables/usePageSeo'
import { platformRoutePermissions } from '@/config/menu'
import { buildCrmRoutes } from '@/features/crm/config/crm-routes'
import { buildSalesOrderRoutes } from '@/features/crm/sales-orders/config/sales-order-routes'
import { buildMikrotikRoutes } from '@/features/mikrotik/config/mikrotik-routes'
import {
  buildContractRoutes,
  buildReceivableRoutes,
} from '@/features/receivable/config/receivable-routes'
import { buildLandingManagementRoutes } from '@/features/landing/builder/config/landing-menu'
import { profileTabRedirect, settlementRedirect } from '@/app/account-redirects'
import { authGuard } from '@/middleware/auth.guard'
import { guestGuard } from '@/middleware/guest.guard'
import { permissionGuard } from '@/middleware/permission.guard'
import { tenantGuard } from '@/middleware/tenant.guard'

const placeholder = () => import('@/views/FeaturePlaceholderPage.vue')

const routes: RouteRecordRaw[] = [
  {
    path: '/auth',
    component: () => import('@/layouts/AuthLayout.vue'),
    children: [
      {
        path: 'login',
        name: 'login',
        component: () => import('@/features/auth/pages/LoginPage.vue'),
        meta: { title: 'Masuk', guestOnly: true },
      },
      {
        path: 'register',
        name: 'register',
        component: () => import('@/features/auth/pages/RegisterPage.vue'),
        meta: { title: 'Daftar', guestOnly: true },
      },
      {
        path: 'google/callback',
        name: 'google-callback',
        component: () => import('@/features/auth/pages/GoogleCallbackPage.vue'),
        meta: { title: 'Login Google' },
      },
    ],
  },
  {
    // Tujuan link email reset/buat password. Tanpa guestOnly: user yang sudah login
    // (mis. akun Google yang membuat password) harus tetap bisa membukanya.
    path: '/reset-password',
    component: () => import('@/layouts/AuthLayout.vue'),
    children: [
      {
        path: '',
        name: 'reset-password',
        component: () => import('@/features/auth/pages/ResetPasswordPage.vue'),
        meta: { title: 'Atur Password' },
      },
    ],
  },
  {
    path: '/workspaces',
    component: () => import('@/layouts/PublicLayout.vue'),
    children: [
      {
        path: 'select',
        name: 'select-tenant',
        component: () => import('@/views/SelectTenantPage.vue'),
        meta: { title: 'Pilih Workspace', requiresAuth: true },
      },
    ],
  },
  {
    // Workspace ditangguhkan: di luar /app supaya tidak kena guard tenant aktif.
    path: '/app/suspended',
    component: () => import('@/layouts/PublicLayout.vue'),
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        name: 'workspace-suspended',
        component: () => import('@/features/customer/pages/WorkspaceSuspendedPage.vue'),
        meta: { title: 'Workspace Ditangguhkan' },
      },
    ],
  },
  {
    // Redirect URI app registration Microsoft (MICROSOFT_OAUTH_REDIRECT_URL backend) untuk
    // menghubungkan mailbox Outlook/Microsoft 365. Di luar /app dan /platform karena satu URL
    // dipakai keduanya; dua segmen path supaya tidak tertangkap `/:slug` landing page.
    path: '/oauth/microsoft/callback',
    component: () => import('@/layouts/PublicLayout.vue'),
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        name: 'microsoft-mail-callback',
        component: () => import('@/features/email/pages/MicrosoftMailCallbackPage.vue'),
        meta: { title: 'Menghubungkan Microsoft' },
      },
    ],
  },
  {
    // Penutup alur daftar sosial (tujuan `redirect` dari halaman share). Dua-segmen tidak perlu:
    // route statis menang atas `/:slug` landing page.
    path: '/selamat-datang',
    component: () => import('@/layouts/PublicLayout.vue'),
    children: [
      {
        path: '',
        name: 'social-welcome',
        component: () => import('@/features/social-welcome/pages/WelcomePage.vue'),
        meta: { title: 'Akun siap', requiresAuth: true },
      },
    ],
  },
  {
    // Link penawaran untuk customer: tanpa login/tenant. Dua segmen path, jadi tidak
    // bertabrakan dengan `/:slug` landing page di bawah MarketingLayout.
    path: '/q/:token',
    name: 'public-quotation',
    component: () => import('@/features/public-documents/pages/PublicQuotationPage.vue'),
    meta: { title: 'Penawaran', public: true },
  },
  {
    // Halaman isolir publik di domain tenant: tanpa login, tenant di-resolve backend dari Host.
    // Didaftarkan di level atas sehingga tidak tertangkap `/:slug` landing page.
    path: '/isolir',
    name: 'public-isolir',
    component: () => import('@/features/public-isolir/pages/IsolirPage.vue'),
    meta: { title: 'Tagihan Internet', public: true },
  },
  {
    // Link invoice untuk pelanggan tenant: tanpa login/tenant, sama seperti /q/:token.
    path: '/i/:token',
    name: 'public-invoice',
    component: () => import('@/features/public-documents/pages/PublicInvoicePage.vue'),
    meta: { title: 'Invoice', public: true },
  },
  {
    // Checkout publik di domain tenant: tanpa login, tenant di-resolve backend dari Host.
    // Dua segmen path, jadi tidak bertabrakan dengan `/:slug` landing page.
    path: '/checkout/:productId',
    name: 'tenant-checkout',
    component: () => import('@/features/public/pages/TenantCheckoutPage.vue'),
    meta: { title: 'Checkout', public: true },
  },
  {
    // Pratinjau halaman berbayar untuk pembeli (preview_url aktivasi) di domain tenant.
    // Dua segmen path, jadi tidak bertabrakan dengan `/:slug` landing page.
    path: '/preview/:token',
    name: 'landing-activation-preview',
    component: () => import('@/features/landing/renderer/pages/ActivationPreviewPage.vue'),
    meta: { title: 'Pratinjau', public: true },
  },
  {
    path: '/',
    component: () => import('@/layouts/MarketingLayout.vue'),
    children: [
      {
        path: '',
        name: 'home',
        component: () => import('@/features/public/pages/MarketingLandingPage.vue'),
        meta: { title: 'Platform Manajemen Bisnis ISP & RT/RW Net Indonesia' },
      },
      {
        path: 'legal/terms',
        name: 'legal-terms',
        component: () => import('@/features/public/pages/TermsOfServicePage.vue'),
        meta: { title: 'Syarat & Ketentuan', ownHeader: true },
      },
      {
        path: 'legal/privacy',
        name: 'legal-privacy',
        component: () => import('@/features/public/pages/PrivacyPolicyPage.vue'),
        meta: { title: 'Kebijakan Privasi', ownHeader: true },
      },
      {
        path: 'legal/refund',
        name: 'legal-refund',
        component: () => import('@/features/public/pages/RefundPolicyPage.vue'),
        meta: { title: 'Kebijakan Refund', ownHeader: true },
      },
      {
        path: 'legal/aup',
        name: 'legal-aup',
        component: () => import('@/features/public/pages/AcceptableUsePolicyPage.vue'),
        meta: { title: 'Acceptable Use Policy', ownHeader: true },
      },
      {
        path: 'perusahaan',
        name: 'company-profile',
        component: () => import('@/features/public/pages/CompanyProfileRoutePage.vue'),
        meta: { title: 'Jasa IT Solution, System Development & Arsitektur Sistem' },
      },
      {
        path: 'bootcamp',
        name: 'bootcamp-landing',
        component: () => import('@/features/talent/pages/TalentBootcampLandingPage.vue'),
        meta: {
          title: 'Bootcamp Zero to Project: Freelance Solution Engineering',
          ownHeader: true,
        },
      },
      {
        path: ':slug',
        name: 'public-landing-page',
        component: () => import('@/features/landing/renderer/pages/DynamicLandingPage.vue'),
        meta: { title: 'Landing Page' },
      },
    ],
  },
  {
    path: '/app',
    component: () => import('@/layouts/DashboardLayout.vue'),
    redirect: () => (isTalentHost() ? { name: 'talent-status' } : { name: 'dashboard' }),
    meta: { requiresAuth: true, requiresTenant: true },
    children: [
      {
        path: 'talent',
        redirect: { name: 'talent-dashboard' },
        meta: { requiresTenant: false, talentArea: true },
      },
      {
        path: 'talent/dashboard',
        name: 'talent-dashboard',
        component: () => import('@/features/talent/pages/TalentDashboardPage.vue'),
        meta: { title: 'Dashboard Bootcamp', requiresTenant: false, talentArea: true },
      },
      {
        path: 'talent/onboarding',
        name: 'talent-onboarding',
        component: () => import('@/features/talent/pages/TalentOnboardingPage.vue'),
        meta: {
          title: 'Onboarding Talent',
          menu: 'talent-status',
          requiresTenant: false,
          talentArea: true,
        },
      },
      {
        path: 'talent/status',
        name: 'talent-status',
        component: () => import('@/features/talent/pages/TalentStatusPage.vue'),
        meta: { title: 'Status Pendaftaran', requiresTenant: false, talentArea: true },
      },
      {
        path: 'talent/curriculum',
        name: 'talent-curriculum',
        component: () => import('@/features/talent/pages/TalentCurriculumPage.vue'),
        meta: { title: 'Kurikulum & Materi', requiresTenant: false, talentArea: true },
      },
      {
        path: 'talent/schedule',
        name: 'talent-schedule',
        component: () => import('@/features/talent/pages/TalentSchedulePage.vue'),
        meta: { title: 'Jadwal & Timeline', requiresTenant: false, talentArea: true },
      },
      {
        path: 'talent/tasks',
        name: 'talent-tasks',
        component: () => import('@/features/talent/pages/TalentTasksPage.vue'),
        meta: { title: 'Tugas & Proyek', requiresTenant: false, talentArea: true },
      },
      {
        path: 'talent/tasks/:taskId',
        name: 'talent-task-detail',
        component: () => import('@/features/talent/pages/TalentTaskDetailPage.vue'),
        meta: {
          title: 'Detail Tugas & Proyek',
          menu: 'talent-tasks',
          requiresTenant: false,
          talentArea: true,
        },
      },
      {
        path: 'talent/attendance',
        name: 'talent-attendance',
        component: () => import('@/features/talent/pages/TalentAttendancePage.vue'),
        meta: { title: 'Presensi', requiresTenant: false, talentArea: true },
      },
      {
        path: 'talent/forum',
        name: 'talent-forum',
        component: () => import('@/features/talent/pages/TalentForumPage.vue'),
        meta: { title: 'Forum & Pengumuman', requiresTenant: false, talentArea: true },
      },
      {
        path: 'talent/history',
        name: 'talent-history',
        component: () => import('@/features/talent/pages/TalentHistoryPage.vue'),
        meta: { title: 'Riwayat & Evaluasi Batch', requiresTenant: false, talentArea: true },
      },
      {
        path: 'talent/reenroll/:batchId',
        name: 'talent-reenroll',
        component: () => import('@/features/talent/pages/TalentReenrollPage.vue'),
        meta: {
          title: 'Daftar Batch Berikutnya',
          menu: 'talent-history',
          requiresTenant: false,
          talentArea: true,
        },
      },
      {
        path: 'talent/portfolio',
        name: 'talent-portfolio',
        component: () => import('@/features/talent/pages/TalentPortfolioPage.vue'),
        meta: { title: 'Portofolio Talent', requiresTenant: false, talentArea: true },
      },
      {
        path: 'talent/projects',
        name: 'talent-projects',
        component: () => import('@/features/talent/pages/TalentProjectsPage.vue'),
        meta: { title: 'Proyek Tersedia', requiresTenant: false, talentArea: true },
      },
      {
        path: 'talent/contracts',
        name: 'talent-contracts',
        component: () => import('@/features/talent/pages/TalentContractsPage.vue'),
        meta: { title: 'Riwayat Proyek & Kontrak', requiresTenant: false, talentArea: true },
      },
      {
        path: 'talent/certificates',
        name: 'talent-certificates',
        component: () => import('@/features/talent/pages/TalentCertificatesPage.vue'),
        meta: { title: 'Sertifikat Kelulusan', requiresTenant: false, talentArea: true },
      },
      {
        path: 'talent/profile',
        name: 'talent-profile',
        component: () => import('@/features/talent/pages/TalentMasterProfilePage.vue'),
        meta: { title: 'Data Diri & Kontak', requiresTenant: false, talentArea: true },
      },
      {
        path: 'talent/skills',
        name: 'talent-skills',
        component: () => import('@/features/talent/pages/TalentSkillsPage.vue'),
        meta: { title: 'Keahlian & Tools', requiresTenant: false, talentArea: true },
      },
      {
        path: 'talent/rate',
        name: 'talent-rate',
        component: () => import('@/features/talent/pages/TalentRatePage.vue'),
        meta: { title: 'Harapan Rate Freelance', requiresTenant: false, talentArea: true },
      },
      {
        path: 'talent/payout',
        name: 'talent-payout',
        component: () => import('@/features/talent/pages/TalentPayoutPage.vue'),
        meta: { title: 'Rekening & Pembayaran', requiresTenant: false, talentArea: true },
      },
      {
        path: 'talent/help',
        name: 'talent-help',
        component: () => import('@/features/talent/pages/TalentWorkspaceModulePage.vue'),
        meta: { title: 'Pusat Bantuan / FAQ', requiresTenant: false, talentArea: true },
      },
      {
        path: 'talent/support',
        name: 'talent-support',
        component: () => import('@/features/talent/pages/TalentWorkspaceModulePage.vue'),
        meta: { title: 'Hubungi Support / Mentor', requiresTenant: false, talentArea: true },
      },
      {
        path: 'talent/account',
        name: 'talent-account',
        component: () => import('@/features/talent/pages/TalentAccountPage.vue'),
        meta: { title: 'Akun & Privasi', requiresTenant: false, talentArea: true },
      },
      {
        path: 'profile',
        name: 'profile',
        component: () => import('@/features/profile/pages/ProfilePage.vue'),
        beforeEnter: (to) => profileTabRedirect(to, 'account'),
        meta: { title: 'Profile' },
      },
      {
        path: 'account',
        name: 'account',
        component: () => import('@/features/profile/pages/AccountPage.vue'),
        meta: { title: 'Akun & keamanan' },
      },
      {
        path: 'account/bank',
        name: 'account-bank',
        redirect: { name: 'org-balance' },
      },
      {
        path: 'organization/balance',
        name: 'org-balance',
        component: () => import('@/features/settlement/pages/OrgBalancePage.vue'),
        meta: { title: 'Saldo & Rekening', permissions: ['settlement.read'] },
      },
      {
        path: 'dashboard',
        name: 'dashboard',
        component: () => import('@/features/dashboard/pages/DashboardPage.vue'),
        meta: { title: 'Dashboard' },
      },
      {
        path: 'crm',
        name: 'crm',
        redirect: { name: 'crm-contacts' },
        meta: { title: 'CRM' },
      },
      ...buildCrmRoutes('crm'),
      {
        path: 'whatsapp',
        name: 'whatsapp',
        component: () => import('@/features/whatsapp/pages/WhatsAppConnectionsPage.vue'),
        meta: { title: 'WhatsApp', permissions: ['whatsapp.session.read'] },
      },
      {
        path: 'service-areas',
        name: 'service-areas',
        component: () => import('@/features/service-areas/pages/ServiceAreasPage.vue'),
        meta: { title: 'Area Layanan' },
      },
      {
        path: 'crm/settings',
        name: 'crm-settings',
        component: () => import('@/features/crm/settings/pages/CrmSettingsPage.vue'),
        meta: { title: 'Pengaturan CRM', permissions: ['crm_settings.update'] },
      },
      {
        path: 'email-accounts',
        name: 'email-accounts',
        component: () => import('@/features/email/pages/EmailAccountsPage.vue'),
        meta: { title: 'Akun Email', permissions: ['email.read'] },
      },
      ...buildSalesOrderRoutes('sales', 'sales'),
      ...buildContractRoutes('sales', 'contracts', 'contract-detail'),
      ...buildReceivableRoutes('billing'),
      ...buildMikrotikRoutes('mikrotik'),
      {
        path: 'billing/settlement',
        name: 'billing-settlement',
        redirect: settlementRedirect,
      },
      {
        path: 'billing/credit-notes',
        name: 'billing-credit-notes',
        component: placeholder,
        props: {
          title: 'Credit Notes',
          description: 'Nota kredit atas koreksi atau kelebihan tagihan invoice.',
        },
        meta: { title: 'Credit Notes' },
      },
      {
        path: 'billing/refunds',
        name: 'billing-refunds',
        component: placeholder,
        props: {
          title: 'Refunds',
          description: 'Pengajuan dan riwayat refund pembayaran.',
        },
        meta: { title: 'Refunds' },
      },
      {
        path: 'landing-pages',
        name: 'landing-pages',
        redirect: { name: 'landing-pages-pages' },
        meta: { title: 'Landing Page Management' },
      },
      {
        // Menu "Footer" dan "Settings" dibubarkan — header/footer situs
        // sekarang diatur dari Content (block "Header tenant"/"Footer
        // tenant"). Redirect supaya bookmark lama tidak 404.
        path: 'landing-pages/footer',
        redirect: { name: 'landing-pages-content' },
      },
      {
        path: 'landing-pages/navigation',
        redirect: { name: 'landing-pages-content' },
      },
      {
        path: 'landing-pages/brand-theme',
        redirect: { name: 'landing-pages-content' },
      },
      ...buildLandingManagementRoutes('landing-pages'),
      {
        path: 'users',
        name: 'users',
        component: () => import('@/features/users/pages/UsersPage.vue'),
        meta: { title: 'Users', permissions: ['user.read'] },
      },
      {
        path: 'users/:id',
        name: 'user-detail',
        component: () => import('@/features/users/pages/UserDetailPage.vue'),
        meta: { title: 'User Detail', permissions: ['user.read'] },
      },
      {
        path: 'rbac',
        alias: ['/roles'],
        name: 'rbac',
        component: () => import('@/features/rbac/pages/RbacPage.vue'),
        meta: {
          title: 'Core Permission & RBAC',
          permissions: ['role.read', 'permission.read'],
        },
      },
      {
        path: 'notifications',
        name: 'notifications',
        component: () => import('@/features/notifications/pages/NotificationManagementPage.vue'),
        meta: {
          title: 'Notification Management',
          permissions: ['notification_template.read'],
        },
      },
      {
        path: 'billing',
        name: 'billing',
        component: () => import('@/features/customer/pages/SubscriptionPage.vue'),
        meta: { title: 'Langganan & pemakaian' },
      },
      {
        path: 'billing/bills',
        name: 'billing-bills',
        component: () => import('@/features/customer/pages/BillsPage.vue'),
        meta: { title: 'Tagihan', permissions: ['organization.billing.read'] },
      },
      {
        path: 'billing/usage',
        name: 'billing-usage',
        redirect: { name: 'billing', hash: '#pemakaian' },
      },
      {
        path: 'checkout',
        name: 'checkout',
        component: () => import('@/features/customer/pages/CheckoutPage.vue'),
        meta: { title: 'Checkout' },
      },
      {
        path: 'audit-logs',
        name: 'audit-logs',
        component: () => import('@/features/audit/pages/AuditLogsPage.vue'),
        meta: { title: 'Audit Logs', permissions: ['audit.read'] },
      },
      {
        path: 'settings',
        name: 'settings',
        component: placeholder,
        props: {
          title: 'Settings',
          description: 'Preferensi organisasi, branding, dan integrasi.',
        },
        meta: { title: 'Settings' },
      },
      {
        path: 'plan-upgrade',
        name: 'plan-upgrade',
        redirect: { name: 'billing' },
        meta: { title: 'Plan & Billing' },
      },
      {
        path: 'ticketing',
        name: 'ticketing',
        component: () => import('@/features/customer/pages/TicketingPage.vue'),
        meta: { title: 'Support & Ticketing' },
      },
      {
        path: 'storage',
        name: 'storage',
        component: () => import('@/features/storage/pages/StorageManagementPage.vue'),
        meta: { title: 'Storage', permissions: ['storage.object.read'] },
      },
      {
        path: 'forbidden',
        name: 'forbidden',
        component: () => import('@/views/ForbiddenPage.vue'),
        meta: { title: 'Akses Ditolak' },
      },
    ],
  },
  {
    path: '/platform',
    component: () => import('@/layouts/DashboardLayout.vue'),
    meta: { requiresAuth: true, requiresPlatform: true },
    children: [
      {
        path: 'dashboard',
        name: 'platform-dashboard',
        component: () => import('@/features/platform/pages/PlatformDashboardPage.vue'),
        meta: { title: 'Platform Overview', permissions: ['platform.console.access'] },
      },
      {
        path: 'tenants',
        name: 'platform-tenants',
        component: () => import('@/features/platform-console/pages/TenantsPage.vue'),
        meta: { title: 'Tenant' },
      },
      {
        path: 'tenants/:id',
        name: 'platform-tenant-detail',
        component: () => import('@/features/platform-console/pages/TenantDetailPage.vue'),
        meta: { title: 'Detail Tenant', permissions: ['platform.organization.read'] },
      },
      {
        path: 'team',
        name: 'platform-team',
        component: () => import('@/features/platform-console/pages/TeamPage.vue'),
        meta: { title: 'Tim' },
      },
      {
        path: 'notification-templates',
        name: 'platform-notification-templates',
        component: () => import('@/features/notifications/pages/NotificationTemplatesPage.vue'),
        meta: { title: 'Template Pesan' },
      },
      {
        path: 'mail-senders',
        name: 'platform-mail-senders',
        component: () => import('@/features/platform-console/pages/MailSendersPage.vue'),
        meta: { title: 'Email & Pengirim', permissions: ['platform.mail.sender.read'] },
      },
      {
        path: 'domain-registrar',
        name: 'platform-domain-registrar',
        component: () => import('@/features/platform-console/pages/DomainRegistrarPage.vue'),
        meta: { title: 'Reseller Domain', permissions: ['platform.domain_registrar.read'] },
      },
      {
        path: 'notification-logs',
        name: 'platform-notification-logs',
        component: () => import('@/features/notifications/pages/NotificationLogsPage.vue'),
        meta: { title: 'Riwayat Pengiriman' },
      },
      {
        path: 'profile',
        name: 'platform-profile',
        component: () => import('@/features/profile/pages/ProfilePage.vue'),
        beforeEnter: (to) => profileTabRedirect(to, 'platform-account'),
        meta: { title: 'Profile' },
      },
      {
        path: 'account',
        name: 'platform-account',
        component: () => import('@/features/profile/pages/AccountPage.vue'),
        meta: { title: 'Akun & keamanan' },
      },
      {
        path: 'landing-pages',
        name: 'platform-landing-pages',
        redirect: { name: 'platform-landing-pages-pages' },
        meta: { title: 'Landing Page Management' },
      },
      {
        path: 'landing-pages/footer',
        redirect: { name: 'platform-landing-pages-content' },
      },
      {
        path: 'landing-pages/navigation',
        redirect: { name: 'platform-landing-pages-content' },
      },
      {
        path: 'landing-pages/brand-theme',
        redirect: { name: 'platform-landing-pages-content' },
      },
      ...buildLandingManagementRoutes('platform-landing-pages'),
      {
        path: 'users',
        name: 'platform-users',
        component: () => import('@/features/users/pages/UsersPage.vue'),
        meta: { title: 'Members' },
      },
      {
        path: 'users/:id',
        name: 'platform-user-detail',
        component: () => import('@/features/users/pages/UserDetailPage.vue'),
        meta: { title: 'Member Detail', permissions: ['user.read'] },
      },
      {
        path: 'features',
        name: 'platform-features',
        component: () => import('@/features/platform-features/pages/PlatformFeaturesPage.vue'),
        meta: {
          title: 'Fitur Platform',
          permissions: ['platform.product.feature.read'],
        },
      },
      ...buildCrmRoutes('crm', 'platform-crm'),
      {
        path: 'whatsapp',
        name: 'platform-whatsapp',
        component: () => import('@/features/whatsapp/pages/WhatsAppConnectionsPage.vue'),
        meta: { title: 'WhatsApp', permissions: ['whatsapp.session.read'] },
      },
      {
        path: 'service-areas',
        name: 'platform-service-areas',
        component: () => import('@/features/service-areas/pages/ServiceAreasPage.vue'),
        meta: { title: 'Area Layanan' },
      },
      {
        path: 'crm/settings',
        name: 'platform-crm-settings',
        component: () => import('@/features/crm/settings/pages/CrmSettingsPage.vue'),
        meta: { title: 'Pengaturan CRM', permissions: ['crm_settings.update'] },
      },
      {
        path: 'email-accounts',
        name: 'platform-email-accounts',
        component: () => import('@/features/email/pages/EmailAccountsPage.vue'),
        meta: { title: 'Akun Email', permissions: ['email.read'] },
      },
      ...buildSalesOrderRoutes('sales', 'platform-sales'),
      ...buildContractRoutes('sales', 'platform-contracts', 'platform-contract-detail'),
      ...buildReceivableRoutes('billing', 'platform-billing'),
      {
        path: 'billing/credit-notes',
        name: 'platform-billing-credit-notes',
        component: placeholder,
        props: {
          title: 'Credit Notes',
          description: 'Nota kredit atas koreksi atau kelebihan tagihan invoice.',
        },
        meta: { title: 'Credit Notes' },
      },
      {
        path: 'billing/refunds',
        name: 'platform-billing-refunds',
        component: placeholder,
        props: {
          title: 'Refunds',
          description: 'Pengajuan dan riwayat refund pembayaran tenant.',
        },
        meta: { title: 'Refunds' },
      },
      {
        path: 'notifications',
        name: 'platform-notifications',
        // Halaman lama dipecah jadi Template dan Riwayat; tautan/bookmark lama tetap hidup.
        redirect: (to) => ({
          name:
            to.query.tab === 'logs'
              ? 'platform-notification-logs'
              : 'platform-notification-templates',
        }),
      },
      {
        path: 'audit-logs',
        name: 'platform-audit-logs',
        component: () => import('@/features/audit/pages/AuditLogsPage.vue'),
        meta: { title: 'Audit Logs', permissions: ['audit.read'] },
      },
      {
        path: 'settlements',
        name: 'platform-settlements',
        component: () => import('@/features/settlement/pages/SettlementOverviewPage.vue'),
        meta: { title: 'Saldo & Setoran', permissions: ['settlement.manage'] },
      },
      {
        path: 'storage',
        name: 'platform-storage',
        component: () => import('@/features/platform/pages/StorageQuotaManagementPage.vue'),
        meta: { title: 'Storage Quota', permissions: ['platform.organization.manage'] },
      },
      {
        path: 'social-moderation',
        name: 'platform-social-moderation',
        component: () => import('@/features/social-moderation/pages/SocialModerationPage.vue'),
        meta: { title: 'Moderasi Sosial', permissions: ['platform.social.moderate'] },
      },
      {
        path: 'talent/applications',
        name: 'platform-talent-applications',
        component: () => import('@/features/talent/pages/PlatformTalentApplicationsPage.vue'),
        meta: { title: 'Pendaftar Talent', permissions: ['platform.talent.read'] },
      },
      {
        path: 'talent/batches',
        name: 'platform-talent-batches',
        component: () => import('@/features/talent/pages/PlatformTalentBatchesPage.vue'),
        meta: { title: 'Batch Bootcamp', permissions: ['platform.talent.read'] },
      },
      {
        path: 'finance',
        name: 'platform-finance-dashboard',
        component: () => import('@/features/finance/pages/FinanceDashboardPage.vue'),
        meta: { title: 'Finance Dashboard', permissions: ['platform.finance.reports.view'] },
      },
      {
        path: 'finance/accounts',
        name: 'platform-finance-accounts',
        component: () => import('@/features/finance/pages/ChartOfAccountsPage.vue'),
        meta: { title: 'Chart of Accounts', permissions: ['platform.finance.coa.read'] },
      },
      {
        path: 'finance/fiscal-periods',
        name: 'platform-finance-fiscal-periods',
        component: () => import('@/features/finance/pages/FiscalPeriodsPage.vue'),
        meta: { title: 'Tahun & Periode Buku', permissions: ['platform.finance.coa.read'] },
      },
      {
        path: 'finance/journal-entries',
        name: 'platform-finance-journal',
        component: () => import('@/features/finance/pages/JournalEntryPage.vue'),
        meta: { title: 'Jurnal Entry', permissions: ['platform.finance.journal.read'] },
      },
      {
        path: 'finance/trial-balance',
        name: 'platform-finance-trial-balance',
        component: () => import('@/features/finance/pages/TrialBalancePage.vue'),
        meta: { title: 'Trial Balance', permissions: ['platform.finance.reports.view'] },
      },
      {
        path: 'finance/reports/profit-loss',
        name: 'platform-finance-profit-loss',
        component: () => import('@/features/finance/pages/ProfitLossReportPage.vue'),
        meta: { title: 'Laporan Laba Rugi', permissions: ['platform.finance.reports.view'] },
      },
      {
        path: 'finance/reports/balance-sheet',
        name: 'platform-finance-balance-sheet',
        component: () => import('@/features/finance/pages/BalanceSheetReportPage.vue'),
        meta: { title: 'Neraca', permissions: ['platform.finance.reports.view'] },
      },
      {
        path: 'finance/cash-bank-accounts',
        name: 'platform-finance-cash-bank-accounts',
        component: () => import('@/features/finance/pages/CashBankAccountsPage.vue'),
        meta: { title: 'Akun Kas & Bank', permissions: ['platform.finance.cashbank.read'] },
      },
      {
        path: 'finance/cash-transactions',
        name: 'platform-finance-cash-transactions',
        component: () => import('@/features/finance/pages/CashTransactionsPage.vue'),
        meta: { title: 'Transaksi Kas & Bank', permissions: ['platform.finance.cashbank.read'] },
      },
      {
        path: 'finance/bank-reconciliation',
        name: 'platform-finance-bank-reconciliation',
        component: () => import('@/features/finance/pages/BankReconciliationPage.vue'),
        meta: { title: 'Rekonsiliasi Bank', permissions: ['platform.finance.cashbank.read'] },
      },
      {
        path: 'finance/business-partners',
        name: 'platform-finance-business-partners',
        component: () => import('@/features/finance/pages/BusinessPartnersPage.vue'),
        meta: { title: 'Mitra Bisnis', permissions: ['platform.finance.arap.read'] },
      },
      {
        path: 'finance/receivables',
        name: 'platform-finance-receivables',
        component: () => import('@/features/finance/pages/ReceivablesPage.vue'),
        meta: { title: 'Piutang Usaha', permissions: ['platform.finance.arap.read'] },
      },
      {
        path: 'finance/payables',
        name: 'platform-finance-payables',
        component: () => import('@/features/finance/pages/PayablesPage.vue'),
        meta: { title: 'Utang Usaha', permissions: ['platform.finance.arap.read'] },
      },
      {
        path: 'finance/fixed-assets',
        name: 'platform-finance-fixed-assets',
        component: () => import('@/features/finance/pages/FixedAssetsPage.vue'),
        meta: { title: 'Aset Tetap', permissions: ['platform.finance.asset.read'] },
      },
      {
        path: 'finance/fixed-assets/:id',
        name: 'platform-finance-fixed-asset-detail',
        component: () => import('@/features/finance/pages/FixedAssetDetailPage.vue'),
        meta: { title: 'Detail Aset Tetap', permissions: ['platform.finance.asset.read'] },
      },
      {
        path: 'finance/tax-transactions',
        name: 'platform-finance-tax-transactions',
        component: () => import('@/features/finance/pages/TaxTransactionsPage.vue'),
        meta: { title: 'Transaksi Pajak', permissions: ['platform.finance.tax.read'] },
      },
      {
        path: 'finance/reports/tax-summary',
        name: 'platform-finance-tax-summary',
        component: () => import('@/features/finance/pages/TaxSummaryReportPage.vue'),
        meta: { title: 'Ringkasan Pajak', permissions: ['platform.finance.tax.read'] },
      },
    ],
  },
  {
    path: '/landing-preview/:slug',
    name: 'landing-preview',
    component: () => import('@/features/landing/renderer/pages/LandingPreviewPage.vue'),
    meta: { title: 'Landing Preview', requiresAuth: true },
  },
  {
    // Isi iframe preview galeri template (lebar iframe = lebar perangkat).
    path: '/landing-template-preview/:id',
    name: 'landing-template-preview',
    component: () => import('@/features/landing/renderer/pages/LandingTemplatePreviewPage.vue'),
    meta: { title: 'Preview Template', requiresAuth: true },
  },
  {
    // WYSIWYG canvas iframe host for the FROZEN legacy section builder. Rendered
    // inside an <iframe> by LegacySectionBuilderPage; drives its section list
    // over postMessage. GrapesJS pages use GrapesPageFrame instead.
    path: '/landing-canvas/:pageId',
    name: 'landing-canvas',
    component: () => import('@/features/landing/renderer/pages/LandingCanvasFramePage.vue'),
    meta: { title: 'Landing Canvas', requiresAuth: true },
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/views/NotFoundPage.vue'),
    meta: { title: 'Halaman Tidak Ditemukan' },
  },
]

// Izin route platform diturunkan dari menu agar item menu dan guard route tidak bisa berbeda.
function applyPlatformRoutePermissions(list: RouteRecordRaw[]) {
  for (const record of list) {
    const name = typeof record.name === 'string' ? record.name : undefined
    const mapped = name ? platformRoutePermissions[name] : undefined
    if (mapped) record.meta = { ...record.meta, permissions: [mapped].flat() }
    if (record.children) applyPlatformRoutePermissions(record.children)
  }
}
applyPlatformRoutePermissions(routes.filter((r) => r.path === '/platform'))

export const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

router.beforeEach(authGuard)
router.beforeEach(guestGuard)
router.beforeEach(tenantGuard)
router.beforeEach(permissionGuard)

const NOINDEX_PREFIXES = ['/app', '/platform', '/auth', '/checkout', '/isolir', '/preview']

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} | ${env.VITE_APP_NAME}` : env.VITE_APP_NAME
  const isPrivate =
    Boolean(to.meta.requiresAuth) ||
    NOINDEX_PREFIXES.some((prefix) => to.path === prefix || to.path.startsWith(`${prefix}/`))
  if (isPrivate) {
    clearDynamicJsonLd()
    setRobotsMeta('noindex, nofollow')
  }
})
