# Arsitektur NemuLoker

**Draf arsitektur 0.7 · 25 November 2026 · Acuan produk `PRD_NemuLoker.md` versi 0.7**

Untuk pilot, NemuLoker diusulkan sebagai **satu aplikasi web dengan modul internal dan satu basis data MariaDB**. Situs pelamar dan panel admin menggunakan katalog yang sama. Jika admin menutup posisi ketika seorang siswa sedang mengedit CV, tautan detail lama masih bisa menjelaskan statusnya. Saat siswa kembali atau menekan **Lamar di situs pemberi kerja**, server memeriksa kondisi terbaru sebelum membuka tujuan lamaran.

Dokumen ini menjelaskan rancangan yang bisa dievaluasi sebelum implementasi. Kebutuhan fitur mengikuti [PRD_NemuLoker.md](./PRD_NemuLoker.md). Cara bekerja dan memeriksa perubahan mengikuti [Agents_NemuLoker.md](./Agents_NemuLoker.md).

## 1. Bentuk sistem

Pelamar menggunakan web berbahasa Indonesia tanpa membuat akun. Admin masuk ke panel internal untuk mengkurasi lowongan dan menindaklanjuti laporan. Batas layanan berakhir saat pelamar membuka kanal resmi pemberi kerja. Pelamar mengedit CV di perangkatnya dan dapat mengunggah satu salinan privat selama sesi aktif.

Untuk F12–F13, aplikasi memanggil layanan model privat hanya setelah pengguna memilih analisis untuk satu lowongan. Layanan ini menerima masukan terbatas dari backend. Modul kelayakan dan pengalihan lamaran dapat berjalan saat model mati.

```mermaid
flowchart TD
    P["Pelamar"] --> W["Web publik"]
    A["Admin kurasi"] --> U["Panel admin"]
    W --> K["Katalog dan kelayakan"]
    W --> T["Unduhan template CV"]
    W --> R["Pelaporan"]
    U --> C["Kurasi dan audit"]
    C --> DB[("MariaDB / InnoDB")]
    H["HeidiSQL tim"] -.->|"Akses teknis terbatas"| DB
    W --> S["Profil dan CV pribadi"]
    S --> DB
    S --> V["Penilaian dan saran CV"]
    V --> M["Model bahasa privat"]
    V --> DB
    R --> DB
    K --> DB
    U --> R
    T --> F["Dua aset DOCX"]
    K -->|"Tujuan terverifikasi"| E["Formulir, situs, atau WhatsApp resmi"]
```

Panah terakhir menggambarkan pengalihan browser setelah pemeriksaan. Dua DOCX kosong dapat disertakan dalam paket rilis aplikasi. Berkas template adalah aset publik. Profil dan CV yang diunggah menggunakan rute privat. Pemisahan ini membuat template tetap bisa digunakan ketika belum ada lowongan yang sesuai di wilayah pelamar.

## 2. Tanggung jawab setiap modul

| Modul | Tanggung jawab | Fitur PRD |
| --- | --- | --- |
| Web publik dan sesi | Menyimpan konteks pencarian sementara, menampilkan alasan kelayakan, serta mengingat posisi asal ketika pengguna membuka halaman CV. | F01, F02, F03, F07, F08 |
| Katalog dan kelayakan | Membaca status terbaru, menghitung hasil pencarian, menjelaskan detail, dan mengizinkan pengalihan ke pemberi kerja. Ketiga alur memakai aturan domain yang sama. | F01, F02, F03, F04, F10 |
| Peta tempat kerja | Gunakan hasil katalog yang lolos kelayakan dan filter untuk pin lokasi terkonfirmasi di Kota Bandung. Browser menangani tampilan peta serta titik pengguna secara lokal. | F03, F11 |
| Kurasi dan audit | Membatasi perubahan pada admin berwenang, menerbitkan atau menahan posisi, memeriksa identitas pemberi kerja dan kanal resmi, mengelola lencana, mencatat bukti pemeriksaan dan riwayat keputusan. | F05 |
| Pelaporan | Menerima laporan dari detail lowongan, memberi tanda terima setelah tersimpan, dan menyediakan antrean tindak lanjut bagi admin. | F06 |
| Template CV | Menyediakan pratinjau isi, contoh siap salin dan pertanyaan pemandu lokal, unduhan DOCX untuk siswa aktif dan lulusan baru SMA/SMK, serta jalan kembali ke posisi asal. | F07 |
| Profil dan CV pribadi | Menyimpan perubahan profil dan satu CV aktif milik sesi. Ganti atau hapus CV tanpa mengubah template publik. | F08, F09 |
| Penilaian dan saran CV | Ekstraksi lokal, pemeriksaan dokumen, bukti per kriteria, perhitungan persentase di server, persetujuan per saran, ekspor, dan penilaian ulang. | F12, F13 |

### Stack teknologi untuk pilot

Tim memilih **MariaDB Server** sebagai basis data dan **HeidiSQL** sebagai aplikasi desktop untuk mengelolanya. Backend Node.js dan HeidiSQL membuka koneksi tersendiri ke MariaDB. Server aplikasi tetap berjalan saat HeidiSQL ditutup.

