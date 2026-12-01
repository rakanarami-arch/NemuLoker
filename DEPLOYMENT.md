# Deployment lomba

Push repository dari `C:\Project_SeventX\release\NemuLoker`. Jangan push seluruh folder induk yang berisi database, rahasia, dan backup. Lihat TEST_REPORT.md untuk batas verifikasi.

## GitHub

Buat repository kosong milik tim, lalu dari folder rilis:

```powershell
git status
npm.cmd run release:check
git remote add origin https://github.com/USERNAME/REPOSITORY.git
git push -u origin main
```

Jangan force push bila repository tujuan sudah berisi riwayat. Login melalui Git Credential Manager perangkat; jangan menempelkan token di chat. Periksa tab Actions setelah push. CI belum terbukti lulus sampai hasilnya hijau.

## Vercel production + TiDB Cloud

### Melanjutkan proyek tim yang sudah ditautkan

Tim telah berhasil melakukan deployment production dan smoke awal pada **https://nemu-loker.vercel.app**. Jika Chrome menampilkan error protokol saat membuka alur guest, jalankan **`npm.cmd run diagnose:production`** dari terminal tim, lalu periksa hasil perbandingan HTTP/1.1/HTTP/2 dan audit runtime. Script tidak memakai cookie login, tidak mengubah profil, dan tidak melakukan deploy. `/api/guest` adalah endpoint POST dari tombol guest; halaman masuk website tetap berada di `/`. GET endpoint itu dapat memberikan 405 karena handler hanya menerima POST. Screenshot error protokol sendiri belum membuktikan sumber kegagalan; jangan mengubah autentikasi atau menonaktifkan TLS sebagai percobaan.

Diagnosis tim menunjukkan health 200 dan guest POST 303 pada kedua protokol. Temuan critical `cross-spawn` telah ditangani dengan override dan pemasangan **7.1.1**; lockfile dan paket terpasang cocok. Tim menjalankan `npm.cmd audit --omit=dev` dengan hasil **found 0 vulnerabilities**, redeploy production berstatus Ready, lalu smoke terbaru termasuk POST guest anonim serta penolakan origin berbeda lulus. Setelah perubahan berikutnya, audit dan periksa/build kode sebelum redeploy, lalu jalankan kembali `npm.cmd run deploy:smoke -- https://nemu-loker.vercel.app`. Simpan manifest serta lockfile bersama dalam Git. Helper `deploy:vercel` juga mengaudit dependency runtime sebelum mengubah database atau environment dan berhenti pada temuan high/critical.

Tim telah mengonfirmasi login CLI sebagai `rakanarami-arch`, team `rakanarami-archs-projects`, proyek **`nemu-loker`**, dan domain **`https://nemu-loker.vercel.app`**. Metadata `.vercel/project.json` tersedia lokal. File privat `.env.vercel-production` sudah disiapkan dari konfigurasi yang diberikan tim, dengan origin tersebut. File ini tidak masuk Git atau upload Vercel; token `.env.local` tidak ikut diunggah sebagai environment aplikasi.

Dari PowerShell tim yang sudah login, jalankan:

```powershell
cd C:\Project_SeventX\release\NemuLoker
npm.cmd run deploy:vercel
```

Script memvalidasi proyek dan origin, memeriksa login, membuat Prisma Client, menjalankan `prisma db push` tanpa flag kehilangan data, menjalankan seed fiktif jika `NEMU_SEED_DEMO=1`, mengisi sembilan environment Production dari allowlist melalui stdin, lalu `vercel deploy --prod` dan smoke test. Environment pada proyek tujuan diperbarui sesuai file privat. Setiap kegagalan menghentikan tahap berikutnya; setelah mengatasi error, perintah boleh dicoba ulang. Seed mempertahankan posisi yang sudah ada dan memiliki timeout transaksi 60 detik untuk koneksi database jarak jauh. Script bukan bukti deployment sudah selesai sampai output deployment dan smoke benar-benar berhasil.

