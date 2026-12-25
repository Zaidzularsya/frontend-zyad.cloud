<script setup lang="ts">
import LegalPageShell from '../components/LegalPageShell.vue'

const emit = defineEmits<{
  (event: 'landing-header-mode', mode: 'section' | 'layout'): void
}>()
</script>

<template>
  <LegalPageShell
    title="Acceptable Use Policy"
    updated-at="24 Desember 2026"
    doc-version="1.1"
    summary="Aturan penggunaan yang wajar dan aman pada platform Zyad Cloud guna mencegah phishing, penyalahgunaan layanan, dan pelanggaran hukum."
    @landing-header-mode="emit('landing-header-mode', $event)"
  >
    <p>
      Kebijakan Penggunaan yang Dapat Diterima (Acceptable Use Policy/AUP) ini disusun sebagai
      kebijakan penggunaan layanan <strong>Zyad Cloud</strong> untuk mencegah penyalahgunaan
      platform, termasuk phishing, penipuan, perjudian online, malware, pelanggaran hak kekayaan
      intelektual, dan aktivitas ilegal lainnya. Penanggung jawab:
      <strong>PT Zyad Technovation Indonesia</strong>.
    </p>

    <h2>1. Pendahuluan</h2>
    <p>
      Acceptable Use Policy ini mengatur penggunaan layanan Zyad Cloud agar layanan tetap aman,
      legal, stabil, dan dapat dipercaya oleh pelanggan, pengguna akhir, mitra pembayaran, penyedia
      infrastruktur, serta pihak terkait lainnya. Dengan mendaftar, mengakses, membeli, atau
      menggunakan layanan Zyad Cloud, pelanggan dianggap telah membaca, memahami, dan menyetujui
      kebijakan ini. Kebijakan ini merupakan bagian yang tidak terpisahkan dari
      <RouterLink to="/legal/terms" class="text-primary underline">Terms and Conditions</RouterLink>
      dan
      <RouterLink to="/legal/privacy" class="text-primary underline">Privacy Policy</RouterLink>
      Zyad Cloud.
    </p>
    <p>
      Apabila terdapat perbedaan antara kebijakan ini dan ketentuan lain, maka ketentuan yang lebih
      spesifik terkait pencegahan penyalahgunaan layanan, konten ilegal, keamanan, dan tindakan
      penegakan akan berlaku sepanjang tidak bertentangan dengan hukum yang berlaku.
    </p>

    <h2>2. Ruang Lingkup Kebijakan</h2>
    <p>
      Kebijakan ini berlaku untuk seluruh penggunaan layanan Zyad Cloud, termasuk namun tidak
      terbatas pada dashboard pelanggan, landing page, company profile, halaman publik, subdomain,
      custom domain, media, gambar, file, formulir, tautan, teks, metadata, konfigurasi akun, dan
      fitur lain yang disediakan oleh Zyad Cloud. Kebijakan ini juga berlaku terhadap aktivitas
      pelanggan, pengguna internal pelanggan, admin, pengunjung halaman pelanggan, pihak ketiga yang
      diberi akses oleh pelanggan, serta pihak lain yang menggunakan layanan melalui akun, domain,
      subdomain, atau aset milik pelanggan. Pelanggan bertanggung jawab memastikan seluruh pihak
      yang menggunakan layanan melalui akun pelanggan mematuhi kebijakan ini.
    </p>

    <h2>3. Prinsip Penggunaan yang Diperbolehkan</h2>
    <p>
      Layanan Zyad Cloud hanya boleh digunakan untuk tujuan yang sah, wajar, dan sesuai dengan
      peraturan perundang-undangan yang berlaku di Indonesia:
    </p>
    <ul>
      <li>
        membuat dan mengelola landing page, company profile, profil bisnis, halaman informasi,
        katalog sederhana, atau halaman promosi yang legal;
      </li>
      <li>
        menyediakan informasi bisnis, organisasi, komunitas, layanan, produk, acara, kontak, alamat,
        dan informasi pendukung lainnya secara benar dan tidak menyesatkan;
      </li>
      <li>
        mengelola konten, media, domain, subdomain, dan konfigurasi layanan sesuai hak akses yang
        diberikan;
      </li>
      <li>
        menggunakan fitur formulir, tautan, dan kontak secara wajar tanpa melanggar privasi,
        keamanan, atau hak pihak lain;
      </li>
      <li>
        menggunakan layanan dengan tetap menjaga keamanan akun, kerahasiaan kredensial, dan
        integritas sistem.
      </li>
    </ul>

    <h2>4. Larangan Aktivitas Ilegal dan Berisiko Tinggi</h2>
    <p>
      Pelanggan dilarang menggunakan Zyad Cloud untuk membuat, menyimpan, menampilkan, mengirimkan,
      memfasilitasi, mempromosikan, atau mengarahkan pengguna ke aktivitas yang melanggar hukum,
      merugikan pihak lain, atau berisiko tinggi bagi ekosistem layanan:
    </p>
    <ul>
      <li>
        phishing, credential harvesting, halaman login palsu, peniruan identitas, spoofing, atau
        upaya memperoleh data rahasia secara tidak sah;
      </li>
      <li>
        penipuan, scam, investasi ilegal, arisan bodong, pinjaman ilegal, lowongan kerja palsu,
        impersonasi institusi, atau skema lain yang menyesatkan pengguna;
      </li>
      <li>
        perjudian online, taruhan, permainan uang ilegal, promosi situs judi, referral judi, atau
        aktivitas sejenis yang dilarang hukum;
      </li>
      <li>
        malware, virus, trojan, ransomware, spyware, botnet, exploit kit, file berbahaya, script
        berbahaya, atau distribusi perangkat lunak yang merusak;
      </li>
      <li>
        spam, pesan massal tanpa izin, scraping ilegal, penyalahgunaan formulir, manipulasi trafik,
        atau aktivitas otomatis yang mengganggu layanan;
      </li>
      <li>
        konten pornografi ilegal, eksploitasi seksual, pelecehan, kekerasan ekstrem, ujaran
        kebencian, ancaman, doxing, atau konten yang membahayakan individu maupun kelompok;
      </li>
      <li>
        penjualan barang atau jasa ilegal, barang palsu, barang curian, narkotika, senjata ilegal,
        dokumen palsu, data pribadi ilegal, atau produk lain yang dilarang hukum;
      </li>
      <li>
        pelanggaran hak cipta, merek dagang, desain industri, rahasia dagang, atau hak kekayaan
        intelektual pihak lain;
      </li>
      <li>
        aktivitas yang bertujuan menghindari pembatasan hukum, sanksi, pemblokiran, investigasi,
        atau proses penegakan hukum.
      </li>
    </ul>

    <h2>5. Larangan Penyalahgunaan Identitas, Merek, dan Kepercayaan Publik</h2>
    <p>
      Pelanggan dilarang menggunakan layanan dengan cara yang dapat menimbulkan kesan palsu bahwa
      pelanggan terafiliasi, didukung, disetujui, atau mewakili pihak tertentu tanpa izin yang sah:
    </p>
    <ul>
      <li>
        menggunakan logo, nama, tampilan, desain, atau identitas pihak lain tanpa hak atau izin;
      </li>
      <li>
        membuat halaman yang menyerupai bank, payment gateway, lembaga pemerintah, platform digital,
        marketplace, operator telekomunikasi, perusahaan teknologi, atau institusi lain untuk menipu
        pengguna;
      </li>
      <li>
        menggunakan domain, subdomain, slug, judul halaman, atau metadata yang menyesatkan atau
        menyerupai merek pihak lain;
      </li>
      <li>
        menyampaikan klaim palsu terkait legalitas, izin usaha, sertifikasi, kemitraan, testimoni,
        jumlah pengguna, atau manfaat produk dan layanan;
      </li>
      <li>
        menggunakan konten yang dapat membingungkan pengguna terkait siapa pemilik layanan, pihak
        yang memungut pembayaran, atau pihak yang bertanggung jawab atas produk dan layanan.
      </li>
    </ul>

    <h2>6. Larangan Penyalahgunaan Pembayaran dan Transaksi</h2>
    <p>
      Zyad Cloud menggunakan payment gateway untuk menerima pembayaran biaya berlangganan dari
      pelanggan. Pelanggan tidak diperbolehkan menggunakan layanan Zyad Cloud untuk aktivitas yang
      menyalahgunakan pembayaran, memfasilitasi transaksi ilegal, atau menimbulkan risiko bagi
      payment gateway dan ekosistem pembayaran:
    </p>
    <ul>
      <li>
        menggunakan landing page untuk menerima pembayaran atas produk, layanan, atau aktivitas
        ilegal;
      </li>
      <li>
        mengarahkan pengguna ke metode pembayaran yang digunakan untuk penipuan, perjudian,
        phishing, atau aktivitas ilegal lainnya;
      </li>
      <li>
        menyamarkan tujuan transaksi, identitas penjual, identitas penerima dana, atau informasi
        produk dan layanan;
      </li>
      <li>
        menggunakan konten yang membuat pengguna salah paham mengenai pihak yang bertanggung jawab
        atas transaksi;
      </li>
      <li>
        melakukan chargeback fraud, manipulasi bukti pembayaran, penyalahgunaan invoice, atau
        aktivitas pembayaran lain yang tidak sah.
      </li>
    </ul>

    <h2>7. Larangan Gangguan Sistem dan Keamanan</h2>
    <p>
      Pelanggan dilarang melakukan tindakan yang dapat mengganggu keamanan, ketersediaan, performa,
      integritas, atau reputasi layanan Zyad Cloud maupun sistem pihak ketiga:
    </p>
    <ul>
      <li>
        melakukan percobaan akses tidak sah terhadap akun, server, database, API, storage,
        konfigurasi, atau sistem internal;
      </li>
      <li>
        melakukan scanning, probing, brute force, credential stuffing, exploitation, privilege
        escalation, atau pengujian keamanan tanpa izin tertulis;
      </li>
      <li>
        membebani layanan secara tidak wajar melalui trafik otomatis, bot, scraping, crawling
        agresif, atau request berulang yang merusak stabilitas layanan;
      </li>
      <li>
        mengunggah file, script, atau konfigurasi yang membahayakan sistem, pengguna, atau pihak
        ketiga;
      </li>
      <li>
        menyalahgunakan bug, celah keamanan, error sistem, atau konfigurasi layanan untuk memperoleh
        keuntungan tidak sah;
      </li>
      <li>
        menghapus, mengubah, atau menghindari mekanisme keamanan, monitoring, rate limit, validasi,
        atau pembatasan akses yang disediakan oleh Zyad Cloud.
      </li>
    </ul>

    <h2>8. Konten Pelanggan dan Tanggung Jawab Pelanggan</h2>
    <p>
      Pelanggan bertanggung jawab penuh atas seluruh konten, data, media, file, tautan, konfigurasi,
      domain, subdomain, dan aktivitas yang dilakukan melalui akun pelanggan. Zyad Cloud tidak
      secara otomatis menyetujui, mendukung, atau bertanggung jawab atas kebenaran konten yang
      dibuat oleh pelanggan:
    </p>
    <ul>
      <li>
        pelanggan wajib memiliki hak atau izin atas teks, gambar, logo, merek, desain, dokumen, dan
        file yang diunggah;
      </li>
      <li>
        pelanggan wajib menjaga kerahasiaan akun, password, token, akses admin, dan kredensial lain;
      </li>
      <li>
        pelanggan wajib segera melaporkan kepada Zyad Cloud apabila mengetahui adanya akses tidak
        sah, penyalahgunaan akun, atau indikasi pelanggaran keamanan;
      </li>
      <li>
        pelanggan wajib memperbarui atau menghapus konten yang tidak lagi benar, kedaluwarsa, atau
        berpotensi menyesatkan pengguna.
      </li>
    </ul>

    <h2>9. Domain, Subdomain, dan Landing Page Publik</h2>
    <p>
      Pelanggan dapat menggunakan subdomain yang disediakan Zyad Cloud atau custom domain sesuai
      fitur paket yang tersedia. Penggunaan domain dan subdomain wajib mematuhi hukum, kebijakan
      registrar, kebijakan penyedia DNS, dan kebijakan Zyad Cloud:
    </p>
    <ul>
      <li>
        domain atau subdomain tidak boleh digunakan untuk meniru merek, institusi, individu, atau
        organisasi lain;
      </li>
      <li>
        domain atau subdomain tidak boleh digunakan untuk phishing, scam, perjudian online, malware,
        atau aktivitas ilegal lainnya;
      </li>
      <li>
        Zyad Cloud dapat menolak, menonaktifkan, atau membatasi penggunaan domain/subdomain tertentu
        apabila terdapat risiko penyalahgunaan, laporan pelanggaran, atau alasan keamanan;
      </li>
      <li>
        pelanggan bertanggung jawab atas pengaturan DNS, kepemilikan domain, masa berlaku domain,
        dan kepatuhan terhadap kebijakan pihak registrar atau penyedia domain.
      </li>
    </ul>

    <h2>10. Monitoring, Review, dan Investigasi</h2>
    <p>
      Zyad Cloud dapat melakukan review terhadap akun, konten, domain, subdomain, media, log
      aktivitas, metadata, dan konfigurasi layanan apabila terdapat indikasi pelanggaran, laporan
      abuse, permintaan dari pihak berwenang, risiko keamanan, atau kebutuhan untuk menjaga
      stabilitas layanan. Review dapat dilakukan secara manual maupun menggunakan mekanisme teknis
      yang wajar. Zyad Cloud tidak berkewajiban melakukan monitoring terhadap seluruh konten secara
      terus-menerus, namun berhak mengambil tindakan apabila ditemukan pelanggaran atau risiko
      penyalahgunaan. Dalam proses investigasi, Zyad Cloud dapat meminta klarifikasi, dokumen
      pendukung, bukti izin, bukti kepemilikan merek, bukti legalitas usaha, atau informasi tambahan
      dari pelanggan.
    </p>

    <h2>11. Mekanisme Pelaporan Abuse</h2>
    <p>
      Dugaan penyalahgunaan layanan dapat dilaporkan melalui email abuse/security Zyad Cloud di
      <a href="mailto:yulianto@zyad.cloud">yulianto@zyad.cloud</a>. Laporan sebaiknya memuat
      informasi yang cukup agar dapat ditindaklanjuti secara tepat:
    </p>
    <ul>
      <li>URL halaman, domain, subdomain, atau tautan yang dilaporkan;</li>
      <li>
        jenis dugaan pelanggaran, misalnya phishing, penipuan, perjudian online, malware,
        pelanggaran hak cipta, atau penyalahgunaan lainnya;
      </li>
      <li>
        bukti pendukung seperti screenshot, email, pesan, tautan, dokumen, atau informasi teknis
        yang relevan;
      </li>
      <li>identitas dan kontak pelapor apabila diperlukan untuk klarifikasi lebih lanjut.</li>
    </ul>
    <p>
      Zyad Cloud akan meninjau laporan secara wajar berdasarkan informasi yang tersedia, tingkat
      risiko, dan prioritas keamanan.
    </p>

    <h2>12. Tindakan Penegakan dan Sanksi</h2>
    <p>
      Apabila Zyad Cloud menemukan pelanggaran atau indikasi pelanggaran terhadap kebijakan ini,
      Zyad Cloud berhak mengambil tindakan yang dianggap perlu secara proporsional berdasarkan
      tingkat risiko, dampak, dan urgensi pelanggaran:
    </p>
    <ul>
      <li>
        memberikan peringatan atau meminta pelanggan memperbaiki konten dalam jangka waktu tertentu;
      </li>
      <li>
        membatasi akses ke fitur tertentu, media tertentu, halaman tertentu, domain, atau subdomain;
      </li>
      <li>
        menonaktifkan sementara atau permanen halaman, landing page, file, tautan, domain, atau
        subdomain yang bermasalah;
      </li>
      <li>menangguhkan atau menghentikan akun dan layanan pelanggan;</li>
      <li>menghapus konten yang melanggar atau berisiko tinggi;</li>
      <li>
        menolak pendaftaran ulang atau penggunaan layanan berikutnya oleh pelanggan yang sama;
      </li>
      <li>
        melaporkan atau bekerja sama dengan pihak berwenang, payment gateway, penyedia
        infrastruktur, registrar, atau pihak terkait lainnya apabila diperlukan.
      </li>
    </ul>
    <p>
      Untuk pelanggaran yang bersifat serius, berulang, membahayakan pengguna, atau berpotensi
      melanggar hukum, Zyad Cloud dapat mengambil tindakan segera tanpa pemberitahuan terlebih
      dahulu.
    </p>

    <h2>13. Penanganan Konten Mendesak dan Risiko Tinggi</h2>
    <p>
      Zyad Cloud dapat melakukan suspend atau penonaktifan segera terhadap konten atau akun apabila
      terdapat indikasi kuat terkait phishing, malware, penipuan aktif, perjudian online,
      eksploitasi data pribadi, ancaman keamanan, permintaan pihak berwenang, atau risiko yang dapat
      menimbulkan kerugian cepat bagi pengguna maupun pihak lain. Dalam kondisi tersebut,
      pemberitahuan kepada pelanggan dapat diberikan setelah tindakan dilakukan, sepanjang tidak
      menghambat investigasi, keamanan, atau kepatuhan hukum.
    </p>

    <h2>14. Audit Log dan Penyimpanan Bukti</h2>
    <p>
      Zyad Cloud dapat menyimpan audit log dan informasi teknis yang relevan untuk kebutuhan
      keamanan, investigasi, penyelesaian sengketa, pencegahan penyalahgunaan, dan kepatuhan hukum,
      meliputi: informasi akun, waktu akses, alamat IP, user agent, aktivitas login, perubahan
      konten, perubahan konfigurasi, dan aktivitas administratif; informasi domain, subdomain,
      halaman, media, file, dan tautan yang berkaitan dengan laporan pelanggaran; serta informasi
      pembayaran dan status berlangganan sepanjang diperlukan untuk administrasi layanan dan
      investigasi penyalahgunaan. Penyimpanan dan pemrosesan data dilakukan dengan memperhatikan
      <RouterLink to="/legal/privacy" class="text-primary underline">Privacy Policy</RouterLink>
      Zyad Cloud dan ketentuan hukum yang berlaku.
    </p>

    <h2>15. Kerja Sama dengan Pihak Ketiga</h2>
    <p>
      Dalam rangka mencegah dan menangani penyalahgunaan layanan, Zyad Cloud dapat bekerja sama
      dengan pihak terkait sesuai kebutuhan dan sesuai hukum yang berlaku: payment gateway atau
      mitra pembayaran untuk investigasi transaksi yang berisiko atau diduga melanggar hukum;
      penyedia hosting, cloud, DNS, registrar, email, keamanan, atau infrastruktur teknis lainnya;
      pemilik hak kekayaan intelektual, brand owner, atau pihak yang dirugikan sepanjang laporan
      didukung informasi yang memadai; serta aparat penegak hukum, regulator, atau otoritas
      berwenang berdasarkan permintaan yang sah.
    </p>

    <h2>16. Permohonan Klarifikasi atau Banding</h2>
    <p>
      Pelanggan yang terkena tindakan pembatasan, suspend, atau penghapusan konten dapat mengajukan
      klarifikasi melalui email dukungan Zyad Cloud. Pelanggan perlu menyampaikan informasi akun,
      URL atau konten yang terdampak, alasan keberatan, dan bukti pendukung yang relevan. Zyad Cloud
      akan meninjau permohonan tersebut secara wajar, namun berhak menolak pemulihan layanan apabila
      risiko pelanggaran masih ada, bukti tidak memadai, pelanggan tidak kooperatif, atau pemulihan
      dapat membahayakan pengguna, layanan, maupun pihak lain.
    </p>

    <h2>17. Perubahan Kebijakan</h2>
    <p>
      Zyad Cloud dapat memperbarui kebijakan ini dari waktu ke waktu untuk menyesuaikan perubahan
      layanan, risiko penyalahgunaan, kebutuhan keamanan, kebijakan mitra, atau ketentuan hukum yang
      berlaku. Versi terbaru akan berlaku sejak tanggal efektif yang tercantum pada dokumen atau
      sejak dipublikasikan melalui media resmi Zyad Cloud. Penggunaan layanan setelah perubahan
      berlaku dianggap sebagai persetujuan terhadap kebijakan yang telah diperbarui.
    </p>

    <h2>18. Kontak</h2>
    <ul>
      <li><strong>Nama Layanan:</strong> Zyad Cloud</li>
      <li><strong>Penanggung Jawab:</strong> PT Zyad Technovation Indonesia</li>
      <li>
        <strong>Alamat:</strong> Desa Lumpang, Kec. Karanganyar, Kab. Purbalingga, Jawa Tengah
      </li>
      <li>
        <strong>Email Dukungan/Privasi:</strong>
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
  </LegalPageShell>
</template>
