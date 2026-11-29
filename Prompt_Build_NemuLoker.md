# Bangun website NemuLoker

Kamu adalah developer full-stack yang bekerja di repositori `Project_NemuLoker`. Bangun aplikasi web NemuLoker sampai tim dapat menjalankannya dari Windows PowerShell dan mencoba alur pelamar maupun admin menggunakan data rekaan. Kerjakan langsung di repositori melalui tahap-tahap di bawah. Setelah membuat rencana singkat, lanjutkan ke implementasi, jalankan aplikasi, periksa hasilnya, lalu perbaiki kegagalan yang bisa kamu reproduksi.

## 1. Baca acuan dari root proyek

Semua path berikut relatif terhadap folder yang dibuka di editor, yaitu `Project_NemuLoker/`. Tampilan ringkas `.agents\skills` di VS Code mewakili dua folder bertingkat. Empat dokumen produk dan `skills-lock.json` berada di root.

| File | Cara menggunakannya |
| --- | --- |
| `PRD_NemuLoker.md` | Baca alur pengguna, prioritas survei, batas pilot, F01–F13, rubrik CV pada §6.1–6.2, dan kriteria penerimaan. |
| `Agents_NemuLoker.md` | Ikuti aturan pengerjaan, batas cakupan, dan skenario regresi. Buka file ini secara eksplisit dengan nama yang tertera. |
| `Architecture_NemuLoker.md` | Ikuti stack, model data, transaksi, masa hidup sesi, kontrak rute, peta, dan pemrosesan CV. |
| `security_NemuLoker.md` | Terapkan hak akses, privasi pelajar, keamanan unggahan, batas akses model, dan pemeriksaan sebelum pilot. Perhatikan huruf kecil pada `security`. |
| `.agents/skills/frontend-design/SKILL.md` | Gunakan saat merancang tampilan, tipografi, dan komponen. |
| `.agents/skills/frontend-design/LICENSE.txt` | Pertahankan lisensi yang menyertai panduan desain. |
| `.agents/skills/web-design-guidelines/SKILL.md` | Gunakan untuk meninjau seluruh file UI yang dibuat atau diubah. |
| `.agents/skills/web-design-guidelines/references/command.md` | Baca aturan lokal saat peninjauan UI. Gunakan daftar file UI aktual sebagai `$ARGUMENTS` dan laporkan temuan dalam format `file:line`. |
| `skills-lock.json` | Cocokkan kedua panduan dengan versi yang sudah dikunci di proyek. |

Periksa isi root, status Git bila tersedia, manifest, lockfile aplikasi, dan kode yang sudah ada. Lanjutkan struktur yang sudah berjalan. Jika root baru berisi dokumen acuan, inisialisasi aplikasi di root yang sama dan pertahankan berkas tim. Jika generator menolak direktori berisi file, buat kerangka di direktori sementara lalu pindahkan hanya file aplikasi yang dibutuhkan. Jangan membuat `Project_NemuLoker/Project_NemuLoker/`.

Gunakan PRD untuk perilaku produk, arsitektur untuk kontrak teknis, dan dokumen keamanan untuk batas akses. Cocokkan panduan UI dengan ketiganya. Contohnya, panduan UI menyarankan menyimpan filter di URL, sedangkan profil, usia, jam luang, koordinat pengguna, serta isi CV harus tetap privat. Pilih keputusan implementasi yang mudah dibalik dan catat asumsi penting. Kerjakan fitur independen ketika sebuah integrasi terhalang.

## 2. Siapkan aplikasi yang bisa dijalankan tim

