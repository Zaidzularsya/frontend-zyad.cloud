import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath, URL } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig, loadEnv, type Plugin } from 'vite'

function resolveSiteOrigin(apiBaseUrl?: string): string {
  if (!apiBaseUrl) return 'https://zyad.cloud'
  try {
    const parsed = new URL(apiBaseUrl)
    const labels = parsed.hostname.split('.')
    const apex =
      labels.length > 2 && labels[0] === 'api' ? labels.slice(1).join('.') : parsed.hostname
    const portPart = parsed.port ? `:${parsed.port}` : ''
    return `${parsed.protocol}//${apex}${portPart}`
  } catch {
    return 'https://zyad.cloud'
  }
}

/**
 * Generates dist/perusahaan-seo.html from the built dist/index.html with host-aware
 * Open Graph, Twitter Card, canonical, and ProfessionalService JSON-LD metadata for
 * /perusahaan so non-JS link preview crawlers (Threads, WhatsApp, LinkedIn, Telegram, X)
 * always load og-perusahaan.png from the active environment host (zyad.online on DEV,
 * zyad.cloud on Prod).
 */
function emitPerusahaanSeoHtml(siteOrigin: string): Plugin {
  let outDir = 'dist'
  return {
    name: 'emit-perusahaan-seo-html',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir
    },
    closeBundle() {
      const indexPath = resolve(outDir, 'index.html')
      let html: string
      try {
        html = readFileSync(indexPath, 'utf8')
      } catch {
        return
      }

      const title =
        'Jasa IT Solution, System Development &amp; Arsitektur Sistem | PT Zyad Technovation Indonesia'
      const desc =
        'PT Zyad Technovation Indonesia (NIB 1707240085533) melayani jasa IT solution, pengembangan sistem custom, arsitektur sistem, integrasi API, DevOps, dan freelance senior fullstack engineer (Go, Vue 3, PostgreSQL).'
      const ogImage = `${siteOrigin}/branding/og-perusahaan.png`
      const logoUrl = `${siteOrigin}/branding/zyad-logo-dark.svg`
      const ogAlt =
        'PT Zyad Technovation Indonesia - Jasa IT Solution, System Development, dan Arsitektur Sistem'
      const canonical = `${siteOrigin}/perusahaan`

      const jsonLd = JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'ProfessionalService',
        '@id': `${canonical}#service`,
        name: 'PT Zyad Technovation Indonesia',
        alternateName: 'Zyad Technovation',
        url: canonical,
        image: ogImage,
        logo: logoUrl,
        description: desc,
        email: 'yulianto@zyad.cloud',
        telephone: '+62-896-5614-4397',
        identifier: {
          '@type': 'PropertyValue',
          name: 'NIB',
          value: '1707240085533',
        },
        address: {
          '@type': 'PostalAddress',
          streetAddress: 'Desa Lumpang, Kec. Karanganyar',
          addressLocality: 'Purbalingga',
          addressRegion: 'Jawa Tengah',
          addressCountry: 'ID',
        },
        areaServed: {
          '@type': 'Country',
          name: 'Indonesia',
        },
      })

      html = html
        .replace(/<title>[\s\S]*?<\/title>/, `<title>${title}</title>`)
        .replace(
          /<meta\s+name="description"[\s\S]*?\/>/,
          `<meta name="description" content="${desc}" />`,
        )
        .replace(
          /<link\s+rel="canonical"[\s\S]*?\/>/,
          `<link rel="canonical" href="${canonical}" />`,
        )
        .replace(
          /<meta\s+property="og:site_name"[\s\S]*?\/>/,
          `<meta property="og:site_name" content="PT Zyad Technovation Indonesia" />`,
        )
        .replace(
          /<meta\s+property="og:title"[\s\S]*?\/>/,
          `<meta property="og:title" content="${title}" />`,
        )
        .replace(
          /<meta\s+property="og:description"[\s\S]*?\/>/,
          `<meta property="og:description" content="${desc}" />`,
        )
        .replace(
          /<meta\s+property="og:url"[\s\S]*?\/>/,
          `<meta property="og:url" content="${canonical}" />`,
        )
        .replace(
          /<meta\s+property="og:image"\s+content="[^"]*"\s*\/>/,
          `<meta property="og:image" content="${ogImage}" />\n    <meta property="og:image:secure_url" content="${ogImage}" />\n    <meta property="og:image:type" content="image/png" />`,
        )
        .replace(
          /<meta\s+property="og:image:alt"[\s\S]*?\/>/,
          `<meta property="og:image:alt" content="${ogAlt}" />`,
        )
        .replace(
          /<meta\s+name="twitter:title"[\s\S]*?\/>/,
          `<meta name="twitter:title" content="${title}" />`,
        )
        .replace(
          /<meta\s+name="twitter:description"[\s\S]*?\/>/,
          `<meta name="twitter:description" content="${desc}" />`,
        )
        .replace(
          /<meta\s+name="twitter:image"[\s\S]*?\/>/,
          `<meta name="twitter:image" content="${ogImage}" />`,
        )
        .replace(
          /<script type="application\/ld\+json" data-zyad-seo-default-ld>[\s\S]*?<\/script>/,
          `<script type="application/ld+json" data-zyad-seo-default-ld>${jsonLd}</script>`,
        )

      writeFileSync(resolve(outDir, 'perusahaan-seo.html'), html, 'utf8')
    },
  }
}

export default defineConfig(({ mode }) => {
  const loaded = loadEnv(mode, process.cwd(), 'VITE_')
  const apiBase = process.env.VITE_API_BASE_URL || loaded.VITE_API_BASE_URL
  const siteOrigin = resolveSiteOrigin(apiBase)

  return {
    plugins: [vue(), tailwindcss(), emitPerusahaanSeoHtml(siteOrigin)],
    build: {
      // grapesjs (with backbone + codemirror + underscore) is ~1.1MB minified and
      // lands in its own chunk, loaded only on the authenticated builder route.
      chunkSizeWarningLimit: 1200,
      rollupOptions: {
        output: {
          manualChunks: {
            three: ['three'],
            grapesjs: ['grapesjs', 'grapesjs-blocks-basic'],
          },
        },
      },
    },
    // Pre-bundle ApexCharts' core + sub-entries together so the chart types
    // register on the same instance in dev (see LeadGrowthChart.vue).
    optimizeDeps: {
      include: ['apexcharts/core', 'apexcharts/area', 'apexcharts/bar'],
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: 5173,
      allowedHosts: ['.zyad.test', 'localhost', '127.0.0.1'],

      hmr: {
        host: 'app.zyad.test',
        protocol: 'ws',
      },
    },
  }
})
