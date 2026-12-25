<script setup lang="ts">
import LegalPageShell from '../components/LegalPageShell.vue'

const emit = defineEmits<{
  (event: 'landing-header-mode', mode: 'section' | 'layout'): void
}>()
</script>

<template>
  <LegalPageShell
    title="Syarat & Ketentuan Layanan"
    updated-at="24 Desember 2026"
    doc-version="1.1"
    summary="Ketentuan resmi penggunaan platform Zyad Cloud, aktivasi layanan, penagihan, hak & kewajiban pelanggan, serta penyelesaian sengketa."
    @landing-header-mode="emit('landing-header-mode', $event)"
  >
    <p>
      Dokumen ini mengatur penggunaan layanan <strong>Zyad Cloud</strong>, yaitu platform berbasis
      Software as a Service (SaaS) untuk pembuatan dan pengelolaan landing page, company profile,
      konten digital, media, domain/subdomain, dan fitur pendukung lain yang disediakan oleh Zyad
      Cloud. Layanan ini dimiliki dan dioperasikan oleh
      <strong>PT Zyad Technovation Indonesia</strong>, beralamat di Desa Lumpang, Kec. Karanganyar,
      Kab. Purbalingga, Jawa Tengah.
    </p>
    <p>
      Dengan membuat akun, memilih paket, melakukan pembayaran, mengakses dashboard, mengunggah
      konten, menggunakan domain/subdomain, atau menggunakan layanan Zyad Cloud dalam bentuk apa
      pun, Pelanggan dianggap telah membaca, memahami, dan menyetujui Syarat dan Ketentuan ini.
    </p>

    <h2>1. Definisi</h2>
    <ul>
      <li>
        <strong>Zyad Cloud</strong> adalah layanan SaaS yang menyediakan fasilitas pembuatan,
        pengelolaan, dan publikasi landing page/company profile serta fitur terkait.
      </li>
      <li>
        <strong>Merchant</strong> adalah pihak pengelola Zyad Cloud yang menerima pembayaran dari
        Pelanggan atas penggunaan layanan.
      </li>
      <li>
        <strong>Pelanggan</strong> adalah individu, UMKM, organisasi, komunitas, perusahaan, atau
        pihak lain yang mendaftar dan menggunakan layanan Zyad Cloud.
      </li>
      <li>
        <strong>Akun</strong> adalah identitas akses Pelanggan pada platform Zyad Cloud yang
        digunakan untuk mengelola layanan.
      </li>
      <li>
        <strong>Layanan</strong> mencakup dashboard, landing page, company profile, manajemen
        konten, media, domain/subdomain, template, form, statistik, dukungan teknis, dan fitur lain
        yang tersedia.
      </li>
      <li>
        <strong>Konten Pelanggan</strong> adalah seluruh data, teks, gambar, logo, file, tautan,
        informasi bisnis, media, halaman, domain, dan materi lain yang dibuat, diunggah, disimpan,
        atau dipublikasikan oleh Pelanggan melalui Zyad Cloud.
      </li>
      <li>
        <strong>DOKU</strong> adalah penyedia payment gateway yang dapat digunakan oleh Merchant
        untuk menerima pembayaran dari Pelanggan. Pelanggan Zyad Cloud tidak memperoleh akses
        sebagai merchant DOKU dan tidak memperoleh hak untuk menjual ulang layanan payment channel
        DOKU.
      </li>
    </ul>

    <h2>2. Ruang Lingkup Layanan</h2>
    <p>
      Zyad Cloud menyediakan platform untuk membantu Pelanggan membuat dan mengelola kehadiran
      digital secara lebih mudah. Layanan dapat mencakup fitur berikut, bergantung pada paket yang
      dipilih:
    </p>
    <ul>
      <li>pembuatan dan pengelolaan landing page atau company profile;</li>
      <li>
        pengelolaan profil bisnis, organisasi, produk, layanan, alamat, kontak, dan tautan
        komunikasi;
      </li>
      <li>pengelolaan banner, section halaman, menu navigasi, footer, dan komponen konten lain;</li>
      <li>penggunaan template atau komponen halaman yang disediakan Zyad Cloud;</li>
      <li>unggah dan pengelolaan media/file sesuai batas kapasitas paket;</li>
      <li>pengaturan subdomain standar dan/atau custom domain sesuai paket;</li>
      <li>akses dashboard Pelanggan untuk mengelola konten secara mandiri;</li>
      <li>
        fitur tambahan seperti form, katalog sederhana, tautan WhatsApp, statistik dasar, atau
        integrasi lain apabila tersedia.
      </li>
    </ul>
    <p>
      Zyad Cloud berhak menambah, mengubah, membatasi, mengganti, atau menghentikan fitur tertentu
      dengan pemberitahuan yang wajar apabila perubahan tersebut diperlukan untuk peningkatan
      layanan, keamanan, kepatuhan, atau alasan operasional.
    </p>

    <h2>3. Target Pengguna</h2>
    <p>
      Layanan Zyad Cloud ditujukan untuk pengguna yang membutuhkan landing page, company profile,
      atau halaman informasi digital yang mudah dikelola, meliputi: UMKM dan pelaku usaha;
      perusahaan kecil dan menengah; organisasi, komunitas, dan lembaga; individu profesional,
      kreator, atau freelancer; serta pihak lain yang membutuhkan halaman informasi bisnis atau
      organisasi secara legal.
    </p>
    <p>
      Zyad Cloud tidak ditujukan untuk pihak yang bermaksud menggunakan layanan untuk aktivitas
      ilegal, penipuan, penyamaran identitas, phishing, perjudian online, penyebaran malware, atau
      aktivitas lain yang melanggar hukum.
    </p>

    <h2>4. Registrasi dan Aktivasi Akun</h2>
    <p>
      Untuk menggunakan layanan, Pelanggan wajib melakukan registrasi dan memberikan informasi yang
      benar, akurat, lengkap, dan terbaru. Zyad Cloud berhak meminta verifikasi tambahan apabila
      terdapat indikasi risiko, informasi tidak lengkap, aktivitas mencurigakan, permintaan dari
      mitra pembayaran, atau kebutuhan kepatuhan lainnya.
    </p>
    <p>Alur umum registrasi dan aktivasi layanan adalah sebagai berikut:</p>
    <ol>
      <li>Pelanggan mendaftar melalui platform Zyad Cloud.</li>
      <li>Pelanggan melengkapi data akun dan informasi bisnis/organisasi.</li>
      <li>Pelanggan memilih paket layanan yang tersedia.</li>
      <li>Sistem menampilkan detail paket, periode layanan, biaya, dan tagihan.</li>
      <li>Pelanggan melakukan pembayaran melalui metode pembayaran yang tersedia.</li>
      <li>
        Setelah pembayaran berhasil diverifikasi, layanan diaktifkan sesuai paket yang dipilih.
      </li>
      <li>Pelanggan dapat menggunakan dashboard untuk mengelola konten dan pengaturan layanan.</li>
    </ol>
    <p>
      Pelanggan bertanggung jawab menjaga keamanan akun, termasuk email, password, akses
      administrator, dan perangkat yang digunakan. Setiap aktivitas yang dilakukan melalui akun
      Pelanggan dianggap sebagai aktivitas Pelanggan, kecuali dapat dibuktikan sebaliknya.
    </p>

    <h2>5. Paket, Biaya, dan Periode Layanan</h2>
    <p>
      Zyad Cloud dapat menyediakan beberapa paket layanan dengan perbedaan pada jumlah halaman,
      kapasitas penyimpanan, template, custom domain, fitur admin, dukungan teknis, statistik,
      integrasi, dan batas penggunaan lainnya. Informasi paket, fitur, harga, periode berlangganan,
      biaya tambahan, dan ketentuan promosi ditampilkan pada halaman layanan, invoice, penawaran
      resmi, atau media komunikasi resmi Zyad Cloud. Apabila terdapat perbedaan antara informasi
      promosi dan invoice resmi, maka ketentuan pada invoice atau konfirmasi resmi terbaru yang
      berlaku.
    </p>
    <p>
      Zyad Cloud berhak mengubah harga atau paket layanan untuk periode berikutnya dengan
      pemberitahuan kepada Pelanggan. Perubahan harga tidak berlaku surut terhadap periode layanan
      yang sudah dibayar, kecuali disepakati lain secara tertulis.
    </p>

    <h2>6. Pembayaran melalui Payment Gateway</h2>
    <p>
      Pembayaran layanan Zyad Cloud dapat diproses melalui payment gateway, termasuk
      <strong>DOKU</strong>, sesuai metode pembayaran yang tersedia pada saat transaksi. Penggunaan
      kanal pembayaran mengikuti ketentuan penyedia payment gateway, bank, e-wallet, virtual
      account, kartu, gerai pembayaran, atau penyedia metode pembayaran lain yang terlibat dalam
      transaksi.
    </p>
    <p>
      Pelanggan Zyad Cloud tidak memperoleh akses sebagai merchant DOKU, tidak memperoleh dashboard
      merchant DOKU, tidak memperoleh hak untuk memproses pembayaran pihak ketiga melalui DOKU, dan
      tidak diperbolehkan menjual ulang, menyewakan, atau mengatasnamakan payment channel DOKU
      sebagai layanan milik Pelanggan.
    </p>
    <p>
      Layanan akan diaktifkan setelah pembayaran berhasil dikonfirmasi oleh sistem, payment gateway,
      atau proses verifikasi internal Zyad Cloud. Dalam kondisi tertentu, aktivasi dapat memerlukan
      waktu tambahan akibat proses settlement, validasi risiko, gangguan sistem, atau pemeriksaan
      manual.
    </p>

    <h2>7. Perpanjangan, Auto-Renewal, dan Penagihan</h2>
    <p>
      Pada tahap awal, perpanjangan layanan dilakukan berdasarkan invoice atau tagihan per periode
      berlangganan. Apabila di kemudian hari Zyad Cloud menyediakan fitur auto-renewal atau
      subscription otomatis, fitur tersebut hanya akan diterapkan berdasarkan persetujuan Pelanggan
      dan mengikuti ketentuan penyedia payment gateway yang digunakan.
    </p>
    <p>
      Apabila pembayaran perpanjangan gagal, terlambat, dibatalkan, atau tidak dapat diverifikasi,
      Zyad Cloud berhak membatasi, menangguhkan, atau menonaktifkan layanan sampai pembayaran
      berhasil dilakukan.
    </p>

    <h2>8. Kebijakan Refund dan Pembatalan</h2>
    <p>
      Kecuali dinyatakan lain dalam penawaran resmi, biaya layanan yang telah dibayarkan bersifat
      tidak dapat dikembalikan apabila layanan telah aktif atau telah digunakan oleh Pelanggan.
      Namun, Zyad Cloud dapat mempertimbangkan pengembalian dana secara kasus per kasus apabila
      terjadi pembayaran ganda, kesalahan nominal yang terverifikasi, kegagalan aktivasi karena
      kesalahan sistem Zyad Cloud, atau kondisi lain yang secara wajar dianggap layak untuk
      diproses. Ketentuan selengkapnya diatur dalam
      <RouterLink to="/legal/refund" class="text-primary underline">Kebijakan Refund</RouterLink>.
    </p>
    <p>
      Biaya administrasi, biaya payment gateway, biaya bank, atau biaya pihak ketiga lain dapat
      dipotong dari nilai refund apabila berlaku dan diperbolehkan oleh ketentuan yang relevan.
    </p>

    <h2>9. Hak dan Kewajiban Pelanggan</h2>
    <p>
      Pelanggan berhak menggunakan layanan sesuai paket yang dipilih, mengelola konten melalui
      dashboard, mendapatkan akses ke fitur yang tersedia, dan memperoleh dukungan teknis sesuai
      tingkat layanan yang berlaku. Pelanggan berkewajiban untuk:
    </p>
    <ul>
      <li>memberikan data yang benar, akurat, dan tidak menyesatkan;</li>
      <li>menjaga keamanan akun dan akses administrator;</li>
      <li>memastikan seluruh Konten Pelanggan legal dan tidak melanggar hak pihak lain;</li>
      <li>tidak menggunakan layanan untuk aktivitas ilegal atau merugikan pihak lain;</li>
      <li>membayar biaya layanan tepat waktu;</li>
      <li>
        mematuhi Syarat dan Ketentuan,
        <RouterLink to="/legal/privacy" class="text-primary underline">Privacy Policy</RouterLink>,
        <RouterLink to="/legal/aup" class="text-primary underline">Acceptable Use Policy</RouterLink
        >, dan kebijakan lain yang berlaku;
      </li>
      <li>
        segera melaporkan kepada Zyad Cloud apabila mengetahui adanya akses tidak sah, kebocoran
        kredensial, atau penyalahgunaan layanan.
      </li>
    </ul>

    <h2>10. Konten Pelanggan dan Hak Kekayaan Intelektual</h2>
    <p>
      Pelanggan tetap memiliki hak atas Konten Pelanggan yang dibuat atau diunggah ke Zyad Cloud,
      sepanjang Pelanggan memang memiliki hak yang sah atas konten tersebut. Dengan menggunakan
      layanan, Pelanggan memberikan izin kepada Zyad Cloud untuk menyimpan, memproses, menampilkan,
      menyalin sementara, mengirimkan, mencadangkan, dan melakukan tindakan teknis lain atas Konten
      Pelanggan sepanjang diperlukan untuk menyediakan layanan.
    </p>
    <p>
      Pelanggan menjamin bahwa Konten Pelanggan tidak melanggar hak cipta, merek dagang, rahasia
      dagang, hak privasi, hak publisitas, hak kekayaan intelektual, atau hak pihak ketiga lainnya.
      Pelanggan bertanggung jawab penuh atas klaim, tuntutan, kerugian, atau konsekuensi hukum yang
      timbul dari Konten Pelanggan.
    </p>
    <p>
      Seluruh sistem, desain platform, kode sumber, template bawaan, dokumentasi, nama layanan,
      merek, logo, fitur, dan komponen teknologi Zyad Cloud merupakan milik Zyad Cloud atau pemberi
      lisensinya, kecuali dinyatakan lain. Pelanggan tidak memperoleh hak kepemilikan atas teknologi
      Zyad Cloud selain hak terbatas untuk menggunakan layanan selama periode berlangganan yang
      aktif.
    </p>

    <h2>11. Domain, Subdomain, dan Publikasi Halaman</h2>
    <p>
      Zyad Cloud dapat menyediakan subdomain standar dan/atau mendukung custom domain sesuai paket.
      Pelanggan bertanggung jawab memastikan bahwa domain yang digunakan adalah milik Pelanggan atau
      digunakan dengan izin yang sah. Untuk custom domain, Pelanggan dapat diminta melakukan
      konfigurasi DNS, verifikasi kepemilikan domain, atau langkah teknis lain. Zyad Cloud tidak
      bertanggung jawab atas gangguan yang disebabkan oleh kesalahan konfigurasi DNS, registrar,
      hosting pihak ketiga, propagasi DNS, atau perubahan yang dilakukan di luar kendali Zyad Cloud.
    </p>
    <p>
      Zyad Cloud berhak menolak, membatasi, atau mencabut penggunaan domain/subdomain yang
      menyerupai merek pihak lain, digunakan untuk penipuan, melanggar hukum, menyesatkan publik,
      atau melanggar kebijakan penggunaan layanan.
    </p>

    <h2>12. Larangan Penggunaan Layanan</h2>
    <p>
      Pelanggan dilarang menggunakan Zyad Cloud untuk aktivitas yang melanggar hukum, merugikan
      pihak lain, atau berisiko tinggi terhadap keamanan dan reputasi platform. Larangan ini
      dijelaskan lebih rinci dalam
      <RouterLink to="/legal/aup" class="text-primary underline">Acceptable Use Policy</RouterLink>.
      Aktivitas yang dilarang mencakup, namun tidak terbatas pada:
    </p>
    <ul>
      <li>
        phishing, spoofing, social engineering, impersonation, atau upaya memperoleh data sensitif
        secara tidak sah;
      </li>
      <li>penipuan, investasi ilegal, skema ponzi, money game, atau promosi yang menyesatkan;</li>
      <li>
        perjudian online, taruhan, aktivitas terkait kasino, atau aktivitas sejenis yang melanggar
        ketentuan hukum;
      </li>
      <li>
        penyebaran malware, virus, ransomware, spyware, botnet, exploit, atau tautan berbahaya;
      </li>
      <li>
        konten yang melanggar hukum, mengandung ujaran kebencian, kekerasan ekstrem, eksploitasi
        anak, atau pornografi ilegal;
      </li>
      <li>pelanggaran hak cipta, merek, hak kekayaan intelektual, atau hak privasi pihak lain;</li>
      <li>pengumpulan data pribadi tanpa dasar yang sah atau tanpa pemberitahuan yang memadai;</li>
      <li>
        spam, scraping, aktivitas otomatis berlebihan, atau tindakan yang mengganggu stabilitas
        layanan;
      </li>
      <li>
        penjualan barang/jasa ilegal, barang palsu, obat terlarang, senjata ilegal, atau barang yang
        dibatasi oleh hukum;
      </li>
      <li>
        aktivitas lain yang menurut penilaian wajar Zyad Cloud dapat merugikan pengguna, publik,
        mitra pembayaran, penyedia infrastruktur, atau reputasi layanan.
      </li>
    </ul>

    <h2>13. Penanganan Penyalahgunaan dan Pelanggaran</h2>
    <p>
      Zyad Cloud dapat melakukan pemeriksaan terhadap akun, halaman, domain, transaksi, atau Konten
      Pelanggan apabila terdapat laporan, indikasi risiko, aktivitas mencurigakan, permintaan dari
      mitra pembayaran, permintaan penyedia infrastruktur, atau kewajiban hukum. Apabila ditemukan
      dugaan pelanggaran, Zyad Cloud dapat mengambil tindakan sementara atau permanen, termasuk:
      meminta klarifikasi atau dokumen pendukung; menurunkan atau menyembunyikan konten; membatasi
      fitur tertentu; menonaktifkan landing page, domain, atau subdomain terkait; menangguhkan akun
      untuk sementara; menghapus konten atau akun yang terbukti melanggar; menolak transaksi atau
      permintaan aktivasi layanan; serta melaporkan aktivitas kepada pihak berwenang apabila
      diperlukan oleh hukum.
    </p>
    <p>
      Pelanggan dapat mengajukan keberatan atau klarifikasi melalui kontak resmi Zyad Cloud. Namun,
      Zyad Cloud berhak tetap mempertahankan pembatasan apabila diperlukan untuk keamanan,
      kepatuhan, perlindungan pengguna, atau pencegahan kerugian lebih lanjut.
    </p>

    <h2>14. Keamanan, Audit Log, dan Pemantauan Risiko</h2>
    <p>
      Zyad Cloud dapat menerapkan langkah keamanan seperti autentikasi akun, pembatasan akses,
      pencatatan aktivitas, validasi domain, pemantauan anomali, backup, dan pemeriksaan manual pada
      kasus tertentu. Pelanggan memahami bahwa tidak ada sistem elektronik yang sepenuhnya bebas
      risiko. Zyad Cloud akan berupaya secara wajar untuk menjaga keamanan layanan, tetapi Pelanggan
      tetap bertanggung jawab atas keamanan akun, perangkat, jaringan, dan konten yang dikelola
      sendiri.
    </p>

    <h2>15. Data Pribadi dan Privasi</h2>
    <p>
      Pengumpulan, penggunaan, penyimpanan, pengungkapan, dan perlindungan data pribadi Pelanggan
      diatur lebih lanjut dalam
      <RouterLink to="/legal/privacy" class="text-primary underline">Privacy Policy</RouterLink>
      Zyad Cloud. Dengan menggunakan layanan, Pelanggan menyetujui pemrosesan data pribadi sesuai
      Privacy Policy tersebut. Apabila Pelanggan mengumpulkan data dari pengunjung halaman,
      Pelanggan bertanggung jawab menyediakan pemberitahuan privasi yang memadai kepada pengunjung
      tersebut.
    </p>

    <h2>16. Ketersediaan Layanan dan Pemeliharaan</h2>
    <p>
      Zyad Cloud berupaya menyediakan layanan secara stabil dan berkelanjutan. Namun, layanan dapat
      mengalami gangguan, pembatasan, atau downtime akibat pemeliharaan sistem, pembaruan fitur,
      gangguan internet, gangguan penyedia infrastruktur, serangan keamanan, force majeure, atau
      sebab lain di luar kendali wajar Zyad Cloud. Untuk pemeliharaan yang berdampak signifikan,
      Zyad Cloud akan berupaya memberikan pemberitahuan yang wajar apabila memungkinkan.
    </p>

    <h2>17. Batasan Tanggung Jawab</h2>
    <p>
      Sepanjang diperbolehkan oleh hukum yang berlaku, Zyad Cloud tidak bertanggung jawab atas
      kerugian tidak langsung, kehilangan keuntungan, kehilangan peluang bisnis, kerusakan reputasi,
      kehilangan data akibat kelalaian Pelanggan, kegagalan pihak ketiga, atau penggunaan layanan
      yang melanggar ketentuan. Zyad Cloud tidak bertanggung jawab atas isi, legalitas, akurasi,
      klaim, promosi, produk, atau layanan yang dipublikasikan oleh Pelanggan melalui landing page.
    </p>
    <p>
      Dalam hal Zyad Cloud terbukti bertanggung jawab atas kerugian langsung, batas maksimum
      tanggung jawab Zyad Cloud dibatasi sebesar biaya layanan yang dibayarkan Pelanggan kepada Zyad
      Cloud untuk periode layanan aktif terkait, kecuali diwajibkan lain oleh hukum yang berlaku.
    </p>

    <h2>18. Pengakhiran Layanan</h2>
    <p>
      Pelanggan dapat menghentikan penggunaan layanan dengan tidak memperpanjang paket atau
      mengajukan permintaan penutupan akun melalui kontak resmi. Zyad Cloud dapat mengakhiri atau
      menangguhkan layanan apabila Pelanggan melanggar ketentuan, tidak melakukan pembayaran,
      memberikan data palsu, melakukan penyalahgunaan, atau menimbulkan risiko hukum, keamanan, atau
      reputasi. Setelah layanan berakhir, akses Pelanggan ke dashboard, halaman publik, media,
      domain, atau fitur tertentu dapat dibatasi atau dinonaktifkan. Zyad Cloud dapat menyimpan data
      tertentu selama periode yang diperlukan untuk kepentingan administrasi, audit, keamanan,
      penyelesaian sengketa, kepatuhan hukum, atau sesuai Privacy Policy.
    </p>

    <h2>19. Perubahan Ketentuan</h2>
    <p>
      Zyad Cloud dapat memperbarui Syarat dan Ketentuan ini dari waktu ke waktu untuk menyesuaikan
      layanan, fitur, harga, kebijakan keamanan, ketentuan hukum, arahan mitra pembayaran, atau
      kebutuhan operasional lainnya. Versi terbaru berlaku sejak tanggal efektif yang dicantumkan.
      Penggunaan layanan setelah perubahan berlaku dianggap sebagai persetujuan Pelanggan terhadap
      versi terbaru. Apabila Pelanggan tidak setuju dengan perubahan, Pelanggan dapat menghentikan
      penggunaan layanan sesuai ketentuan pengakhiran layanan.
    </p>

    <h2>20. Hukum yang Berlaku dan Penyelesaian Sengketa</h2>
    <p>
      Syarat dan Ketentuan ini diatur dan ditafsirkan berdasarkan hukum Republik Indonesia. Setiap
      perselisihan akan diupayakan terlebih dahulu untuk diselesaikan secara musyawarah melalui
      komunikasi resmi antara Pelanggan dan Zyad Cloud. Apabila penyelesaian secara musyawarah tidak
      tercapai, sengketa dapat diselesaikan melalui forum penyelesaian sengketa yang berwenang
      sesuai ketentuan hukum yang berlaku di Indonesia, kecuali para pihak menyepakati mekanisme
      lain secara tertulis.
    </p>

    <h2>21. Kontak Resmi</h2>
    <ul>
      <li>
        Email dukungan:
        <a href="mailto:yulianto@zyad.cloud">yulianto@zyad.cloud</a>
      </li>
      <li>
        Email pelaporan abuse:
        <a href="mailto:yulianto@zyad.cloud">yulianto@zyad.cloud</a>
      </li>
      <li>
        WhatsApp resmi:
        <a href="https://wa.me/6289656144397" target="_blank" rel="noopener noreferrer"
          >+62 89656144397</a
        >
      </li>
      <li>Website: <a href="https://zyad.cloud">https://zyad.cloud</a></li>
      <li>Alamat merchant: Desa Lumpang, Kec. Karanganyar, Kab. Purbalingga, Jawa Tengah</li>
    </ul>
    <p>
      Laporan penyalahgunaan sebaiknya menyertakan URL halaman, domain/subdomain, tangkapan layar,
      bukti pendukung, kronologi singkat, dan informasi kontak pelapor agar dapat ditindaklanjuti
      secara lebih cepat.
    </p>

    <h2>22. Persetujuan Pelanggan</h2>
    <p>
      Dengan menggunakan Zyad Cloud, Pelanggan menyatakan bahwa Pelanggan telah membaca, memahami,
      dan menyetujui seluruh isi Syarat dan Ketentuan ini, termasuk kebijakan lain yang dirujuk di
      dalamnya seperti
      <RouterLink to="/legal/privacy" class="text-primary underline">Privacy Policy</RouterLink>
      dan
      <RouterLink to="/legal/aup" class="text-primary underline">Acceptable Use Policy</RouterLink>.
    </p>
  </LegalPageShell>
</template>