- Gunakan Next.js App Router, React, TypeScript, Tailwind CSS, Node.js 24, Route Handlers, dan Zod. Gunakan satu aplikasi untuk halaman pelamar dan panel admin. Render daftar serta detail di server dan muat interaksi peta saat dibuka.
- Gunakan **MariaDB Server dengan InnoDB dan utf8mb4**, Prisma ORM 7, Prisma Migrate, serta `@prisma/adapter-mariadb` sesuai arsitektur. HeidiSQL adalah aplikasi desktop tim untuk membuka MariaDB. Backend terhubung langsung ke MariaDB. Siapkan migrasi berversi, data awal rekaan yang aman dijalankan ulang, dan pengujian integrasi pada MariaDB.
- Siapkan npm, Docker Compose untuk MariaDB lokal, pemeriksaan GitHub Actions sesuai arsitektur, `.env.example` berisi contoh konfigurasi, dan instruksi inisialisasi admin lokal melalui mekanisme privat. Gunakan Better Auth dengan adapter Prisma. Terapkan peran, pencabutan sesi, serta faktor kedua sesuai dokumen keamanan. Pisahkan cookie admin dan sesi pelamar.
- Sediakan skenario lokal yang mudah dibuktikan. Misalnya satu posisi yang menerima siswa aktif, satu yang mensyaratkan kelulusan, satu yang sudah ditutup, satu beralamat terkonfirmasi di Kota Bandung, dan satu di luar kota. Tandai katalog demo dengan jelas. Uji pengalihan memakai tujuan terkendali agar pengguna demo tidak menghubungi perusahaan atau nomor sungguhan.

## 3. Bangun fitur melalui alur pengguna

Kerjakan tiap kelompok dari skema data sampai UI dan pengujian. Gunakan urutan ini agar hasil setiap tahap bisa dicoba.

| Tahap | Yang harus dapat dilakukan pengguna |
| --- | --- |
| **Katalog dan kelayakan · F01–F04** | Dari beranda, pelamar mencari lowongan tanpa akun, memadukan filter, membaca kartu dan alasan kecocokan, lalu membuka kanal resmi. Pada kartu tampilkan gaji/uang saku beserta satuannya, sif, syarat usia, pendidikan/penerimaan siswa aktif, pengalaman, dan status verifikasi. Bedakan data kosong dari nilai nol. Pertahankan posisi asal ketika pelamar melengkapi profil. |
| **Admin dan laporan · F05–F06** | Admin membuat draf, meninjau, menerbitkan, menahan, atau menutup posisi, memeriksa identitas pemberi kerja serta kanal per posisi dan menindaklanjuti laporan. Simpan perubahan dan audit dalam satu transaksi. Tangani dua admin yang menyunting versi yang sama dan pengiriman ulang laporan. Pengunjung dapat melaporkan masalah dari detail. |
| **Template, profil, dan berkas · F07–F09** | Beranda dan detail menyediakan dua DOCX formal yang benar-benar bisa diunduh, diisi, dan dibuka kembali untuk siswa aktif serta lulusan baru SMA/SMK. Gunakan aset rujukan bila tersedia. Jika berkas aslinya tidak ada di checkout dan tidak bisa diakses, buat dua DOCX lokal sesuai PRD §6 serta laporkan asalnya. Sediakan panduan isian di perangkat dan alur kembali ke posisi asal. |
| **Waktu luang · F10** | Pelamar memasukkan satu atau beberapa rentang waktu. Terapkan **Jadwal cocok**, **Bentrok**, dan **Perlu konfirmasi** secara konsisten pada kartu dan detail. Hitung semua rentang wajib dalam pilihan sif, dukung sif alternatif dan lintas tengah malam, lalu terapkan filter sebelum paginasi. |
| **Peta Kota Bandung · F11** | Gunakan MapLibre GL JS dan OpenFreeMap sesuai arsitektur. Tampilkan pin penempatan yang terkonfirmasi dalam batas administratif Kota Bandung dan lolos filter katalog. Pelamar dapat membaca atau menyalin alamat dan membuka rute Google Maps dengan tujuan saja. Posisi perangkat bergerak setelah pengguna memilih **Tampilkan lokasi saya**. Hentikan pemantauan saat dinonaktifkan, tab disembunyikan, atau peta ditutup. Tampilkan daftar alamat ketika izin ditolak atau peta gagal dimuat. Pertahankan atribusi. |
| **Nilai CV untuk posisi ini · F12** | Pelamar memilih posisi dan CV, melihat penjelasan pemrosesan, lalu memulai analisis. Backend mengekstrak PDF/DOCX, menyamarkan pengenal pribadi, dan memanggil model Ollama privat. Validasi keluaran terstruktur beserta rujukan bukti. Hitung skor di server dari 15 kriteria dan bobot PRD. Tampilkan persentase, cakupan, bukti, dan tindakan berikutnya dalam bahasa Indonesia. |
| **Perbaiki CV saya · F13** | Tampilkan maksimal tiga saran prioritas beserta teks asli, usulan, dan alasan. Pelamar menerima, mengedit, atau melewati tiap saran, meninjau semua bagian, mengunduh salinan DOCX satu kolom, lalu dapat menilai ulang berkas hasil ekspor. Konfirmasi fakta tambahan kepada pelamar. Pertahankan lampiran asli sampai pemilik memilih menggantinya. |