Jika TiDB mengembalikan `P1000` setelah username lengkap dicocokkan dengan **Connect > Parameters**, perbarui password secara privat. Di TiDB pilih **Reset Password** bila sandi lama tidak pasti, lalu salin password terbaru. Jalankan `npm.cmd run db:password` dari terminal interaktif, tempel password saat diminta, dan tekan Enter. Input tidak ditampilkan dan tidak masuk argumen perintah. Script memperbarui hanya password dalam URL `.env.vercel-production`, termasuk URL-encoding untuk karakter khusus. Script tidak mereset password di TiDB, tidak mengubah username, dan tidak mengunggah environment. Setelah berhasil, jalankan kembali `npm.cmd run deploy:vercel`.

Untuk memeriksa konfigurasi lokal tanpa menghubungi layanan atau mengubah database:

```powershell
npm.cmd run deploy:vercel -- --check
```

Pembatasan jaringan agen masih berlaku. Perintah deployment di atas harus dijalankan dari terminal tim; konfigurasi siap dipakai tetapi sinkronisasi/hosting belum terverifikasi dari lingkungan agen. Jangan membagikan isi file environment atau token CLI.

### Langkah manual untuk penyiapan baru

`vercel.json` menetapkan Next.js, instalasi `npm ci --include=dev`, build **`npm run db:generate && npm run build`**, dan region fungsi Singapore (`sin1`). Node memakai 24.x dari `package.json`. Vercel mengelola fungsi Next.js sendiri; jangan menjalankan `start:render` atau migrasi Render pada platform ini. Modul runtime memakai import yang dapat ditelusuri bundler; template DOCX dan skrip parser ikut dalam file tracing. `.vercelignore` mengecualikan environment privat, database lokal, backup dan hasil build.

Jalankan dari `C:\Project_SeventX\release\NemuLoker` melalui terminal tim yang dapat mengakses npm, Vercel dan TiDB:

```powershell
npx.cmd --yes vercel --version
npx.cmd vercel login
npx.cmd vercel whoami
npx.cmd vercel link --project nemuloker
```

`login` menampilkan tautan verifikasi; buka tautan aktual tersebut dan selesaikan login. Pilih akun/team tujuan yang benar pada `link`, lalu hubungkan atau buat proyek `nemuloker` sesuai pertanyaan CLI. Periksa domain production yang benar pada **Settings > Domains**. Nama proyek tidak menjamin domain persis `nemuloker.vercel.app` tersedia.

Buat file privat `.env.vercel-production` melalui editor lokal dengan daftar berikut. Gunakan kredensial sebenarnya secara privat; contoh ini bukan kredensial. File ini diabaikan Git serta upload Vercel:

```dotenv
NODE_ENV=production
DATABASE_URL=mysql://PREFIX.root:PASSWORD_TERENKODE@HOST.tidbcloud.com:4000/nemuloker?sslaccept=strict&connect_timeout=15
DATABASE_TLS=1
BETTER_AUTH_SECRET=ISI_SECRET_PRODUCTION_MINIMAL_32_KARAKTER
BETTER_AUTH_URL=https://DOMAIN-PRODUCTION-SEBENARNYA.vercel.app
NEMU_AI_ENABLED=0
NEMU_MAIL_MODE=disabled
NEMU_SEED_DEMO=1
OLLAMA_NO_CLOUD=1
```

Pastikan database `nemuloker` sudah ada di TiDB. Sinkronkan schema dengan operasi yang diminta tim:

```powershell
node --env-file=.env.vercel-production node_modules/prisma/build/index.js db push
```

Tidak ada `--force-reset` atau `--accept-data-loss`. Jika Prisma memperingatkan kehilangan data, tinjau perubahannya; jangan melewati peringatan secara otomatis. `db push` tidak mengisi riwayat Prisma Migrate. Database yang dibuat lewat jalur ini tidak boleh langsung dialihkan ke `deploy:prepare`/migrate deploy tanpa penyiapan baseline yang ditinjau.

