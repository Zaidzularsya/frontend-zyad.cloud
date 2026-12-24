import {
  btnOutline,
  btnPrimary,
  CONTAINER,
  CONTAINER_NARROW,
  COLOR,
  GRADIENT,
  icon,
  SECTION_PAD,
  SECTION_PAD_TIGHT,
  svgIcon,
  type GrapesBlockDef,
} from './tokens'

const whatsappCtaBlock = `
  <section style="padding:${SECTION_PAD_TIGHT};background:${COLOR.surface}">
    <div style="${CONTAINER_NARROW};padding:32px;border-radius:16px;background:#fff;border:1px solid ${COLOR.hairline};display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:20px">
      <div style="flex:1 1 280px">
        <p style="margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#047857">Respon Cepat</p>
        <h3 style="margin:0 0 8px;font-size:22px;font-weight:700;color:${COLOR.navy}">Butuh bantuan pilih paket?</h3>
        <p style="margin:0;font-size:14px;line-height:1.6;color:${COLOR.muted}">Hubungi tim kami langsung lewat WhatsApp untuk konsultasi cepat tanpa antre.</p>
      </div>
      <a href="https://wa.me/6281200000000?text=Halo%2C%20saya%20ingin%20konsultasi" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;padding:13px 22px;border-radius:10px;background:#059669;color:#fff;font-weight:700;font-size:14px;text-decoration:none;white-space:nowrap">${svgIcon('call', 16)}<span>Chat WhatsApp</span></a>
    </div>
  </section>`

const comparisonBlock = `
  <section style="padding:${SECTION_PAD};background:${COLOR.surface}">
    <div style="${CONTAINER};max-width:900px;overflow-x:auto">
      <h2 style="font-size:32px;font-weight:700;text-align:center;color:${COLOR.navy};margin:0 0 40px">Bandingkan paket</h2>
      <table style="width:100%;border-collapse:collapse;background:#fff;border-radius:16px;overflow:hidden">
        <thead>
          <tr style="text-align:left">
            <th style="padding:16px;border-bottom:1px solid ${COLOR.hairline};font-size:13px;color:${COLOR.muted}">Fitur</th>
            <th style="padding:16px;border-bottom:1px solid ${COLOR.hairline};font-size:14px;color:${COLOR.navy}">Starter</th>
            <th style="padding:16px;border-bottom:1px solid ${COLOR.hairline};font-size:14px;color:${COLOR.sky}">Growth</th>
            <th style="padding:16px;border-bottom:1px solid ${COLOR.hairline};font-size:14px;color:${COLOR.navy}">Scale</th>
          </tr>
        </thead>
        <tbody>
          ${['Pengguna', 'Penyimpanan', 'Dukungan prioritas']
            .map(
              (feature) => `
            <tr>
              <td style="padding:14px 16px;border-bottom:1px solid ${COLOR.hairline};font-size:14px;color:${COLOR.ink}">${feature}</td>
              <td style="padding:14px 16px;border-bottom:1px solid ${COLOR.hairline};text-align:center">${svgIcon('check')}</td>
              <td style="padding:14px 16px;border-bottom:1px solid ${COLOR.hairline};text-align:center;color:${COLOR.sky}">${svgIcon('check')}</td>
              <td style="padding:14px 16px;border-bottom:1px solid ${COLOR.hairline};text-align:center">${svgIcon('check')}</td>
            </tr>`,
            )
            .join('')}
        </tbody>
      </table>
    </div>
  </section>`

const ctaBlock = `
  <section style="padding:${SECTION_PAD_TIGHT};text-align:center;background:${GRADIENT};color:#fff">
    <div style="${CONTAINER_NARROW}">
      <h2 style="font-size:28px;font-weight:700;margin:0 0 12px">Siap mencoba?</h2>
      <p style="margin:0 0 24px;opacity:.92">Ajakan singkat untuk pengunjung mengambil tindakan.</p>
      <a href="#" style="display:inline-block;padding:14px 28px;border-radius:10px;background:#fff;color:${COLOR.navy};font-weight:700;text-decoration:none">Hubungi kami</a>
    </div>
  </section>`

