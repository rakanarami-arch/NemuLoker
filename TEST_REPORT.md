# Verifikasi rilis — 29 November 2026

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
