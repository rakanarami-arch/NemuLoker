## Akun demo, favicon, banner dan uji dua peran - 2 Desember 2026

Permintaan tim: daftar/login akun dummy di hosting tanpa layanan email, admin dummy, pengujian dua peran, banner tanpa ruang kanan kosong dan favicon NL. Banner dilebarkan dengan judul tanpa pemisah baris paksa dan favicon SVG ditambahkan. Preview banner terisolasi memakai CSS hasil build diperiksa pada 1440 dan 390 px tanpa overflow. Ini bukan pengujian seluruh halaman terhadap TiDB.

Mode NEMU_DEMO_ACCOUNTS=1 membatasi pengecualian login pada nama pengguna/domain sintetis, tidak mengubah emailVerified menjadi true, tetap menolak email biasa belum terverifikasi/curator, serta menolak akun demo tujuh hari atau lebih. Kebijakan diterapkan pada auth, sesi dan penyimpanan pemilik. Pengujian memakai Better Auth sebenarnya dengan memory adapter, hashing, cookie, login/logout, verifikasi email biasa dan kegagalan akses; bukan endpoint auth tiruan.

Hasil: **66 tes Vitest, 16 tes offline, 12 tes production dan 5 tes email terkontrol lulus**, lint dan TypeScript lulus. Build produksi Render simulasi dengan demo aktif berhasil, termasuk route icon.svg. Perubahan layout terakhir dan pemeriksaan tambahan dicatat melalui terminal. Jalur produksi demo diuji melalui test:demo-production setelah flag di Render ditambahkan dan source dideploy; belum ada hasil hosting untuk mode ini.

Pemeriksaan hasil build tambahan: server lokal menyajikan icon.svg dengan tipe image/svg+xml dan warna logo. Browser Edge headless dapat membuka dan mengisi form daftar/login demo pada lebar ponsel; banner pembatas email tidak muncul ketika flag demo aktif. Preview tersebut tidak membuat akun atau memakai database sungguhan. Build akhir dengan perataan banner terbaru dan mode demo aktif lulus.

Script admin:demo-production membuat kredensial acak secara privat dan mengonfirmasi akun sebelum menampilkannya. Percobaan agen belum berhasil mengonfirmasi pembuatan akun TiDB; file kredensial tetap pending. Tidak ada klaim admin dummy sudah siap dan tidak ada password pending yang diumumkan. TOTP admin tetap diwajibkan.

Katalog mengambil ulang data setiap 15 detik selama terlihat dan tidak sedang fokus input, sehingga perubahan admin dapat dipantau dari browser pelamar terpisah. Pengujian dua peran melalui browser hosting masih membutuhkan admin berhasil dibuat, setup TOTP dan deploy source terbaru.

---

## Aktivasi layanan pendukung - 2 Desember 2026

Tim telah melaporkan seluruh smoke Render lulus, termasuk beranda, lowongan, simpanan, lamaran dan penolakan akses admin anonim. Uji CV production juga lulus untuk pembuatan DOCX, unggah/unduh identik, kepemilikan, penolakan penggantian rusak, PDF berteks, penolakan maintenance tanpa secret dan penghapusan fixture guest.

Permintaan berikutnya adalah mengaktifkan seluruh fitur. Pemeriksaan konfigurasi privat menunjukkan email masih disabled tanpa API key/pengirim, dan AI masih 0 tanpa alamat/model server production. Nilai secret tidak ditampilkan dan kedua sakelar belum diubah tanpa layanan yang dapat dipakai. Keputusan privat/cloud serta kesiapan akun pengiriman masih menunggu tim.

Perbaikan pendukung: ekspor Render kini dapat menyertakan kredensial Resend dan konfigurasi Ollama privat yang lengkap, menolak konfigurasi aktif setengah lengkap/localhost laptop, serta tetap membatasi allowlist secret. Perintah admin:production disediakan agar akun kurator dapat dibuat pada TiDB dari terminal tim tanpa shell Render dan tanpa menyimpan password. Tidak ada akun production yang dibuat oleh pemeriksaan ini.

