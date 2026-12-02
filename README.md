# NemuLoker — Lowongan Pertama

MVP pencarian lowongan untuk pelajar dan pencari kerja pertama, dengan pencocokan usia, pendidikan, dan waktu luang. Pelamar dapat menggunakan mode guest atau akun, menyiapkan CV, menyimpan lowongan, dan mencatat proses lamaran. Admin mengkurasi katalog dan meninjau laporan.

Implementasi menggunakan **Next.js App Router, React, TypeScript, Tailwind CSS, MariaDB, Prisma ORM 7, Better Auth, MapLibre GL JS, OpenFreeMap, dan Ollama**. Halaman pelamar, panel admin, dan API berada dalam satu aplikasi Next.js.

Dokumen kebutuhan: [PRD_NemuLoker.md](PRD_NemuLoker.md), [Architecture_NemuLoker.md](Architecture_NemuLoker.md), [Agents_NemuLoker.md](Agents_NemuLoker.md), dan [security_NemuLoker.md](security_NemuLoker.md). Akun pelamar, mode guest, serta penyimpanan lowongan dan catatan lamaran merupakan perluasan yang disetujui setelah cakupan pilot awal.

**Katalog bawaan menggunakan lowongan dan pemberi kerja fiktif.** Kanal lamaran mengarah ke simulasi di aplikasi. Data ini digunakan untuk demonstrasi, bukan bukti kerja sama dengan perusahaan nyata.

## Struktur

```text
app/
  api/                Route Handlers untuk profil, akun, CV, library, dan admin
  lowongan/           pencarian dan detail lowongan
  profil/             profil pelamar dan lampiran CV
  masuk/, daftar/     autentikasi pelamar dan verifikasi email
  akun/               pengelolaan akun dan pemindahan data guest
  tersimpan/, lamaran/ lowongan tersimpan dan catatan lamaran
  template-cv/        unduhan template siswa dan lulusan
  buat-cv/            penyusunan draf DOCX dari formulir
  perbaiki-cv/        penilaian dan revisi CV untuk posisi tertentu
  admin/              login TOTP dan ruang kurasi
components/           formulir, navigasi, kartu, peta, dan interaksi pengguna
lib/                  aturan kelayakan, jadwal, validasi, dan pengolahan CV
runtime/              akses database, autentikasi, email, kurasi, dan cleanup
prisma/
  schema.prisma       model data MariaDB
  migrations/         tujuh migrasi SQL berversi
public/
  templates/          dua template DOCX
  design/             aset visual yang digunakan aplikasi
design/figma/         dua belas gambar acuan desain tim
scripts/              konfigurasi, migrasi, seed, backup, dan verifikasi
tests/                unit, integrasi database, dan browser
calibration/          perangkat kalibrasi rubrik CV terhadap penilai manusia
.github/workflows/    pemeriksaan otomatis GitHub Actions
```

## Menjalankan

Prasyarat: **Node.js 24**, npm, dan database **MariaDB atau TiDB Cloud**. Pemrosesan PDF/DOCX berjalan di worker Node.js tanpa Python atau Poppler. Docker Compose lokal menyediakan MariaDB 11.8. Ollama diperlukan hanya jika analisis AI diaktifkan.

Jalankan perintah dari root repository yang memuat `package.json`. Pada PowerShell gunakan `npm.cmd` jika `npm.ps1` diblokir execution policy.

```powershell
npm.cmd ci
node scripts/configure.mjs
```

Konfigurator membuat `.env` dari `.env.example`, menghasilkan password database dan rahasia autentikasi acak, serta mempertahankan `.env` yang sudah ada. Periksa konfigurasi sebelum melanjutkan; jangan menimpa konfigurasi lokal atau memakai password contoh untuk hosting.

Untuk database melalui Docker:

```powershell
docker compose up -d
```

Tunggu MariaDB siap menerima koneksi; log dapat diperiksa dengan `docker compose logs mariadb`. Database memakai volume persisten dan hanya membuka port lokal `127.0.0.1:33306`. Tanpa Docker, buat database MariaDB ber-charset `utf8mb4` dan sesuaikan `DATABASE_URL` dalam `.env`.

Setelah database siap:

```powershell
npm.cmd run db:generate
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run dev
```

Buka **http://127.0.0.1:3000**. Untuk mencoba hasil build produksi lokal, hentikan server development, lalu jalankan:

```powershell
npm.cmd run build
npm.cmd run start
```

`dev` menyediakan hot reload. `start` menjalankan hasil build, membaca `PORT`, dan mendengarkan `0.0.0.0`; origin autentikasi tetap mengikuti `BETTER_AUTH_URL`. Perubahan kode pada mode produksi memerlukan build dan restart.

Seed membuat **20 posisi demo** dari pemberi kerja fiktif. Seed dapat dijalankan ulang tanpa menimpa posisi yang sudah ada. Posisi tanpa tenggat memerlukan pemeriksaan ulang setelah tujuh hari; menjalankan seed ulang tidak memperbarui keputusan kurasi tersebut.

## Konfigurasi

| Variable | Fungsi |
| --- | --- |
| `DATABASE_URL` | Koneksi MariaDB lokal atau TiDB Cloud MySQL-compatible; skema URL menggunakan `mysql://`. |
| `BETTER_AUTH_URL` | Origin aplikasi, lokal atau HTTPS publik, tanpa path tambahan. |
| `BETTER_AUTH_SECRET` | Rahasia autentikasi acak minimal 32 karakter; pertahankan antar-deploy. |
| `PORT` | Port server produksi; default 3000. |
| `NEMU_MAIL_MODE` | Kosong untuk pemilihan otomatis, `local`, `resend`, atau `disabled`. |
| `RESEND_API_KEY`, `NEMU_MAIL_FROM` | Pengiriman email akun pada mode `resend`. |
| `NEMU_AI_ENABLED` | `0` menonaktifkan analisis AI; aktifkan setelah Ollama siap. |
| `OLLAMA_NO_CLOUD` | Harus `1` untuk analisis dengan model privat. |
| `OLLAMA_MODEL` | Model yang dipakai; konfigurasi bawaan `qwen3:4b`. |
| `OLLAMA_BASE_URL` | Alamat layanan Ollama privat; default localhost port 11434. |
| `NEMU_SEED_DEMO` | `1` mengizinkan persiapan deployment mengisi katalog demo yang kosong. |
| `CRON_SECRET` | Secret acak minimal 32 karakter untuk cron maintenance Vercel; simpan privat. |
| `DATABASE_TLS` | `1` mengaktifkan TLS dengan verifikasi sertifikat untuk runtime dan migrasi. TiDB tidak memerlukan file CA lokal. |

Variable tambahan dan konfigurasi sertifikat tersedia dalam [.env.example](.env.example). Simpan `.env`, password, kunci backup, CV, serta data database di luar Git.

## Akun pelamar dan admin

### Pelamar dan guest

Guest dapat mencari lowongan, melengkapi profil, memakai template, dan menyimpan catatan selama sesi tanpa mendaftar. Akun pelamar menyediakan library yang dapat dilanjutkan setelah login pada perangkat lain. Pemindahan data guest ke akun memerlukan pilihan pengguna dan tidak otomatis menimpa profil akun yang sudah ada.

Untuk mencoba akun di hosting tanpa email, mode lomba menyediakan **NEMU_DEMO_ACCOUNTS=1**. Daftar dengan nama pengguna demo dan sandi, lalu login dengan identitas yang sama. Akun memakai domain sintetis, tidak memverifikasi email dan berlaku tujuh hari; gunakan data rekaan. Profil/CV tetap memiliki masa sementara 24 jam. Akun email biasa tetap mengikuti verifikasi berikut ini.

Pendaftaran melalui `/daftar` memerlukan email, kata sandi minimal 12 karakter, dan persetujuan. Email harus diverifikasi sebelum login di `/masuk`. Pengelolaan akun di `/akun` menyediakan logout, perubahan kata sandi, serta penghapusan akun. Keluar dari akun tidak menghapus library akun; pengguna dapat melanjutkan sebagai guest.

Pada localhost, email verifikasi dan pemulihan disimpan sebagai JSON privat dalam `.env.account-mail`. Untuk menemukan pesan milik alamat uji:

```powershell
npm.cmd run mail:local -- pelamar@example.test
```

Perintah menampilkan lokasi file pesan; buka JSON secara lokal dan gunakan nilai `url`. Mode ini tidak mengirim email sungguhan. Pada domain publik, gunakan `NEMU_MAIL_MODE=resend` dengan API key dan pengirim terverifikasi. Pelamar kemudian menerima tautan melalui email. Tanpa konfigurasi tersebut, pendaftaran/pemulihan akun publik belum tersedia; guest tetap dapat digunakan.