Untuk katalog fiktif lomba, setelah schema berhasil tersinkron, jalankan seed satu kali secara eksplisit:

```powershell
node --env-file=.env.vercel-production scripts/seed.mjs
```

`NEMU_SEED_DEMO=1` pada Vercel bukan pemicu seed otomatis. Periksa hasil perintah; seed dan sinkronisasi database belum dianggap berhasil hanya karena build frontend lulus.

Tambahkan kesembilan variabel dari file privat itu ke **Project Settings > Environment Variables > Production**, termasuk `BETTER_AUTH_URL` yang sesuai domain. Untuk CLI, jalankan `npx.cmd vercel env add NAMA_VARIABLE production` untuk setiap key dan masukkan nilainya secara privat. Jangan memasukkan nilai rahasia melalui argumen `--value` atau menempelkannya pada issue/log. Setelah semua variable tersimpan:

```powershell
npx.cmd vercel deploy --prod
npm.cmd run deploy:smoke -- https://DOMAIN-PRODUCTION-SEBENARNYA.vercel.app
```

Jika domain akhir berbeda, perbaiki `BETTER_AUTH_URL` di environment Production dan deploy ulang sebelum uji login/cookie. Jangan mengganti origin dengan URL preview acak.

**Batas platform yang masih harus ditangani:** proses Python/Poppler untuk membaca PDF/DOCX serta membuat CV belum dipindahkan ke runtime Vercel. Memasukkan file `.py` ke bundel tidak memasang interpreter atau `pdftotext`. Template DOCX statis berbeda dari pembuatan CV melalui Python. Selain itu, fungsi serverless tidak menjamin timer pembersihan berjalan terus-menerus; maintenance terjadwal perlu disiapkan sebelum menerima data pengguna nyata. Mode email `disabled` tidak menyediakan pendaftaran/reset publik, dan AI tetap nonaktif sesuai konfigurasi tim. Jangan mengklaim seluruh fitur telah berfungsi sampai smoke dan alur terkait diuji pada URL production.

Pada percobaan agen 1 Desember 2026, npm menolak unduhan CLI dengan `EACCES`, `prisma db push` memberi `P1001`, dan pemeriksaan TCP TiDB memberi `EACCES`. Tidak ada login, perubahan schema TiDB, seed hosting, environment Vercel, atau deployment yang berhasil dari percobaan tersebut. Integrasi Vercel belum terhubung saat pemeriksaan.

