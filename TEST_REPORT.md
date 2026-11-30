# Verifikasi rilis — 29–30 November 2026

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