const contactInfoBlock = `
  <section style="padding:${SECTION_PAD}">
    <div style="${CONTAINER};display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:24px;align-items:center">
      <div>
        <h2 style="font-size:28px;font-weight:700;color:${COLOR.navy};margin:0 0 12px">Hubungi kami</h2>
        <p style="margin:0 0 20px;color:${COLOR.muted}">Tim kami siap membantu pertanyaan Anda.</p>
        <p style="margin:0 0 10px;font-size:14px;color:${COLOR.ink};display:flex;align-items:center;gap:8px">${svgIcon('mail', 16)} halo@perusahaan.com</p>
        <p style="margin:0;font-size:14px;color:${COLOR.ink};display:flex;align-items:center;gap:8px">${svgIcon('call', 16)} +62 812-0000-0000</p>
      </div>
      <div style="padding:24px;border-radius:16px;background:${COLOR.surface};border:1px solid ${COLOR.hairline}">
        <p style="margin:0 0 8px;font-weight:700;color:${COLOR.navy}">Butuh formulir yang langsung masuk ke kotak masuk &amp; CRM?</p>
        <p style="margin:0 0 16px;font-size:14px;color:${COLOR.muted}">Tarik blok <strong>Form Konsultasi</strong> ke sini atau arahkan tombol ke WhatsApp Anda.</p>
        ${btnPrimary('Chat via WhatsApp', 'https://wa.me/6281200000000')}
      </div>
    </div>
  </section>`

const demoRequestBlock = `
  <section style="padding:${SECTION_PAD};background:${COLOR.surface};text-align:center">
    <div style="${CONTAINER_NARROW}">
      <h2 style="font-size:30px;font-weight:700;color:${COLOR.navy};margin:0 0 12px">Jadwalkan demo produk</h2>
      <p style="margin:0 0 28px;color:${COLOR.muted}">Lihat langsung bagaimana produk ini bekerja untuk bisnis Anda.</p>
      ${btnPrimary('Jadwalkan sekarang')}
    </div>
  </section>`

const downloadBlock = `
  <section style="padding:${SECTION_PAD};text-align:center">
    <div style="${CONTAINER_NARROW}">
      <h2 style="font-size:28px;font-weight:700;color:${COLOR.navy};margin:0 0 12px">Unduh aplikasinya</h2>
      <p style="margin:0 0 28px;color:${COLOR.muted}">Tersedia untuk desktop dan mobile.</p>
      <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap">
        ${btnOutline('App Store')}
        ${btnOutline('Google Play')}
      </div>
    </div>
  </section>`

export const CONVERSION_BLOCKS: GrapesBlockDef[] = [
  {
    id: 'tenant-pricing',
    label:
      'Pricing Manual<br><span style="font-weight:400;font-size:10px;color:#94a3b8">Tulis kartu harga sendiri</span>',
    category: 'Konversi & Harga',
    media: icon('price_change'),
    content: { type: 'zyad-pricing-plans' },
  },
  {
    id: 'conv-whatsapp-cta',
    label:
      'Kartu WhatsApp<br><span style="font-weight:400;font-size:10px;color:#94a3b8">Tombol chat langsung (klik tombol untuk ubah nomor)</span>',
    category: 'Konversi & Harga',
    media: icon('chat'),
    content: whatsappCtaBlock,
  },
  {
    id: 'conv-comparison',
    label: 'Comparison',
    category: 'Konversi & Harga',
    media: icon('rule'),
    content: comparisonBlock,
  },
  {
    id: 'conv-cta',
    label: 'Call to Action (CTA)',
    category: 'Konversi & Harga',
    media: icon('campaign'),
    content: ctaBlock,
  },
  {
    id: 'conv-contact',
    label: 'Info Kontak',
    category: 'Konversi & Harga',
    media: icon('contact_mail'),
    content: contactInfoBlock,
  },
  {
    id: 'conv-demo-request',
    label: 'Demo Request',
    category: 'Konversi & Harga',
    media: icon('calendar_month'),
    content: demoRequestBlock,
  },
  {
    id: 'conv-download',
    label: 'Download',
    category: 'Konversi & Harga',
    media: icon('download'),
    content: downloadBlock,
  },
]
