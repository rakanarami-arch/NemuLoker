# NemuLoker

Prototipe lomba untuk membantu pelamar menemukan pekerjaan pertama sesuai usia, pendidikan, dan waktu luang. Antarmuka berbahasa Indonesia, responsif, dengan mode guest dan akun pelamar.

**Lowongan dan pemberi kerja pada katalog ini fiktif.** Status lamaran merupakan catatan manual. Skor AI membantu revisi CV dan belum dikalibrasi terhadap penilaian manusia.

## Menjalankan lokal

Prasyarat: Node.js 24, Python 3 (`python`), Poppler (`pdftotext`), MariaDB. Docker Compose dapat menyediakan database lokal.

```powershell
npm.cmd ci
node scripts/configure.mjs
docker compose up -d
npm.cmd run db:generate
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run build
npm.cmd run start
```

Buka http://127.0.0.1:3000. Konfigurator membuat rahasia acak dan mempertahankan `.env` yang sudah ada. Tanpa Docker, sesuaikan DATABASE_URL ke MariaDB tim. Jangan menyalin database/CV/sesi laptop ke GitHub.

## Deployment dan demo

Ikuti [DEPLOYMENT.md](DEPLOYMENT.md), [PITCH_DEMO.md](PITCH_DEMO.md), dan [hasil pemeriksaan rilis](TEST_REPORT.md).

- `npm run deploy:prepare`: migrasi dan seed fiktif hanya jika katalog kosong serta NEMU_SEED_DEMO=1.
- `GET /api/health`: kesiapan database/skema tanpa rincian rahasia.
- `npm run deploy:smoke -- https://DOMAIN`: uji halaman/template/penolakan admin tanpa membuat akun.
- `npm run release:check`: periksa source/aset dan kemungkinan rahasia dalam Git.

Server menerima environment hosting, membaca PORT, dan mendengarkan 0.0.0.0. Dockerfile menyediakan Python/Poppler. Daftar/verifikasi/pemulihan akun publik memerlukan Resend dan pengirim terverifikasi. Guest tidak memerlukan email; email lokal hanya pada localhost.

Hosting web tidak otomatis mengakses Ollama laptop. Pasang model pada jaringan privat atau set NEMU_AI_ENABLED=0; pesan pemulihan tidak menghalangi katalog/template. Tidak ada skor palsu atau pengganti AI publik.

## Pemeriksaan

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run test:offline
npm.cmd run test:production
npm.cmd run test:db
npm.cmd run test:account
```

GitHub Actions memeriksa instalasi bersih, migrasi, tes browser dan build image Linux. Hasil CI baru diketahui setelah push.

## Dokumen tim

[PRD](PRD_NemuLoker.md), [arsitektur](Architecture_NemuLoker.md) dan [keamanan](security_NemuLoker.md) merupakan landasan pilot. Akun pelamar, guest dan library merupakan perluasan yang disetujui tim setelah cakupan awal. Arsip catatan lokal ada di docs/LOCAL_HISTORY_*.md dan bukan bukti deployment publik.