**Perilaku lintas fitur yang harus konsisten**

1. Gunakan satu aturan kelayakan server pada daftar, tautan detail langsung, peta, alternatif lowongan, dan pengalihan ke kanal resmi. Periksa status → usia → pendidikan → filter pilihan. Terapkan aturan pilot PRD §4 untuk usia di bawah 15 tahun, usia 15–17 termasuk yang sudah lulus, serta siswa aktif usia 18 tahun ke atas. Periksa ulang ketika tab kembali aktif dan tepat sebelum **Lamar**. Posisi ditutup menampilkan alasannya dan hingga tiga alternatif yang benar-benar layak. Ikuti ketentuan pemeriksaan ulang tujuh hari bagi posisi tanpa tenggat.
2. Di **Profil saya**, tampilkan nama depan atau tunggal, nama belakang opsional, nomor telepon, tanggal lahir, email, status dan jenjang pendidikan, minat bidang, serta satu CV PDF/DOCX maksimal 5 MB. Izinkan simpan sebagian. Periksa tipe dan isi berkas. Simpan satu lampiran aktif di tabel privat MariaDB dengan kolom MEDIUMBLOB sesuai arsitektur. Penggantian yang gagal harus mempertahankan CV lama. Semua akses terikat pada pemilik sesi aktif, termasuk unduh, ganti, hapus, ulasan, dan ekspor. Hapus data turunan sesuai masa hidup CV dan sesi.
3. Terapkan rubrik persis seperti PRD. Jika portofolio memang tidak relevan, keluarkan bobotnya. Jika diwajibkan tetapi tidak ada pada CV yang terbaca, beri nilai 0 untuk kriteria itu. Sajikan skor hanya saat cakupan minimal 80%, kriteria 1, 3, dan 4 dapat diperiksa, serta masukan terbaca. Untuk skor di bawah 70%, tonjolkan perbaikan. Saran tetap dapat digunakan pada skor lain. Keaktifan kontak dan kebenaran pengalaman dikonfirmasi pelamar. Skor bersifat privat dan tidak memengaruhi kelayakan atau tombol lamaran.
4. Validasi persetujuan, sesi, dan versi CV/lowongan saat analisis dimulai dan saat hasil akan disimpan. Batasi model pada jaringan privat dan nonaktifkan fitur cloud. Perlakukan dokumen sebagai data dan validasi kutipan terhadap sumbernya. Jika teks tidak terbaca, model tidak tersedia, atau hasil tidak valid, tampilkan langkah pemulihan. Bila susunan dokumen tidak dapat dipetakan lengkap, tawarkan salin saran. Katalog, template, dan lamaran harus tetap bisa digunakan saat AI gagal.
5. Terapkan kontrol keamanan pada setiap permintaan sesuai dokumen. Lindungi perubahan data dan unduhan privat, pisahkan hak admin dari hak pelamar, dan gunakan hitungan agregat untuk analitik. Jaga kontak, isi CV, skor pribadi, pengenal sesi, dan lokasi pengguna dari URL eksternal, log, serta pesan WhatsApp. Gunakan data rekaan selama pengembangan. Keputusan tim tentang peluncuran untuk anak, mitra nyata, dan pengaduan publik tetap tercatat sebagai keputusan pilot.

## 4. Rancang tampilan dan uji dari layar pengguna

