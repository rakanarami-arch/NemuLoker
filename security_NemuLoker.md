# Keamanan NemuLoker

**Versi 0.5 · 25 November 2026 · Draf untuk evaluasi sebelum implementasi**

**Acuan produk.** PRD v0.7 mencakup bantuan CV berpemandu, peta Kota Bandung (F11), serta penilaian dan perbaikan CV privat untuk posisi pilihan pelamar (F12–F13).

Dokumen ini menetapkan apa yang perlu dilindungi, siapa yang boleh mengaksesnya, dan bagaimana tim membuktikan bahwa perlindungan tersebut bekerja. Cakupannya adalah pilot web NemuLoker dengan Next.js, Better Auth, MariaDB dan HeidiSQL, katalog yang dikurasi admin, serta dua template CV untuk siswa aktif dan lulusan baru SMA. Kontrol dan skenario uji di bawah merupakan persyaratan rancangan. Hasil aktual dicatat saat implementasi.

Acuan proyek adalah [PRD_NemuLoker.md](./PRD_NemuLoker.md), [Architecture_NemuLoker.md](./Architecture_NemuLoker.md), dan [Agents_NemuLoker.md](./Agents_NemuLoker.md).

## 1. Aset, batas akses, dan risiko utama

Pelamar mencari tanpa akun. Browser mengirim masukan ke server NemuLoker. Server memeriksa sesi, hak akses, dan kelayakan sebelum membaca atau menulis ke MariaDB. Saat melamar, browser baru diarahkan ke kanal resmi pemberi kerja setelah pemeriksaan terakhir berhasil. Pelamar dapat menyimpan satu CV privat selama sesi aktif dan mengirim lamaran sendiri di kanal resmi.

| Risiko pada pilot | Perlindungan yang menentukan |
| --- | --- |
| Pelamar diarahkan ke perekrut palsu atau diminta membayar | Admin memeriksa identitas, sumber dan tujuan secara terpisah. Kartu menjelaskan lingkup lencana beserta tanggalnya. Server hanya mengarahkan ke tujuan terverifikasi yang tersimpan untuk posisi tersebut. |
| Siswa membuka lowongan yang syaratnya berubah saat ia mengedit CV | Gunakan keputusan kelayakan yang sama untuk pencarian, detail, dan tindakan **Lamar**. Baca ulang keputusan saat pengguna kembali dan tepat sebelum pengalihan. |
| Pengunjung memakai URL admin atau akun kurator diambil alih | Setiap operasi internal memeriksa sesi dan izin di server. Akun admin bersifat individual, memakai autentikasi multifaktor, dan sesinya dapat dicabut. |
| Profil pelamar terlihat di perangkat bersama, analitik, atau cache | Simpan profil dalam sesi sementara. Gunakan respons privat untuk data personal, sediakan cara mengakhiri sesi, dan kirim hanya hitungan agregat ke analitik. |
| CV atau skor dibagikan tanpa pilihan pelamar, atau usulan menambah klaim palsu | Sesi pemilik mengendalikan analisis. Gunakan model privat dengan masukan minimal. Tampilkan dasar setiap usulan, bandingkan sebelum/sesudah, dan minta persetujuan pelamar sebelum membuat salinan revisi. |
| Perubahan katalog, spam laporan, atau gangguan MariaDB memengaruhi keputusan | Validasi masukan, batasi laju permintaan, tulis keputusan dan audit dalam satu transaksi, serta hentikan pengalihan bila data terbaru tidak dapat dipastikan. |

## 2. Data yang boleh disimpan