Validasi lokal: **60 tes Vitest, 5 tes email dengan respons provider terkontrol, lint dan TypeScript lulus**. Ini bukan bukti email sungguhan terkirim, AI online melakukan inferensi, atau admin baru sudah dibuat. Layanan eksternal dan autentikasi akun tim belum tersedia bagi agen.

---

## Pemeriksaan isi halaman dan tombol coba lagi - 2 Desember 2026

Screenshot tim menunjukkan error boundary pada halaman publik/beranda dan pemberitahuan email nonaktif pada pendaftaran. Screenshot tidak membuktikan commit patch katalog telah aktif; pemeriksaan URL melalui alat web agen juga tidak berhasil. Tidak ada klaim situs sudah pulih hanya dari pemeriksaan lokal.

Smoke kini mencakup `/beranda`, `/tersimpan`, dan `/lamaran`, serta memeriksa judul konten utama halaman katalog. Layout dengan merek NemuLoker tanpa isi atau halaman error tidak lagi diterima sebagai bukti konten berhasil dimuat. Tiga regresi smoke lulus; seluruh suite Vitest berjumlah **56 tes lulus**, lint dan TypeScript juga lulus.

Error boundary memakai prop `retry` Next.js 16.4 untuk mengambil ulang dan merender konten server. Prop `reset` sebelumnya hanya membersihkan state tanpa mengambil ulang data. Teks tentang layanan lokal diganti dengan pesan yang sesuai untuk lokal maupun hosting. Pendaftaran tetap memerlukan email verifikasi; konfigurasi disabled tidak diubah dan tidak ada bypass verifikasi.

---

## Perbaikan query katalog TiDB - 2 Desember 2026

Log tim membuktikan commit `6e2c965` berhasil build di Render, schema TiDB sinkron, server mendengarkan port 10000 dan layanan Live di `https://nemuloker.onrender.com`. Setelah startup, pembacaan katalog gagal dengan kode TiDB 1105 / Prisma P2010: `ON condition doesn't support subqueries yet`.

Penyebab ada pada `jobs()`: pemilihan MIN(id) lokasi per lowongan memakai subquery berkorelasi di dalam JOIN ON. Query kini mengelompokkan lokasi dahulu dalam derived table, kemudian melakukan join kolom biasa. Semantik satu lokasi dengan ID terendah, lowongan tanpa lokasi, lokasi terkonfirmasi/belum terkonfirmasi, dan review sesuai versi tetap dijaga. Health check menggunakan query katalog yang sama dengan LIMIT 1 agar kegagalan pembacaan katalog menghasilkan status 503. Tidak ada perubahan schema, reset database, atau pengubahan data pada perbaikan ini.

Validasi lokal: **53 tes Vitest lulus**, termasuk dua regresi SQL yang menjalankan query aktual pada SQLite in-memory dengan fixture tanpa lokasi, satu/beberapa lokasi, lokasi milik posisi lain dan beberapa versi review. SQLite memeriksa hasil query; bukan bukti kompatibilitas TiDB secara langsung. Lint, TypeScript dan build produksi dengan environment Render simulasi lulus. Verifikasi baca-saja langsung ke TiDB tidak berhasil dari jaringan agen. Hasil Render setelah patch tetap memerlukan push, redeploy, lalu smoke pada URL hosting.

Batas JOIN ON TiDB dilaporkan upstream: https://github.com/pingcap/tidb/issues/69540.

---

## Peralihan ke Render ? pembaruan 2 Desember 2026

Tim memilih Render Web Service + TiDB existing. Paket XML/PDF sekarang terpasang dan lockfile telah diperbarui dari instalasi npm. PDF.js 6 tidak menyediakan `PDFDocumentProxy.destroy`; cleanup dipindahkan ke loading task yang memiliki API tersebut. Sesudah perbaikan, seluruh **48 tes Vitest dan 16 tes offline lulus**, termasuk DOCX, PDF berteks, PDF pindai, ekspor dan penilaian ulang dengan model terkontrol.

