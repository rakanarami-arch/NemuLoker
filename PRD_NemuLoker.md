# PRD NemuLoker

**Versi 0.7 · 25 November 2026 · Draf untuk evaluasi sebelum pengembangan**

NemuLoker adalah web pencarian lowongan untuk pencari kerja pemula di Indonesia. Pengguna dapat memeriksa apakah sebuah lowongan menerima pelamar dengan usia dan pendidikan mereka, mencocokkan sif dengan waktu luang, lalu membuka kanal lamaran resmi. Siswa aktif dan lulusan baru SMA/SMK yang belum punya CV dapat mengunduh template formal, mengisinya, dan kembali ke lowongan yang sama.

**Hasil yang ingin dibuktikan pada rilis pertama:** pengguna bisa menemukan satu peluang yang sesuai, menjelaskan alasan kecocokannya, dan menyiapkan berkas yang diminta tanpa pendampingan. Pemberi kerja menerima lamaran melalui kanal miliknya. Keputusan seleksi tetap berada pada pemberi kerja.

## 1. Perubahan produk

Versi 0.5 menerjemahkan hasil survei November 2026 menjadi ketentuan untuk kartu lowongan, pencocokan sif, dan verifikasi pemberi kerja. Profil sementara serta CV pribadi dari versi 0.4 tetap tersedia. Nomor F01–F09 dipertahankan dan F10 merinci perhitungan jadwal.

Versi 0.6 menambahkan **F11 Peta tempat kerja Kota Bandung** atas usulan tim. Saran terbuka survei mengenai akses lokasi menjadi konteks fitur. Survei tidak mengukur berapa responden yang menginginkan peta atau lokasi langsung.

Versi 0.7 mengusulkan **F12 Nilai CV untuk posisi ini** dan **F13 Perbaiki CV saya**. Kedua fitur menggunakan bantuan AI dan berasal dari usulan tim setelah survei. Pilot akan menguji apakah umpan balik membantu pelamar memperjelas pengalaman nyata mereka.

### Bukti survei dan keputusan pilot

