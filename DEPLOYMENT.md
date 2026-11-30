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