Konfigurasi terbaru memakai Node native di Render, schema mode `push` eksplisit untuk database TiDB existing tanpa reset/data-loss flag, origin Render otomatis, dan satu worker CV untuk instance Free. Tiga tes tambahan ekspor environment/schema membuat **51 tes Vitest lulus**. Tes startup Render (urutan persiapan dan propagasi PORT), lint dan TypeScript juga lulus pada pemeriksaan awal. Pemeriksaan proses schema/build berikutnya dicatat melalui hasil terminal; belum ada klaim layanan Render sudah Live atau database hosting sudah diuji dari Render.

Hasil akhir lokal 2 Desember: **51 tes Vitest, 16 tes offline, dan 12 tes production (79 total) lulus**. Lint/TypeScript dan build dengan environment Render simulasi juga lulus. File tracing untuk API draft/profil mencakup worker/parser/dependency, masing-masing sekitar 19,1 MiB. `release:check` lulus untuk 242 berkas terlacak. Audit npm terbaru tidak dapat mengambil laporan dari endpoint registry pada jaringan agen; tidak ada klaim audit terbaru nol kerentanan. Deploy Render nyata dan koneksi TiDB dari layanan Render tetap belum dibuktikan.

File `.env.render-production` dibuat privat dengan allowlist, tanpa token OIDC, tanpa origin Vercel, dan tanpa menampilkan kredensial. Status lama di bawah merupakan riwayat dan dapat memuat keadaan sebelum paket terpasang.

---

## Pembaruan runtime CV dan rilis final ? 1 Desember 2026

Source yang sedang disiapkan memindahkan pembuatan DOCX dan ekstraksi PDF/DOCX ke worker Node.js, membatasi upload 4 MB dan PDF 20 halaman, menambahkan cron maintenance dengan secret, dan menjelaskan AI/email yang belum diaktifkan. Situs production yang telah lulus smoke sebelumnya tetap menjadi versi terverifikasi sampai redeploy selesai.

Pemeriksaan awal: writer DOCX Node dibaca kembali dengan parser Python pembanding dan menghasilkan blok asli yang sama; penolakan nama ZIP berbahaya/duplikat juga diperiksa. Parser XML/PDF baru belum dapat dinyatakan lulus karena unduhan dua dependency ditolak `EACCES` oleh lingkungan agen. Menambahkan nama paket ke manifest bukan bukti paket sudah terpasang. Dua tes CV lama yang memerlukan parser juga belum lulus pada kondisi dependency belum lengkap ini. Pemeriksaan rilis kini menolak manifest dan lockfile yang belum cocok; pada keadaan ini berhenti karena dependency baru belum terpasang. Source baru belum di-commit atau diterbitkan; commit versi sebelumnya tetap tersedia.

Pemeriksaan tambahan agen setelah penulisan source: **28 tes non-parser Vitest**, **27 tes Node (production, maintenance, email, domain dan peta)**, serta **3 tes orkestrasi rilis** dan **5 tes terpilih keamanan ZIP/ukuran/Unicode/otorisasi cron** lulus (63 tes terpilih, bukan seluruh suite parser). Lint, TypeScript dan build Next.js produksi lokal lulus. API dari hasil build berhasil membuat DOCX dengan isi identik saat dibaca parser Python pembanding; origin asing ditolak 403, maintenance tanpa secret ditolak 401, dan halaman AI/email nonaktif menjelaskan ketersediaannya. Ini belum membuktikan parser XML/PDF baru atau hosting versi baru bekerja.

`npm.cmd run finish:release` memasang dependency dan lockfile, mengaudit runtime, menjalankan tes/lint/TypeScript/build dan memeriksa file tracing sebelum commit/push/deploy. Tahap akhir menguji DOCX/PDF di URL production dengan fixture guest sintetis, mempertahankan lampiran pada penggantian gagal, menolak unduhan tanpa sesi, serta menghapus fixture. Rangkaian berhenti saat ada kegagalan; jangan menyatakan selesai tanpa hasilnya. AI online, pengiriman email, OCR, serta kalibrasi manusia tidak diklaim oleh pemeriksaan ini.

---

# Verifikasi rilis — 29 November–1 Desember 2026

## Percobaan Vercel production + TiDB — 1 Desember 2026

### Status terverifikasi terakhir