### Admin

Tidak ada pendaftaran admin publik atau kata sandi admin bawaan dalam seed. Buat akun melalui environment privat. Contoh PowerShell berikut meminta sandi tanpa menampilkannya:

```powershell
$env:NEMU_ADMIN_EMAIL = Read-Host "Email admin"
$env:NEMU_ADMIN_PASSWORD = [System.Net.NetworkCredential]::new("", (Read-Host "Sandi admin minimal 14 karakter" -AsSecureString)).Password
npm.cmd run admin:create
Remove-Item Env:NEMU_ADMIN_PASSWORD, Env:NEMU_ADMIN_EMAIL
```

Login melalui `/admin`, lalu daftarkan autentikator **TOTP** dan simpan recovery code secara privat. Akun pelamar tidak dapat dipakai sebagai kurator. Pencabutan peran admin juga mencabut sesi melalui `npm.cmd run admin:create -- --revoke` dengan `NEMU_ADMIN_EMAIL` yang sesuai.

## Alur produk

**Pelamar:** beranda → cari/filter lowongan → lengkapi profil → baca detail dan alasan kecocokan → siapkan CV → buka kanal simulasi. Lowongan dapat disimpan dan diberi catatan pada **Lamaran Saya**. Status lamaran diubah manual oleh pelamar, belum tersinkron dengan perekrut.

**Persiapan CV:** unduh template siswa/lulusan, atau isi formulir **Susun CV** untuk membuat DOCX. Analisis dan saran AI dilakukan melalui **Perbaiki CV dengan AI** untuk posisi yang dipilih. Penyusunan DOCX dari formulir tidak memerlukan panggilan model.

**Admin:** login dan TOTP → buat draf → periksa identitas, kanal, syarat, jadwal, dan lokasi → terbitkan/tahan/tutup → tindak lanjuti laporan. Pencabutan verifikasi pemberi kerja menahan lowongan terbit terkait dan mencatat audit. Perubahan usang dari tab lain ditolak agar keputusan tidak saling menimpa.

### Kelayakan dan lokasi

Pemeriksaan server mengikuti urutan status posisi → usia → pendidikan → filter. Jalur kerja pilot dimulai usia 15 tahun; pengguna lebih muda dapat menyiapkan CV. Usia 15–17 memerlukan konfirmasi pekerjaan ringan. Siswa aktif memerlukan konfirmasi penerimaan siswa, jadwal yang diketahui, dan syarat pendidikan yang sesuai.

Jadwal menghasilkan **Jadwal cocok**, **Bentrok**, atau **Perlu konfirmasi**, termasuk untuk beberapa rentang dan pilihan sif. Posisi ditutup/ditahan tidak dapat dilamar melalui tautan langsung; kelayakan diperiksa ulang sebelum membuka kanal.

Peta memakai MapLibre GL JS dan OpenFreeMap. Pin hanya berasal dari lokasi penempatan terkonfirmasi di Kota Bandung yang lolos aturan katalog. GPS aktif setelah pilihan pengguna; pemantauan berhenti saat dimatikan, tab disembunyikan, atau peta ditutup. Daftar alamat tetap tersedia jika izin atau layanan peta gagal. Tautan rute membawa tujuan tempat kerja, tanpa mengisi posisi awal pengguna.

### Penyimpanan dan privasi

Guest memiliki sesi 24 jam. Pada akun, profil, jadwal, CV, serta hasil terkait tetap bersifat sementara dengan masa profil 24 jam; library akun tidak ikut dihapus hanya karena profil kedaluwarsa. Login pelamar menggunakan sesi tujuh hari. Cookie admin dan pelamar terpisah, dengan sesi yang diperiksa di server.

Satu CV aktif dapat diunggah dalam format PDF/DOCX maksimal **4 MB** (PDF hingga 20 halaman). Berkas disimpan privat di MariaDB dan diperiksa kepemilikannya saat diunduh, diubah, dianalisis, atau diekspor. Penggantian yang gagal mempertahankan lampiran lama. Respons privat menggunakan kebijakan tanpa cache bersama. Pada server tetap, pembersihan berjalan saat startup dan berkala. Di Vercel, cron harian memanggil endpoint maintenance dengan `CRON_SECRET` privat. Akses terhadap profil kedaluwarsa tetap ditolak saat permintaan diterima; penghapusan fisik menunggu jadwal berikutnya.