Survei kebutuhan melibatkan 29 responden, terdiri dari 27 mahasiswa aktif dan 2 pelajar SMA/SMK aktif. Sebanyak 20 memberi skor kebutuhan 5 dan 9 memberi skor 4, dengan rata-rata 4,69/5. Delapan orang menyatakan pasti menggunakan dan 21 kemungkinan besar menggunakan. Kedua kelompok lulusan baru belum terwakili. Data ini mendukung alasan pengembangan NemuLoker untuk SDG 8. Keberhasilan penggunaan aktual diukur terpisah melalui tugas pada bagian 8. [Laporan analisis GForm, November 2026, hlm. 1–4](https://chatgpt.com/library?file_id=libfile_727c04a3cfe88191ad4e4e2714465bc8&account_id=personal)

| Temuan | Keputusan untuk produk |
| --- | --- |
| Pada pertanyaan 12, responden boleh memilih hingga tiga fitur. Transparansi syarat dipilih 26/29 (89,7%), kecocokan jadwal 22/29 (75,9%), dan keamanan/verifikasi 18/29 (62,1%). | Jadikan ketiganya prioritas utama pada daftar, detail, alur kurasi, dan pengujian ponsel. Lencana visual merupakan saran terbuka dari pertanyaan 15. |
| Bentrok jadwal dialami 22/29. Informasi kabur menjadi kendala bagi 14/29. Magang/PKL merupakan satu pilihan gabungan yang dipilih 69,0%, disusul kerja paruh waktu 34,5%. | Dahulukan pasokan magang nonkurikuler dan kerja paruh waktu dengan rincian sif. Bedakan jalur PKL sekolah saat merekrut peserta dan mitra. |
| Bantuan CV dibutuhkan 26/29. Pada pertanyaan 14, 11 memilih contoh kalimat, 8 profil berpemandu, 7 template siap edit, dan 3 telah memiliki CV. | Letakkan contoh siap salin dan pertanyaan pemandu di halaman unduh. Uji dengan pengalaman sekolah, kuliah, dan organisasi. |
| Pengalihan langsung ke WhatsApp/formulir resmi dipilih 75,9%, web HP ringan 62,1%, serta kartu ringkas dan bahasa ramah pemula masing-masing 51,7%. | Tampilkan jenis tujuan sebelum keluar, ukur kecepatan halaman, dan uji pemahaman kartu di ponsel. |
| Delapan orang (27,6%) memilih pemberitahuan posisi tutup beserta alternatif. Dua orang (6,9%) menempatkan akses tanpa login di antara tiga pilihannya. | Pertahankan akses tanpa akun. Beri pemberitahuan di halaman dan alternatif layak saat posisi tutup. Pesan proaktif di luar sesi masuk evaluasi lanjutan. |

### Keputusan yang dibawa dari evaluasi versi 0.2

| Temuan | Keputusan pada versi 0.3 |
| --- | --- |
| Iklan “minimal SMA” belum menjawab apakah siswa kelas XII boleh melamar. Seorang lulusan SMA juga bisa masih berusia 17 tahun. | Periksa usia, kelulusan, dan penerimaan siswa aktif secara terpisah. Tampilkan alasan yang dapat dibaca pelamar. |
| Sebuah lowongan bisa ditutup atau berganti jadwal sewaktu pengguna mengedit CV di aplikasi lain. | Simpan rujukan ke lowongan asal dan periksa ulang status serta syarat saat pengguna kembali atau menekan tombol lamaran. |
| Waktu pemeriksaan sudah disebutkan, tetapi belum jelas tindakan saat sumber berubah atau pelamar melaporkan pungutan. | Tetapkan status penayangan, bukti yang dicatat admin, dan keadaan yang mengharuskan tautan lamaran dinonaktifkan. |
| Uji dengan contoh lowongan dapat berhasil meskipun wilayah pilot kekurangan lowongan nyata untuk siswa. | Nilai kemudahan penggunaan dan ketersediaan lowongan secara terpisah. Hanya peluang aktif dari sumber yang dapat diperiksa yang dihitung sebagai pasokan. |
| Jumlah unduhan mudah dihitung, sedangkan hasil yang dibutuhkan pelamar adalah CV siap lampir. | Amati enam peserta SMA menyelesaikan CV dan kembali ke lowongan. Gunakan data rekaan agar peserta tidak perlu menyerahkan CV pribadi. |

## 2. Pengguna dan batas rilis

| Pengguna | Keputusan yang perlu dibantu |
| --- | --- |
| Siswa SMA/SMK aktif | “Apakah saya boleh melamar sambil sekolah? Bisakah kegiatan kelas atau kepanitiaan saya tulis di CV?” |
| Lulusan baru SMA/SMK | “Apakah posisi ini menerima ijazah SMA dan pelamar pemula? Bagaimana menulis CV pertama saya?” |
| Mahasiswa | “Magang atau pekerjaan paruh waktu mana yang cocok dengan pengalaman dan jadwal kuliah saya?” |
| Lulusan baru perguruan tinggi | “Posisi awal karier mana yang sesuai dengan pendidikan saya dan menerima pengalaman yang saya miliki?” |
| Admin kurasi | “Sumber mana yang mengonfirmasi syarat ini, kapan saya memeriksanya, dan apakah iklan masih boleh tampil?” |

**Rilis pertama** mencakup pencarian tanpa akun pelamar, profil yang bisa dibuka kembali selama sesi aktif, kartu transparan, peta tempat kerja Kota Bandung, pencocokan waktu luang, katalog dan pemberi kerja terverifikasi, tautan lamaran resmi, laporan masalah, dua template CV Word, serta uji terbatas penilaian dan perbaikan CV atas permintaan pelamar. Pengguna dapat meninjau kontak serta CV sebelum beralih ke situs pemberi kerja. Lamaran dikirim sendiri melalui kanal pemberi kerja.

**Pengembangan berikutnya** dapat mencakup akun pelamar dengan profil lintas perangkat, simpan lowongan, pengingat tenggat, atau pelacakan lamaran. Portal rekrutmen perusahaan, penyimpanan CV jangka panjang, dan editor dokumen serbaguna di dalam web berada di luar cakupan pilot.

**Batas saran tambahan.** Detail pilot memuat contoh tugas harian, satuan dan sistem pembayaran, serta petunjuk akses lokasi bila sumber menyediakannya. Filter waktu memakai fitur F10. Filter rentang gaji lintas satuan, estimasi jarak dari lokasi pribadi, panduan latihan wawancara, dan notifikasi keluar aplikasi dicatat untuk evaluasi berikutnya. Komentar terbuka tidak memberikan urutan popularitas untuk saran tersebut. PKL yang terikat kurikulum memerlukan jalur kesepakatan sekolah dan mitra tersendiri.

**Basis data pilot.** MariaDB Server menyimpan katalog, profil selama sesi, referensi antarbidang minat, dan data CV privat sesuai bagian 3.1. HeidiSQL digunakan oleh anggota tim yang berwenang untuk memeriksa struktur serta data uji. Detail penyimpanan dan hak akses ada di [Architecture_NemuLoker.md](./Architecture_NemuLoker.md) dan [security_NemuLoker.md](./security_NemuLoker.md).

## 3. Alur pelamar

1. **Masuk dari beranda.** Pilih **Cari lowongan**, **Profil saya**, atau **Template CV**. Kedua template dapat diunduh tanpa mengisi profil.
2. **Cari posisi.** Isi usia dalam tahun dan status pendidikan, serta jenjang yang sudah diselesaikan bila belum jelas dari status. Jika tanggal lahir sudah tersimpan di profil, gunakan usia hasil perhitungan tanpa meminta usia lagi. Lokasi, kata kunci, jenis peluang, pengalaman, dan waktu luang tersedia sebagai filter pilihan. Pengguna dapat menambah beberapa rentang hari/jam atau melewati langkah ini.
3. **Baca kartu sebelum membuka detail.** Tampilkan posisi, pemberi kerja dan lokasi, gaji atau uang saku berikut satuannya, hari dan jam sif, batas usia, penerimaan pelajar aktif, dan syarat pengalaman. Tampilkan “Tanpa pengalaman” hanya jika terkonfirmasi. Sertakan status jadwal dan lencana pemberi kerja yang masih berlaku. Jika informasi belum tersedia, misalnya gaji, tulis “Belum dicantumkan”. Gunakan “Tanpa uang saku” hanya jika sumber mengonfirmasinya.
4. **Siapkan berkas bila perlu.** Gunakan CV sendiri atau isi salinan template di editor dokumen. Buka **Profil saya** untuk mengecek kontak dan mengunggah CV. Dari detail lowongan, pilih **Nilai CV untuk posisi ini** bila ingin meninjau dan memperbaikinya sebelum melamar. Saat kembali, pertahankan ID lowongan asal dan periksa ulang kelayakan. Jika sesi sudah berakhir, minta kembali profil minimum.
5. **Lanjutkan lamaran.** Tampilkan jenis tujuan dan pemiliknya, misalnya **Lamar via WhatsApp resmi** atau **Buka formulir resmi**. Setelah pemeriksaan terakhir, buka kanal yang dikonfirmasi untuk posisi itu. Jika posisi ditutup, beri tahu di halaman saat pengguna kembali ke tab atau menekan **Lamar**. Tampilkan sampai tiga posisi aktif yang layak dan serupa bila tersedia, lalu sediakan **Lihat lowongan lain**. Tanpa alternatif yang layak, tampilkan keadaan kosong dengan jujur.

### 3.1 Profil pelamar

Menu **Profil saya** tersedia dari beranda dan detail lowongan. Pelamar dapat mengisi sebagian kolom, menyimpan, lalu membuka dan mengubahnya selama sesi aktif. Hanya usia dan data pendidikan diperlukan untuk menilai kelayakan. Berikut urutan kolom pada formulir.

| Kolom | Pengisian dan fungsi |
| --- | --- |
| Nama depan | Isi nama depan atau nama tunggal yang digunakan saat melamar. Tampilkan pada ringkasan profil. |
| Nama belakang | Opsional, termasuk untuk pengguna bernama tunggal. Tampilkan bersama nama depan jika diisi. |
| Nomor telepon | Opsional. Terima format Indonesia seperti `08…` atau `+62…`. Simpan sebagai teks agar angka nol di depan terjaga. |
| Tanggal lahir | Opsional jika usia sudah diisi untuk pencarian. Gunakan tanggal kalender yang sah hingga hari ini. Hitung usia dalam tahun penuh berdasarkan apakah ulang tahun sudah lewat. Jika tanggal lahir diubah, hitung ulang kelayakan. |
| Email | Opsional. Periksa format saat diisi dan tampilkan pesan di dekat kolom bila salah. Nama, telepon, dan email dapat disalin oleh pelamar untuk mengisi formulir resmi. |
| Status dan jenjang pendidikan | Diperlukan untuk pencarian yang disesuaikan dan akses lamaran. Bedakan status saat ini dari jenjang yang sudah selesai. Misalnya, siswa kelas XII masih aktif SMA dan jenjang terakhir yang sudah selesai adalah SMP. |
| Minat bidang pekerjaan | Opsional. Pilih satu atau beberapa bidang, misalnya administrasi, ritel, desain, atau teknologi informasi. Pelamar dapat menerapkan minat sebagai filter pencarian atau menghapus filter untuk melihat semua hasil yang layak. |
| CV | Opsional. Unggah satu CV pribadi dalam format PDF atau DOCX, maksimal 5 MB. Setelah berhasil, tampilkan nama berkas dan pilihan **Unduh**, **Ganti**, atau **Hapus**. |

**Penyimpanan dan akses.** Sebelum menyimpan, tampilkan tujuan penggunaan, masa aktif sesi, dan cara menghapus data. Hanya pemilik sesi yang dapat membaca atau mengubah profil serta mengambil CV. Akhiri sesi atau pilih **Hapus profil** untuk mencabut akses dan menghapus data profil beserta lampirannya. Jika sesi kedaluwarsa, akses langsung berakhir dan berkas ikut dibersihkan. Data profil dan tautan ke CV tidak dikirim otomatis kepada pemberi kerja.

**Kesalahan pengisian.** Pertahankan kolom lain ketika ada isian salah. Bila tanggal lahir dihapus, hapus pula usia turunannya dan beri pilihan mengisi usia kembali. Jika unggahan pengganti gagal, CV sebelumnya tetap tersedia.

### 3.2 Waktu luang dan arti status jadwal

Pada pencarian, pelamar dapat menyatakan hari serta jam mulai–selesai untuk minggu biasa, misalnya Sabtu 13.00–17.00 WIB. Satu hari dapat memuat beberapa rentang. Tampilkan zona waktu dan izinkan pengguna mengubah atau menghapusnya selama sesi. Untuk pilot Bandung Raya, formulir menampilkan WIB sebagai nilai awal. Simpan hanya waktu pengguna tersedia.

| Label pada kartu dan detail | Aturan pilot |
| --- | --- |
| **Jadwal cocok** | Ada sedikitnya satu pilihan sif yang diizinkan pemberi kerja dengan seluruh jam wajib tercakup dalam waktu luang pelamar. Jika satu pilihan mewajibkan dua hari, kedua hari harus cocok. |
| **Bentrok** | Daftar pilihan sif lengkap. Pada setiap pilihan yang tersedia, sedikitnya satu rentang wajib yang diketahui berada di luar waktu luang. Beri alasan singkat, misalnya “Sif mulai 08.00, kamu baru tersedia 13.00”. |
| **Perlu konfirmasi** | Pengguna belum mengisi waktu luang, rincian sif masih “fleksibel”, atau data yang belum diketahui dapat mengubah hasil. Jelaskan informasi mana yang kurang. |

Tanpa filter **Hanya jadwal cocok**, orang dewasa yang memenuhi syarat dapat melihat ketiga status. Kecocokan waktu luang merupakan preferensi pelamar. Seluruh syarat wajib dan konfirmasi khusus bagi pelajar tetap diperiksa lebih dahulu. Menghapus filter, mengganti jam, atau memiliki CV tidak membuka lowongan yang ditahan untuk kelompoknya.

### 3.3 Menemukan alamat tempat kerja di Kota Bandung

Dari hasil pencarian, pilih **Peta Kota Bandung**. Peta dibuka pada skala kota dan menampilkan pin tempat kerja untuk lowongan yang sedang tayang, sesuai profil dan filter pencarian. Pelamar dapat mencari nama posisi, pemberi kerja, atau kecamatan, memilih pin, lalu membaca alamat dan membuka detail lowongan. Dari halaman detail, **Lihat di peta** langsung memilih tempat kerja untuk posisi itu.

| Situasi | Yang dilihat atau dilakukan pelamar |
| --- | --- |
| Alamat dan pin telah dikonfirmasi | Lihat nama cabang atau tempat penempatan, jalan dan nomor bila ada, kelurahan/kecamatan, patokan bila ada, serta tanggal pemeriksaan. **Salin alamat** tersedia. **Buka rute di Google Maps** membuka tujuan yang sama di layanan eksternal setelah dipilih. |
| Hanya kecamatan diketahui, alamat perlu diperiksa lagi, atau posisi sepenuhnya jarak jauh | Tampilkan keterangan yang sesuai di daftar/detail. Tahan pin dan tombol rute sampai titik penempatan fisik dikonfirmasi. Lowongan di Kabupaten Bandung, Kota Cimahi, dan wilayah Bandung Raya lainnya tetap dapat ditemukan di katalog sesuai filter. |
| Pengguna memilih **Tampilkan lokasi saya** | Jelaskan tujuannya, lalu minta izin browser. Bedakan titik **Lokasi kamu** dengan pin tempat kerja. Tampilkan perkiraan akurasi dan waktu pembaruan terakhir. Titik pengguna mengikuti pembaruan perangkat selama peta terlihat. Tombol **Matikan lokasi saya** menghentikan pemantauan. |
| Izin ditolak, sinyal hilang, atau peta gagal dimuat | Pencarian manual dan alamat teks tetap dapat digunakan. Jika posisi perangkat sudah tidak mutakhir, tandai pembaruan terakhir atau sembunyikan titik. Gangguan peta tidak menghalangi membaca syarat, menyalin alamat terkonfirmasi, atau melanjutkan lamaran. |

Peta dasar pilot menggunakan layanan gratis **OpenFreeMap** dan ditampilkan dengan **MapLibre GL JS**. Alamat teks tetap menjadi bagian dari halaman detail, termasuk ketika peta tidak tersedia. [Panduan layanan peta](https://openfreemap.org/quick_start/)

Alamat tempat kerja diperbarui dari informasi pemberi kerja yang diperiksa kurator. Pembaruan langsung berlaku pada **posisi perangkat pelamar** saat fitur diaktifkan. Cakupan peta pertama mengikuti batas administratif **Kota Bandung**, sedangkan target penjajakan mitra pada bagian 9 mencakup **Bandung Raya**. F11 dapat digunakan tanpa izin lokasi dan tanpa memasang aplikasi.

## 4. Aturan kelayakan dan penayangan

Pemeriksaan mengikuti urutan **status lowongan → usia → syarat pendidikan → filter pilihan pengguna**. Berlakukan keputusan yang sama pada pencarian, tautan detail yang dibagikan, dan tindakan menuju kanal lamaran. Menghapus filter atau memilih template lain tidak mengubah profil kelayakan.

| Situasi pada pilot | Hasil yang dilihat pengguna |
| --- | --- |
| Usia belum tersedia atau data pendidikan belum lengkap | Minta hanya isian kelayakan yang kurang. Pengguna boleh mengisi usia langsung atau menggunakan tanggal lahir di profil. Pertahankan posisi asal. Halaman template tetap dapat diakses. |
| Usia di bawah 15 tahun | Jalur lamaran kerja pada pilot belum tersedia bagi kelompok ini. Pengguna dapat mempelajari cara membuat CV. |
| Usia 15–17 tahun, termasuk yang sudah lulus SMA | Tampilkan hanya pekerjaan ringan yang telah ditinjau untuk usia tersebut. Cocokkan syarat pendidikan secara terpisah. Tanpa konfirmasi yang diperlukan, peluang itu tidak masuk hasil kelompok ini. |
| Siswa aktif berusia 18 tahun atau lebih | Tampilkan peluang yang terkonfirmasi menerima siswa aktif. Posisi yang mensyaratkan ijazah kelulusan SMA dikecualikan. |
| Pelamar dewasa lain | Gunakan jenjang yang sudah diselesaikan dan syarat wajib yang diketahui. Bila pengumuman tidak menyebut detail seperti jadwal, tampilkan “Jadwal belum dicantumkan”. Jika pengguna memilih filter jadwal tertentu, hanya hasil dengan jadwal yang diketahui cocok yang ditampilkan. |
| Posisi ditutup, melewati tenggat, atau ditahan untuk pemeriksaan menyeluruh | Hilangkan dari pencarian. Pada tautan lama, tampilkan status dan nonaktifkan tindakan menuju pemberi kerja. |

**Contoh batas.** Dua pelamar sama-sama berusia 17 tahun. Satu masih kelas XII, satu telah lulus SMA. Untuk lowongan yang mewajibkan ijazah SMA, hanya pelamar kedua yang bisa melewati syarat pendidikan. Ia masih harus memenuhi syarat usia, jenis tugas, dan jadwal. Mengunduh CV versi lulusan tidak membuka akses ke lowongan tersebut.

**Dasar kurasi pekerjaan ringan.** Untuk jalur usia 15–17 pada pilot di luar usaha keluarga, admin memeriksa tugas, risiko kerja, jam kerja siang maksimal tiga jam per hari, kesesuaian dengan waktu sekolah, keselamatan, hubungan kerja, upah, serta mekanisme izin tertulis dan perjanjian pemberi kerja dengan orang tua atau wali. Periksa juga pemisahan tempat kerja bila berlaku. Pemberi kerja menjalankan kewajibannya saat mempekerjakan anak. Program praktik dalam kurikulum sekolah memiliki dasar tersendiri dan belum masuk jalur ini. [UU Nomor 27 Tahun 2026, terutama Pasal 106–108, 110, dan 112](https://jdih.kemnaker.go.id/peraturan/detail/3126/undang-undang-nomor-27-tahun-2026)

Dalam prototipe, usia yang diisi peserta atau dihitung dari tanggal lahir rekaan dipakai untuk menguji penyaringan. Sebelum layanan dibuka untuk anak, pemilik produk perlu menilai risiko tiap fitur, menetapkan mekanisme pemeriksaan usia dan persetujuan yang sesuai, serta menentukan siapa yang menangani pengaduan. Penilaian ini juga mencakup pengumpulan kontak, tanggal lahir, CV, serta akses ke tautan eksternal. [PP Nomor 17 Tahun 2025](https://peraturan.go.id/files/pp-no-17-tahun-2025.pdf) · [Permenkomdigi Nomor 9 Tahun 2026](https://jdih.komdigi.go.id/produk_hukum/view/id/1007/t/peraturan-menteri-komunikasi-dan-digital-nomor-9-tahun-2026)

## 5. Kebutuhan fungsional dan kriteria penerimaan

| ID | Fitur | Kriteria penerimaan rilis pertama |
| --- | --- | --- |
| F01 | Cari dan saring | Kata kunci mencocokkan posisi atau perusahaan. Semua filter aktif diterapkan bersama. Hasil kosong menawarkan penghapusan filter pilihan satu per satu. Jika ada peluang yang lolos syarat usia dan pendidikan sebelum filter pilihan diterapkan, sarankan melonggarkan filter. Jika jumlahnya sudah nol sejak awal, jelaskan bahwa katalog belum memiliki peluang terkonfirmasi untuk profil itu. |
| F02 | Periksa kecocokan | Terapkan aturan bagian 4 melalui semua titik masuk. Pada tautan langsung yang tidak sesuai, tampilkan alasan spesifik dan pilihan kembali mencari. |
| F03 | Kartu dan detail transparan | Sajikan semua atribut kartu pada bagian 3 langkah 3 sebelum pengguna membuka detail. Pada detail, tambahkan tugas sehari-hari, skema pembayaran, akses lokasi bila diketahui, syarat pendidikan, tenggat, sumber, waktu pemeriksaan, dan alasan kecocokan. Nilai kosong mempunyai label yang dapat dibaca. |
| F04 | Buka kanal lamaran | Tombol hanya aktif untuk posisi yang sedang tayang dan lolos pemeriksaan. Tampilkan identitas pemberi kerja, jenis kanal, dan tujuan terverifikasi. Jika posisi ditutup, jalankan alur alternatif pada bagian 3. Jika pengecekan status gagal, tawarkan **Coba lagi**. Klik keluar dihitung sebagai kunjungan ke kanal pemberi kerja. |
| F05 | Kelola katalog | Admin yang berwenang dapat membuat draf, meninjau, menerbitkan, menahan, dan menutup lowongan. Tampilkan lencana **Pemberi kerja terverifikasi** sesuai bagian 7. Catat sumber, waktu pemeriksaan, peninjau, dan alasan perubahan. Ketentuan pemeriksaan ulang ada di bagian 7. |
| F06 | Laporkan masalah | Dari detail, pengguna dapat memilih tautan rusak, posisi sudah ditutup, syarat keliru, atau permintaan biaya. ID lowongan terisi otomatis. Beri konfirmasi penerimaan dan tampilkan laporan pada antrean admin. |
| F07 | Unduh dan gunakan CV | Dari beranda atau detail, pengguna dapat memilih salah satu dari dua DOCX tanpa akun pelamar. Tampilkan pratinjau isi ringkas, contoh siap salin, pertanyaan pemandu, status unduhan, dan percobaan ulang bila gagal. Dari detail, pertahankan rujukan ke posisi yang dipilih. |
| F08 | Kelola profil pelamar | Pengguna dapat melihat, menyimpan sebagian, mengubah, dan menghapus profil sendiri selama sesi aktif. Tanggal lahir menjadi sumber usia jika tersedia. Perubahan usia atau pendidikan memperbarui hasil. Nama belakang, kontak, minat, dan CV yang kosong tidak menghalangi pencarian atau akses lamaran. |
| F09 | Kelola CV pribadi | Validasi isi dan tipe berkas serta batas 5 MB sebelum CV tersedia. Tolak unggahan yang tidak lolos pemeriksaan dengan alasan yang bisa diperbaiki. Pengguna dapat mengunduh, mengganti, dan menghapus CV sendiri. Ganti berkas secara utuh setelah berkas baru diterima. |
| F10 | Cocokkan waktu luang dan sif | Hitung tiga status bagian 3.2 dengan hasil konsisten pada kartu dan detail. Hitung ulang setelah jadwal pelamar atau sif berubah. Filter **Hanya jadwal cocok** hanya menerima status **Jadwal cocok**. |
| F11 | Peta tempat kerja Kota Bandung | Daftar dan peta menerapkan aturan kelayakan serta filter yang sama. Hanya lokasi penempatan publik terkonfirmasi di Kota Bandung memperoleh pin dan tautan rute. Lokasi pengguna opsional, diperbarui saat peta aktif, dan berhenti ketika pengguna menonaktifkan fitur atau meninggalkan tampilan. |
| F12 | Nilai CV untuk posisi ini | Atas pilihan pemilik sesi, nilai CV terhadap deskripsi posisi terpilih. Tampilkan persentase, cakupan, dan alasan per kriteria menurut bagian 6.1. Jelaskan cara memperbaiki masukan ketika skor belum dapat dihitung. |
| F13 | Perbaiki CV saya | Pelamar dapat melihat perbandingan sebelum/sesudah, mengedit, menerima, atau menolak setiap saran, mengunduh salinan DOCX, lalu menilai ulang. CV asli dan akses ke lamaran tetap tersedia. |

**Ponsel dan aksesibilitas.** Pada lebar 360 piksel, kartu, ringkasan syarat, formulir profil, pemilih berkas CV, pilihan template, dan tombol dapat digunakan tanpa menggulir horizontal. Status memiliki label teks. Seluruh alur pencarian hingga menyimpan profil atau mengunduh CV dapat dijalankan dengan papan ketik dan fokus yang terlihat.

**Target awal kecepatan.** Untuk daftar dan detail, targetkan LCP (waktu tampil elemen konten terbesar) maksimal 2,5 detik pada median tiga pengukuran per halaman dengan cache dingin, emulasi ponsel 4G yang sama dan katalog uji 20 posisi. Catat versi alat, profil jaringan/CPU dan hasil aktual. Ini sasaran pengembangan tim. Daftar dan detail memuat alamat teks lebih dahulu. Komponen peta dan peta dasar baru diunduh setelah pengguna membuka peta.

## 6. Template CV yang dapat digunakan

| Varian | Isi yang membedakannya | Berkas untuk evaluasi |
| --- | --- | --- |
| Siswa SMA aktif | Kelas, perkiraan lulus, proyek atau kegiatan sekolah, keterampilan, dan ketersediaan di luar jam sekolah bila relevan. | [Template CV Siswa SMA Aktif](https://chatgpt.com/library?file_id=libfile_5e4809fb520881919961431ef312d1dd&account_id=personal) |
| Lulusan baru SMA | Tahun lulus, pengalaman atau proyek, keterampilan, serta pelatihan atau sertifikat jika ada. Pengalaman kerja formal bersifat opsional. | [Template CV Lulusan Baru SMA](https://chatgpt.com/library?file_id=libfile_cfe8d37d49708191a37e0f73e87f1f2f&account_id=personal) |

Berkas awal berbahasa Indonesia, satu halaman A4, satu kolom, dan seluruh teksnya bisa diedit. Kolom kontak cukup berisi kota serta email atau nomor telepon aktif. Di web publik, sediakan kedua berkas sebagai unduhan langsung dari NemuLoker tanpa izin akses dokumen pribadi.

**Contoh panduan.** Untuk lowongan administrasi, peserta yang pernah mengurus pendaftaran pentas seni bisa menulis “Merekap nama peserta di lembar kerja dan menyerahkan daftar hadir kepada panitia.” Sebelum mengirim, pengguna mengganti penanda dalam kurung siku, menghapus bagian opsional yang kosong, mengecek kontak, dan menyimpan berkas sesuai format yang diminta pemberi kerja. Ekspor ke PDF dilakukan di editor pilihan pengguna.

Di halaman unduh, sediakan contoh yang dapat disalin satu per satu. Untuk proyek kuliah, misalnya “Menguji formulir pendaftaran kelompok dan mencatat lima masalah untuk diperbaiki.” Untuk praktik SMK, “Memeriksa instalasi kabel jaringan sesuai daftar pemeriksaan guru.” Minta pengguna menyesuaikan kegiatan dan angka dengan pengalaman sebenarnya. Dalam **Profil saya**, tautkan panduan singkat “Apa kegiatannya?”, “Apa yang kamu kerjakan?”, dan “Apa hasilnya?”. Susun jawaban menjadi draf poin CV yang dapat diedit dan disalin. Pertanyaan ini opsional, berjalan di perangkat, dan terbuka juga dari halaman template tanpa akun. Dua DOCX lama tetap dapat dipakai oleh siswa dan lulusan SMA/SMK.

**Uji berkas.** Buka kedua varian di Word dan Google Docs, termasuk alur pengisian dari ponsel. Ganti data contoh, hapus satu bagian opsional, simpan DOCX, ekspor PDF, lalu buka kembali hasilnya untuk memeriksa keterbacaan. Pengguna mengirim berkas sendiri melalui kanal resmi. Jika ingin menyimpan CV di profil untuk sesi tersebut, pengguna dapat mengunggah hasil akhirnya sesuai bagian 3.1. Mengunduh template atau mengunggah CV ke profil tidak mengirim lamaran.

### 6.1 Nilai CV untuk posisi ini (F12)

Seorang siswa yang ingin melamar sebagai admin toko bisa memilih lowongan tersebut, memakai CV di profilnya atau mengunggah PDF/DOCX hingga 5 MB melalui alur F09. Sebelum mulai, layar menyebut nama posisi, CV yang akan dibaca, tujuan pemrosesan, masa simpan, dan siapa yang dapat melihat hasil. Pelamar menekan **Nilai CV untuk posisi ini** atau langsung **Lanjut melamar**. Membuka profil, mengunduh template, dan menjawab panduan lokal tidak memulai analisis.

Judul hasil berbunyi **Kualitas CV untuk [nama posisi]**. Sistem membaca format dokumen, kemudian AI mencocokkan isinya dengan deskripsi lowongan dan mengusulkan perbaikan. Aplikasi menghitung persentase dari rubrik di bawah. Skor ini bukan peluang diterima kerja. Persentase yang lebih tinggi berarti bukti dalam versi CV ini lebih memenuhi rubrik untuk posisi itu. Tampilkan kutipan singkat dari CV atau syarat lowongan, alasan, dan tindakan berikutnya. Jika bukti belum ditemukan, sebutkan bagian yang sudah diperiksa. Hasil hanya untuk pelamar. Keputusan kelayakan, urutan katalog, akses tombol **Lamar**, dan keputusan pemberi kerja terpisah dari skor.

| No. | Kriteria | Bobot | Apa yang diperiksa |
| --- | --- | ---: | --- |
| 1 | Relevansi dengan posisi | 12 | Apakah isi CV menjawab tugas utama posisi? Tunjukkan pasangan tugas lowongan dan contoh kegiatan dalam CV. |
| 2 | Informasi kontak jelas dan aktif | 5 | Cari minimal satu email atau nomor yang terbaca dan berformat wajar. Pelamar sendiri mengonfirmasi keaktifannya. Selama itu belum diketahui, tandai “Keaktifan belum dikonfirmasi”. |
| 3 | Pengalaman atau proyek yang relevan | 11 | Cari peran dan tindakan nyata. Proyek sekolah, organisasi, PKL, kepanitiaan, tugas kuliah, atau kerja formal diterima dengan tolok ukur yang sama. |
| 4 | Keterampilan sesuai kebutuhan posisi | 10 | Cocokkan kemampuan dengan kebutuhan yang disebut di lowongan. Beri nilai lebih bila pengguna menunjukkan bagaimana ia memakainya. |
| 5 | Pencapaian atau bukti kontribusi | 9 | Cari hasil yang jelas, misalnya daftar hadir yang dipakai panitia. Bukti kualitatif diterima. Angka bersifat opsional. |
| 6 | Struktur rapi dan mudah dibaca | 6 | Periksa judul bagian, pemisahan paragraf dan butir, serta kemudahan menemukan pengalaman atau keterampilan. |
| 7 | Keterbacaan oleh ATS | 6 | Uji apakah teks bisa diekstrak dan bagian penting terbaca dalam urutan yang benar. Ini perkiraan keterbacaan oleh sistem pelacakan pelamar (ATS). Setiap sistem dapat memberi hasil berbeda. |
| 8 | Ringkas dan padat | 5 | Tandai pengulangan, kalimat bertele-tele, dan detail yang mengaburkan kontribusi. Nilai kepadatan isi sesuai pengalaman pelamar. |
| 9 | Ketepatan penulisan | 5 | Tunjukkan dugaan salah ketik atau ejaan berikut koreksinya. Periksa konteks nama orang, produk, dan istilah teknis sebelum mengusulkan penggantian. |
| 10 | Informasi jujur dan dapat dipertanggungjawabkan | 7 | Periksa konsistensi tanggal, peran, dan klaim yang tertulis. Mintalah klarifikasi jika ada pertentangan. Skor mencakup konsistensi yang terlihat. Pelamar mengonfirmasi kebenaran pengalamannya. |
| 11 | Kata kunci sesuai deskripsi pekerjaan | 8 | Cari istilah penting atau padanannya dalam konteks yang benar. Pengulangan kata yang sama tidak menambah nilai. |
| 12 | Portofolio atau GitHub jika relevan | 4 | Jika posisi meminta contoh karya atau perannya jelas membutuhkan karya, periksa keberadaan tautan dan keterangan karya. Tautan dibaca sebagai teks. Untuk posisi yang tidak membutuhkannya, tandai “Tidak berlaku”. |
| 13 | Format dan tata letak profesional | 5 | Periksa konsistensi visual yang dapat diamati, misalnya gaya judul, spasi, dan perataan. Bila informasi tata letak hilang saat ekstraksi, tandai “Belum dapat dinilai”. |
| 14 | Urutan informasi jelas | 3 | Periksa alur antarbagian dan urutan waktu yang mudah diikuti. Misalnya, kegiatan terbaru muncul lebih dahulu dalam satu bagian. |
| 15 | CV disesuaikan untuk setiap posisi | 4 | Lihat bagian yang ditonjolkan di awal CV dan rincian yang dipilih untuk posisi ini. Gunakan satu CV dan satu lowongan sebagai dasar penilaian. |
| | **Total bobot usulan** | **100** | Bobot dapat dikalibrasi setelah diuji dengan contoh CV dan penilai manusia. |

**Cara menghitung skor.** Setiap kriteria yang dapat diperiksa mendapat nilai 0–4. Nilai 0 berarti unsur yang diperlukan memang tidak ditemukan pada masukan yang terbaca, 1 berarti ada petunjuk lemah, 2 berarti terpenuhi sebagian, 3 berarti terpenuhi dengan jelas, dan 4 berarti terpenuhi lengkap dengan bukti yang sesuai. Contoh untuk kriteria 4 pada posisi yang meminta pengolahan data dengan Excel dan penyusunan laporan. Pelamar yang hanya menyebut Excel memenuhi sebagian kebutuhan. CV yang menunjukkan penggunaan Excel untuk merekap data dan menyusun laporan memiliki bukti untuk kedua kebutuhan.

`Skor (%) = bulatkan(100 × jumlah(bobot × nilai / 4) / jumlah bobot yang dinilai)`

- **Tidak berlaku** berarti kriteria memang tidak dibutuhkan, misalnya GitHub untuk admin toko yang tidak meminta portofolio. **Belum dapat dinilai** berarti bukti teknis atau deskripsi pekerjaan kurang memadai. Keduanya dikeluarkan dari penyebut skor dan ditampilkan beserta alasannya. Jika portofolio diperlukan tetapi benar-benar absen dari CV yang terbaca, nilainya 0.
- Nilai kriteria 2 berdasarkan keterbacaan dan format kontak. Catat konfirmasi keaktifan secara terpisah tanpa menghubungi nomor atau email tersebut. Untuk kriteria 10, tampilkan catatan klarifikasi pada klaim yang meragukan. Bila bahan untuk memeriksa konsistensi tidak cukup, gunakan **Belum dapat dinilai**.
- Tampilkan cakupan sebagai **jumlah bobot yang dinilai / jumlah bobot yang berlaku**. Usulan pilot menampilkan persentase hanya jika cakupan mencapai 80%, kriteria 1, 3, dan 4 dapat diperiksa, serta CV dan deskripsi tugas posisi dapat dibaca. Untuk CV hasil pindai tanpa teks atau lowongan tanpa rincian tugas, tampilkan alasannya dan tindakan berikut, misalnya unggah DOCX atau pilih posisi dengan deskripsi lengkap. Jangan tampilkan angka 0% sebagai pengganti kegagalan.
- **Contoh hitung.** Untuk admin toko, portofolio tidak berlaku. Jika 14 kriteria lain dapat dinilai, bobot yang tersedia adalah 96. Jika total poin tertimbangnya 72, skor menjadi **75%**, dengan cakupan **96/96**. Saat pelamar mengganti posisi, buat penilaian baru dengan tuntutan posisi tersebut.

### 6.2 Perbaiki CV saya (F13)

1. Dari hasil, tampilkan maksimal tiga saran prioritas berdasarkan kekurangan yang paling berdampak pada posisi. Pada usulan ambang **di bawah 70%**, tampilkan tombol utama **Perbaiki CV saya**. Pada skor lain tombol tetap tersedia. Jika analisis belum lengkap, tampilkan hanya saran yang memiliki dasar.
2. Pada setiap saran tampilkan **Teks asli**, **Usulan**, **Alasan**, dan pilihan **Terima**, **Edit**, atau **Lewati**. Dalam contoh rekaan untuk admin toko, CV memuat “Panitia bazar sekolah” dan “Saya merekap daftar peserta di Excel.” Usulannya bisa berbunyi “Merekap daftar peserta bazar sekolah menggunakan Excel.” Jika hasil kegiatannya belum diketahui, tanyakan “Bagaimana panitia menggunakan daftar itu?” Pelamar boleh melewatinya.
3. Pelamar meninjau pratinjau dan membenarkan setiap fakta tambahan sebelum **Unduh salinan DOCX**. Ekspor memakai tata letak satu kolom. Tampilkan semua bagian termasuk yang tidak diubah agar pelamar dapat memeriksa isi dan kontaknya. Hentikan ekspor jika ada bagian sumber yang belum berhasil dipindahkan ke pratinjau. Pengguna tetap bisa menyalin saran secara terpisah.
4. **Nilai ulang** memeriksa berkas hasil ekspor dengan rubrik dan versi deskripsi posisi yang sama. Tampilkan skor sebelum dan sesudah beserta perubahan per kriteria bila kedua skor tersedia dan dapat dibandingkan. Jika posisi, rubrik, atau versi model penilai berubah, beri label penilaian baru. Jika cakupan berubah, tampilkan perbedaannya bersama kedua skor. Unduhan tidak mengganti lampiran profil. Pelamar dapat menggantinya sendiri melalui F09. Hasil dan draf dapat dihapus dari sesi.

## 7. Sumber lowongan dan kerja admin

Pada pilot, admin mengambil lowongan dari halaman karier resmi atau mitra yang identitasnya dapat dikonfirmasi. Untuk setiap posisi, catat sumber, tautan lamaran, lokasi, persyaratan, jadwal, tenggat atau jadwal pemeriksaan berikutnya, dan tanggal pemeriksaan terakhir. Simpan bukti konfirmasi pemberi kerja untuk syarat yang tidak tertulis di sumber.

**Lencana pemberi kerja.** Sebelum posisi dapat tayang, kurator mencocokkan identitas usaha atau mitra, sumber yang bisa diperiksa, dan kanal resmi untuk posisi itu. Catat bukti, lingkup, waktu, dan peninjau. Pada kartu, label **Pemberi kerja terverifikasi** dapat dibuka untuk melihat apa yang diperiksa dan kapan. Sebut pemeriksaan legalitas atau rekam jejak hanya jika ada bukti khusus untuk klaim itu. Jelaskan bahwa pelapor tetap dapat melaporkan pungutan. Perubahan identitas menangguhkan lencana dan penayangan posisi terkait sampai diperiksa kembali. Perubahan satu kanal menahan posisi yang memakainya. Tombol **Laporkan masalah** tetap tersedia.

| Kejadian | Tindakan admin atau sistem |
| --- | --- |
| Draf baru | Cocokkan identitas pemberi kerja, rincian posisi, dan tujuan lamaran. Terbitkan untuk kelompok yang kelayakannya sudah dapat ditentukan. |
| Tenggat berakhir atau pemberi kerja mengonfirmasi posisi terisi | Tutup posisi untuk semua pengguna. Simpan halaman status agar tautan yang dibagikan tetap dapat dijelaskan. |
| Posisi tanpa tenggat | Periksa kembali paling lambat tujuh hari sejak pengecekan terakhir. Saat batas terlewati, tahan penayangan sampai sumber terkonfirmasi kembali. |
| Jadwal, tugas, atau penerimaan pelajar berubah | Cabut kelayakan yang terdampak, perbarui detail, lalu tinjau kembali. Perubahan syarat pelajar saja dapat ditangani per kelompok. |
| Tautan rusak atau ada laporan permintaan biaya | Masukkan laporan ke antrean prioritas. Ketika tujuan rusak atau indikasi pungutan dikonfirmasi dari bukti awal, tahan posisi untuk semua pengguna. Admin mencatat hasil dan dasar keputusan sebelum menerbitkan kembali atau menutup posisi. |

Saat katalog untuk suatu kelompok kosong, tampilkan pesan yang jujur, misalnya “Belum ada lowongan yang terkonfirmasi menerima siswa aktif di wilayah ini.” Pengguna tetap dapat mengambil template CV. Tim mencatat kelompok dan wilayah yang kekurangan pasokan untuk menentukan mitra mana yang perlu dicari.

## 8. Uji pilot dan ukuran keberhasilan

**Usulan sampel:** 12 peserta, masing-masing 3 orang dari empat kelompok pencari kerja. Enam peserta dari kelompok SMA/SMK juga menguji CV dengan profil rekaan. Target berikut merupakan kriteria evaluasi prototipe. Catat hasil per kelompok, perangkat, waktu, dan langkah yang membingungkan. Rekrut kedua kelompok lulusan secara langsung karena belum terwakili dalam survei. Laporkan jenis pendidikan SMA/SMK peserta bila tersedia.

| Hasil yang diuji | Cara ukur dan target awal |
| --- | --- |
| Menemukan peluang | Pada skenario yang memiliki hasil sesuai, sedikitnya 10 dari 12 peserta menemukan satu posisi dan kanal lamaran dalam 3 menit tanpa arahan. Sedikitnya 11 dari 12 menjelaskan alasan kecocokan secara benar. |
| Menyiapkan CV | Sedikitnya 5 dari 6 peserta SMA/SMK, termasuk minimal 2 orang di setiap kelompok SMA/SMK, menghasilkan CV siap lampir dalam 15 menit. Periksa kontak, status pendidikan, satu kegiatan relevan, dan seluruh penanda isian. |
| Kembali melamar | Sedikitnya 5 dari 6 peserta SMA/SMK kembali ke posisi asal dan menemukan kanal pemberi kerja. Uji terpisah dengan posisi yang ditutup saat CV diedit. |
| Ketepatan keputusan | Nol tautan lamaran aktif pada seluruh skenario uji yang tidak memenuhi syarat. Cakup usia 14, 15, 17, 18, usia kosong, syarat ijazah, sif panjang, data pelajar belum lengkap, tautan langsung, dan perubahan status. |
| Pasokan nyata | Admin melaporkan jumlah posisi aktif yang sumbernya terkonfirmasi per kelompok dan wilayah, termasuk kelompok yang masih kosong. Seluruh tautan pada katalog pilot diperiksa sebelum uji langsung. Satu posisi dapat cocok untuk beberapa kelompok. |
| Mengisi dan mengubah profil | Uji pengguna bernama tunggal, profil tanpa kontak, nomor berawalan nol, email keliru, tanggal masa depan, dan perubahan usia tepat saat ulang tahun ke-15 atau ke-18. Mengubah minat hanya memengaruhi filter yang dipilih. |
| Mengelola CV secara privat | Uji PDF dan DOCX, batas tepat 5 MB dan berkas di atas batas, tipe salah, penggantian gagal, serta penghapusan. Browser dengan sesi berbeda tidak dapat membaca profil atau berkas. Setelah profil dihapus atau sesi berakhir, tautan lama tidak membuka CV. |
| Membaca kartu dan memahami lencana | Usulan target 10 dari 12 peserta dapat menyebut status gaji, jam sif, dan arti lencana dari daftar tanpa membuka detail lowongan. Catat jika uang saku yang belum diketahui dianggap nol. |
| Mencocokkan sif | Tanpa salah label pada kasus terkontrol: Sabtu 13–17 lawan 08–12, cakupan penuh, sebagian, alternatif, dua hari wajib, data kosong dan perubahan sif. Uji filter, tab lama, serta aturan pelajar. |
| Kanal dan alternatif | Uji WhatsApp dan formulir resmi di HP, tujuan berubah, kanal gagal, posisi tutup, serta nihil alternatif layak. Uji target LCP pada bagian 5. |
| Menemukan lokasi kerja | Dengan data rekaan, minta peserta menemukan alamat cabang di Kota Bandung, memilih pin yang benar, dan menyalin alamat atau membuka rute. Ulangi tanpa izin lokasi. Periksa juga kasus Kecamatan saja, luar kota, lowongan ditahan, peta gagal, dan GPS berhenti saat tab disembunyikan. |
| Memahami dan memperbaiki CV | Dengan CV rekaan, usulan target 5 dari 6 peserta SMA/SMK dapat menjelaskan satu alasan skor, menerima satu saran yang benar, melewati satu usulan yang kurang sesuai, dan mengunduh salinan tanpa mengubah berkas asli. |
| Mengalibrasi penilaian | Dua penilai manusia menilai secara mandiri contoh CV untuk sedikitnya posisi admin dan pengembang. Sertakan proyek sekolah, format sulit terbaca, serta posisi dengan dan tanpa kebutuhan portofolio. Catat selisih per kriteria, koreksi rubrik bila perlu, dan uji ulang. Periksa tidak ada fakta rekaan pada setiap contoh ekspor. |

**Bukti penggunaan.** Catat jumlah agregat pencarian dengan hasil, pencarian kosong, pilihan template, unduhan berhasil, dan klik ke pemberi kerja. Ukur kesiapan CV melalui tugas dengan data rekaan. Jauhkan nama, nomor telepon, tanggal lahir, email, nama dan isi berkas, serta identitas sesi dari log dan analitik. Klik keluar mengukur kunjungan ke kanal pemberi kerja.

## 9. Urutan pengerjaan dan keputusan rilis

| Tahap | Hasil yang harus dapat diperiksa |
| --- | --- |
| 1. Prototipe | Empat profil pencari kerja dapat mencoba pencarian dan alasan kecocokan menggunakan katalog contoh. Kedua template dapat diisi dan dibuka kembali. Uji formulir profil serta unggah, ganti, unduh, dan hapus CV dengan data rekaan. |
| 2. Pilot terbatas | Katalog nyata untuk wilayah terpilih, sumber yang dapat dikonfirmasi, admin yang menerima laporan, serta alur kembali dari editor CV tersedia. Tetapkan dan tampilkan durasi sesi, verifikasi akses privat dan penghapusan profil beserta CV, lalu jalankan uji bagian 8. |
| 3. Evaluasi rilis | Perbaiki kasus salah kelayakan dan tautan rusak sebelum membuka jalur yang terdampak. Jika peserta gagal menyelesaikan CV, catat titik macet, revisi template atau panduan, lalu uji kembali tugas tersebut. |

**Usulan wilayah pilot.** Bandung Raya menjadi kandidat pertama karena mencakup 13/29 responden (44,8%). Rekomendasi laporan adalah menghubungi **10–15 mitra UMKM/bisnis lokal**. Angka tersebut merupakan target penjajakan. Catat jumlah yang dihubungi, lolos verifikasi, dan memiliki posisi aktif secara terpisah. Pemilik produk mengonfirmasi wilayah, penanggung jawab kurasi/pengaduan, jadwal pelaksanaan, dan kesiapan layanan anak. Undang suatu kelompok untuk uji lamaran nyata setelah sedikitnya satu posisi sesuai telah terkonfirmasi. Jika pasokannya kosong, uji profil dan template lebih dahulu.

**Dokumen terkait.** Model data dan penyimpanan CV dijelaskan dalam [Architecture_NemuLoker.md](./Architecture_NemuLoker.md), hak akses dalam [security_NemuLoker.md](./security_NemuLoker.md), dan panduan implementasi F01–F13 dalam [Agents_NemuLoker.md](./Agents_NemuLoker.md).