- Tim berhasil memasang `cross-spawn` **7.1.1**. Manifest override, lockfile dan paket terpasang telah dicocokkan di workspace dan seluruhnya 7.1.1.
- Audit online dari terminal tim: **`npm audit --omit=dev` menghasilkan found 0 vulnerabilities**. Audit semua dependency masih melaporkan tujuh moderate; hasil ini tidak berarti seluruh dependency bebas temuan.
- Redeploy production terbaru berstatus **Ready**, URL deployment `https://nemu-loker-3o1nsf0qz-rakanarami-archs-projects.vercel.app`, alias **https://nemu-loker.vercel.app**.
- Smoke production terbaru dari terminal tim lulus: health, halaman utama/lowongan/profil/template/login/daftar, dua unduhan DOCX, admin menolak pengunjung anonim, POST guest menghasilkan redirect ke origin yang benar dan body kosong, serta origin asing ditolak. Ini menggantikan keterbatasan smoke awal yang belum menguji POST guest.
- Setelah paket baru terpasang, agen menjalankan **31 tes Vitest, lint dan TypeScript; semuanya lulus**. Hasil runtime hosting/audit online di atas berasal dari terminal tim, bukan akses jaringan langsung agen.
- Error HTTP/2 pada screenshot Chrome tidak terulang pada diagnosis GET/POST anonim maupun smoke. Pengujian browser dengan sesi/cookie akun belum dibuktikan oleh hasil ini.
- AI dan email sengaja nonaktif sesuai environment. Pemrosesan CV Python/Poppler dan maintenance terjadwal masih memerlukan penyesuaian untuk Vercel. Tidak ada klaim seluruh fitur telah selesai.

### Riwayat diagnosis sebelum redeploy terakhir

Catatan berikut menyimpan keadaan saat masalah ditemukan. Pernyataan versi paket lama, kegagalan sinkronisasi/password, dan deployment yang masih menunggu telah digantikan oleh status terverifikasi terakhir di atas.

**Diagnosis terbaru dari terminal tim:** health merespons 200 pada HTTP/1.1 dan HTTP/2. GET `/api/guest` merespons 405 (endpoint hanya menerima POST). POST guest anonim pada kedua protokol menghasilkan 303 ke `/lowongan`, panjang body 0. Error HTTP/2 pada screenshot browser tidak terulang pada permintaan anonim tersebut; alur browser dengan cookie belum diverifikasi oleh diagnosis ini. Tidak ada bukti yang membenarkan perubahan route guest pada tahap ini.

Audit runtime tim mengidentifikasi `cross-spawn` 7.0.6 dengan advisory GHSA-ghv9-86vm-4v8m (critical, Windows batch execution). Rantai lokal berasal dari ESLint dan Prisma > @prisma/dev > foreground-child. Override **7.1.1** ditambahkan; rilis ini juga mencakup perbaikan lanjutan Windows pada GHSA-w3gc-668g-rf8f. Dokumentasi upstream: https://github.com/advisories/GHSA-ghv9-86vm-4v8m dan https://github.com/moxystudio/node-cross-spawn/releases/tag/v7.1.1.

Pembaruan lockfile melalui npm di lingkungan agen gagal EACCES ke registry. **Lockfile dan paket terpasang masih 7.0.6; kerentanan belum dinyatakan selesai.** Tim perlu menjalankan `npm.cmd install`, memastikan `npm.cmd audit --omit=dev` berhasil, lalu build/deploy ulang. Tidak ada checksum atau metadata paket yang dibuat secara manual. Helper deploy sekarang menjalankan audit runtime dengan ambang high sebelum schema sync atau upload environment; tes regresi memastikan kegagalan audit menghentikan semua tahap tersebut. **31 tes Vitest, lint dan TypeScript lulus pada lingkungan saat ini**, bukan pengujian paket 7.1.1 yang belum terpasang.