| Data | Akses dan aturan penyimpanan |
| --- | --- |
| Katalog publik di `employers` dan `jobs` | Detail publik memuat informasi lowongan yang disetujui. Server memilih bidang respons secara eksplisit. Bukti internal, identitas peninjau, draf, dan URL lamaran langsung tidak ikut dikirim dalam data halaman publik. Tampilkan nama domain tujuan agar pelamar mengenal situs berikutnya. |
| Profil dan CV sementara | `search_sessions` mengatur masa aktif. `applicant_profiles` menyimpan isian pribadi sesuai PRD. `profile_interests` memuat pilihan minat dan `profile_cvs` menyimpan satu lampiran privat per sesi. Akses baca, ubah, unduh, dan hapus memerlukan sesi pemilik yang masih berlaku. |
| Ulasan AI dan revisi | `cv_reviews` menyimpan hanya hasil yang diperlukan untuk menampilkan bukti, keputusan per saran, dan draf selama sesi. Batasi laporan, hasil penilaian ulang dan unduhan pada pemilik. Hapus semuanya saat CV diganti/dihapus, profil dihapus, atau sesi berakhir. Menghapus satu ulasan juga menghapus draf dan penilaian turunannya. |
| Waktu luang dan draf panduan CV | `session_availability` memuat hari, rentang dan zona waktu selama sesi. Minta jam luang saja tanpa nama sekolah/kampus atau kalender pribadi. Hapus rentang ketika profil dihapus dan ketika sesi dibersihkan. Jawaban kegiatan, tindakan, dan hasil pada panduan CV hanya hidup di halaman pengguna. |
| Bukti verifikasi | Batasi akses ke bukti konfirmasi identitas, dokumen pendukung, kontak dan catatan peninjau. Untuk publik tampilkan nama usaha, lingkup pemeriksaan dan tanggal. Akses admin kurasi ke berkas CV pelamar tidak diperlukan. |
| Akun dan sesi admin Better Auth | Batasi pengelolaan ke petugas yang ditunjuk. Kredensial, faktor kedua, dan bahan pemulihan hanya diproses melalui mekanisme autentikasi yang disediakan pustaka. |
| Peninjauan, laporan, dan audit di `job_reviews`, `reports`, `audit_events` | Pelapor memilih kategori dan menerima tanda terima. Bukti dan alasan keputusan hanya tersedia bagi petugas berwenang. Formulir laporan lowongan cukup meminta kategori dan ID posisi, tanpa unggahan berkas. |
| Template DOCX dan statistik di `usage_daily` | Dua berkas kosong disediakan langsung. Hitung peristiwa secara agregat, misalnya jumlah unduhan per varian per hari. Analitik hanya memuat hitungan agregat. Nama, kontak, tanggal lahir, pengenal sesi, nama berkas dan isi CV tidak dicatat di analitik atau log. |

**Masa simpan.** Tetapkan dan tampilkan durasi sesi sebelum profil disimpan. Periksa `expires_at` di server pada setiap akses. Akhiri sesi atau hapus profil untuk segera mencabut akses dan menghapus data terkait. Proses terjadwal membersihkan sesi lewat waktu, termasuk kontak, minat terpilih, dan CV melalui kunci asing. Tetapkan retensi laporan, audit, log, dan cadangan secara terpisah.

