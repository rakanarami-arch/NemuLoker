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

Source terbaru menghilangkan kebutuhan Python/Poppler pada runtime CV, membatasi lampiran 4 MB agar sesuai request Vercel, dan menambahkan maintenance harian yang dilindungi secret. Untuk memasang paket, menguji, commit, push, deploy, dan memeriksa alur CV sebenarnya dalam satu rangkaian:

```powershell
npm.cmd run finish:release
```

Perintah berhenti jika audit, tes, build, pemeriksaan berkas, push, deploy, atau smoke gagal. Uji CV membuat satu sesi guest sintetis dan menghapusnya setelah selesai; tidak memakai akun, cookie atau CV pengguna. `CRON_SECRET` harus tersedia di file privat, kemudian diunggah melalui stdin sebelum deploy. Hasil perubahan CV ini belum dianggap terverifikasi di hosting sampai pemeriksaan tersebut lulus. Tidak ada reset database atau seed pada rangkaian final ini.

Untuk sinkronisasi schema yang memang diperlukan, dari PowerShell tim yang sudah login, jalankan:

```powershell
cd C:\Project_SeventX\release\NemuLoker
npm.cmd run deploy:vercel
```

Script memvalidasi proyek dan origin, memeriksa login, membuat Prisma Client, menjalankan `prisma db push` tanpa flag kehilangan data, menjalankan seed fiktif jika `NEMU_SEED_DEMO=1`, mengisi sembilan environment Production dan `CRON_SECRET` bila tersedia dari allowlist melalui stdin, lalu `vercel deploy --prod` dan smoke test. Environment pada proyek tujuan diperbarui sesuai file privat. Setiap kegagalan menghentikan tahap berikutnya; setelah mengatasi error, perintah boleh dicoba ulang. Seed mempertahankan posisi yang sudah ada dan memiliki timeout transaksi 60 detik untuk koneksi database jarak jauh. Script bukan bukti deployment sudah selesai sampai output deployment dan smoke benar-benar berhasil.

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
CRON_SECRET=ISI_SECRET_ACAK_MINIMAL_32_KARAKTER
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

Tambahkan kesembilan variabel aplikasi dan `CRON_SECRET` dari file privat itu ke **Project Settings > Environment Variables > Production**, termasuk `BETTER_AUTH_URL` yang sesuai domain. Untuk CLI, jalankan `npx.cmd vercel env add NAMA_VARIABLE production` untuk setiap key dan masukkan nilainya secara privat. Jangan memasukkan nilai rahasia melalui argumen `--value` atau menempelkannya pada issue/log. Setelah semua variable tersimpan:

```powershell
npx.cmd vercel deploy --prod
npm.cmd run deploy:smoke -- https://DOMAIN-PRODUCTION-SEBENARNYA.vercel.app
```

Jika domain akhir berbeda, perbaiki `BETTER_AUTH_URL` di environment Production dan deploy ulang sebelum uji login/cookie. Jangan mengganti origin dengan URL preview acak.

**Pemrosesan CV dan maintenance:** runtime menggunakan worker Node.js dengan parser XML/DOCX dan PDF.js, timeout, batas memori, serta batas ukuran/dekompresi. Python/Poppler tidak diperlukan untuk membuat atau membaca CV. PDF hasil scan tanpa teks memerlukan salinan DOCX/PDF berteks; aplikasi tidak menyediakan OCR. Perubahan gagal mempertahankan lampiran lama. `vercel.json` menjadwalkan maintenance sekali sehari pada `0 0 * * *` UTC. Vercel mengirim `Authorization: Bearer CRON_SECRET`; pengunjung biasa ditolak 401. Hobby dapat menjalankan cron dalam rentang satu jam dari jadwal, sehingga penghapusan fisik tidak dijanjikan tepat saat profil kedaluwarsa. Pemeriksaan sesi/profil tetap menolak data kedaluwarsa saat diakses.