| Lapisan | Pilihan | Penerapan di NemuLoker |
| --- | --- | --- |
| Antarmuka | Next.js App Router, React, TypeScript, Tailwind CSS | Satu aplikasi untuk situs pelamar dan panel admin. Render daftar dan detail di server. Gunakan komponen interaktif untuk filter, formulir laporan, dan konfirmasi tindakan admin. |
| Peta dasar dan interaksi | OpenFreeMap (peta vektor berbasis OpenStreetMap) dan MapLibre GL JS | Muat paket `maplibre-gl` saat tampilan peta dibuka. Instans publik OpenFreeMap dapat digunakan gratis tanpa akun atau API key. Pertahankan kontrol atribusi bawaan beserta tautannya. |
| Backend | Node.js 24 LTS, Next.js Route Handlers, Zod | Validasi masukan di server, termasuk profil sesi dan laporan. Halaman yang dirender di server serta handler memanggil modul kelayakan TypeScript yang sama. |
| Basis data | MariaDB Server, InnoDB dan `utf8mb4` | Simpan data dalam tabel dengan relasi, indeks, dan transaksi. |
| Akses data | Usulan Prisma ORM 7 dengan `@prisma/adapter-mariadb` | Gunakan satu Prisma Client per proses Node.js. Pada versi ini, `provider = "mysql"` adalah nama konektor untuk MariaDB. |
| Migrasi dan administrasi | Prisma Migrate, Git, HeidiSQL | Simpan migrasi SQL berversi di Git. Tim memakai HeidiSQL untuk memeriksa tabel, relasi, indeks, serta hasil migrasi. Perubahan skema pilot diterapkan dari migrasi yang ditinjau. |
| Autentikasi | Better Auth dengan adapter Prisma | Akun dan sesi admin memiliki tabel tersendiri. Skema disesuaikan dengan plugin autentikasi yang dipakai. Uji login, faktor kedua, logout dan pencabutan sesi pada MariaDB. |
| Template dan CV | Dua aset DOCX publik dan satu lampiran privat per sesi | Simpan template dalam paket aplikasi. Untuk pilot, usulkan penyimpanan CV pribadi dalam tabel tersendiri agar penggantian dan penghapusan berkas dapat berlangsung dalam transaksi. |
| Analisis dan ekspor CV (usulan) | Parser PDF/DOCX di server, model bahasa melalui Ollama di jaringan privat, respons JSON Schema, validasi Zod, pembuat DOCX | Parser membaca teks, bagian dan gaya yang tersedia. Model membantu menilai makna serta merumuskan saran. Backend menghitung skor dan membuat salinan dari revisi yang telah disetujui. |
| Pengujian | Vitest, MariaDB untuk tes integrasi, Playwright | Uji migrasi, kunci asing, transaksi, profil, CV dan alur lamaran dengan mesin serta versi MariaDB yang sama dengan pilot. |
| Lingkungan dan rilis | npm, Docker Compose, GitHub Actions | Jalankan MariaDB lokal dengan volume persisten. CI menyiapkan basis data terpisah dan menerapkan migrasi sebelum tes. |

**Contoh saat admin menutup lowongan.** Formulir React mengirim ID lowongan dan versi yang dibaca admin. Server memeriksa sesi Better Auth dan hak admin, lalu memvalidasi masukan dengan Zod. Modul kurasi melalui Prisma menyimpan perubahan status di `jobs` dan satu catatan di `audit_events` dalam transaksi yang sama. Setelah transaksi berhasil, pelamar yang menekan **Lamar** akan melihat bahwa posisi sudah ditutup.