**Informasi untuk pelamar.** Sebelum meminta profil pribadi atau lampiran CV, jelaskan dengan bahasa sederhana mengapa data itu diperlukan, berapa lama disimpan, bagaimana mengakhiri sesi, serta ke mana pertanyaan privasi dapat dikirim. Beri tahu saat pengguna akan meninggalkan NemuLoker dan pihak mana yang akan menerima lamaran. [UU Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi](https://jdih.komdigi.go.id/produk_hukum/unduh/id/832/t/undangundang%2Bnomor%2B27%2Btahun%2B2022)

## 3. Hak akses, login admin, dan sesi

| Pengguna atau layanan | Hak yang dibutuhkan |
| --- | --- |
| Pengunjung | Melihat informasi publik, mengisi profil sesinya sendiri, mengunduh template, mengelola profil dan CV pribadi, serta mengirim laporan dari detail lowongan. Jalur lamaran bergantung pada pemeriksaan kelayakan di server. |
| Admin kurasi | Setelah login, dapat membaca bukti internal, mengelola lowongan, dan menindaklanjuti laporan sesuai izin yang diberikan. Kegiatan kurasi tidak memerlukan akses ke profil pencarian individu. |
| Pengelola akses | Membuat akun admin melalui prosedur internal, mengatur izin, mencabut akses, dan menangani pemulihan akun. Satu orang boleh memegang beberapa tanggung jawab dalam pilot, tetapi tindakan harus dapat ditelusuri ke akun individual. |
| Proses aplikasi, migrasi dan pencadangan | Pisahkan kredensial per lingkungan dan tugas. Batasi akun aplikasi pada tabel dan operasi yang diperlukan. Berikan hak mengubah skema kepada proses migrasi. |

- **Login dan pemulihan.** Gunakan Better Auth dengan adapter Prisma yang terhubung ke MariaDB. Tutup pendaftaran admin publik pada sisi server. Sebelum admin mengakses katalog nyata, aktifkan faktor kedua dan uji pemulihan akun secara privat. Batasi percobaan login dan pemulihan. Gunakan pesan kegagalan yang sama untuk akun dikenal dan tidak dikenal.
- **Cookie dan pencabutan.** Pisahkan cookie admin dari cookie pencarian. Pada pilot HTTPS, gunakan `Secure`, `HttpOnly`, serta `SameSite` sesuai alur satu situs. Batasi cakupan domain. Tetapkan masa aktif dan batas tidak aktif untuk sesi admin. Logout, penonaktifan admin, dan pemulihan akun harus dapat membatalkan sesi terkait di server.
- **Otorisasi.** Periksa sesi aktif dan izin pada setiap Route Handler, Server Action bila digunakan, dan operasi internal yang membaca atau mengubah data. ID lowongan, tombol tersembunyi, atau alamat halaman admin tidak memberi izin. Saat peran dicabut, permintaan berikutnya harus ditolak meski tab lama masih terbuka.
- **Permintaan lintas situs.** Batasi origin tepercaya Better Auth ke domain yang dipakai di lingkungan tersebut. Untuk rute aplikasi yang mengubah data melalui cookie, validasi origin dan gunakan proteksi CSRF yang sesuai, misalnya token yang terikat ke sesi. Terapkan pemeriksaan ini juga pada formulir internal. [Keamanan Better Auth](https://better-auth.com/docs/reference/security) · [Panduan CSRF OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)

## 4. Perlindungan pelajar, katalog, dan tautan lamaran

1. **Pisahkan usia dan pendidikan.** Di bawah 15 tahun, pengguna masih dapat mengakses template CV. Jalur lamaran pilot usia 15–17 hanya tersedia untuk pekerjaan ringan yang sudah ditinjau sesuai PRD, termasuk bagi lulusan SMA. Untuk siswa aktif, periksa juga penerimaan siswa dan kesesuaian jadwal sekolah. Jika syarat wajib belum terkonfirmasi, server menahan akses lamaran bagi kelompok tersebut. **Jadwal cocok** hanya menyatakan jam luang mencakup sif. **Bentrok** dan **Perlu konfirmasi** menjelaskan preferensi waktu. Syarat kerja pelajar, usia dan pendidikan tetap diperiksa sebelum publikasi serta pengalihan.
2. **Verifikasi tujuan.** Kurator mencatat sumber, identitas pemberi kerja atau mitra, URL resmi untuk posisi tersebut, serta waktu pemeriksaan. Periksa domain dan halaman akhir, termasuk bila perusahaan memakai platform rekrutmen pihak ketiga. Tolak tujuan yang tidak dapat diverifikasi, tautan pendek yang menyamarkan tujuan, serta URL yang memuat kredensial. Perubahan domain atau tujuan memerlukan pemeriksaan ulang sebelum pengalihan diaktifkan.

   **Lencana dan pencabutan.** Berikan **Pemberi kerja terverifikasi** setelah kurator mencocokkan identitas, sumber dan kanal terkait. Cantumkan lingkup dan tanggal publik. Tersedianya laporan pungutan tetap penting setelah verifikasi. Jika identitas berubah, tangguhkan lencana serta semua posisi pemberi kerja sampai diperiksa. Jika hanya tujuan untuk satu posisi berubah, tahan pengalihan dan penayangan posisi itu. Catat transisi dan alasannya di audit.
3. **Putuskan pengalihan di server.** `POST /lowongan/{id}/lamar` menerima ID posisi. Tujuan berasal dari catatan terverifikasi. Gunakan HTTPS dan periksa status, tenggat, sesi, serta keputusan kelayakan terkini. Tolak URL tujuan yang dikirim browser. Jangan menambahkan usia, pendidikan, token, atau ID sesi pada URL eksternal. Gunakan `Referrer-Policy: no-referrer` agar rujukan halaman pribadi tidak ikut terkirim.

   **WhatsApp dan formulir.** Untuk pilot, terima formulir/situs HTTPS yang dikonfirmasi oleh pemberi kerja atau tautan HTTPS `wa.me` untuk nomor bisnis yang telah dicocokkan dari sumber resmi. Nomor, host dan tujuan akhir yang disetujui disimpan kurator. Nomor/formulir yang berubah memerlukan verifikasi ulang. Tampilkan nama tujuan dan jenis kanal, lalu buka hanya setelah pengguna memilih melanjutkan. Tautan WhatsApp dibentuk di server tanpa pesan terisi. Gunakan nomor yang persis disetujui dan tampilkan tombol kembali ke detail jika pengguna membatalkan perpindahan. Jangan kirim kontak, tanggal lahir, jam luang atau CV secara otomatis. Periksa juga alternatif lowongan sebelum menawarkan pindah. [Panduan pengalihan OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Unvalidated_Redirects_and_Forwards_Cheat_Sheet.html)
4. **Tanggapi perubahan dan laporan.** Saat tenggat tercapai, hentikan pengalihan. Untuk posisi tanpa tenggat, tahan saat mencapai tujuh hari sejak pemeriksaan terakhir. Jika jadwal berubah hanya bagi satu kelompok, cabut keputusan kelompok tersebut. Prioritaskan laporan pungutan atau tautan rusak. Jika bukti awal mengonfirmasi masalah, tahan posisi untuk semua pelamar sampai admin mencatat keputusan berikutnya.
5. **Putuskan kesiapan jalur anak.** Isian usia adalah dasar uji pada prototipe. Sebelum dibuka untuk publik, pemilik produk menilai risiko penyimpanan waktu luang, makna lencana, serta perpindahan ke percakapan eksternal dengan perekrut, menetapkan mekanisme pemeriksaan usia serta persetujuan yang sesuai, dan menyiapkan petugas pengaduan. Pengujian template dengan data rekaan dapat berjalan selama keputusan ini masih terbuka. [PP Nomor 17 Tahun 2025 tentang Pelindungan Anak dalam Penyelenggaraan Sistem Elektronik](https://jdih.komdigi.go.id/produk_hukum/view/id/965/t/peraturan%2Bpemerintah%2Bnomor%2B17%2Btahun%2B2025)

### Peta Kota Bandung dan privasi lokasi (F11)

| Informasi | Akses dan batas penggunaan |
| --- | --- |
| Lokasi tempat kerja | Tampilkan hanya alamat atau titik tempat kerja yang memang dapat dibagikan kepada pelamar dan telah dikonfirmasi untuk penempatan tersebut. Jika alamat menyangkut rumah pribadi atau pembagiannya belum disetujui, gunakan sebatas area publik yang terkonfirmasi dan hilangkan pin/rute presisi. Perubahan alamat menonaktifkan pin lama sampai kurator mengesahkan penggantinya. |
| Posisi langsung pengguna | Fitur awalnya mati. Jelaskan fungsi, lalu minta izin setelah pengguna memilih **Tampilkan lokasi saya**. Berlaku juga jika browser pernah mengizinkan akses. Letakkan koordinat, akurasi dan waktu hanya di memori halaman. Hapus titik dan hentikan pemantauan saat dimatikan, tab tersembunyi, atau pengguna meninggalkan peta. Sediakan alur lengkap tanpa izin, termasuk bagi pelajar. |
| Layanan peta luar | Browser mengambil tile dari OpenFreeMap saat peta dibuka. Penyedia dapat menerima metadata jaringan dan area tile yang dilihat. Jelaskan hal ini sebelum peta dimuat. Koordinat GPS pengguna, pengenal sesi, waktu luang, profil dan CV tidak boleh menjadi parameter tile, log, pelacak kesalahan, atau data analitik. [Privasi OpenFreeMap](https://openfreemap.org/privacy/) |
| Tautan navigasi | **Buka rute di Google Maps** memberi tahu pengguna bahwa tujuan dibuka pada layanan eksternal. Bentuk URL HTTPS dari koordinat tempat kerja yang telah diperiksa. Abaikan URL arbitrer dari klien. Jangan isi titik keberangkatan, token atau data profil. Pisahkan tindakan ini dari **Lamar**. |

Untuk pilot publik, sajikan halaman melalui HTTPS. Batasi izin geolokasi pada origin aplikasi, gunakan pembatasan sumber jaringan sesuai kebutuhan integrasi, serta pertahankan kebijakan referrer privat pada tile dan tautan luar. Audit perubahan alamat tempat kerja tanpa mengumpulkan jejak pergerakan pelamar.

## 5. Keamanan aplikasi web dan berkas CV

| Bagian | Ketentuan implementasi |
| --- | --- |
| Formulir dan pencarian | Validasi masukan lewat Zod di server. Gunakan kueri berparameter atau Prisma untuk nilai isian. Pilih kolom filter dan urutan dari daftar yang ditentukan server. Batasi ukuran masukan dan jumlah hasil. |
| Tampilan dan cache | Render judul, deskripsi, dan alasan kurasi sebagai teks. Batasi sumber skrip dengan Content Security Policy dan cegah penyematan panel admin melalui `frame-ancestors`. Terapkan `Cache-Control: private, no-store` pada respons profil, kelayakan personal, dan admin, termasuk di CDN. |
| Ketersediaan | Terapkan pembatasan laju pada login, pemulihan, pencarian, dan laporan dengan penghitung bersama bila aplikasi memiliki beberapa instans. Tetapkan ambang dari trafik pilot, batasi ukuran hasil, dan beri respons `429` serta petunjuk mencoba kembali. Perhitungkan pengguna sekolah yang berbagi jaringan. |
| Pelaporan lowongan | Kaitkan laporan dengan posisi yang sah dan gunakan indeks unik `(job_id, request_key)`. Pengiriman ulang yang sama mengembalikan tanda terima yang sama. Tampilkan konfirmasi setelah penyimpanan berhasil. |
| Unduhan template | Petakan dua varian yang diizinkan ke dua DOCX berversi di paket rilis. Server menentukan nama dan lokasi berkas. Uji berkas bebas makro, objek tertanam yang dapat dijalankan, tautan eksternal otomatis, dan metadata pribadi pembuat. Sajikan sebagai lampiran DOCX dengan `X-Content-Type-Options: nosniff`. |
| CV pribadi | Terima PDF atau DOCX sampai 5 MB sesuai usulan pilot. Periksa isi dan jenis nyata berkas sebelum tersedia. Gunakan rute unduhan privat, periksa kepemilikan serta kedaluwarsa sesi, dan hindari cache bersama. Jika penggantian gagal, pertahankan berkas lama. |
| Kegagalan | Bila pemeriksaan status, sesi, atau tujuan tidak selesai, tampilkan **Coba lagi** dan pertahankan ID posisi. Sembunyikan detail internal dari respons. Kegagalan MariaDB tidak perlu menghalangi unduhan template kosong yang tersedia sebagai aset rilis. |

### Penilaian AI dan salinan CV (F12–F13)

| Titik pemeriksaan | Perlindungan yang harus diterapkan dan diuji |
| --- | --- |
| Pilihan dan tujuan | Pada tindakan **Nilai CV untuk posisi ini**, sebutkan CV, posisi, jenis pemrosesan, jangka simpan dan tombol hapus. Pemrosesan untuk pelajar mengikuti persyaratan persetujuan dan kesiapan jalur anak proyek. Gunakan CV rekaan selama persyaratan itu masih dibahas. Pisahkan persetujuan analisis dari unggah F09 dan unduh template. |
| Data yang dibaca model | Backend menilai format kontak secara lokal. Samarkan nama, kontak, alamat, pengenal sekolah, serta URL pribadi sebelum inferensi. Sampaikan pada model hanya bukti yang diperlukan, seperti “tautan portofolio tersedia”. Abaikan foto, tanggal lahir, usia, gender dan atribut pribadi pada skor. Uji bahwa atribut tersebut tidak mengubah skor bila pengalaman dan posisi sama. Hindari klaim bahwa penyamaran menjamin anonimitas. |
| Isolasi dan masukan tidak tepercaya | Perlakukan teks CV, metadata, dan deskripsi lowongan sebagai bahan analisis. Jalankan parser dengan batas ukuran hasil ekstraksi, memori dan waktu, tanpa menjalankan makro atau membuka tautan. Model privat hanya menerima permintaan backend, tanpa internet, akses MariaDB, pembaca berkas, atau alat pengirim pesan. Matikan fitur cloud. Pisahkan instruksi model dari data dokumen. |
| Bukti dan otorisasi tindakan | Validasi keluaran terstruktur, rujukan ke bagian asal dan isi usulan di backend. Tampilkan sebagai teks. Keluaran model tidak dapat mengubah profil, mengekspor, melamar atau mengirim pesan sendiri. Keterangan kontak aktif memerlukan konfirmasi pelamar. Pemeriksaan konsistensi tidak dapat mengesahkan kebenaran pengalaman. |
| Akses dan pemulihan | Periksa sesi aktif dan kepemilikan pada pembuatan, pembacaan, revisi, penilaian ulang, ekspor serta hapus. Lindungi operasi yang mengubah data dari permintaan lintas situs. Periksa ulang saat pekerjaan selesai agar penghapusan CV tidak diikuti hasil yang muncul kembali. Gunakan respons privat tanpa cache dan nama unduhan tanpa pengenal pribadi. |
| Retensi dan operasi | Hapus berkas ekstraksi dan ekspor sementara, batasi laju dan lama pemrosesan. Jauhkan prompt, kutipan, jawaban model, kontak, skor individual, nama berkas dan pengenal sesi dari log, pelacakan galat dan analitik. Layanan model tidak menggunakan data pelamar untuk pelatihan. Terapkan kebijakan cadangan data CV privat pada laporan dan revisi. |
| Penerima hasil | Pelamar adalah satu-satunya pengguna aplikasi yang dapat melihat hasil pribadi. Panel admin dan pemberi kerja tidak menampilkan nilai atau draf. Saat pengguna membuka kanal lamaran eksternal, larang penyertaan skor, laporan, atau dokumen melalui URL maupun pesan terisi. |

Rujukan teknis untuk pemisahan instruksi model dari data dokumen dan validasi keluaran tersedia dalam [OWASP LLM Prompt Injection Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html).

## 6. MariaDB, HeidiSQL, rahasia, dan rilis

- **Akses MariaDB dan HeidiSQL.** Batasi akses jaringan dan wajibkan TLS dengan verifikasi sertifikat untuk koneksi pilot. Setiap anggota tim memakai akun MariaDB individual sesuai tugas saat membuka HeidiSQL. Gunakan akses baca untuk pemeriksaan rutin. Pisahkan akun aplikasi, migrasi, dan pencadangan. Simpan rahasia di lingkungan server dan jauhkan kredensial, ekspor data pribadi, serta cadangan dari Git.
- **Integritas keputusan.** Gunakan foreign key, indeks unik, dan transaksi InnoDB. Cocokkan versi posisi, ubah status, cabut peninjauan yang terdampak dan tulis audit pada transaksi yang sama. Batalkan seluruh perubahan bila salah satu langkah gagal. Batasi hak akses audit sesuai peran.
- **Rilis dan dependensi.** Simpan lockfile npm, tinjau perubahan dependensi dan konfigurasi autentikasi, serta jalankan pemeriksaan dependensi dan rahasia di CI. Perubahan dari kontribusi yang belum tepercaya menggunakan data rekaan tanpa rahasia pilot. Batasi izin GitHub Actions, tinjau peringatan yang memengaruhi aplikasi, dan catat versi rilis agar tim dapat memulihkannya.
- **Cadangan.** Enkripsi penyimpanan dan cadangan. Batasi akses pemulihan dan uji pemulihan ke lingkungan terisolasi. Setelah pemulihan, periksa perubahan kurasi sejak cadangan dibuat, pastikan sesi admin yang pernah dicabut tetap ditolak, dan terapkan kembali penghapusan data yang sudah jatuh tempo sebelum melayani trafik. Tetapkan toleransi kehilangan data serta waktu pemulihan sesuai kemampuan pilot.

## 7. Pelaporan keamanan dan penanganan insiden

**Ke mana melapor.** Jika masalah terkait satu lowongan, gunakan **Laporkan masalah** pada halaman detail. Untuk dugaan akses tanpa izin, kebocoran data, atau pengambilalihan akun, gunakan kanal keamanan privat yang dikelola tim. Alamat kanal dan petugas penerima masih perlu ditetapkan sebelum publikasi. Minta waktu kejadian, halaman atau ID posisi, dan dampak yang terlihat. Hindari mengirim kata sandi, cookie, CV asli, data anak, atau bukti berisi identitas melalui issue publik.

**Pemantauan.** Catat waktu, jenis tindakan, hasil, ID posisi bila relevan, dan ID permintaan untuk penelusuran. Audit kurasi juga memuat aktor internal dan alasan keputusan. Beri peringatan saat login gagal melonjak, perubahan tujuan lamaran tidak biasa, atau transaksi audit gagal. Batasi akses log dan redaksi data di aplikasi, hosting, CDN, serta pelacak kesalahan. Sampel log sebelum pilot harus bebas dari profil pelamar, cookie, token, jadwal personal, jawaban panduan CV, dan isi formulir. [Panduan pencatatan OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)

| Tahap | Penanggung jawab dan tindakan |
| --- | --- |
| Terima dan nilai | Petugas pengaduan mencatat waktu, dampak, dan layanan terdampak dalam catatan privat. Segera eskalasi ke pengelola teknis dan pemilik produk jika data, akun admin, atau tujuan lamaran aktif terancam. |
| Batasi dampak | Kurator menahan posisi berisiko. Pengelola teknis mencabut sesi, menonaktifkan akun terdampak, atau merotasi rahasia yang terpapar sesuai kejadian. Amankan bukti minimum dan catat perubahan yang dilakukan. |
| Nilai kewajiban pemberitahuan | Pemilik produk segera menentukan apakah terjadi kegagalan pelindungan data pribadi. Bila Pasal 46 UU PDP berlaku, siapkan pemberitahuan tertulis bagi subjek data dan lembaga dalam batas 3 × 24 jam. Catat data yang terungkap, waktu dan cara kejadian, serta langkah penanganan dan pemulihan. [UU PDP, Pasal 46](https://jdih.komdigi.go.id/produk_hukum/unduh/id/832/t/undangundang%2Bnomor%2B27%2Btahun%2B2022) |
| Pulihkan dan tutup | Pengelola teknis memperbaiki penyebab dan mengulang uji terkait. Kurator memverifikasi ulang tujuan sebelum membuka lowongan. Pemilik produk mencatat dampak, komunikasi, bukti pemulihan, dan siapa yang menyelesaikan tindak lanjut. |

## 8. Bukti yang diperiksa sebelum pilot

Gunakan profil, lowongan, dan identitas admin rekaan di lingkungan uji. Untuk setiap skenario, catat versi rilis, hasil aktual, dan penanggung jawab. Kotak dicentang setelah bukti diperiksa.

- [ ] **Akses admin.** Pengunjung dan admin yang telah dicabut aksesnya ditolak ketika langsung membuka atau mengirim permintaan ke operasi kurasi. Login multifaktor, pemulihan, dan pencabutan sesi berhasil diuji.
- [ ] **Sesi pribadi.** Dua browser dengan profil berbeda menerima hasil masing-masing. Setelah sesi habis atau diakhiri, profil lama tidak dapat digunakan meski baris sesi masih menunggu pembersihan. Pastikan sesi lain tidak dapat mengunduh CV dan penghapusan sesi turut menghapus berkas.
- [ ] **Pelajar.** Profil usia 14 tetap bisa mengunduh template. Pada usia 17, siswa aktif dan lulusan diperiksa terpisah untuk syarat pendidikan. Keduanya memerlukan peninjauan pekerjaan ringan sebelum **Lamar** dapat dilanjutkan.
- [ ] **Tautan dan tab lama.** Admin menahan posisi saat pelamar sedang mengedit CV. Kembali ke detail dan menekan **Lamar** tidak mengarahkan browser ke pemberi kerja. Ulangi untuk tenggat, batas tujuh hari, tujuan yang berubah, dan MariaDB yang tidak tersedia.
- [ ] **Lencana dan kanal.** Ubah nomor tujuan uji dan cabut verifikasi identitas pada dua skenario terpisah. Periksa efek pada posisi terkait, kartu, klik lama, dan alternatif. Periksa bahwa klik WhatsApp/formulir hanya membuka tujuan resmi tanpa membawa data sesi.
- [ ] **Waktu luang dan panduan.** Sesi kedua tidak dapat membaca atau mengubah rentang pelamar. Setelah sesi berakhir, hasil personal tidak masuk cache bersama. Periksa bahwa jawaban panduan tidak terkirim ke server dan **Perlu konfirmasi** tidak membuka posisi pelajar yang tertahan.
- [ ] **Peta dan GPS.** Gunakan dua lokasi perangkat rekaan. Verifikasi bahwa sebelum opt-in tidak ada permintaan izin, titik bergerak hanya saat aktif, dan penghentian membersihkan pemantauan. Periksa URL tile, endpoint internal, tautan rute, log, dan analitik untuk memastikan koordinat pengguna atau pengenal sesi tidak terkirim sebagai parameter. Izin ditolak dan tile gagal harus tetap menyediakan daftar serta alamat teks.
- [ ] **Privasi penilaian AI.** Gunakan dua sesi dan CV rekaan. Periksa bahwa unggah saja tidak memanggil model, pengenal pribadi tidak masuk permintaan model/log, tautan dalam CV tidak dibuka, dan sesi kedua serta admin tidak bisa mengakses laporan. Hapus CV saat model masih bekerja dan pastikan tidak ada hasil terlambat yang dapat diambil.
- [ ] **Integritas revisi dan kegagalan.** Coba dokumen uji yang berisi arahan untuk mengubah skor. Pastikan hasil tetap mengikuti rubrik. Tolak saran tanpa dukungan sumber atau konfirmasi pelamar. Pastikan unduhan hanya memuat revisi yang disetujui. Saat model mati, pastikan pencarian dan kanal lamaran tetap mengikuti alur biasa.
- [ ] **Permintaan web.** Server menolak perubahan dari origin yang tidak diizinkan, filter bertipe salah, dan varian DOCX yang tidak dikenal. Kedua template resmi dapat diunduh tanpa akun.
- [ ] **Konsistensi data.** Laporan yang dikirim ulang menghasilkan satu tanda terima. Dua admin yang mengedit versi sama mendapat satu hasil berhasil dan satu konflik. Kegagalan audit membatalkan perubahan status.
- [ ] **Operasi.** Tim memeriksa contoh log dan analitik, keberhasilan pemulihan cadangan, pencabutan sesi setelah pemulihan, serta ketersediaan kontak pengaduan privat melalui simulasi insiden.

**Keputusan yang masih terbuka.** Pemilik produk menetapkan kanal pengaduan, penanggung jawab beserta penggantinya, masa simpan, dan kesiapan jalur anak. Pengelola teknis mengusulkan batas sesi admin, ambang pembatasan laju, serta target pencadangan dan pemulihan untuk disepakati. Catat keputusan dan bukti uji pada revisi berikutnya sebelum memakai katalog dan data pengguna nyata.


## Akun demo sintetis untuk uji lomba (perluasan 2 Desember 2026)

Atas permintaan tim, `NEMU_DEMO_ACCOUNTS=1` mengaktifkan nama pengguna demo pada domain reserved `demo.nemuloker.test` saat email production belum tersedia. Identitas ini bukan alamat email yang telah dibuktikan kepemilikannya. `emailVerified` tetap false; UI menjelaskan identitas sintetis, penggunaan data rekaan dan masa akun tujuh hari. Akun expired ditolak saat login/akses dan dibersihkan oleh retensi akun belum terverifikasi yang sudah ada.

Pengecualian sesi hanya berlaku untuk domain sintetis dan nama pengguna yang lolos validasi, peran applicant, flag demo aktif, serta umur akun kurang dari tujuh hari. Akun email biasa tetap wajib emailVerified=true, termasuk ketika demo aktif. Kebijakan yang sama digunakan oleh penerbitan sesi, pembacaan sesi dan resolusi pemilik data. Endpoint yang tidak diizinkan tetap ditolak. Tidak ada verifikasi email otomatis, penampilan token verifikasi publik, perubahan email atau promosi peran dari input klien.

Akun demo menggunakan hashing password Better Auth, cookie sesi terpisah, pemeriksaan origin, consent dan kepemilikan CV/library yang sama. Pemulihan lewat email tidak tersedia untuk identitas sintetis; pengguna dapat membuat demo baru. Pengubahan sandi dan penghapusan akun sendiri tetap tersedia setelah login. Mode demo dapat dinonaktifkan melalui flag tanpa memberi akses kepada sesi lama.

Admin dummy dibuat melalui prosedur internal dengan password acak dan peran curator, bukan registrasi publik. TOTP tetap diwajibkan. Kredensial hanya dinyatakan siap setelah pembuatan/konfirmasi di TiDB sukses. File lokal kredensial `.env.admin-demo.json` diabaikan Git dan deployment.
