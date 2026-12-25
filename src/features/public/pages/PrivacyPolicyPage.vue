<script setup lang="ts">
import LegalPageShell from '../components/LegalPageShell.vue'

const emit = defineEmits<{
  (event: 'landing-header-mode', mode: 'section' | 'layout'): void
}>()
</script>

<template>
  <LegalPageShell
    title="Kebijakan Privasi"
    updated-at="24 Desember 2026"
    doc-version="1.1"
    summary="Penjelasan transparan mengenai cara Zyad Cloud mengumpulkan, memproses, menyimpan, dan melindungi data pribadi serta data operasional pelanggan."
    @landing-header-mode="emit('landing-header-mode', $event)"
  >
    <p>
      Kebijakan Privasi ini menjelaskan bagaimana <strong>Zyad Cloud</strong> mengumpulkan,
      menggunakan, menyimpan, melindungi, dan mengelola data pribadi pengguna layanan. Pemilik
      layanan: <strong>PT Zyad Technovation Indonesia</strong>.
    </p>

    <h2>1. Pendahuluan</h2>
    <p>
      Kebijakan Privasi ini berlaku untuk penggunaan layanan Zyad Cloud, yaitu platform SaaS
      berbasis cloud untuk pembuatan, pengelolaan, dan publikasi landing page, company profile,
      halaman informasi bisnis, serta fitur pendukung lain yang disediakan oleh Zyad Cloud. Dengan
      mendaftar, mengakses, menggunakan, atau berlangganan layanan Zyad Cloud, pengguna dianggap
      telah membaca dan memahami Kebijakan Privasi ini. Apabila pengguna tidak menyetujui ketentuan
      dalam Kebijakan Privasi ini, pengguna dapat menghentikan penggunaan layanan dan menghubungi
      Zyad Cloud untuk pengelolaan akun sesuai prosedur yang berlaku.
    </p>

    <h2>2. Definisi</h2>
    <ul>
      <li>
        <strong>Zyad Cloud</strong> adalah penyedia layanan SaaS yang menyediakan fasilitas
        pembuatan dan pengelolaan landing page/company profile berbasis cloud.
      </li>
      <li>
        <strong>Pengguna/Pelanggan</strong> adalah individu, UMKM, organisasi, komunitas, atau
        perusahaan yang mendaftar dan menggunakan layanan Zyad Cloud.
      </li>
      <li>
        <strong>Data Pribadi</strong> adalah setiap data tentang seseorang yang teridentifikasi atau
        dapat diidentifikasi, baik secara langsung maupun tidak langsung.
      </li>
      <li>
        <strong>Konten Pelanggan</strong> adalah data, teks, gambar, file, logo, informasi bisnis,
        domain, formulir, atau materi lain yang diunggah atau dikelola oleh pelanggan melalui
        layanan Zyad Cloud.
      </li>
      <li>
        <strong>Pengunjung Halaman</strong> adalah pihak yang mengakses landing page atau halaman
        publik milik pelanggan Zyad Cloud.
      </li>
      <li>
        <strong>Mitra Pemrosesan</strong> adalah pihak ketiga yang membantu operasional layanan,
        seperti payment gateway, penyedia hosting, penyimpanan data, email, analitik, keamanan, atau
        layanan pendukung lainnya.
      </li>
    </ul>

    <h2>3. Ruang Lingkup Kebijakan</h2>
    <p>
      Kebijakan Privasi ini mengatur pemrosesan data yang dilakukan oleh Zyad Cloud sehubungan
      dengan:
    </p>
    <ul>
      <li>registrasi dan pengelolaan akun pelanggan;</li>
      <li>pemilihan paket, pembayaran, invoice, dan aktivasi layanan;</li>
      <li>pengelolaan landing page, media, domain, subdomain, formulir, dan konten pelanggan;</li>
      <li>penggunaan dashboard, fitur admin, dan fitur pelanggan;</li>
      <li>komunikasi layanan, dukungan pelanggan, keamanan, dan investigasi penyalahgunaan;</li>
      <li>akses pengunjung ke halaman publik milik pelanggan.</li>
    </ul>
    <p>
      Kebijakan ini tidak mengatur praktik privasi website, aplikasi, atau layanan pihak ketiga yang
      tidak dikendalikan oleh Zyad Cloud, meskipun tautannya dapat muncul pada halaman pelanggan.
    </p>

    <h2>4. Jenis Data yang Dikumpulkan</h2>
    <p>
      <strong>4.1 Data Akun dan Identitas</strong> — nama lengkap atau nama penanggung jawab; alamat
      email; nomor telepon atau WhatsApp; nama bisnis, organisasi, atau perusahaan; alamat atau
      domisili bisnis apabila diperlukan; data login, peran pengguna, status akun, dan pengaturan
      akun.
    </p>
    <p>
      <strong>4.2 Data Bisnis dan Layanan</strong> — informasi profil bisnis atau organisasi;
      deskripsi layanan, alamat, kontak, logo, gambar, banner, dan materi promosi; data domain,
      subdomain, slug halaman, template, menu, footer, dan konfigurasi landing page; konten yang
      diunggah pelanggan, termasuk teks, gambar, file, dokumen, dan media pendukung.
    </p>
    <p>
      <strong>4.3 Data Pembayaran dan Transaksi</strong> — paket yang dipilih, periode berlangganan,
      nominal invoice, status pembayaran, dan riwayat transaksi; referensi pembayaran, nomor
      invoice, status callback/webhook, dan metadata transaksi yang diperlukan untuk rekonsiliasi;
      informasi yang diteruskan oleh payment gateway sesuai kebutuhan validasi pembayaran.
    </p>
    <p>
      Zyad Cloud tidak dimaksudkan untuk menyimpan data sensitif kartu pembayaran secara langsung
      seperti nomor kartu penuh, CVV, atau kredensial pembayaran pelanggan. Pemrosesan pembayaran
      dilakukan melalui payment gateway resmi, termasuk <strong>DOKU</strong>, sesuai ketentuan dan
      standar keamanan pihak penyedia pembayaran.
    </p>
    <p>
      <strong>4.4 Data Teknis dan Aktivitas Sistem</strong> — alamat IP, waktu akses, jenis
      perangkat, browser, sistem operasi, dan informasi teknis sejenis; log login, aktivitas
      dashboard, perubahan konfigurasi, upload media, dan aktivitas administratif; data keamanan
      seperti audit log, percobaan akses tidak sah, error log, dan indikasi penyalahgunaan layanan;
      cookie, session identifier, token keamanan, dan data teknis lain yang diperlukan untuk menjaga
      layanan tetap berjalan.
    </p>
    <p>
      <strong>4.5 Data Pengunjung Halaman Pelanggan</strong> — apabila pengunjung mengakses landing
      page milik pelanggan Zyad Cloud, sistem dapat memproses data teknis dasar seperti alamat IP,
      waktu akses, user-agent, halaman yang dikunjungi, dan data formulir apabila pengunjung mengisi
      formulir yang disediakan oleh pelanggan.
    </p>

    <h2>5. Sumber Data</h2>
    <ul>
      <li>
        data yang diberikan langsung oleh pelanggan saat registrasi, berlangganan, mengisi profil,
        atau menghubungi tim dukungan;
      </li>
      <li>data yang diunggah atau dikonfigurasi pelanggan melalui dashboard;</li>
      <li>data transaksi dari payment gateway atau mitra pembayaran;</li>
      <li>
        data teknis yang tercatat otomatis saat pelanggan atau pengunjung menggunakan layanan;
      </li>
      <li>
        laporan penyalahgunaan dari pihak internal, pengunjung, pemilik hak, payment gateway,
        penyedia infrastruktur, atau pihak berwenang.
      </li>
    </ul>

    <h2>6. Tujuan Pemrosesan Data</h2>
    <ul>
      <li>membuat, mengelola, memverifikasi, dan mengamankan akun pelanggan;</li>
      <li>menyediakan, mengaktifkan, menjalankan, dan meningkatkan layanan Zyad Cloud;</li>
      <li>
        memproses pemilihan paket, invoice, pembayaran, aktivasi, perpanjangan, dan penghentian
        layanan;
      </li>
      <li>
        menyediakan dashboard, pengelolaan landing page, media, domain, subdomain, dan fitur
        pelanggan;
      </li>
      <li>
        memberikan dukungan pelanggan, notifikasi layanan, informasi teknis, dan komunikasi
        administratif;
      </li>
      <li>
        melakukan monitoring keamanan, pencegahan fraud, audit log, investigasi penyalahgunaan, dan
        penegakan kebijakan layanan;
      </li>
      <li>
        memenuhi kewajiban hukum, permintaan regulator, proses audit, penyelesaian sengketa, atau
        permintaan dari pihak berwenang yang sah;
      </li>
      <li>
        melakukan analisis agregat untuk peningkatan performa, stabilitas, keamanan, dan kualitas
        layanan.
      </li>
    </ul>

    <h2>7. Dasar Pemrosesan Data</h2>
    <ul>
      <li>
        persetujuan pengguna, misalnya saat melakukan registrasi atau menyetujui kebijakan layanan;
      </li>
      <li>pelaksanaan perjanjian layanan antara pelanggan dan Zyad Cloud;</li>
      <li>
        kepentingan sah Zyad Cloud untuk menjaga keamanan, mencegah penyalahgunaan, dan meningkatkan
        layanan;
      </li>
      <li>pemenuhan kewajiban hukum atau permintaan yang sah dari pihak berwenang;</li>
      <li>
        kebutuhan administratif, billing, rekonsiliasi pembayaran, audit, dan penyelesaian sengketa.
      </li>
    </ul>

    <h2>8. Penggunaan Cookie dan Teknologi Sejenis</h2>
    <p>
      Zyad Cloud dapat menggunakan cookie, session, local storage, token, atau teknologi sejenis
      untuk: menjaga sesi login dan autentikasi pengguna; meningkatkan keamanan akun dan mencegah
      akses tidak sah; menyimpan preferensi tampilan atau pengaturan tertentu; mengukur performa
      layanan dan menganalisis penggunaan secara terbatas; serta membantu investigasi bug, error,
      dan penyalahgunaan layanan. Pengguna dapat mengatur browser untuk menolak cookie tertentu,
      namun sebagian fitur layanan mungkin tidak berjalan optimal apabila cookie atau session yang
      diperlukan dinonaktifkan.
    </p>

    <h2>9. Pembayaran Melalui DOKU dan Mitra Pembayaran</h2>
    <p>
      Untuk memproses pembayaran paket layanan, Zyad Cloud dapat menggunakan payment gateway pihak
      ketiga, termasuk <strong>DOKU</strong>. Dalam proses tersebut, pelanggan dapat diarahkan ke
      halaman pembayaran atau channel pembayaran yang disediakan oleh DOKU. Data yang diproses dalam
      transaksi dapat mencakup nomor invoice, nominal pembayaran, status pembayaran, metode
      pembayaran, referensi transaksi, waktu transaksi, dan metadata yang diperlukan untuk validasi,
      rekonsiliasi, serta aktivasi layanan.
    </p>
    <p>
      Zyad Cloud menggunakan informasi dari payment gateway untuk memperbarui status pembayaran dan
      mengaktifkan layanan pelanggan. Zyad Cloud tidak memberikan akses kepada pelanggan untuk
      menjadi merchant DOKU dan tidak menjual kembali layanan payment channel DOKU kepada pelanggan.
    </p>

    <h2>10. Pengungkapan Data kepada Pihak Ketiga</h2>
    <p>
      Zyad Cloud dapat membagikan data secara terbatas kepada pihak ketiga hanya apabila diperlukan
      untuk menjalankan layanan, memproses pembayaran, menjaga keamanan, memenuhi kewajiban hukum,
      atau menangani penyalahgunaan. Pihak ketiga tersebut dapat meliputi:
    </p>
    <ul>
      <li>payment gateway atau mitra pembayaran;</li>
      <li>penyedia hosting, server, database, storage, CDN, email, dan layanan infrastruktur;</li>
      <li>penyedia layanan keamanan, monitoring, analitik, dan komunikasi;</li>
      <li>
        konsultan profesional seperti akuntan, auditor, penasihat hukum, atau pihak pendukung lain
        apabila diperlukan;
      </li>
      <li>
        regulator, aparat penegak hukum, pengadilan, atau pihak berwenang apabila diwajibkan oleh
        ketentuan yang berlaku.
      </li>
    </ul>
    <p>
      <strong>Zyad Cloud tidak menjual data pribadi pelanggan</strong> kepada pengiklan atau pihak
      ketiga untuk tujuan jual beli data.
    </p>

    <h2>11. Penyimpanan dan Retensi Data</h2>
    <p>
      Zyad Cloud menyimpan data selama diperlukan untuk menyediakan layanan, memenuhi kewajiban
      kontraktual, menjaga keamanan, menyelesaikan sengketa, melakukan audit, memenuhi kewajiban
      hukum, dan menjalankan kepentingan bisnis yang sah. Apabila akun ditutup atau layanan
      dihentikan, sebagian data dapat dihapus, dianonimkan, atau disimpan secara terbatas selama
      periode yang diperlukan untuk kepentingan administrasi, audit, keamanan, pajak, kepatuhan,
      atau penyelesaian sengketa. Konten pelanggan yang telah dihapus dari dashboard dapat tetap
      tersimpan sementara pada backup sistem sampai siklus backup selesai, kecuali diwajibkan lain
      oleh hukum atau kebutuhan investigasi penyalahgunaan.
    </p>

    <h2>12. Keamanan Data</h2>
    <p>
      Zyad Cloud menerapkan langkah teknis dan organisasi yang wajar untuk melindungi data dari
      akses tidak sah, kehilangan, penyalahgunaan, perubahan, pengungkapan, atau perusakan,
      mencakup: penggunaan autentikasi dan kontrol akses berbasis peran; pencatatan aktivitas
      penting melalui audit log; pembatasan akses internal hanya kepada pihak yang memerlukan;
      pengamanan server, database, konfigurasi aplikasi, dan akses administratif; backup berkala
      sesuai kebutuhan operasional; monitoring error, aktivitas mencurigakan, dan indikasi
      penyalahgunaan layanan; serta perbaikan kerentanan dan peningkatan keamanan secara berkala.
    </p>
    <p>
      Meskipun Zyad Cloud berupaya melindungi data dengan langkah yang wajar, tidak ada sistem
      elektronik yang sepenuhnya bebas risiko. Pengguna bertanggung jawab menjaga kerahasiaan
      kredensial akun, perangkat, email, dan akses administratif masing-masing.
    </p>

    <h2>13. Hak Pengguna atas Data Pribadi</h2>
    <p>
      Sepanjang diizinkan oleh ketentuan yang berlaku, pengguna dapat mengajukan permintaan terkait
      data pribadi, antara lain untuk:
    </p>
    <ul>
      <li>meminta akses terhadap data pribadi tertentu;</li>
      <li>meminta perbaikan atau pembaruan data yang tidak akurat;</li>
      <li>
        meminta penghapusan data tertentu apabila tidak lagi diperlukan dan tidak terdapat kewajiban
        hukum untuk menyimpannya;
      </li>
      <li>
        menarik persetujuan untuk pemrosesan tertentu, dengan konsekuensi sebagian layanan mungkin
        tidak dapat digunakan;
      </li>
      <li>mengajukan keberatan atau pertanyaan atas pemrosesan data tertentu;</li>
      <li>
        meminta informasi mengenai penggunaan atau pengungkapan data sesuai ketentuan yang berlaku.
      </li>
    </ul>
    <p>
      Permintaan dapat diajukan melalui kontak resmi yang tercantum pada bagian akhir dokumen ini.
      Zyad Cloud dapat meminta verifikasi identitas sebelum memproses permintaan untuk mencegah
      akses tidak sah.
    </p>

    <h2>14. Tanggung Jawab Pelanggan atas Data dan Konten</h2>
    <p>
      Pelanggan bertanggung jawab atas data, konten, dan informasi yang diunggah, dipublikasikan,
      atau dikumpulkan melalui landing page pelanggan. Apabila pelanggan mengumpulkan data dari
      pengunjung melalui formulir, pelanggan wajib memastikan bahwa pengumpulan tersebut dilakukan
      secara sah, transparan, relevan, dan sesuai tujuan yang diberitahukan kepada pengunjung.
      Pelanggan tidak diperbolehkan mengumpulkan data sensitif, kredensial, informasi pembayaran,
      data login, data kesehatan, data anak, atau data berisiko tinggi lainnya melalui landing page
      tanpa dasar hukum, persetujuan, dan perlindungan yang memadai.
    </p>
    <p>
      Pelanggan wajib memastikan konten dan aktivitasnya tidak melanggar hukum, hak pihak ketiga,
      <RouterLink to="/legal/terms" class="text-primary underline">Terms and Conditions</RouterLink
      >,
      <RouterLink to="/legal/aup" class="text-primary underline">Acceptable Use Policy</RouterLink>,
      atau kebijakan lain yang berlaku di Zyad Cloud.
    </p>

    <h2>15. Data Anak di Bawah Umur</h2>
    <p>
      Layanan Zyad Cloud tidak ditujukan untuk digunakan langsung oleh anak di bawah umur tanpa
      persetujuan orang tua atau wali yang sah. Apabila Zyad Cloud mengetahui bahwa data anak di
      bawah umur dikumpulkan tanpa dasar yang sah, Zyad Cloud dapat mengambil langkah untuk
      membatasi, menghapus, atau menonaktifkan data atau akun terkait sesuai ketentuan yang berlaku.
    </p>

    <h2>16. Transfer dan Lokasi Penyimpanan Data</h2>
    <p>
      Data dapat diproses dan disimpan pada server, cloud, atau penyedia infrastruktur yang
      digunakan oleh Zyad Cloud. Apabila pemrosesan melibatkan lokasi atau penyedia layanan di luar
      wilayah Indonesia, Zyad Cloud akan berupaya memastikan pemrosesan dilakukan dengan
      perlindungan yang wajar dan sesuai ketentuan yang berlaku.
    </p>

    <h2>17. Insiden Keamanan dan Pelanggaran Data</h2>
    <p>
      Apabila terjadi insiden keamanan yang berdampak pada data pribadi, Zyad Cloud akan melakukan
      investigasi, mitigasi, pemulihan, dan pemberitahuan sesuai tingkat risiko serta ketentuan yang
      berlaku. Tindakan yang dapat dilakukan meliputi pembatasan akses, reset kredensial, isolasi
      sistem, audit log, perbaikan kerentanan, dan komunikasi kepada pihak terkait apabila
      diperlukan.
    </p>

    <h2>18. Permintaan Hukum dan Penegakan Kebijakan</h2>
    <p>
      Zyad Cloud dapat mengakses, menyimpan, membagikan, atau mengungkapkan data apabila diperlukan
      untuk:
    </p>
    <ul>
      <li>mematuhi hukum, regulasi, proses hukum, atau permintaan resmi dari pihak berwenang;</li>
      <li>
        menegakkan Terms and Conditions, Acceptable Use Policy, dan kebijakan layanan lainnya;
      </li>
      <li>
        mendeteksi, mencegah, atau menangani penipuan, phishing, perjudian online, malware,
        pelanggaran hak, atau aktivitas ilegal lainnya;
      </li>
      <li>
        melindungi hak, keamanan, properti, dan kepentingan Zyad Cloud, pelanggan, pengunjung, atau
        pihak ketiga.
      </li>
    </ul>

    <h2>19. Perubahan Kebijakan Privasi</h2>
    <p>
      Zyad Cloud dapat memperbarui Kebijakan Privasi ini dari waktu ke waktu untuk menyesuaikan
      perubahan layanan, kebutuhan operasional, teknologi, regulasi, atau risiko keamanan. Perubahan
      akan berlaku sejak tanggal efektif yang tercantum pada dokumen atau halaman kebijakan terbaru.
      Apabila perubahan bersifat material, Zyad Cloud dapat memberikan pemberitahuan melalui
      website, dashboard, email, atau media komunikasi lain yang dianggap sesuai. Penggunaan layanan
      setelah perubahan berlaku dianggap sebagai penerimaan terhadap kebijakan yang diperbarui.
    </p>

    <h2>20. Kontak Privasi</h2>
    <ul>
      <li><strong>Nama Layanan:</strong> Zyad Cloud</li>
      <li><strong>Penanggung Jawab:</strong> PT Zyad Technovation Indonesia</li>
      <li>
        <strong>Alamat:</strong> Desa Lumpang, Kec. Karanganyar, Kab. Purbalingga, Jawa Tengah
      </li>
      <li>
        <strong>Email Privasi/Dukungan:</strong>
        <a href="mailto:yulianto@zyad.cloud">yulianto@zyad.cloud</a>
      </li>
      <li>
        <strong>Email Abuse/Security:</strong>
        <a href="mailto:yulianto@zyad.cloud">yulianto@zyad.cloud</a>
      </li>
      <li>
        <strong>WhatsApp Resmi:</strong>
        <a href="https://wa.me/6289656144397" target="_blank" rel="noopener noreferrer"
          >+62 89656144397</a
        >
      </li>
    </ul>
    <p>
      Dokumen ini disiapkan sebagai kebijakan privasi layanan Zyad Cloud dan menjadi bagian dari
      dokumen legal operasional bersama
      <RouterLink to="/legal/terms" class="text-primary underline">Terms and Conditions</RouterLink>
      serta
      <RouterLink to="/legal/aup" class="text-primary underline">Acceptable Use Policy</RouterLink>.
    </p>
  </LegalPageShell>
</template>