Rujukan integrasi tersedia pada [Prisma ORM 7 untuk MariaDB](https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/mysql), [Better Auth dengan Prisma](https://better-auth.com/docs/adapters/prisma), serta [HeidiSQL](https://www.heidisql.com/).

## 3. Model data dan masa penyimpanan

Satu baris `employers` dapat memiliki banyak baris `jobs`. Kolom `jobs.employer_id` merujuk ke `employers.id`. Dua lowongan dari perusahaan yang sama memiliki ID lowongan berbeda dan satu ID perusahaan yang sama.

| Tabel | Data dan hubungan | Penggunaan di NemuLoker |
| --- | --- | --- |
| `employers` | Satu pemberi kerja dengan ID stabil, nama dan rujukan ke keputusan verifikasi aktif. Lencana diturunkan dari keputusan yang berlaku. | Beberapa posisi dapat memakai profil pemberi kerja yang sama. |
| `jobs` | Satu posisi dengan `id`, `employer_id`, judul, lokasi, tugas, jadwal, pengalaman, syarat usia dan pendidikan, status, tenggat, zona waktu sumber, waktu pemeriksaan terakhir, dan `version`. Simpan uang saku/gaji dalam nominal atau rentang, mata uang, periode dan status (dikonfirmasi, tanpa imbalan terkonfirmasi, atau belum dicantumkan). Simpan syarat pengalaman dan penerimaan siswa dengan nilai ya/tidak/belum diketahui, rincian tugas, skema pembayaran, petunjuk lokasi, bidang serta jenis peluang. Pisahkan URL sumber dari tujuan lamaran dan jenis kanal. | Pencarian dan detail hanya mengirim bidang publik. Saat posisi ditutup, baris tetap tersedia agar tautan lama menampilkan statusnya. |
| `job_worksites` | Lokasi penempatan per posisi, dengan `job_id`, nama cabang, alamat publik, kota/kabupaten, kecamatan, kelurahan, lintang/bujur opsional, status pemeriksaan, dan `verified_at`. Bukti serta pemeriksa berada di area internal. | Memisahkan lokasi kerja dari alamat kantor pusat. Satu posisi dengan beberapa cabang dapat memiliki beberapa pin yang diberi label cabang. |
| `job_reviews` | Satu peninjauan terhadap satu kelompok pelamar untuk satu `job_id`. Catat syarat yang diperiksa, penerimaan siswa aktif, hasil pemeriksaan pekerjaan ringan, bukti, peninjau, waktu, dan apakah keputusan masih berlaku. | Server memakai keputusan yang masih berlaku untuk kelompok terkait. Bukti rinci hanya untuk admin. Pelamar menerima alasan singkat seperti “Wajib sudah lulus SMA”. |
| `reports` | Satu laporan berisi `job_id`, kategori, status tindak lanjut, dan `request_key` untuk mengenali pengiriman ulang. | Admin menindaklanjuti laporan melalui antrean. ID laporan menjadi tanda terima bagi pelapor. |
| `audit_events` | Satu peristiwa kurasi berisi `job_id`, status sebelum dan sesudah, alasan, waktu, serta admin atau proses yang bertindak. | Riwayat internal dapat bertambah tanpa memperbesar baris lowongan. |
| `search_sessions`, `applicant_profiles` | Sesi menyimpan pengenal acak yang diverifikasi server dan `expires_at`. Satu profil per sesi memuat nama depan, nama belakang, nomor telepon sebagai teks, tanggal lahir opsional (`DATE`), email, status dan jenjang pendidikan, serta usia isian langsung bila diperlukan. | Hitung usia dari tanggal lahir bila tersedia. Hanya pemilik sesi aktif dapat melihat atau mengubah profil. |
| `interest_areas`, `profile_interests` | Tabel penghubung memakai kunci unik gabungan `(session_id, interest_area_id)`. | Mendukung lebih dari satu minat tanpa menggandakan profil. |
| `profile_cvs` | Satu baris per sesi. Simpan nama berkas, jenis, ukuran dan konten dalam `MEDIUMBLOB`. | Batas pilot yang diusulkan 5 MB untuk PDF atau DOCX. Tambahkan versi berkas yang berubah setiap kali lampiran berhasil diganti. Baca konten hanya untuk unduhan pemilik atau proses analisis yang ia setujui. |
| `cv_reviews` | ID ulasan, referensi CV/sesi pemilik, versi CV, ID dan versi lowongan, versi rubrik, model dan instruksi, status, laporan serta revisi yang disetujui. Simpan hasil terstruktur privat di MariaDB. | Tautkan ke lampiran dengan foreign key dan penghapusan berantai. Batasi masa simpan pada sisa sesi. Saat mengganti isi lampiran dalam baris lama, hapus ulasan turunannya secara eksplisit dalam transaksi yang sama. |
| `usage_daily` | Penghitung harian untuk pencarian kosong, unduhan DOCX berhasil per varian, dan pengalihan resmi. | Tim melihat angka agregat. Kedua template kosong disertakan dalam paket aplikasi. Isi CV, identitas pelamar, dan ID sesi tidak masuk ke statistik. |
| `job_shift_options`, `job_shift_windows` | Setiap posisi dapat menawarkan beberapa pilihan sif. Setiap pilihan memiliki rentang wajib dengan hari, menit mulai dan selesai, penanda lewat tengah malam, zona waktu dan kelengkapan konfirmasi. | Semua rentang dalam satu pilihan wajib terpenuhi. Pilihan berbeda adalah alternatif hanya jika pemberi kerja mengizinkannya. |
| `session_availability` | Rentang luang mingguan terikat ke sesi melalui foreign key dengan penghapusan berantai. | Baca dan ubah hanya untuk pemilik sesi. Hapus juga saat profil dihapus. |
| `employer_verifications` | Identitas pemberi kerja, status, lingkup, rujukan bukti privat, peninjau, waktu keputusan dan pencabutan. Tujuan dan pemeriksaan kanal dicatat per posisi. | Saat keputusan masih berlaku, proyeksi publik menampilkan **Pemberi kerja terverifikasi**, lingkup pemeriksaan, dan tanggal. Bukti rinci berada di area admin. Waktu pemeriksaan ulang posisi mengikuti aturan tujuh hari untuk lowongan tanpa tenggat. |

Nilai **belum diketahui** dibedakan dari **tidak memenuhi syarat**. Contohnya, jika jadwal belum tercantum, simpan sebagai data belum diketahui. Pada pencarian dewasa dengan filter “Sabtu”, posisi tersebut tidak bisa dianggap cocok. Pada jalur siswa aktif, admin harus mengonfirmasi jadwal sesuai PRD sebelum posisi ditawarkan.

### Aturan penyimpanan di MariaDB

- **ID dan relasi.** Gunakan primary key stabil serta foreign key pada tabel InnoDB. Lowongan yang sudah ditutup tetap memiliki halaman status. Untuk data pribadi, hubungkan profil, daftar minat terpilih, dan CV ke sesi dengan `ON DELETE CASCADE`.
- **Tanggal dan waktu.** Gunakan `DATE` untuk tanggal lahir, `DATETIME(3)` dalam UTC untuk kedaluwarsa dan tenggat, serta simpan zona waktu sumber. Jadwal yang belum diketahui dapat bernilai `NULL`.
- **Laporan berulang.** Pasang `UNIQUE(job_id, request_key)` di `reports`. Jika permintaan diulang, kembalikan tanda terima pengiriman yang sudah tersimpan.
- **Perubahan kurasi.** Di dalam satu transaksi InnoDB, perbarui lowongan jika ID dan `version` cocok, naikkan versi, cabut keputusan kelompok terdampak, dan tulis audit. Jika pembaruan tidak mencocokkan satu baris atau pencatatan audit gagal, batalkan transaksi.
- **Sesi kedaluwarsa.** Indeks `expires_at` membantu proses pembersihan. Pada setiap permintaan profil atau CV, server memeriksa bahwa sesi masih berlaku. Proses terjadwal menghapus sesi lewat waktu secara bertahap. Hubungan kunci asing membersihkan data turunannya.
- **Indeks pencarian.** Pertimbangkan indeks status dan lokasi untuk daftar lowongan serta `job_id` dan kelompok pelamar untuk peninjauan. Periksa rencana kueri menggunakan `EXPLAIN` dan data uji yang mewakili pilot.

## 4. Cara server mengambil keputusan

1. **Periksa penayangan.** Draf hanya dapat dibaca admin. Untuk lowongan yang pernah tayang, periksa penutupan, penahanan, tenggat, dan batas pemeriksaan ulang. Halaman lama untuk posisi yang sudah tidak tersedia menampilkan status tanpa jalur lamaran.
2. **Periksa profil minimum.** Jika usia atau pendidikan belum diisi, pertahankan posisi tujuan dan minta bagian yang kurang. Template CV tetap dapat dibuka langsung.
3. **Periksa usia, lalu pendidikan.** Dalam pilot, jalur lamaran dimulai pada usia 15. Untuk usia 15–17, gunakan hasil kurasi pekerjaan ringan dan syarat pada bagian 4 PRD, termasuk bagi pelamar yang telah lulus SMA. Untuk siswa aktif, periksa konfirmasi penerimaan siswa dan syarat ijazah secara terpisah. Perubahan syarat membatalkan hasil kurasi yang terdampak sampai ditinjau ulang.
4. **Terapkan filter pencarian.** Gabungkan semua filter pilihan setelah aturan kelayakan. Hitung atau periksa keberadaan hasil yang layak sebelum filter pilihan dan sebelum paginasi. Dengan demikian layar kosong bisa menawarkan **Hapus filter** atau menjelaskan bahwa belum ada pasokan untuk profil tersebut. Untuk filter **Hanya jadwal cocok**, gunakan hasil F10 sebelum paginasi. Tanpa filter tersebut, tampilkan status dan alasan bagi posisi yang lolos syarat wajib.
5. **Putuskan tindakan.** Server mengembalikan hasil dan alasan yang dapat ditampilkan. Saat pengguna menekan **Lamar**, baca ulang status efektif dan syarat wajib dari sumber data saat itu. Jika pemeriksaan gagal, tawarkan **Coba lagi**. Tujuan pengalihan diambil dari catatan yang telah diperiksa admin.

Satu contoh untuk menguji desain ini adalah siswa aktif dan lulusan baru yang sama-sama berusia 17 tahun. Lowongan yang mensyaratkan ijazah hanya dapat melewati pemeriksaan pendidikan bagi lulusan. Hasil pemeriksaan usia dan pekerjaan ringan tetap diperlukan untuk keduanya. Memilih template lulusan hanya mengubah berkas yang diunduh.

### Perhitungan jadwal (F10)

Gunakan satu fungsi domain untuk kartu, detail, dan filter. Bentuk minggu acuan yang sama untuk rentang luang dan sif. Konversi menggunakan zona waktu yang dinyatakan, pecah rentang lintas tengah malam atau akhir minggu, dan gabungkan rentang luang bersebelahan. Gunakan batas akhir eksklusif, sehingga rentang pelamar 13.00–17.00 mencakup penuh sif 13.00–17.00, tetapi tidak mencakup sif yang baru mulai pukul 17.00.

| Kondisi | Keputusan |
| --- | --- |
| Pengguna belum menyatakan ketersediaan | **Perlu konfirmasi**. Tawarkan **Isi waktu luang**. |
| Satu opsi memiliki semua rentang wajib terkonfirmasi dan seluruhnya tercakup | **Jadwal cocok**. Berikan opsi, hari dan jam yang memenuhi. |
| Setiap opsi memiliki sedikitnya satu rentang wajib yang diketahui tidak tercakup; daftar opsi sudah lengkap | **Bentrok**. Sebut batas jam pertama yang tak tercakup. |
| Sisa kemungkinan, misalnya sif hanya tertulis “fleksibel”, pilihan belum lengkap, atau zona waktu belum diketahui | **Perlu konfirmasi**. Tampilkan sumber ketidakpastian. |

Jalankan aturan penayangan, usia, dan pendidikan sebelum menampilkan hasil F10. Jika jadwal perlu dikonfirmasi untuk kelayakan pelajar, tahan posisi bagi kelompok tersebut. Perubahan jam membatalkan hasil lama. Saat pengguna kembali ke tab, muat ulang keputusan dan keterangan status.

### Kartu, lencana, dan alternatif

Daftar dan detail menggunakan proyeksi publik yang sama untuk gaji/uang saku beserta periode, sif, usia, syarat pengalaman, penerimaan pelajar, dan status verifikasi. Simpan nilai yang belum diketahui secara eksplisit. Render kartu tanpa mengambil konten CV atau bukti kurasi. Perubahan identitas menangguhkan verifikasi pemberi kerja. Publikasi dan klik keluar memeriksa status ini walaupun pembaruan daftar tertunda. Perubahan nomor WhatsApp atau formulir hanya menahan posisi yang memakai kanal terdampak, kecuali pemeriksaan menunjukkan masalah pada identitas pemberi kerja.

Jika posisi tutup, pilih paling banyak tiga alternatif yang berbeda dari posisi asal, masih aktif, terverifikasi, serta lolos kelayakan dan filter sesi. Dahulukan kecocokan jenis peluang, bidang dan wilayah. Ambil hanya posisi yang berbagi setidaknya satu atribut tersebut. Gunakan waktu pemeriksaan terbaru lalu ID stabil untuk memecah hasil seri. Bila sesi habis, minta profil minimum sebelum personalisasi. Jika kosong, sediakan kembali ke pencarian. Pemberitahuan pilot tampil di dalam halaman saat data diperbarui.

### F11 · Integrasi peta Kota Bandung

| Komponen | Kontrak integrasi |
| --- | --- |
| Peta dasar gratis | Pakai style OpenFreeMap `https://tiles.openfreemap.org/styles/liberty` sebagai nilai `style` MapLibre GL JS. OpenFreeMap menyediakan gambar geografis dasar melalui tile vektor. Pin lowongan berasal dari katalog NemuLoker. Tampilkan atribusi OpenFreeMap, OpenMapTiles dan kontributor OpenStreetMap sesuai style. [Dokumentasi resmi OpenFreeMap](https://openfreemap.org/quick_start/) |
| Posisi perangkat | Pada HTTPS, sesudah tindakan eksplisit, jalankan `navigator.geolocation.watchPosition()`. Simpan ID pemantauan hanya di memori. Panggil `clearWatch(id)` saat dimatikan, tab disembunyikan atau komponen dilepas. Buang hasil panggilan yang datang terlambat. Aktifkan kembali hanya atas tindakan pengguna. [Geolocation API](https://developer.mozilla.org/en-US/docs/Web/API/Geolocation/watchPosition) |
| Rute eksternal | Bangun tautan dari koordinat penempatan terverifikasi dengan pola `https://www.google.com/maps/dir/?api=1&destination=LAT,LON`. Google Maps URLs tidak membutuhkan API key. Sertakan tujuan saja. Titik awal dan pilihan moda diatur pengguna di Google Maps. [Dokumentasi Maps URLs](https://developers.google.com/maps/documentation/urls/get-started) |

**Data dan wilayah.** Kurator mengetik alamat publik dan memilih titik penempatan dari konfirmasi pemberi kerja. Simpan pasangan koordinat WGS84 yang valid dan kota/kabupaten terkonfirmasi. MapLibre/GeoJSON mengharapkan `[bujur, lintang]`, sedangkan tautan rute memakai `lintang,bujur`. Atur kamera awal agar mencakup Kota Bandung. Pilih pin menurut identitas administratif Kota Bandung dan bukti titik penempatan, bukan sekadar kotak tampilan pada layar. Tahan lokasi yang meragukan di batas kota. Alamat persis dan koordinat untuk catatan lama boleh kosong sampai dikurasi. Perubahan titik, alamat, atau cabang mencabut verifikasi lokasi itu dan menghentikan publikasi pin serta tautan rutenya sampai ditinjau. Catat perubahan versi dan audit seperti pada perubahan katalog.

**Pengambilan data.** Kueri peta menggunakan aturan katalog, sesi, filter aktif dan waktu server. Kembalikan titik untuk semua hasil yang memenuhi filter di area tampilan, terlepas dari halaman daftar yang sedang dibuka. Pada pembesaran rendah, kelompokkan pin yang berdekatan. Popup hanya menerima ID lowongan, nama posisi, cabang, alamat publik, koordinat terverifikasi, dan tanggal pemeriksaan. Gunakan ID untuk membuka detail dan baca ulang status saat tab aktif kembali. Data GPS pengguna tidak diperlukan oleh endpoint. Cari kecamatan atau nama dari MariaDB. Penentuan alamat, geocoding umum, penghitungan jarak perjalanan, serta navigasi belokan demi belokan tidak dibebankan pada API tile.

**Pemuatan dan ketahanan.** Muat komponen MapLibre di sisi klien saat peta dibuka. Pertahankan daftar beralamat untuk pembaca layar, perangkat tanpa WebGL, dan gangguan pada penyedia. Titik pengguna cukup digambar sebagai lapisan lokal di atas peta. Hindari pemusatan kamera otomatis pada tiap pembaruan agar area yang diminta ke layanan tile tetap mengikuti pilihan tampilan pengguna. [Layanan OpenFreeMap](https://openfreemap.org/) · [MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/)

### F12–F13 · Pemrosesan CV dan pembuatan salinan

| Tahap | Komponen dan kontrak |
| --- | --- |
| 1. Mulai | Backend memeriksa sesi pemilik, versi lampiran, izin pemrosesan, serta akses ke posisi yang dipilih. Ambil deskripsi tugas dan keterampilan dari katalog yang sudah ditinjau. Terapkan kesiapan jalur anak yang sama dengan kebijakan profil. |
| 2. Baca berkas | Ekstrak PDF berteks atau DOCX yang sudah lolos pemeriksaan F09 di proses terisolasi. Bentuk blok bernomor dengan isi, urutan, serta gaya bila tersedia. Periksa pola kontak, keberadaan tautan dan urutan ekstraksi di server. Berkas gambar tanpa teks, terenkripsi, atau terpotong mendapat alasan yang dapat ditindaklanjuti. |
| 3. Minta rekomendasi | Kirim ke model privat hanya potongan teks yang diperlukan dan deskripsi posisi. Ganti pengenal pribadi dengan penanda lokal. Kontak asli serta pemetaan penanda berada di sisi aplikasi. Tanggal lahir, foto, usia, gender, alamat rumah, GPS, dan nama sekolah tidak dipakai untuk penilaian. Pertahankan konteks yang relevan, misalnya jenis proyek dan peran siswa. |
| 4. Validasi dan hitung | Model mengembalikan ID kriteria, nilai atau status, rujukan blok CV/syarat lowongan, alasan, dan saran. Backend memeriksa skema, rentang 0–4, kelengkapan 15 ID unik serta kecocokan kutipan dengan blok sumber. Validasi status terhadap bukti parser dan ketentuan posisi. Bukti untuk nilai 0 mencatat unsur yang dicari dan bagian yang sudah diperiksa. Respons tidak valid ditolak. Backend menerapkan bobot dan syarat cakupan dari PRD §6.1. |
| 5. Tinjau dan ekspor | Setiap saran membawa ID blok asal, teks awal, usulan, dan alasan. Validasi potongan asal sebelum menerapkan perubahan. Masukan fakta baru ditulis serta dikonfirmasi pelamar. Buat DOCX satu kolom dari semua bagian versi sumber dan perubahan yang diterima, pulihkan kontak asli di server, lalu sajikan pratinjau dan unduhan privat. Jika pemetaan bagian tidak lengkap, sediakan penyalinan saran saja. |
| 6. Nilai ulang | Dengan perintah pengguna, jalankan parser dan rubrik terhadap byte DOCX hasil ekspor. Bandingkan pada posisi, versi deskripsi, rubrik, dan konfigurasi model yang sama. Perubahan cakupan diberi keterangan per kriteria. Simpan rekaman penilaian ulang sebagai turunan privat dari revisi yang diperiksa. |

**Usulan integrasi model.** Jalankan model yang telah dipasang lewat Ollama pada mesin yang dikelola tim. Backend memanggil `POST /api/chat` melalui jaringan privat dengan skema pada parameter `format`. Nonaktifkan fitur cloud melalui `OLLAMA_NO_CLOUD=1`. Konfigurasi server menetapkan model dan skema. Uji kemampuan bahasa Indonesia, kebutuhan memori, waktu respons dan biaya komputasi sebelum memilih model pilot. [Ollama Structured Outputs](https://docs.ollama.com/capabilities/structured-outputs) · [Ollama Local FAQ](https://docs.ollama.com/faq)

**Konsistensi dan masa hidup.** Gunakan kunci permintaan unik per sesi dan operasi untuk klik ganda atau percobaan ulang. Versi yang sama mengembalikan hasil tersimpan untuk analisis yang sama. Jika isi CV diganti, deskripsi posisi diperbarui, atau sesi berakhir saat model bekerja, periksa lagi sebelum menyimpan atau mengirim hasil. Batalkan hasil usang. Simpan nomor versi model dan instruksi bersama hasil agar tim dapat mereproduksi konteks penilaian. Gunakan nomor revisi saat menerima saran dari dua tab. Penghapusan laporan mencabut akses pada turunannya. Bersihkan berkas kerja setelah sukses, gagal, atau dibatalkan. Buat berkas ekspor saat diminta dari revisi tersetujui sehingga profil tetap memiliki satu lampiran aktif.

## 5. Antarmuka aplikasi yang diusulkan

Nama rute berikut merupakan rancangan awal. Perilaku pada kolom terakhir menjadi kontrak antarmodul meskipun nama rutenya berubah saat implementasi.

| Operasi | Rute atau akses | Hasil yang diharapkan |
| --- | --- | --- |
| Isi profil pencarian | `POST /sesi/profil` | Validasi usia dan pendidikan. Simpan dalam sesi dan lanjutkan ke posisi atau pencarian asal. |
| Waktu luang | `PUT /sesi/waktu-luang` | Validasi zona waktu dan rentang mingguan. Pengguna dapat mengganti atau mengosongkan rentang selama sesi. Hitung ulang F10. |
| Kelola profil dan CV | `/sesi/profil`, `/sesi/profil/cv` | Tampilkan, simpan sebagian, ubah atau hapus profil. Validasi format dan ukuran CV sebelum mengganti salinan lama. Tolak unduhan lintas sesi. |
| Mulai atau baca ulasan | `POST /sesi/ulasan-cv`, `GET /sesi/ulasan-cv/{id}` | POST menerima ID posisi, versi CV, persetujuan dan kunci permintaan. Tampilkan status diproses, siap, masukan perlu diperbaiki, atau gagal. Semua operasi ulasan memeriksa pemilik di server. |
| Tinjau saran | `PATCH /sesi/ulasan-cv/{id}/revisi` | Terima ID saran, keputusan, teks yang disunting atau fakta yang dikonfirmasi, dan versi draf. Konflik revisi meminta pengguna meninjau draf terkini. |
| Ekspor, nilai ulang, hapus | `POST /sesi/ulasan-cv/{id}/ekspor`, `POST /sesi/ulasan-cv/{id}/nilai-ulang`, `DELETE /sesi/ulasan-cv/{id}` | Ekspor revisi yang ditinjau, nilai berkas itu, atau hapus ulasan beserta turunannya. Tolak akses kedaluwarsa dan respons dari cache bersama. |
| Cari dan baca detail | `GET /lowongan`, `GET /lowongan/{id}` | Daftar terfilter atau detail dengan status, sumber, waktu pemeriksaan, dan alasan kelayakan. Tautan yang dibagikan hanya membawa ID posisi. |
| Peta lokasi kerja | `GET /lowongan/peta` | Kembalikan proyeksi titik penempatan publik terkonfirmasi di Kota Bandung yang lolos aturan katalog. Bila hasil kosong, tampilkan tautan kembali ke daftar. |
| Lanjut melamar | `POST /lowongan/{id}/lamar` | Jika lolos pemeriksaan terbaru, arahkan browser ke formulir/situs resmi atau tautan WhatsApp HTTPS dengan nomor yang diverifikasi untuk posisi itu. Jika gagal, kembalikan alasan dan tindakan berikutnya. |
| Kirim laporan | `POST /lowongan/{id}/laporan` | Simpan ID posisi dan kategori. Jika permintaan yang sama dicoba ulang, kembalikan tanda terima yang sama menggunakan kunci pengiriman unik. |
| Pilih dan unduh CV | `GET /template-cv`, `GET /template-cv/{varian}/unduh` | Sediakan dua DOCX, contoh poin sekolah/kuliah/organisasi, dan panduan tiga pertanyaan di perangkat tanpa akun. Dari detail, bawa ID posisi asal. Saat kembali dari Word atau Google Docs, muat ulang detail dan kelayakan sebelum melanjutkan. |
| Tinjau katalog dan laporan | `/admin/lowongan`, `/admin/laporan` | Periksa hak admin pada setiap operasi. Simpan keputusan beserta audit sebelum menampilkan konfirmasi. |

Halaman pencarian dan detail yang disesuaikan dengan profil menggunakan respons privat. Keputusan dari tab lama diperiksa kembali ketika tab aktif dan ketika tombol lamaran ditekan. Jika sesi sudah berakhir, ID posisi di rute memungkinkan pengguna kembali ke tujuan yang sama setelah mengisi profil minimum.

## 6. Perubahan status dan penanganan kegagalan

| Kejadian | Perilaku sistem |
| --- | --- |
| Tenggat tercapai atau posisi dikonfirmasi terisi | Tutup akses lamaran dan keluarkan dari pencarian. Simpan halaman status untuk tautan lama. Gunakan waktu server dan zona waktu sumber saat menafsirkan tenggat. |
| Lowongan tanpa tenggat mencapai batas pemeriksaan | Hitung batas dari pemeriksaan terakhir ditambah tujuh hari. Saat batas tercapai, anggap posisi ditahan. Proses terjadwal dapat mencatat status dan menyiapkan antrean admin. Pemeriksaan saat data dibaca tetap berlaku walaupun proses terjadwal terlambat. |
| Jadwal berubah hanya untuk kelompok tertentu | Simpan revisi syarat, cabut kelayakan kelompok terdampak, dan catat alasannya dalam satu transaksi. Kelompok lain mengikuti keputusan kurasi yang masih berlaku. |
| Identitas atau kanal berubah | Dalam transaksi, catat pencabutan/penahanan dan audit. Setiap pembacaan publik mempertimbangkan status pemberi kerja dan kanal terkini. Hapus lencana yang sudah tidak sah dan hentikan pengalihan terdampak. |
| Dua admin mengedit posisi bersamaan | Sertakan nomor versi yang dibaca saat membuka formulir. Jika versi sudah berubah, kembalikan konflik dan tampilkan revisi terbaru sebelum admin menyimpan ulang. |
| Pengguna melaporkan pungutan atau tautan rusak | Masukkan ke antrean prioritas. Setelah bukti awal mendukung laporan, admin menahan posisi untuk seluruh pengguna. Catat dasar keputusan sebelum posisi diterbitkan lagi atau ditutup. |
| Basis data atau aset tidak dapat dibaca | Untuk pengecekan lamaran, beri tindakan **Coba lagi** tanpa mengarahkan pengguna. Untuk kegagalan unduhan, pertahankan varian dan posisi asal agar unduhan dapat diulang. |

## 7. Menjalankan dan memeriksa pilot

**Pengembangan lokal.** Jalankan MariaDB Server melalui Docker Compose. Hubungkan HeidiSQL menggunakan host, port yang dipetakan (umumnya `3306`), nama database, dan akun lokal masing-masing. Gunakan `SELECT VERSION()` untuk mengenali server. Simpan konfigurasi koneksi aplikasi dan rahasia autentikasi pada lingkungan server.

**Pengujian dan rilis.** Simpan skema dan migrasi SQL di Git. Uji migrasi dari database kosong dan dari skema rilis sebelumnya pada MariaDB terpisah. Gunakan satu proses migrasi per rilis dan jalankan pemeriksaan TypeScript, tes integrasi, dan build Next.js. Pastikan batas unggah aplikasi dan ukuran paket MariaDB mencukupi untuk CV 5 MB.

**Migrasi katalog lama.** Tambahkan atribut opsional dan tabel baru dahulu. Isi nilai lama yang belum diperiksa sebagai “belum diketahui” dan tahan publikasi yang belum memiliki bukti identitas/kanal. Lencana hanya muncul setelah kurator mengesahkan bukti. Uji migrasi ulang dan pemulihan sebelum mengaktifkan kartu dan alur lamaran baru.

**Hosting pilot.** Pilih MariaDB dengan penyimpanan persisten, koneksi terenkripsi, cadangan, dan uji pemulihan. Pilihan penyedia dan topologi mengikuti kebutuhan ketersediaan pilot.

**Lingkungan.** Gunakan data rekaan di pengembangan dan pengujian. Katalog pilot memuat lowongan nyata yang sumbernya dikonfirmasi. Aplikasi, migrasi basis data, serta kedua template memiliki versi yang dapat ditelusuri. Sediakan cadangan basis data dan uji pemulihan sebelum memakai katalog nyata. Pantau kegagalan pemeriksaan kelayakan, unduhan gagal, dan lowongan yang menunggu peninjauan. Log operasional cukup memuat ID posisi, jenis operasi, dan hasilnya.

| Pemeriksaan | Bukti yang dicari sebelum pilot |
| --- | --- |
| Aturan domain | Kasus usia kosong, 14, 15, 17, dan 18, siswa aktif versus lulusan, jadwal belum diketahui, serta syarat yang berubah menghasilkan alasan yang tepat. |
| Integrasi | Cari, buka tautan langsung, kembali dari editor, dan tekan **Lamar** pada posisi yang sama. Setelah admin menutupnya, semua jalur mematuhi keputusan terbaru. Uji batas tujuh hari dengan waktu yang dapat dikendalikan. |
| Konsistensi kurasi | Pengunjung dapat melapor. Hanya admin berwenang yang dapat menerbitkan. Pengiriman ulang laporan menghasilkan satu catatan. Konflik revisi admin mempertahankan keputusan yang sudah tersimpan. |
| Transaksi, sesi dan CV | Kegagalan audit membatalkan keputusan. Sesi lewat waktu ditolak meski baris belum dibersihkan. Penggantian CV yang gagal mempertahankan salinan lama. Setelah sesi dihapus, profil, minat terpilih, dan CV ikut hilang. |
| Penggunaan di ponsel | Pada layar 360 piksel, detail dan pilihan CV terbaca tanpa gulir horizontal. Periksa pula label status, fokus papan ketik, unduhan kedua DOCX, dan alur kembali setelah sesi berakhir. Ukur LCP daftar dan detail sesuai protokol PRD bagian 5 (median tiga pengukuran per halaman, cache dingin, emulasi 4G yang sama, 20 posisi, target ≤2,5 detik). |
| Manfaat bagi pelamar | Gunakan tugas peserta dalam PRD untuk menilai CV siap lampir. Jumlah unduhan mengukur berkas yang dilayani dan klik keluar mengukur pengalihan. Keduanya tidak mengonfirmasi pengiriman lamaran. |
| Kasus lintas modul | Uji sif seluruhnya cocok, bentrok sebagian, dua hari wajib, dua opsi alternatif, melintasi tengah malam, zona waktu berbeda, variasi data kosong, dan aturan pelajar. Cabut lencana/nomor pada tab lama dan pastikan kartu, detail, alternatif, dan klik keluar menerapkan keputusan baru. |
| Peta dan lokasi perangkat | Uji dengan posisi perangkat simulasi yang berubah, ditolak, terlambat dan tidak tersedia. Pastikan koordinat tujuan konsisten dari pin sampai tautan rute, lokasi di luar Kota Bandung terpisah, dan peta tidak diunduh ketika hanya membuka daftar. |
| Analisis dan saran CV | Uji perhitungan 72 dari 96, cakupan kurang dari 80%, PDF pindai, lowongan tanpa rincian, saran dengan kutipan keliru, dua tab, serta penghapusan saat pemrosesan. Matikan model dan periksa pencarian, template, serta kanal lamaran. Bandingkan semua bagian hasil ekspor dengan pratinjau. |

## 8. Keputusan untuk ditinjau

- **Operasi pilot.** MariaDB dan HeidiSQL adalah pilihan tim. Catat versi server yang benar-benar dipakai, anggaran hosting, kapasitas koneksi, durasi sesi, jadwal pencadangan, dan akses teknis per peran.
- **Pasokan wilayah.** Kandidat pilot adalah Bandung Raya. Target penjajakan 10–15 mitra memerlukan konfirmasi pemilik produk. Laporkan mitra terverifikasi dan posisi aktif per segmen secara terpisah.
- **Akses publik untuk pelajar.** Isian usia di prototipe membantu menguji penyaringan. Sebelum membuka jalur pelajar untuk publik, pemilik produk perlu menetapkan mekanisme pemeriksaan usia dan persetujuan serta kesiapan pengaduan sesuai PRD. Uji template dapat berjalan lebih dahulu.