Acuan resmi: [CLI login](https://vercel.com/docs/cli/login), [environment CLI](https://vercel.com/docs/cli/env), dan [runtime Vercel](https://vercel.com/docs/functions/runtimes).

## Render Web Service + TiDB Cloud Starter/Serverless

Gunakan folder repository yang memuat `package.json`, `render.yaml`, dan `Dockerfile` sebagai root. Pada repository GitHub NemuLoker saat ini, Root Directory dikosongkan. Jangan gunakan Static Site: aplikasi memerlukan server untuk login, admin, profil dan API.

1. Di TiDB Cloud, buat instance **Starter/Serverless, MySQL-compatible**. Buat database `nemuloker` melalui SQL Editor: `CREATE DATABASE IF NOT EXISTS nemuloker;`. Pilih **Connect**, lalu ambil host, port, nama pengguna lengkap dengan prefix cluster, dan password. Gunakan nama host, bukan alamat IP, agar SNI dan verifikasi nama sertifikat bekerja.
2. Isi `DATABASE_URL` dengan format `mysql://PREFIX.root:PASSWORD_TERENKODE@HOST.tidbcloud.com:4000/nemuloker?sslaccept=strict&connect_timeout=15`. Salin host/port/prefix sebenarnya dari TiDB. URL-encode username/password yang memiliki karakter khusus. Jangan menempelkan kredensial ke chat, source code, log, atau pitch deck.
3. Di Render pilih **New > Web Service**, hubungkan repository, lalu pilih runtime **Docker**, Dockerfile `./Dockerfile`, dan paket **Free**. Image menyediakan Node 24, Python dan Poppler untuk baca/ekspor CV. Alternatifnya, buat **Blueprint** dari `render.yaml`; file ini juga memilih Web Service Docker Free.
4. Isi environment di bawah. `BETTER_AUTH_URL` harus domain HTTPS aplikasi sebenarnya; perbarui dan deploy ulang jika domain berubah. Untuk Blueprint, isi variabel yang diminta; secret autentikasi dibuat otomatis. Jika membuat service manual, buat secret dengan `node -e "process.stdout.write(require('node:crypto').randomBytes(48).toString('hex'))"` di terminal pribadi dan simpan hasilnya di Render.
5. Pada pengaturan Docker Command gunakan **`npm run start:render`**, dan Health Check Path **`/api/health`**. Blueprint sudah mengisinya. Docker tidak memiliki kolom Build Command: Render membangun `Dockerfile`, yang menjalankan instalasi, Prisma generate, dan Next build. Jangan memasukkan URL database asli sebagai Docker build argument.

| Environment Render | Nilai |
| --- | --- |
| `NODE_ENV` | `production`. |
| `DATABASE_URL` | URL TiDB dari langkah 2, menggunakan database yang sudah dibuat. |
| `DATABASE_TLS` | `1`. Runtime memakai `rejectUnauthorized: true`, SNI host TiDB dan minimal TLS 1.2. |
| `BETTER_AUTH_URL` | `https://NAMA-SERVICE.onrender.com`, sesuai domain sebenarnya. |
| `BETTER_AUTH_SECRET` | Secret acak minimal 32 karakter, tetap antar-deploy. |
| `NEMU_SEED_DEMO` | `1` untuk katalog fiktif lomba pada database kosong, `0` untuk katalog nyata. Default Blueprint `0`; ubah ke `1` jika memerlukan katalog demo. |
| `NEMU_MAIL_MODE` | `disabled` sampai email siap; kemudian `resend` beserta `RESEND_API_KEY` dan `NEMU_MAIL_FROM` terverifikasi. |
| `NEMU_AI_ENABLED` | `0` sampai Ollama privat tersedia. |
| `OLLAMA_NO_CLOUD` | `1`. |

Biarkan `PORT` mengikuti environment Render; server membaca `process.env.PORT` dan mendengarkan `0.0.0.0`. Jangan mengunci port pada 3000. `DATABASE_TLS_CA_FILE` tidak perlu diisi: sertifikat publik TiDB diverifikasi menggunakan trust store bawaan Node dan Prisma. TiDB juga otomatis mengaktifkan TLS ketika host berakhiran `.tidbcloud.com`; `DATABASE_TLS=0` atau `sslaccept=accept_invalid_certs` akan ditolak. `DATABASE_MIGRATION_URL` boleh dikosongkan, atau diisi untuk akun migrasi terpisah; TLS strict diterapkan pada URL migrasi juga.

Jika memilih runtime **Node** secara manual, perintahnya:

```text
Build Command: npm ci --include=dev && npm run db:generate && npm run build
Start Command: npm run start:render
Health Check Path: /api/health
```

Perintah Node tersebut memerlukan Python yang dapat dipanggil sebagai `python` dan `pdftotext` di runtime untuk seluruh fitur CV. Runtime native Render menyediakan Python, tetapi daftar utilitasnya tidak menjamin Poppler. Gunakan Docker yang disediakan untuk menyertakan kedua alat ini tanpa instalasi manual. Root Directory tetap kosong, Node harus 24.x, dan Prisma CLI tetap harus terpasang saat startup; jangan menambahkan `npm prune --omit=dev`.

`start:render` memvalidasi environment, menjalankan migrasi dengan `deploy:prepare`, mengisi seed hanya bila diizinkan dan katalog kosong, lalu memulai Next.js. Jika migrasi gagal, server tidak dijalankan. Migrasi tidak dimasukkan ke Build Command sehingga build image tidak menyentuh database hosting. Gunakan satu instance; paket Free tidak menyediakan pre-deploy command. Render Free dapat tidur setelah tidak aktif, sehingga pembukaan pertama dapat lebih lambat.

Database TiDB baru tidak membawa akun admin laptop. Render Free tidak memiliki shell service: buat admin dari terminal pribadi menggunakan `npm run admin:create`, dengan `DATABASE_URL` TiDB, `DATABASE_TLS=1`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `NEMU_ADMIN_EMAIL` dan `NEMU_ADMIN_PASSWORD` di environment privat sementara. Password minimal 14 karakter. Lakukan setelah migrasi berhasil; hapus environment password setelahnya. Jangan menjalankan `configure.mjs` untuk menimpa environment hosting. Backup/baseline lokal tetap tidak digunakan terhadap database TiDB.

Sesudah deploy, `/api/health` harus 200. Jalankan smoke test pada URL publik dan uji guest, penyimpanan, akun jika email sudah aktif, serta unduhan CV. TLS/migrasi TiDB dan aplikasi Render tetap memerlukan pengujian nyata pada akun tim; pengujian MariaDB lokal bukan bukti kompatibilitas TiDB. Ollama laptop tidak otomatis dapat dijangkau oleh Render.

Acuan: [Render Docker](https://render.com/docs/docker), [deployment dan pre-deploy](https://render.com/docs/deploys), [batas Free](https://render.com/docs/free), [utilitas native](https://render.com/docs/native-runtimes), [TLS TiDB tanpa unduh sertifikat](https://docs.pingcap.com/tidbcloud/secure-connections-to-serverless-clusters/), dan [contoh URL Prisma TiDB dengan sslaccept=strict](https://docs.pingcap.com/tidbcloud/integrate-tidbcloud-with-netlify/).

## Railway dengan Docker

Dockerfile menyediakan Node.js 24, Python dan Poppler. Aplikasi memerlukan MariaDB, tidak dapat di-host sebagai static export.

1. Buat project Railway milik tim; periksa biaya dan batas resource sebelum membuat layanan berbayar.
2. Buat service image `mariadb:11.8`, nama `mariadb`, volume persisten `/var/lib/mysql`. Isi MARIADB_DATABASE, MARIADB_USER, MARIADB_PASSWORD, dan MARIADB_ROOT_PASSWORD dengan nilai privat; password user/root berbeda. Jangan membuka database melalui domain publik/TCP proxy.
3. Buat service aplikasi dari repository GitHub, root directory `/`. Railway membaca Dockerfile dan railway.toml. Buat domain HTTPS aplikasi, isi environment berikut, lalu deploy/redeploy.
4. Tempatkan kedua service pada environment/project yang sama. Gunakan hostname privat database yang ditampilkan provider, misalnya `mariadb.railway.internal:3306`.

| Environment aplikasi | Nilai |
| --- | --- |
| DATABASE_URL | URL `mysql://USER:PASSWORD@mariadb.railway.internal:3306/nemuloker` sesuai database; URL-encode karakter khusus. |
| BETTER_AUTH_URL | Origin HTTPS aplikasi yang persis dipakai juri, tanpa path. |
| BETTER_AUTH_SECRET | Rahasia acak minimal 32 karakter, tetap sama antar-deploy. |
| NEMU_SEED_DEMO | `1` untuk mengisi katalog fiktif pada database kosong. |
| NEMU_AI_ENABLED | `0` sampai layanan Ollama privat siap; kemudian `1`. |
| OLLAMA_NO_CLOUD | `1` di aplikasi dan Ollama. |
| OLLAMA_MODEL | `qwen3:4b`. |
| NEMU_MAIL_MODE | `disabled` untuk demo guest atau `resend` setelah email siap. |
| RESEND_API_KEY, NEMU_MAIL_FROM | Diperlukan untuk daftar/verifikasi/pemulihan akun publik; pengirim harus terverifikasi. |
| PORT | Biarkan nilai hosting; default 3000. |

Pre-deploy menjalankan `npm run deploy:prepare`: migrasi dan seed demo hanya jika katalog kosong. Deploy ulang tidak menimpa kurasi. Healthcheck `/api/health` harus 200. Database hosting baru tidak berisi akun lokal laptop. Aktifkan [Wait for CI](https://docs.railway.com/deployments/github-autodeploys) agar autodeploy menunggu pemeriksaan GitHub Actions berhasil, termasuk audit dependensi.

Konfigurasi mengikuti dokumentasi resmi [Dockerfile](https://docs.railway.com/builds/dockerfiles), [pre-deploy](https://docs.railway.com/deployments/pre-deploy-command), [healthcheck](https://docs.railway.com/deployments/healthchecks), dan [jaringan privat](https://docs.railway.com/networking/private-networking). Deployment live tetap harus diuji pada akun tim.

## Admin dan email

Pada terminal container aplikasi, isi NEMU_ADMIN_EMAIL dan NEMU_ADMIN_PASSWORD melalui environment privat sementara, lalu jalankan `npm run admin:create`. Sandi minimal 14 karakter dan unik. Hapus variable password sementara setelah akun dibuat. Login `/admin`, daftarkan autentikator TOTP, simpan recovery code privat. Jangan memasukkan kredensial ke pitch deck.

Daftar/verifikasi/reset akun pada domain publik memerlukan Resend dan pengirim terverifikasi. Email lokal sengaja tidak bekerja pada domain publik. Guest tetap dapat digunakan tanpa email. Jangan menonaktifkan verifikasi email untuk mengejar demo.

## AI privat

Ollama laptop tidak ikut ke hosting. Pasang layanan Ollama privat, volume model persisten, resource cukup, dan unduh `qwen3:4b` dengan `ollama pull qwen3:4b` pada terminal layanan tersebut. Atur aplikasi:

```dotenv
NEMU_AI_ENABLED=1
OLLAMA_NO_CLOUD=1
OLLAMA_MODEL=qwen3:4b
OLLAMA_BASE_URL=http://ollama.railway.internal:11434
```

Sesuaikan hostname service. Jangan mengekspos Ollama ke publik atau mengganti dengan model cloud. CPU kecil bisa melewati timeout tiga menit. Jika belum siap, pertahankan AI nonaktif dan gunakan rekaman demo lokal berlabel jelas; jangan mengklaim AI online berhasil dari hasil lokal.

## Alternatif VPS tim

Perlu Docker Compose, DNS domain ke VPS, port 80/443 tersedia. Siapkan `.env` privat berdasarkan `.env.example`: DATABASE_URL menunjuk `db:3306`, kredensial cocok dengan MARIADB_*, BETTER_AUTH_URL HTTPS domain tim, APP_DOMAIN domain tanpa protokol, rahasia acak, NEMU_SEED_DEMO=1 dan NEMU_AI_ENABLED=0.

```text
docker compose -f compose.deploy.yaml up -d --build
```

Caddy menyediakan HTTPS; database hanya di network internal dengan volume persisten. Untuk AI gunakan `--profile ai` sebelum `up`, unduh model dengan `docker compose -f compose.deploy.yaml --profile ai exec ollama ollama pull qwen3:4b`, lalu set NEMU_AI_ENABLED=1 dan OLLAMA_BASE_URL=http://ollama:11434 dalam `.env` dan jalankan ulang `up -d`. Jangan `down -v` pada database berisi data.

## Verifikasi URL publik

```powershell
npm.cmd run deploy:smoke -- https://DOMAIN-APLIKASI
```

Uji dari HP: guest, pencarian, profil rekaan, simpan lowongan, kedua template, peta/alamat fallback. Jika email aktif, uji daftar sampai logout/guest dan lupa sandi. Jika AI aktif, uji analisis sampai ekspor dan penilaian ulang. Jalankan satu replica untuk demo; rate limit auth masih dalam memori. Aktifkan backup volume provider sebelum menerima data selain data rekaan. Backup lokal bukan backup hosting. Rollback image bila deploy gagal; pertahankan volume dan rahasia autentikasi.