## API

API pelamar dan admin memakai cookie sesi; tidak memerlukan Bearer token di browser. Permintaan perubahan data memeriksa origin. Format respons menyesuaikan rute: JSON untuk interaksi, redirect untuk kanal/formulir tertentu, dan lampiran untuk unduhan.

| Metode | Endpoint | Fungsi dan akses |
| --- | --- | --- |
| GET / POST | `/api/pelamar-auth/[...path]` | Daftar, login, verifikasi email, reset, dan pengelolaan sesi pelamar. |
| GET / POST | `/api/auth/[...path]` | Login dan autentikasi dua faktor kurator; signup publik ditutup. |
| GET / POST | `/api/account-data` | Ringkasan akun dan pemindahan data guest yang diakui pemilik. |
| POST | `/api/guest` | Beralih dari akun ke guest. |
| GET / POST | `/api/profil` | Unduh CV sendiri; simpan profil, unggah/ganti/hapus CV, atau hapus profil. |
| GET / POST | `/api/library` | Lowongan tersimpan dan catatan lamaran milik sesi/akun. |
| POST | `/api/posisi/:id/lamar` | Periksa kelayakan terkini lalu arahkan ke kanal simulasi. |
| POST | `/api/posisi/:id/laporan` | Laporkan masalah posisi dengan kunci pengiriman ulang. |
| GET | `/api/template/:variant` | Unduh `siswa-aktif` atau `lulusan-baru`. |
| POST | `/api/cv-draft` | Buat DOCX dari isian terstruktur. |
| GET / POST / PATCH / DELETE | `/api/cv-review` | Baca/analisis CV, simpan keputusan revisi, atau hapus ulasan sesuai sesi pemilik. |
| POST | `/api/cv-export` | Unduh salinan revisi berdasarkan hasil dan versi yang sah. |
| POST | `/api/admin` | Kurasi, laporan, dan pencabutan verifikasi oleh kurator dengan TOTP. |
| GET | `/api/health` | Kesiapan database/skema; 200 atau 503 tanpa rincian rahasia. |

## AI dan aturan penilaian CV

Untuk menjalankan model lokal, pasang Ollama dan unduh model:

```powershell
ollama pull qwen3:4b
```

Pastikan layanan Ollama aktif dan `.env` berisi `OLLAMA_NO_CLOUD=1`, `OLLAMA_MODEL=qwen3:4b`, serta `NEMU_AI_ENABLED=1`. Default aplikasi menghubungi `http://127.0.0.1:11434`. Untuk container terpisah, isi `OLLAMA_BASE_URL` dengan hostname privat yang didukung. Endpoint publik dan model cloud ditolak.