**Status terbaru berdasarkan output terminal tim:** schema TiDB berhasil tersinkron melalui `db push`, seed menghasilkan 20 posisi demo, sembilan environment Production tersimpan, dan deployment Vercel berstatus Ready dengan alias **https://nemu-loker.vercel.app**. Smoke awal tim lulus untuk health, halaman dan dua template, serta penolakan admin anonim. Ini menggantikan status belum berhasil pada catatan diagnosis awal di bawah. Agent tetap tidak dapat menghubungi URL tersebut karena pembatasan jaringannya sendiri.

Setelah deployment, tim mengirim screenshot Chrome `ERR_HTTP2_PROTOCOL_ERROR` pada `/api/guest`. Penyebab belum terkonfirmasi; smoke awal belum menguji POST guest maupun HTTP/2. Smoke kini diperluas dengan POST guest tanpa cookie akun, tujuan redirect production yang tepat, body redirect kosong dan penolakan origin berbeda. Script `npm run diagnose:production` menyediakan perbandingan GET/POST lewat HTTP/1.1 dan HTTP/2, tanpa cookie atau isi respons, serta audit dependency runtime. Pada percobaan agent, HTTP/1.1 memberi EACCES dan HTTP/2 tidak dapat tersambung; hasil ini tidak membuktikan masalah protokol pada hosting. Diagnosis masih perlu dijalankan dari terminal tim sebelum perubahan route diputuskan.

Log build Vercel terbaru melaporkan 8 temuan dependency (7 moderate, 1 critical), tanpa nama paket. Audit runtime disertakan pada diagnosis untuk mengetahui paket serta dampaknya; hasil audit online belum tersedia dari agent. Tidak ada `npm audit fix --force` atau perubahan versi tanpa bukti advisory. Helper Vercel kini memakai `--environment production` sesuai pesan deprecation CLI 68.

Diagnosis koneksi lanjutan dari terminal tim: jaringan pertama gagal TCP port 4000, sedangkan koneksi setelah pergantian jaringan berhasil. Screenshot Connect memperlihatkan prefix username berbeda dari konfigurasi awal; username pada file privat telah dicocokkan. Percobaan berikutnya menghasilkan `P1000`, sehingga autentikasi masih perlu diselesaikan. Tidak ada schema sync/deployment yang berhasil pada tahap ini.

Helper `npm run db:password` ditambahkan untuk memasukkan password terbaru secara tersembunyi dan memperbarui hanya password URL lokal, tanpa menerima secret melalui argumen. Dua regresi tambahan memeriksa encoding karakter khusus (termasuk persen literal) serta penolakan baris baru/NUL. **30 tes Vitest, lint dan TypeScript lulus**. Input tersembunyi diuji melalui terminal interaktif memakai password sintetis dan tidak tercetak; file kredensial nyata tidak diubah oleh pengujian tersebut. Password TiDB sebenarnya masih menunggu pembaruan privat oleh tim.

Pembaruan setelah konfigurasi awal: tim telah login CLI 68.0.0, membuat/menautkan proyek `nemu-loker` pada team `rakanarami-archs-projects`, menghubungkan GitHub, dan mengonfirmasi domain `nemu-loker.vercel.app`. Metadata lokal `.vercel/project.json` cocok. File environment privat kini telah disiapkan sesuai instruksi tim, diabaikan Git dan upload Vercel. Pernyataan awal di bawah bahwa file tersebut belum dibuat berlaku pada percobaan awal sebelum penautan ini.

`npm run deploy:vercel -- --check` lulus tanpa koneksi atau perubahan eksternal. Helper deployment menyediakan alur sinkronisasi schema, seed, pengisian environment lewat stdin, deploy production dan smoke, serta berhenti pada kegagalan tahap sebelumnya. Empat tes tambahan lulus untuk penghentian setelah db push gagal, larangan mengunggah token OIDC lokal, pengiriman secret melalui stdin, penolakan proyek berbeda, dan penyamaran output. Total terbaru: **28 tes Vitest dan 11 tes produksi/startup**, lint dan TypeScript lulus. File privat tetap tidak termasuk source Git. Deployment nyata melalui helper masih menunggu eksekusi dari terminal tim.