Rancang beranda berbahasa Indonesia untuk siswa yang sedang mencari pekerjaan pertamanya dari ponsel. Buat tindakan **Cari lowongan**, **Profil saya**, dan **Template CV** mudah ditemukan. Pada hasil pencarian, pengguna harus bisa menjawab “Apa pekerjaannya?”, “Apakah saya memenuhi syarat?”, dan “Apakah sifnya cocok?” sebelum membuka detail. Di panel admin, utamakan antrean laporan, status peninjauan, dan alasan perubahan.

Ikuti dua tahap pada panduan desain lokal. Pertama, pilih palet, tipografi, jarak, dan tata letak yang sesuai dengan isi katalog. Kemudian tinjau hasil implementasi pada lebar 360 piksel dan desktop. Coba sendiri alur papan ketik, fokus, label formulir, pengumuman kesalahan, teks panjang, kondisi kosong, pemuatan, kegagalan, dan pengaturan pengurangan gerak. Perbaiki temuan dari panduan UI pada file yang terkait.

## 5. Buktikan hasilnya sebelum menyerahkan

| Pemeriksaan | Bukti minimum |
| --- | --- |
| Instalasi dan basis data | Jalankan instalasi dari lockfile, migrasi dan seed pada MariaDB pengembangan atau pengujian. Buktikan seed dapat diulang. Catat cara tim memeriksa tabel lewat HeidiSQL. |
| Aturan produk | Dengan Vitest dan tes integrasi, uji batas usia 14/15/17/18, dua pelamar 17 tahun dengan pendidikan berbeda, data kosong, rentang sif, dua admin bersamaan, kedaluwarsa sesi, penghapusan turunan, dan isolasi dua sesi pelamar. |
| Perjalanan pelamar dan admin | Dengan Playwright, jalankan pencarian → detail → siapkan CV → kembali → kanal uji resmi. Uji juga admin menutup posisi saat tab pelamar masih terbuka, laporan yang dikirim ulang, serta peta tanpa GPS. Periksa kedua berkas template dapat dibuka sebagai DOCX. |
| CV dan AI | Uji contoh 72 dari 96 poin menghasilkan 75%, PDF pindai yang tidak dapat dinilai, portofolio opsional/wajib, dan alur revisi sampai ekspor. Pastikan satu saran yang dilewati tidak masuk salinan. Bandingkan berkas asli sebelum dan sesudah. Gunakan respons terkontrol untuk tes otomatis dan lakukan uji terpisah dengan model lokal bila tersedia. Laporkan hasil integrasi nyata dan simulasi secara terpisah. |
| Kualitas rilis | Jalankan lint, pemeriksaan TypeScript, tes, dan build produksi. Jalankan aplikasi lokal dan lakukan pemeriksaan singkat. Periksa target LCP daftar/detail menurut protokol PRD §5. Gunakan 20 posisi uji, median tiga kali per halaman dengan cache dingin dan emulasi 4G yang sama, target ≤2,5 detik. Laporkan angka yang benar-benar diukur. |

Sertakan README dengan langkah PowerShell yang sesuai dengan script dan nama layanan yang benar-benar dibuat. Urutkan prasyarat, konfigurasi lingkungan, cara menjalankan MariaDB, migrasi dan seed, membuat admin lokal, menyiapkan model AI, memulai aplikasi, URL lokal, serta perintah pengujian. Agar anggota tim bisa memeriksa hasil dengan cepat, sertakan satu contoh alur pelamar dan satu contoh alur admin memakai data demo.

Dalam jawaban akhir, berikan ringkasan implementasi, perintah PowerShell yang dapat disalin, dan tabel F01–F13 berisi status serta bukti pengujian. Untuk hal yang belum dapat diverifikasi, sebutkan skenario, sebab, dan cara memeriksanya pada mesin tim. Bedakan hasil tes perangkat lunak dari target survei atau uji pengguna yang memerlukan peserta. Selesaikan pekerjaan sampai dapat ditinjau secara lokal. Publikasi ke hosting atau pengiriman lamaran nyata memerlukan instruksi terpisah dari tim.