Untuk demo di **Render dengan Ollama tetap di laptop**, tersedia worker privat. Jalankan `npm.cmd run ai:prepare`, impor file privat `.env.render-ai` di Environment Render dan deploy source terbaru. Sesudah status Live, buka Ollama lalu jalankan `npm.cmd run ai:worker` pada laptop. Di terminal kedua, jalankan `npm.cmd run ai:check`. Worker mengambil pekerjaan melalui HTTPS dengan token khusus; port Ollama tidak dibuka ke internet. Laptop, internet, Ollama, dan terminal worker harus tetap aktif; worker berhenti otomatis setelah 120 menit. Langkah rinci ada di [panduan AI Render](DEPLOYMENT.md#ai-cv-online).

Antrean hanya berada di memori satu proses Node, maksimal dua permintaan dengan batas tiga menit. Restart membatalkan pekerjaan yang sedang berjalan; pengguna dapat mencoba kembali dan CV asli tetap tersimpan. Pilihan ini untuk demo satu instance Render, bukan Vercel Functions atau beberapa replica. Token worker, prompt dan hasil model tidak dicetak ke terminal. Uji lokal dengan model sungguhan dan CV rekaan tersedia melalui `npm.cmd run test:ai-worker-real`; pengujian hosting tetap dilakukan setelah deploy.

Analisis dimulai setelah persetujuan pelamar. Server mengekstrak teks PDF/DOCX, menyamarkan pengenal pribadi, memanggil model, memvalidasi struktur/kutipan, lalu menghitung skor berdasarkan rubrik **15 kriteria**. Skor ditampilkan jika cakupan minimal **80%** dan kriteria relevansi, pengalaman/proyek, serta keterampilan dapat dinilai. Bobot portofolio dikeluarkan jika tidak relevan. Tata letak visual tidak diasumsikan terbukti dari teks hasil ekstraksi.

Maksimal tiga saran dapat diterima, disunting, atau dilewati. Ekspor menghasilkan salinan DOCX; lampiran asli tetap tersedia sampai pemilik mengganti atau menghapusnya. Hasil lama ditolak ketika versi CV atau posisi berubah. Keaktifan kontak dan kebenaran pengalaman tetap perlu dikonfirmasi pelamar.

**Skor merupakan bantuan revisi, belum dikalibrasi terhadap penilaian manusia, dan tidak menentukan kelayakan melamar.** Jika model tidak tersedia, respons tidak valid, atau waktu tiga menit terlampaui, aplikasi menampilkan pemulihan; katalog, template, dan kanal lamaran tetap dapat digunakan. Set `NEMU_AI_ENABLED=0` bila layanan AI belum siap.

## Pemeriksaan

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run test:offline
npm.cmd run test:production
npm.cmd run test:map-assets
npm.cmd run test:maintenance
npm.cmd run test:account-mail
```

Tes offline CV memakai parser Node.js yang sama dengan aplikasi; tidak memerlukan Python atau Poppler. Untuk integrasi, arahkan konfigurasi ke database pengujian terpisah yang sudah dimigrasikan dan diisi seed fiktif:

```powershell
npm.cmd run test:db
npm.cmd run test:employer-db
npm.cmd run test:library-db
npm.cmd run test:account-db
npm.cmd run build
npm.cmd run test:e2e
npm.cmd run test:account
npm.cmd run test:library
npm.cmd run test:employer-admin
```

Tes browser memerlukan Chromium Playwright atau Microsoft Edge melalui `EDGE_PATH`. Pengujian memakai fixture sintetis; jangan arahkan ke database pengguna nyata. `npm.cmd run test:map-live` memeriksa tile OpenFreeMap sungguhan, sedangkan `npm.cmd run test:ollama` memerlukan Ollama dan model aktif.

[TEST_REPORT.md](TEST_REPORT.md) memuat hasil lokal dan batas verifikasinya. GitHub Actions menjalankan instalasi bersih, audit dependensi, migrasi, pengujian, serta build image Linux. Keberhasilan lokal tidak menggantikan hasil CI atau uji URL publik.

Pembaruan keamanan peta menggunakan MapLibre 6.20.0 dengan modul ESM dan aset worker yang disiapkan oleh postinstall. Dependensi `effect` milik `@prisma/config` diarahkan ke 3.22.1 melalui override tanpa menurunkan Prisma 7. Setelah perubahan versi pada `package.json`, jalankan `npm.cmd install` untuk memperbarui `package-lock.json`, lalu `npm.cmd audit --omit=dev --audit-level=high` dan pengujian sebelum commit. Status verifikasi pembaruan dicatat dalam TEST_REPORT.md.

## Database dan backup

```powershell
npm.cmd run db:status
npm.cmd run db:backup
```

Perintah backup menampilkan lokasi manifest JSON. Untuk menguji pemulihan, ganti `PATH_MANIFEST_JSON` berikut dengan lokasi yang dicetak tersebut:

```powershell
npm.cmd run db:verify-backup -- "PATH_MANIFEST_JSON"
```

Migrasi SQL disimpan dalam Git. Alat backup/pemulihan dibatasi pada database lokal, memerlukan utilitas MariaDB beserta akses yang sesuai, dan memakai cadangan terenkripsi. Simpan kunci enkripsi secara terpisah dari cadangan. Verifikasi pemulihan menggunakan database sementara terpisah. Backup database hosting perlu disiapkan pada provider; tidak otomatis tercakup oleh backup laptop.

## Deployment

Pilihan tim sekarang adalah **Render Web Service (Node 24) + TiDB Cloud yang sudah ada**. Konfigurasi ada di `render.yaml`; gunakan `npm run start:render`, `DATABASE_SCHEMA_MODE=push`, dan file privat `.env.render-production` untuk impor environment. Origin autentikasi mengikuti domain Render. Langkah lengkap dan build command ada di [DEPLOYMENT.md](DEPLOYMENT.md#render-web-service--tidb-cloud--pilihan-tim-saat-ini). `finish:release` di bawah khusus jalur Vercel dan tidak dipakai untuk deploy Render.


Konfigurasi **Vercel production + TiDB Cloud** tersedia pada `vercel.json`: Prisma generate dijalankan sebelum Next build. Tim berhasil menyinkronkan schema, mengisi 20 posisi demo, dan melakukan deployment production ke **https://nemu-loker.vercel.app**. Setelah pembaruan cross-spawn 7.1.1, audit runtime menghasilkan nol kerentanan dan smoke production terbaru termasuk POST guest anonim lulus. Diagnosis protokol tersedia melalui `npm.cmd run diagnose:production`. Langkah deployment dan batas verifikasi ada di [DEPLOYMENT.md](DEPLOYMENT.md). Source terbaru memindahkan pemrosesan CV ke Node.js, menambahkan cron maintenance harian, serta menjelaskan ketersediaan AI/email pada halaman terkait. Perubahan ini memerlukan instalasi dependency, pengujian dan redeploy sebelum dinyatakan aktif di hosting; AI serta email tetap nonaktif sesuai environment tim.

Untuk menyelesaikan rilis pada proyek tim yang sudah ditautkan dan memiliki `.env.vercel-production` privat:

```powershell
npm.cmd run finish:release
```

Perintah memasang dependency dan memperbarui lockfile, memeriksa audit runtime, menjalankan tes/build, memastikan worker CV ikut dalam bundle, memeriksa berkas sebelum commit, push ke GitHub, deploy production, lalu menguji unggah dan unduh DOCX/PDF dengan satu sesi sintetis yang dihapus setelah tes. Kegagalan menghentikan tahap berikutnya. Perintah ini tidak menyinkronkan ulang schema dan tidak menjalankan seed; database production yang sudah tersedia dipakai tanpa reset. Login GitHub/Vercel serta akses jaringan tetap diperlukan. Keberhasilan hanya dinyatakan setelah muncul `SELESAI`.

Untuk **Render Web Service + TiDB Cloud Starter/Serverless (MySQL-compatible)**, gunakan `render.yaml` atau buat Web Service Docker dari `Dockerfile`, isi environment hosting dari [.env.example](.env.example), dan gunakan Docker Command **`npm run start:render`**. Migrasi berjalan sebelum server aktif, TLS TiDB memverifikasi sertifikat tanpa file CA lokal, dan server mengikuti `PORT` Render. Panduan dan Build/Start Command untuk runtime Node tersedia di [DEPLOYMENT.md](DEPLOYMENT.md).

Repository juga menyediakan **railway.toml** untuk Railway dan **compose.deploy.yaml** untuk VPS dengan MariaDB serta Caddy. Dockerfile menyertakan Python/Poppler yang dibutuhkan fitur CV. Pilihan layanan dan kapasitas perlu disesuaikan dengan anggaran tim.

Server membaca environment hosting tanpa wajib file `.env`. `npm run deploy:prepare` menjalankan migrasi dan, jika `NEMU_SEED_DEMO=1`, mengisi katalog hanya saat kosong. `npm run start` membaca `PORT`. Gunakan database/volume persisten, origin HTTPS yang tepat pada `BETTER_AUTH_URL`, serta rahasia autentikasi yang tetap antar-deploy.

Hosting aplikasi tidak otomatis membawa database atau Ollama laptop. Akun publik membutuhkan email yang dikonfigurasi; analisis AI membutuhkan model pada jaringan privat. Mode guest dan fitur tanpa AI dapat digunakan ketika dua layanan tersebut belum aktif. Awali demo dengan satu replica karena rate limit autentikasi masih memakai memori proses.

Setelah deployment:

```powershell
npm.cmd run deploy:smoke -- https://DOMAIN-APLIKASI
```

Ganti domain dengan origin aplikasi sebenarnya. Sebelum membagikan tautan, pastikan CI berhasil, healthcheck sehat, lalu uji guest, akun/email, template, peta, dan AI yang diaktifkan dari perangkat lain. [PITCH_DEMO.md](PITCH_DEMO.md) menyediakan urutan demonstrasi dan batas klaim produk. Arsip `docs/LOCAL_HISTORY_*.md` menyimpan catatan pekerjaan lokal; gunakan README dan panduan deployment ini untuk langkah rilis.