- `npx --yes vercel --version` gagal mengunduh CLI dari npm (`EACCES`). CLI belum tersedia, login belum dijalankan, dan tidak ada tautan device verification yang dihasilkan.
- `prisma db push` dijalankan menggunakan environment TiDB dari tim, dengan TLS strict dan tanpa flag reset/data loss. Perintah gagal `P1001`; pemeriksaan TCP terpisah mengonfirmasi akses host:4000 ditolak `EACCES`. Tidak ada sinkronisasi schema yang berhasil.
- Integrasi Vercel ditemukan tetapi belum terhubung. Proyek/domain, environment production, seed dan deployment belum dibuat/diverifikasi oleh agen. Kredensial tidak ditulis ke source atau file environment oleh tugas ini.
- `vercel.json` mengatur build Prisma generate sebelum Next build dan instalasi dev dependencies yang diperlukan. Import runtime server/instrumentation sekarang dapat ditelusuri bundler. File tracing memuat kedua template DOCX dan skrip Python; file Python saja tidak membuat interpreter tersedia di Vercel.
- Query jadwal yang bergantung pada `ORDER BY` di dalam `JSON_ARRAYAGG` MariaDB diganti dengan pengambilan baris terurut dan penyusunan pilihan di server agar memakai sintaks yang kompatibel dengan MySQL/TiDB. Dua tes regresi menjaga pilihan alternatif, beberapa hari, opsi kosong dan pemisahan lowongan.
- **Lulus:** lint, TypeScript, Prisma generate, build produksi, 24 tes Vitest dan 11 tes konfigurasi/startup. Build menggunakan placeholder lokal, bukan koneksi ke TiDB. Trace untuk health/admin/template menyertakan Prisma Client, generated client dan driver MariaDB. Ini bukan bukti fungsi production sudah dijalankan.
- Pemrosesan CV berbasis Python/Poppler dan maintenance terjadwal masih memerlukan penyesuaian platform Vercel. Email publik dan AI sengaja nonaktif sesuai environment yang diminta tim. Tidak ada klaim bahwa seluruh fitur atau hosting telah selesai diverifikasi.

## Persiapan Render dan TiDB — 30 November 2026

Konfigurasi tambahan: `render.yaml` untuk Web Service Docker Free, `start:render` untuk migrasi sebelum startup, dan konfigurasi TLS bersama untuk runtime serta Prisma. TiDB memakai `rejectUnauthorized: true`, SNI host, minimal TLS 1.2 dan `sslaccept=strict` saat migrasi, tanpa file CA tambahan. Contoh environment dan panduan Render tersedia di `.env.example` dan `DEPLOYMENT.md`.

Hasil pemeriksaan lokal setelah perubahan:

- Sebelas tes konfigurasi produksi/startup lulus, termasuk port 10000, TLS TiDB tanpa file CA, kredensial URL-encoded, larangan menurunkan verifikasi TLS, URL migrasi terpisah, urutan persiapan sebelum server, dan penghentian startup jika migrasi gagal. Pengujian urutan startup memakai proses fixture, bukan server Render sungguhan.
- 22 tes Vitest, lint, TypeScript, Prisma generate dan build produksi lulus. YAML Blueprint berhasil diparse.
- Uji migrasi pada database MariaDB sementara terpisah terhenti pada migrasi kedua: Windows menolak rename berkas tabel dengan errno 13. Tes database lanjutan tidak dijalankan. Ini tidak dihitung sebagai kelulusan migrasi terbaru atau pengujian TiDB. Instance lokal yang semula mati dinyalakan untuk tes lalu dihentikan kembali; data database utama tidak dimigrasikan.
- Folder fixture `C:\Project_SeventX\.local\maria\nemu_render_c1209128757a` masih tertinggal setelah DROP gagal dengan izin Windows. Pembersihan folder tersebut juga ditolak pemeriksaan persetujuan otomatis karena approval sandbox tidak tersedia. Folder berada di luar repository rilis dan tidak disertakan dalam Git.
- Docker tidak tersedia pada lingkungan agen. Build image Render/Linux terbaru, handshake TLS dan ketujuh migrasi pada TiDB Cloud, serta smoke URL publik belum dijalankan. Perlu kredensial/layanan tim untuk verifikasi hosting; tidak ada deployment atau push GitHub dari tugas ini.