Email `disabled` membuat pendaftaran/reset publik belum tersedia; halaman menjelaskannya dan menyediakan guest. AI tetap nonaktif sesuai konfigurasi tim. Draf DOCX dari formulir, template, serta unggah/unduh CV tidak memerlukan layanan AI. Aktifkan email hanya setelah pengirim terverifikasi tersedia, dan AI setelah layanan Ollama privat dapat dijangkau. Jangan mengklaim alur CV sudah bekerja di hosting sebelum `test:cv-production` lulus.

Pada percobaan agen 1 Desember 2026, npm menolak unduhan CLI dengan `EACCES`, `prisma db push` memberi `P1001`, dan pemeriksaan TCP TiDB memberi `EACCES`. Tidak ada login, perubahan schema TiDB, seed hosting, environment Vercel, atau deployment yang berhasil dari percobaan tersebut. Integrasi Vercel belum terhubung saat pemeriksaan.

Acuan resmi: [CLI login](https://vercel.com/docs/cli/login), [environment CLI](https://vercel.com/docs/cli/env), dan [runtime Vercel](https://vercel.com/docs/functions/runtimes).

## Render Web Service + TiDB Cloud ? pilihan tim saat ini

Gunakan repository `rakanarami-arch/NemuLoker`, branch `main`. `render.yaml` memilih **Node Web Service Free**, bukan Static Site. Node 24 mengikuti `package.json`. Database TiDB yang telah berisi tabel dan katalog tetap digunakan; tidak perlu membuat database Render.

1. Push source rilis yang sudah diperiksa ke GitHub. Jangan menjalankan `finish:release` untuk jalur ini karena perintah tersebut masih khusus Vercel.
2. Di Render pilih **New > Web Service**, hubungkan repository, lalu pilih **Language: Node**, **Branch: main**, **Root Directory: kosong**, dan **Instance Type: Free**.
3. Isi **Build Command**:

   ```text
   npm ci --include=dev && npm run db:generate && npm run build && node scripts/verify-cv-bundle.mjs
   ```

   Isi **Start Command**: `npm run start:render`, serta **Health Check Path**: `/api/health`.
4. Bagian **Environment > Add variable > Import from .env**: impor file lokal privat `.env.render-production`. File ini telah disiapkan dari kredensial TiDB yang sama, diabaikan Git, dan tidak perlu dikirim melalui chat. Jika belum ada, jalankan `npm.cmd run prepare:render`. Helper tidak menimpa file yang sudah tersedia.
5. Klik **Deploy Web Service**. Gunakan URL `https://...onrender.com` yang benar-benar diberikan Render; nama layanan tidak menjamin domain tertentu tersedia. `BETTER_AUTH_URL` otomatis mengikuti `RENDER_EXTERNAL_URL` saat build/startup jika belum diisi. Untuk domain sendiri, isi `BETTER_AUTH_URL` dengan origin HTTPS domain tersebut dan redeploy.

| Variabel | Nilai/fungsi |
| --- | --- |
| `NODE_ENV` | `production` |
| `DATABASE_URL` | URL TiDB lengkap dari file privat; password tetap URL-encoded. |
| `DATABASE_TLS` | `1`; verifikasi sertifikat aktif tanpa file CA lokal. |
| `DATABASE_SCHEMA_MODE` | `push`, karena TiDB saat ini dibuat melalui `prisma db push`, bukan riwayat Prisma Migrate. |
| `BETTER_AUTH_SECRET` | Rahasia production dari file privat; jangan dicetak atau dimasukkan ke Git. |
| `BETTER_AUTH_URL` | Otomatis dari Render bila kosong; isi eksplisit untuk domain sendiri. |
| `NEMU_CV_WORKERS` | `1` untuk membatasi pemakaian memori parser pada instance Free. |
| `NEMU_SEED_DEMO` | `0`; mempertahankan katalog yang sudah tersedia tanpa seed ulang. |
| `NEMU_AI_ENABLED` | `0` sampai Ollama privat dapat dijangkau. |
| `NEMU_MAIL_MODE` | `disabled` sampai pengirim email dikonfigurasi. |
| `OLLAMA_NO_CLOUD` | `1`. |

Startup menyinkronkan schema dengan TLS sebelum membuka `0.0.0.0:$PORT`. Tidak ada `--accept-data-loss` atau `--force-reset`; kegagalan persiapan menghentikan startup. Default untuk instalasi lain tetap `DATABASE_SCHEMA_MODE=migrate`; jangan berganti metode pada database existing tanpa meninjau riwayatnya. Jangan menjalankan migrasi Render lama pada TiDB yang dibuat melalui db push.

CV dibaca/dibuat oleh worker Node.js. Profil, CV dan library disimpan di TiDB, sehingga filesystem Render yang sementara tidak dipakai untuk menyimpan unggahan. Pembersihan berjalan saat proses mulai dan setiap 15 menit selama proses aktif. Ketika Render tidur, timer berhenti; akses terhadap sesi kedaluwarsa tetap ditolak dan pembersihan dilanjutkan setelah startup. Cron Vercel bukan syarat jalur Render.

Sesudah status **Live**, jalankan dari terminal tim (ganti URL dengan hasil Render):

```powershell
npm.cmd run deploy:smoke -- https://DOMAIN-SEBENARNYA.onrender.com
npm.cmd run test:cv-production -- https://DOMAIN-SEBENARNYA.onrender.com
```

Tes CV membuat guest sintetis miliknya sendiri, menguji DOCX/PDF dan kepemilikan, lalu menghapus fixture. Jalankan setelah layanan bangun. Render Free tidur setelah 15 menit tanpa trafik dan proses bangun dapat memerlukan sekitar satu menit; buka situs sebelum pitch. Sumber resmi: [Render Free](https://render.com/docs/free), [Next.js Web Service](https://render.com/docs/deploy-nextjs-app), dan [import environment](https://render.com/docs/configure-environment-variables).

Jika log menampilkan TiDB 1105 `ON condition doesn't support subqueries yet`, gunakan patch query katalog terbaru (setelah commit `6e2c965`), lalu deploy source terbaru. Masalah tersebut terjadi pada query SELECT katalog, bukan koneksi/password atau keharusan membuat ulang database. Patch memakai join hasil pengelompokan lokasi dan health check yang menjalankan query tersebut. Setelah redeploy, jalankan smoke untuk memastikan halaman katalog benar-benar merespons 200.

Build lokal, tes dan file Blueprint bukan bukti layanan Render sudah Live. URL hosting dan koneksi TiDB dari Render masih memerlukan hasil deploy serta pengujian di atas.

### Daftar dan login akun demo tanpa layanan email

Tambahkan **NEMU_DEMO_ACCOUNTS=1** pada Render Environment, simpan dan deploy source terbaru. `NEMU_MAIL_MODE=disabled` boleh tetap dipakai. Halaman `/daftar` menampilkan nama panggilan, nama pengguna demo dan kata sandi (minimal 12 karakter). Setelah mendaftar, masuk di `/masuk` menggunakan nama pengguna yang sama. Identitas disimpan pada domain sintetis `demo.nemuloker.test`; tidak ada email yang dikirim dan tidak ada klaim email telah diverifikasi.

Gunakan data rekaan. Akun demo berlaku tujuh hari; profil/CV tetap sementara 24 jam. Jika lupa sandi demo, buat nama pengguna baru. Akun email biasa tetap memerlukan verifikasi email. Akun lokal tidak otomatis disalin ke TiDB.

Sesudah deploy Live, uji dua akun demo, CV privat, perubahan sandi/logout serta penghapusan fixture:

```powershell
npm.cmd run test:demo-production -- https://nemuloker.onrender.com
```

### Admin dummy dan pengujian dua peran

Untuk membuat admin dummy otomatis di database TiDB dari terminal tim:

```powershell
npm.cmd run admin:demo-production
```

Perintah menghasilkan email admin dan sandi acak, menyimpan persiapan secara privat pada `.env.admin-demo.json`, dan menampilkan kredensial hanya setelah database mengonfirmasi akun. Menjalankan ulang mengonfirmasi sandi yang sama; tidak mereset akun lain. Status `pending` berarti akun belum dinyatakan siap. Login pertama melalui `/admin` tetap memerlukan setup autentikator dan penyimpanan recovery code.

Untuk mencoba dua peran bersamaan, buka Chrome untuk admin dan Edge/jendela incognito terpisah untuk pelamar. Daftarkan akun demo pelamar, kemudian buka `/lowongan` atau `/beranda`. Dari admin, ubah satu lowongan fiktif terbit menjadi ditahan/ditutup dengan alasan pengujian. Halaman katalog pelamar yang terlihat akan mengambil ulang data sekitar setiap 15 detik; pengalihan lamaran tetap memeriksa status terbaru langsung di server. Hasilnya bukan koneksi push/WebSocket instan. Refresh otomatis berhenti ketika tab tersembunyi atau fokus sedang berada di kolom isian.

Sesi dua peran dan kepemilikan data tetap terpisah. Lakukan pengujian hanya pada data demonstrasi. Sesudah percobaan, tinjau ulang syarat dan lokasi sebelum menerbitkan kembali lowongan.

### Mengaktifkan email dan akun di Render

Mode `disabled` tetap menyediakan guest. Untuk pendaftaran dan pemulihan publik dengan backend yang sudah ada, tim perlu akun Resend, API key untuk pengiriman, serta alamat pengirim pada domain yang telah diverifikasi. Domain bawaan `onrender.com` dikelola Render; pengaturan DNS domain pengirim memerlukan domain milik tim yang dapat dikelola. Pengirim percobaan `onboarding@resend.dev` hanya dapat mengirim ke alamat pemilik akun Resend, sehingga bukan pengganti pendaftaran publik. Sumber: https://resend.com/docs/knowledge-base/403-error-resend-dev-domain.

Setelah pengirim siap, tambahkan langsung di Render Environment:

```dotenv
NEMU_MAIL_MODE=resend
RESEND_API_KEY=ISI_SECARA_PRIVAT_DI_RENDER
NEMU_MAIL_FROM=NemuLoker <no-reply@DOMAIN-PENGIRIM-TIM>
```

Simpan dan redeploy. Uji daftar memakai email milik penguji, buka tautan yang diterima, login, kemudian pemulihan sandi. Smoke membuka halaman `/daftar` saja; itu bukan bukti email berhasil dikirim. Jangan menonaktifkan verifikasi email atau menampilkan token verifikasi publik untuk melewati konfigurasi provider.

Helper `renderEnvironment` sekarang mempertahankan key pengiriman ketika mode resend aktif, serta menolak konfigurasi setengah lengkap. CLI `prepare:render` tetap tidak menimpa file privat yang sudah ada. Pengubahan environment yang sudah dihosting dilakukan di dashboard Render.

### AI CV online

Model Ollama di laptop tidak otomatis tersedia bagi Render. Jalur demo menggunakan **worker privat pada laptop tim**, sementara situs dan database tetap di Render/TiDB. Worker melakukan koneksi keluar melalui HTTPS ke aplikasi, mengambil teks minimal yang telah disamarkan, memprosesnya pada Ollama lokal, lalu mengembalikan JSON untuk divalidasi server. Tidak perlu membuka port Ollama, tunnel publik, API AI cloud, atau mengubah schema TiDB.

1. Dari root repository laptop, jalankan `npm.cmd run ai:prepare`. Helper menghasilkan token terpisah dari rahasia login, mempertahankannya pada pengulangan, serta membuat **`.env.ai-worker`** dan **`.env.render-ai`** yang diabaikan Git. Origin default adalah `https://nemuloker.onrender.com`; periksa `NEMU_AI_APP_URL` pada file worker jika memakai domain lain.
2. Push source terbaru ke GitHub. Pada Render **Environment > Edit > Add from .env**, impor **hanya isi `.env.render-ai`**, lalu simpan dan deploy. File ini berisi `NEMU_AI_ENABLED=1`, `NEMU_AI_TRANSPORT=worker`, `NEMU_AI_WORKER_SECRET`, `OLLAMA_NO_CLOUD=1`, dan `OLLAMA_MODEL`. Jangan menghapus variabel database, autentikasi, demo akun, atau email yang sudah ada. Jangan mengimpor `.env.ai-worker` ke Render atau mengirim token lewat chat.
3. Setelah deploy **Live**, pastikan Ollama laptop menyala dan `ollama list` menampilkan model `qwen3:4b`. Jalankan `npm.cmd run ai:worker`. Tunggu pesan **Terhubung ke aplikasi**. Biarkan terminal ini tetap terbuka; jangan jalankan worker kedua bersamaan.
4. Buka PowerShell kedua pada folder proyek lalu jalankan `npm.cmd run ai:check`. Tes memeriksa status aktif, penolakan token kosong, dan inferensi Ollama sungguhan menggunakan pesan rekaan. Tes ini tidak membuat akun, mengirim email, atau membaca CV pengguna.
5. Di situs, unggah CV rekaan lewat profil, lengkapi syarat profil untuk posisi yang dipilih, lalu buka **Perbaiki CV dengan AI**. Pilih posisi, setujui analisis, nilai CV, tinjau/terima/edit atau lewati semua saran, konfirmasi fakta, unduh DOCX, lalu **Nilai ulang revisi**. Skor tidak dijamin naik karena seluruh fakta dan bukti tetap diperiksa. Uji akhir ini juga membuktikan sesi, database, dan penyimpanan ulasan di hosting.

Worker harus berjalan di laptop dengan internet dan Ollama aktif. Secara default berhenti setelah **120 menit**; sesuaikan `NEMU_AI_WORKER_MINUTES` pada file lokal menjadi 1–480, atau hentikan dengan Ctrl+C. Bila worker tidak tersambung, tombol penilaian menunggu kesiapan layanan; template dan unduhan hasil existing tetap dapat dipakai. Status diperbarui sekitar sepuluh detik. Token hilang atau model berbeda menghasilkan penolakan akses/config, bukan pekerjaan yang dapat diambil sembarang pengunjung.

Antrean berada di memori, maksimal dua pekerjaan dengan batas tiga menit dan heartbeat 45 detik. Teks pekerjaan dihapus ketika selesai/gagal/timeout. Restart/redeploy membatalkan pekerjaan berjalan; hasil tidak akan muncul kembali pada sesi yang sudah kehilangan kepemilikan. Gunakan **satu instance dan satu proses Node**; mekanisme ini tidak bekerja pada Vercel Functions atau replica terpisah. Untuk demo online tanpa bergantung pada laptop, tim perlu layanan inferensi privat yang terus aktif. Jalur direct yang sudah ada tetap didukung melalui `OLLAMA_BASE_URL` jaringan privat yang dapat dijangkau server.

Pemeriksaan implementasi lokal menggunakan Ollama asli dan CV sintetis: `npm.cmd run test:ai-worker-real`. Laporan ringkas tanpa isi CV disimpan pada `.env.ai-worker-real-report.json`, diabaikan Git. Keberhasilan tes lokal tidak membuktikan bahwa environment Render sudah diterapkan; lakukan `ai:check` dan alur browser setelah deploy.

Menggunakan API AI cloud memerlukan keputusan tim mengenai provider, penjelasan/persetujuan pengguna dan penanganan data. Adapter Ollama saat ini belum mendukung cloud; mengganti BASE_URL saja tidak cukup, termasuk karena beberapa provider/model tidak mendukung keluaran JSON terstruktur yang diwajibkan rubrik. Jangan menyatakan AI online aktif sebelum inferensi sungguhan, revisi, ekspor dan penilaian ulang diuji.

### Admin pada database production

Akun lokal tidak otomatis disalin ke TiDB. Untuk membuat akun kurator pada TiDB production dari terminal tim, jalankan:

```powershell
npm.cmd run admin:production
```

Perintah membaca koneksi privat `.env.render-production`, meminta email serta sandi dua kali dengan input sandi disembunyikan, dan menjalankan pembuatan akun internal. Tidak memerlukan shell Render Free, tidak menulis password ke file/argumen, serta tidak mengirim email. Email yang sudah ada tidak ditimpa. Setelah berhasil, buka `/admin` pada domain Render dan daftarkan autentikator TOTP sebelum melakukan kurasi.

## Railway dengan Docker

Dockerfile menyediakan Node.js 24 dan utilitas pendukung. Aplikasi memerlukan MariaDB, tidak dapat di-host sebagai static export.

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