## Pembaruan keamanan 30 November 2026

Tim berhasil menjalankan `npm install` dan memperbarui lockfile. Output audit yang diberikan tim: `npm audit --omit=dev --audit-level=high` menghasilkan **found 0 vulnerabilities**; audit seluruh paket masih mencatat tujuh temuan moderate. Audit online tersebut dijalankan dari terminal tim, bukan dari lingkungan agen yang akses registry-nya dibatasi.

Pemeriksaan berkas dan paket terpasang mengonfirmasi MapLibre **6.20.0**, override Effect **3.22.1** pada @prisma/config, dan Prisma tetap **7.10.1**. Manifest dan lockfile sesuai. Pemuat browser menggunakan ESM, aset worker ikut disalin, dan bundle v5 yang sudah tidak dipakai dikeluarkan dari aset hasil instalasi.

Pengujian ulang dengan paket baru:

- Lint, TypeScript, build produksi, dan 22 tes Vitest lulus dengan perintah normal.
- Prisma generate, ketujuh migrasi pada database kosong terpisah, seed 20 posisi, dan 24 tes database lulus. Database utama tidak digunakan sebagai database pengujian.
- Tiga tes aset, lima tes konfigurasi produksi, serta lima tes aturan peta lulus.
- Renderer MapLibre 6 sebenarnya lulus **sembilan skenario browser**: pin/filter, GPS simulasi, izin ditolak, fallback, pemulihan CSS, tanpa WebGL, kegagalan sumber pin, dan perubahan kelayakan. Basemap dikendalikan atau diblokir; ini bukan bukti tile internet sungguhan.
- **Delapan tes Playwright menyeluruh** lulus, termasuk regresi keamanan atribusi: teks aman tetap tampil, atribut onload/ontoggle/onclick dari sumber tidak dipercaya tidak bertahan, dan penanda eksekusi tidak terpicu.
- 17 skenario akun pelamar dan alur CV HTTP/browser terkontrol lulus. Tidak ada pengiriman email nyata atau inferensi Ollama hosting dalam pengujian ini.
- Smoke server lokal lulus untuk healthcheck, enam halaman, dua template, dan penolakan tindakan admin tanpa sesi.

Pembaruan belum memperoleh hasil GitHub Actions/Linux/Docker terbaru sebelum di-push. Deployment publik, email nyata, Ollama hosting dan GPS perangkat nyata masih perlu diverifikasi. Catatan berikut adalah hasil rilis awal 29 November; bagian yang menyebut instalasi/audit belum terverifikasi pada tanggal itu digantikan oleh hasil pembaruan di atas.

## Catatan rilis awal 29 November 2026

Pengujian dilakukan pada salinan rilis, dengan dependensi Node.js yang sudah terpasang dan database MariaDB 12.2.2 sementara yang terpisah dari `nemutest`. Ini bukan hasil deployment publik. Database lokal utama tidak dimigrasikan atau dihapus oleh persiapan ini.

## Perubahan deployment

- Server menerima environment hosting tanpa wajib `.env`, membaca PORT, dan bind 0.0.0.0.
- Layout menggunakan rendering per permintaan agar build tidak membaca database/personal cache.
- Dockerfile Node 24 Debian menyediakan Python, Poppler, CA certificate, OpenSSL, Prisma dan aset MapLibre.
- Migrasi deployment menerima database hosting; batas localhost pada alat backup/baseline tetap dipertahankan.
- Seed otomatis hanya saat diaktifkan dan katalog kosong; tidak menimpa kurasi setelah redeploy.
- Health endpoint memberikan 200/503 tanpa detail SQL/kredensial.
- Ollama mendukung hostname privat Docker/Railway; target publik ditolak dan AI dapat dinonaktifkan dengan pesan pemulihan.
- Koneksi database di luar jaringan privat memerlukan TLS terverifikasi. Contoh deployment menggunakan MariaDB privat.
- Gitignore, Dockerignore, pemeriksa berkas rilis, panduan deployment dan demo disiapkan. Migrasi SQL tetap terlacak Git; snapshot kode lama dikeluarkan dari salinan rilis.

## Lulus secara lokal

| Pemeriksaan | Hasil |
| --- | --- |
| ESLint dan TypeScript | Lulus. |
| Build produksi | Lulus, dengan DATABASE_URL sengaja diarahkan ke port 1 yang tidak tersedia; build tidak membutuhkan database hidup. |
| Vitest | 22 tes lulus. Menggunakan `--configLoader runner` khusus verifikasi lokal karena node_modules asal tidak dapat ditulis oleh lingkungan ini. Skrip normal CI memakai loader default. |
| Offline: domain, peta, CV | 16 tes lulus. |
| Konfigurasi produksi/Ollama privat | 5 tes lulus. |
| Maintenance | 2 tes lulus. |
| Email akun | 5 tes lulus; pengiriman provider menggunakan mock, bukan email nyata. |
| Template DOCX | 2 tes Python lulus. |
| Migrasi database kosong | Ketujuh migrasi lulus; seed 20 posisi; pengulangan migrasi/prepare tidak menimpa katalog. |
| Database inti/perusahaan/library/akun | 2 + 7 + 7 + 8 tes lulus. |
| Browser akun pelamar | 17 skenario lulus, termasuk verifikasi lokal, login, guest, logout, reset, isolasi dan hapus akun. |
| Browser library | 14 skenario lulus. |
| Browser pencabutan verifikasi perusahaan | 12 skenario lulus. |
| Playwright menyeluruh | Ketujuh tes lulus menggunakan Microsoft Edge: admin TOTP, pelamar, template, peta/fallback dan penutupan serentak. Selector dibatasi ke halaman terlihat karena Next mempertahankan DOM rute tersembunyi; tes menunggu kurasi tersimpan sebelum menyegarkan tab pelamar. |
| CV HTTP/browser | Lulus: respons Ollama terkontrol, persetujuan, isolasi, revisi/ekspor/nilai ulang, byte CV asli utuh dan penolakan hasil usang. Bukan inferensi model sungguhan di hosting. |
| Smoke server produksi | Health, 6 halaman, 2 template dan penolakan tindakan admin tanpa sesi berhasil. |
| Health ketika database mati | 503 dengan `{status:"unavailable"}` dan no-store; tanpa detail SQL/kredensial. |
| Pemeriksaan berkas rilis | Source/aset dan ketujuh migrasi terlacak; pemindaian pola dan pencocokan dengan rahasia lokal tidak menemukan rahasia pada berkas Git. Pemindaian otomatis bukan jaminan absolut. |

## Belum terverifikasi

- `npm ci` dari jaringan publik: akses registry dari lingkungan ini ditolak (EACCES); percobaan offline berhenti karena cache zod-validation-error tidak tersedia. Pengujian menggunakan dependensi terpasang, bukan instalasi bersih. Lockfile dipertahankan. Audit dependency online belum dijalankan; CI akan menjalankan npm audit dengan ambang high dan menghentikan pemeriksaan jika gagal.
- Build/run image Docker: Docker tidak terpasang di lingkungan ini. GitHub Actions disiapkan untuk npm ci, migrasi/tes dan docker build pada Linux; hasilnya belum ada sebelum push.
- Push GitHub dan deployment live: memerlukan repository serta akun/provider hosting tim.
- Pengiriman email nyata dan domain Resend: belum disediakan. Akun publik memerlukan konfigurasi tersebut; guest tetap bekerja.
- Ollama di hosting, kecukupan RAM/CPU dan waktu respons jaringan: belum diuji. Default yang disarankan untuk demo publik awal adalah AI nonaktif sampai layanan privat siap.
- GPS HP nyata, kalibrasi AI terhadap manusia dan uji peserta tetap merupakan pekerjaan terpisah. Bukti tile peta lokal sebelumnya tidak menggantikan verifikasi URL hosting.

## Setelah push

Pastikan Actions hijau, deployment sehat, lalu jalankan smoke terhadap URL HTTPS dan coba demo dari HP. Pertahankan satu replica, backup volume database dan kredensial privat. Jangan mempublikasikan data nyata atau mengklaim integrasi eksternal selesai berdasarkan tes lokal.
