> Arsip proyek lokal sebelum persiapan deployment. Rujukan ke staging/backup di sini tidak berlaku untuk paket rilis. Lihat README.md, DEPLOYMENT.md dan TEST_REPORT.md di root untuk kondisi rilis.

# NemuLoker

Katalog lokal pekerjaan pertama untuk siswa dan lulusan SMA/SMK. Seluruh posisi, pemberi kerja, dan kanal lamaran adalah rekaan. Gunakan data uji untuk profil dan CV.

Rincian status F01–F13 dan skenario yang masih perlu diverifikasi tersedia pada [laporan pengujian](TEST_REPORT.md).

Jika konfigurasi memakai database uji proyek di port 33327, `npm run dev`, `npm run start` dan `node scripts/start-demo.mjs` memeriksa serta menghidupkan instans tersebut sebelum menjalankan aplikasi. Ini juga berlaku untuk koneksi Prisma. Proses hanya mengelola instans dengan data pada `.local/maria` di checkout ini. Untuk konfigurasi MariaDB lain, jalankan layanan yang sesuai dengan `DATABASE_URL`.

## Mencoba login admin dan peta pada konfigurasi sekarang

Better Auth, Prisma dan MapLibre sudah terpasang pada checkout ini. Login admin dengan TOTP dan pemulihan telah diuji pada MariaDB lokal. Hentikan server aplikasi lama dengan Ctrl+C sebelum menjalankan build terbaru agar proses memuat Prisma Client dan kode autentikasi terbaru.

```powershell
npx.cmd prisma generate
npm.cmd run dev
```

Pada terminal proyek lain, buat akun pribadi dengan kata sandi minimal 14 karakter. Email di sini berfungsi sebagai nama akun lokal. Kata sandi diketik melalui prompt privat.

```powershell
$env:NEMU_ADMIN_EMAIL = Read-Host 'Email admin lokal'
$adminSecret = Read-Host 'Kata sandi admin' -AsSecureString
try {
    $env:NEMU_ADMIN_PASSWORD = [Net.NetworkCredential]::new('', $adminSecret).Password
    npm.cmd run admin:create
} finally {
    Remove-Item Env:NEMU_ADMIN_PASSWORD -ErrorAction SilentlyContinue
    $adminSecret.Dispose()
}
```

Buka `/admin` pada URL aplikasi yang sama dengan `BETTER_AUTH_URL`. Masuk, tambahkan akun NemuLoker pada aplikasi autentikator dengan kunci penyiapan yang ditampilkan, pilih kode berdasarkan waktu, unduh kode pemulihan dan simpan secara pribadi. Centang konfirmasi penyimpanannya, lalu isi kode enam digit dari autentikator. Saat login berikutnya cukup isi kredensial dan kode autentikator. Jika diperlukan, pilih **Gunakan kode pemulihan**. Setiap kode pemulihan berlaku sekali.

Untuk peta, isi usia dan pendidikan, buka posisi demo yang sesuai, lalu pilih **Peta Kota Bandung**. Aset MapLibre dan permintaan ke OpenFreeMap baru dimuat setelah tombol ini ditekan. Tombol **Tampilkan pin** dapat dipakai dengan papan ketik. Pin mengikuti seluruh hasil filter yang berhak dilihat, termasuk hasil di halaman berikutnya; pencarian pada peta menyaring daftar alamat dan pin bersama-sama. **Tampilkan lokasi saya** meminta izin lokasi setelah ditekan. Rincian pengujian dan keterbatasan jaringan ada pada bagian peta di bawah.

Untuk pemasangan baru, migrasi tambahan `202611270001_auth_lockout` harus diterapkan melalui Prisma Migrate bersama migrasi proyek lainnya. Pada database uji checkout, perubahan kolom tambahan sudah diterapkan.

## Checkout Windows yang sudah diuji

Dari root proyek, jalankan perintah berikut dan buka [beranda lokal](http://127.0.0.1:3000).

```powershell
node scripts/start-demo.mjs
```

Skrip memeriksa MariaDB uji pada port 33327 dan menjalankan build produksi pada port 3000 bila diperlukan. Checkout ini menggunakan dependensi yang sudah tersedia pada komputer, termasuk mysql2 untuk pengujian SQL. Login kurator dengan Better Auth dan peta dasar MapLibre memerlukan pemasangan lengkap di bawah.

## Instalasi lengkap tim

Siapkan Node.js 24, npm, Docker dengan Compose, Python 3.10+ dan Poppler. Pastikan `python --version` dan `pdftotext -v` berjalan dari PowerShell. Gunakan terminal dengan akses registry npm.

Dari checkout baru, buat konfigurasi privat, mulai MariaDB, lalu lakukan instalasi dan migrasi. Pada checkout uji yang masih memakai `LOCAL_MYSQL2_PATH`, simpan dahulu konfigurasi tersebut dengan langkah kondisional berikut. Nama cadangan unik dan dikecualikan oleh Git.

```powershell
if ((Test-Path .env) -and (Select-String -LiteralPath .env -Pattern '^LOCAL_MYSQL2_PATH=' -Quiet)) {
    Rename-Item -LiteralPath .env -NewName ('.env.qa-' + (Get-Date -Format yyyyMMddHHmmss))
}
node scripts/configure.mjs
docker compose up -d --wait mariadb
if (!(Test-Path package-lock.json)) { npm.cmd install --package-lock-only --ignore-scripts }
npm.cmd ci
npx.cmd prisma generate
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run db:seed
```

Kedua seed harus menghasilkan **20 posisi**. Seed mempertahankan keputusan kurasi yang sudah diedit. Posisi tanpa tenggat perlu diperiksa ulang setelah tujuh hari. Skrip konfigurasi membuat rahasia acak dari struktur `.env.example`. Resolusi paket pada mesin uji gagal karena registry npm menolak koneksi. Setelah resolusi berhasil di mesin tim, simpan `package-lock.json` bersama kode agar instalasi berikutnya dapat langsung memakai `npm ci`. Versi dua panduan desain dicatat terpisah di `skills-lock.json`.

### Membuat admin

Buat satu akun per kurator. Isi kata sandi unik minimal 14 karakter lewat prompt privat.

```powershell
$env:NEMU_ADMIN_EMAIL = Read-Host 'Email admin lokal'
$privateInput = Read-Host 'Kata sandi admin' -AsSecureString
try {
    $env:NEMU_ADMIN_PASSWORD = [Net.NetworkCredential]::new('', $privateInput).Password
    npm.cmd run admin:create
} finally {
    Remove-Item Env:NEMU_ADMIN_PASSWORD -ErrorAction SilentlyContinue
    $privateInput.Dispose()
}
```

Pada login pertama, tambahkan kunci ke aplikasi autentikator, simpan kode pemulihan secara privat, dan masukkan kode enam digit. Untuk mencabut akses serta sesi akun tertentu, isi variabel `NEMU_ADMIN_EMAIL` dengan akun tersebut dan jalankan `npm.cmd run admin:create -- --revoke`. Sesi kurasi menggunakan durasi idle 30 menit dengan pembaruan per lima menit dan batas keseluruhan delapan jam. Sesi pelamar berumur 24 jam. Jalankan `npm.cmd run db:clean` berkala agar sesi kedaluwarsa dan turunannya dihapus dari penyimpanan.

### Menyiapkan penilaian CV privat

Instal Ollama. Jalankan layanan pada loopback. Jika Ollama telah aktif, mulai ulang dengan pengaturan yang sama. Tarik model sekali dari terminal kedua dan pastikan namanya sama dengan `OLLAMA_MODEL` di `.env`.

```powershell
$env:OLLAMA_HOST = '127.0.0.1:11434'
$env:OLLAMA_NO_CLOUD = '1'
ollama serve
# Pada terminal kedua
ollama pull qwen3:4b
ollama list
```

### Menjalankan aplikasi

```powershell
npm.cmd run dev
# Untuk produksi lokal, hentikan dev dengan Ctrl+C, kemudian
npm.cmd run build
npm.cmd run start
```

Gunakan origin yang sama persis dengan `BETTER_AUTH_URL`. Buka [beranda](http://127.0.0.1:3000) atau [ruang admin](http://127.0.0.1:3000/admin).

## Mencoba alur pelamar

1. Buka **Cari lowongan → Lengkapi profil**. Isi usia rekaan 17 tahun dan **Siswa aktif SMA/SMK**. Tambahkan Sabtu 09.00–12.00 WIB lalu simpan.
2. Cari **Asisten katalog**, pilih **Hanya jadwal cocok**, dan buka **Asisten katalog buku**. Periksa imbalan per sif dan syarat pendidikan. Buka peta untuk daftar alamat penempatan.
3. Dari detail, pilih **Pilih template CV**, unduh DOCX, lalu kembali ke posisi asal. Isi template dengan pengalaman rekaan di editor. Unggah hasilnya lewat **Kelola CV di profil**. Pilih **Kembali ke lowongan → Buka formulir resmi (demo)** untuk mencapai tujuan simulasi.
4. Untuk penilaian CV, setujui pemrosesan pada halaman posisi. Baca bukti, edit/terima/lewati saran, tinjau semua bagian, unduh salinan dan nilai ulang. Berkas asli dapat diunduh kembali di profil.
5. Bandingkan [posisi wajib lulus](http://127.0.0.1:3000/lowongan/demo-02) menggunakan siswa aktif dan lulusan usia 17. Coba [posisi ditutup](http://127.0.0.1:3000/lowongan/demo-20) untuk melihat alternatif. Pelamar dewasa dapat mencoba posisi luar kota di `demo-04`.

## Mencoba alur admin

Gunakan dua jendela browser. Di jendela pelamar buka posisi dan kirim **Laporkan masalah**. Pada instalasi lengkap, masuk ke `/admin` di jendela kurator. Tinjau antrean, isi alasan tindak lanjut, lalu selesaikan laporan. Buat draf atau buka posisi yang dilaporkan. Sebelum menerbitkan, periksa identitas, tujuan kanal, dan syarat posisi. Untuk simulasi penutupan pilih **Tutup**, isi alasan, dan simpan keputusan. Kembali ke tab pelamar untuk melihat status terbaru. Tombol lamaran pada tab lama juga memeriksa kembali status di server.

## HeidiSQL

Pada Compose gunakan host `127.0.0.1`, port `33306`, database `nemuloker`, dan akun lokal dari `.env`. Pada checkout uji, gunakan port `33327` dan database `nemutest`. Kueri berikut memeriksa seed dan audit tanpa mengambil kontak atau isi CV.

```sql
SELECT VERSION();
SHOW TABLE STATUS WHERE Name IN ('jobs','profile_cvs','applicant_profiles','session_availability');
SELECT status, COUNT(*) FROM jobs GROUP BY status;
SELECT oldStatus, newStatus, createdAt FROM audit_events ORDER BY createdAt DESC LIMIT 5;
```

## Menjalankan pengujian

Gunakan database demo terpisah dan seed yang masih berlaku. Pengujian membuat fixture rekaan.

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run test:offline
npm.cmd run test:db
python scripts/test-templates.py
npm.cmd run build
npx.cmd playwright install chromium
npm.cmd run test:e2e
node --env-file=.env scripts/test-cv-http.mjs
# Jalankan aplikasi produksi di terminal lain sebelum pengukuran
npm.cmd run test:lcp
```

Untuk memakai Edge lokal, tetapkan `$env:EDGE_PATH = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'`. Tes HTTP CV menjalankan Next pada port 33129 dan simulasi model pada port loopback sementara. Tes login admin lengkap dilewati ketika checkout memakai driver uji offline. Untuk uji editor nyata, buka kedua template di Word dan Google Docs, ubah nama, hapus bagian opsional, simpan, ekspor PDF, dan buka kembali di ponsel.

## Hasil pengujian lokal

| Pemeriksaan | Hasil |
| --- | --- |
| SQL migrasi berversi dan seed | MariaDB 12.2.2, tujuh migrasi tersedia dan cocok dengan schema pada database uji kosong. Dua kali seed menghasilkan 20 posisi; upgrade salinan database lama mempertahankan seluruh tabel lama. Docker Compose belum diuji di sesi ini. |
| Lint, TypeScript, build produksi | Lulus menggunakan dependensi lokal. |
| Aturan domain, peta, parser dan penilaian | 15/15 tes Node lulus. Vitest belum terpasang. |
| Transaksi dan privasi MariaDB | 2/2 lulus, meliputi konflik dua kurator, audit, kedaluwarsa sesi dan penghapusan CV beserta ulasan. |
| Perjalanan browser | Playwright 1.65.0, Edge 158.0.4370.33. Empat lulus, satu dilewati untuk login TOTP yang memerlukan Better Auth dan Prisma. |
| Template | Dua DOCX lokal berdasarkan PRD §6 lolos pemeriksaan OOXML, edit, simpan, dan buka ulang. Otomasi Word tertahan pada sesi desktop (80070520). Google Docs dan editor ponsel belum diperiksa. |
| CV HTTP dan browser | Alur lengkap lulus dengan Ollama lokal qwen3:4b, termasuk terima/edit/lewati, draf setelah reload, ekspor DOCX, isolasi sesi, penilaian ulang dan byte CV profil asli tetap identik. Detail versi rubrik dan waktu aktual ada di TEST_REPORT.md. |
| LCP daftar | 1.104, 1.248, 1.060 ms. Median **1.104 ms**. |
| LCP detail | 2.508, 980, 1.000 ms. Median **1.000 ms**. |

LCP diukur pada build produksi lokal dengan 20 posisi, konteks browser dan cache dingin setiap sampel, viewport 360 × 780, DPR 2, RTT 150 ms, 1,6 Mbps unduh, 750 Kbps unggah, dan perlambatan CPU 4×. Target PRD adalah 2.500 ms. Evaluasi survei dan uji pengguna sungguhan memerlukan peserta.

## Batas pilot

Dua template dibuat dari PRD karena aset asli tidak tersedia di checkout. Pin pilot dibatasi pada dua koordinat penempatan rekaan yang dikurasi di pusat Kota Bandung. Atribut pelengkap posisi memakai kolom JSON. Profil, waktu luang, CV MEDIUMBLOB, ulasan, laporan, pemberi kerja, verifikasi, penempatan, opsi sif, rentang sif dan audit memakai tabel terpisah. Konfigurasi ini ditujukan untuk demo lokal. Pembukaan layanan bagi anak, persetujuan, mitra nyata, prosedur pengaduan, pemulihan cadangan, dan pengelolaan akses produksi memerlukan keputusan tim.



## Antarmuka dari desain tim

Tampilan mengikuti dua belas ekspor di `design/figma`. Beranda publik berada di `/`, beranda pelamar di `/beranda`, katalog di `/lowongan`, dan profil privat di `/profil`. Halaman `/template-cv`, `/buat-cv`, dan `/perbaiki-cv` menghubungkan pemilihan template, penyusunan DOCX, serta penilaian dan revisi melalui Ollama.

/masuk dan /daftar kini khusus akun pelamar. /admin tetap memakai login kurator dengan faktor kedua dan cookie terpisah. Guest dapat mencari, mengelola profil/CV sementara dan menyimpan aktivitas selama sesi 24 jam. Akun pelamar menyimpan email, simpanan serta catatan sampai pemilik menghapusnya, dan dapat dibuka di perangkat lain setelah login. Profil/CV tetap sementara 24 jam. Status lamaran diperbarui manual; membuka kanal demo tidak mengirim lamaran.

Draf di `/buat-cv` mengikuti isian pengguna dan dapat diunduh sebagai DOCX. Untuk saran AI, unggah draf di profil lalu pilih posisi di `/perbaiki-cv`. Dua template DOCX asli tetap tersedia. Gambar desain menjadi acuan komponen; angka katalog dan hasil AI mengikuti data aktual. Foto dekoratif diambil melalui pemotongan tampilan CSS dari ekspor tim, sehingga aset foto asli beresolusi tinggi dapat menggantikannya kemudian.

Halaman bantuan ada di `/bantuan` dan tips persiapan di `/panduan`. Seluruh navigasi menyediakan tampilan responsif untuk layar kecil.


## Pemeliharaan database lokal

Database aktif sudah dicadangkan dan empat migrasi lama dicatat melalui baseline setelah skema dibandingkan dengan hasil migrasi pada database terpisah. Migrasi `202611290001_align_constraints` menyamakan nama indeks, nama foreign key, serta aturan ON UPDATE dengan schema Prisma. Tidak ada reset database atau perubahan isi tabel aplikasi selama migrasi.

Perintah berikut dijalankan dari root proyek menggunakan terminal PowerShell:

```powershell
npm.cmd run db:status
npm.cmd run db:backup
# Ganti path dengan manifest yang dicetak oleh perintah backup
npm.cmd run db:verify-backup -- "C:/Project_SeventX/.env.db-backups/<nama-cadangan>/manifest.json"
npm.cmd run db:verify
npm.cmd run db:clean
npm.cmd run test:maintenance
```

`db:verify` membuat database dan akun uji sementara, menerapkan seluruh tujuh migrasi, menjalankan seed dua kali, serta menguji pembersihan dan cascade CV, simpanan, serta catatan lamaran. Keduanya dihapus setelah pengujian. `db:verify-backup` memulihkan seluruh cadangan ke database uji baru dan membandingkan jumlah serta checksum data setiap tabel, termasuk byte CV. Perintah ini tidak memulihkan ke database aplikasi.

Cadangan SQL dikompresi dan dienkripsi AES-256-GCM di `.env.db-backups/`. Kunci tersimpan terpisah pada `.env.database-backup-key`; simpan salinannya secara pribadi, terpisah dari cadangan, karena backup tidak dapat dipulihkan tanpa kunci. Berkas SQL tanpa enkripsi tidak ditulis ke disk. Pola `.env.*` pada `.gitignore` mengecualikan cadangan dan kunci. Backup lokal ini tetap perlu disalin ke penyimpanan cadangan milik tim.

Pembersihan berjalan saat server Next.js dimulai dan tiap 15 menit selama server aktif melalui `instrumentation.ts`. Penguncian database mencegah proses pembersihan bersamaan. Hanya sesi pelamar, sesi admin, dan token verifikasi yang kedaluwarsa yang dihapus. Foreign key menghapus profil, jadwal, CV, dan ulasan turunan milik sesi kedaluwarsa; akun admin serta sesi aktif dipertahankan. Jika aplikasi atau komputer mati, penjadwal aplikasi juga berhenti; pembersihan dicoba kembali saat server dimulai.

Akun aplikasi tetap memakai `DATABASE_URL` dengan hak baca/tulis data. Perintah migrasi, backup, dan pengujian memakai `DATABASE_ADMIN_URL` jika disediakan, konfigurasi pemulihan QA `.local/maria-admin.env` untuk database lokal yang sudah ada, atau `MARIADB_ROOT_PASSWORD` untuk lingkungan Compose. Jangan memasukkan kredensial ke command line. Gunakan akun administratif yang memang diizinkan mengelola database lokal dan database uji. `MARIADB_BIN` dapat diisi dengan folder utilitas MariaDB jika lokasinya berbeda. Utilitas backup ini dibatasi pada loopback dan memakai koneksi CLI lokal tanpa TLS; prosedur server publik memerlukan konfigurasi koneksi terpisah.

`db:baseline` tersedia untuk database lama dengan empat migrasi yang sudah diterapkan manual. Perintah mencocokkan skema terhadap replay migrasi, membuat dan memverifikasi backup, mencatat baseline, lalu menerapkan migrasi lanjutan. Skema berbeda atau migrasi gagal menyebabkan proses berhenti; tidak ada reset otomatis. Database baru menggunakan `db:migrate`.


## Pengujian alur CV dengan Ollama asli

Pastikan `ollama list` memuat model pada `OLLAMA_MODEL`, mode lokal `OLLAMA_NO_CLOUD=1`, database menyala, dan build produksi terbaru tersedia. Jalankan `npm.cmd run test:ollama`. Pengujian membuka server produksi terpisah pada `127.0.0.1:33133`, memakai CV rekaan dan sesi browser baru, lalu memanggil model asli dua kali. Pada Windows, Edge lokal dipakai secara default; `EDGE_PATH` dapat menunjuk browser Chromium lain. Pada platform lain, gunakan Chromium Playwright yang sudah terpasang.

Tes mencakup persetujuan analisis, 15 kriteria, menerima/melewati saran, penyimpanan dan pemulihan draf, penyuntingan, konfirmasi ulang, unduhan DOCX, isolasi sesi, penilaian ulang salinan, byte lampiran profil tetap identik, serta penghapusan rangkaian ulasan. Agar keputusan terima dan lewati sama-sama dapat diperiksa, contoh uji memerlukan sedikitnya dua saran dari model; saran lebih sedikit belum tentu merupakan kegagalan aplikasi. Sesi uji dihapus dan server uji dihentikan pada akhir pengujian.

Hasil ringkas dan dua DOCX rekaan tersimpan pada `.env.ollama-e2e/<waktu>/`. Folder ini dikecualikan oleh pola `.env.*`. Tidak ada respons model tiruan pada tes tersebut. Pemrosesan dapat memakan beberapa menit; setiap panggilan model dibatasi tiga menit.

Pedoman penilaian `prd-6.1-v2` menjelaskan skala 0?4 serta bukti untuk setiap kriteria. Semua parser yang tersedia saat ini mengirim teks tanpa observasi visual; kriteria tata letak diberi nilai null, terpisah dari kelengkapan teks untuk ekspor DOCX. Bobot tata letak dikeluarkan dari cakupan yang dinilai, sementara total bobot yang berlaku tetap ditampilkan. Penilaian dengan versi rubrik berbeda diberi label penilaian baru. Kualitas skor masih memerlukan kalibrasi dengan penilai manusia sesuai PRD; kelulusan alur perangkat lunak tidak membuktikan akurasi penilaian.


## Optimasi waktu respons CV lokal

Penilai memakai protokol rujukan ringkas pada instruksi prd-6.1-v3. Ollama memilih ID potongan CV serta ID tugas, dan server memetakan ID tersebut ke kutipan persis dari masukan. Skema mewajibkan bukti pada nilai 0-4, serta rujukan tugas untuk nilai positif pada lima kriteria relevansi. Rujukan di luar daftar, duplikasi saran dan penggantian bagian tersamarkan ditolak. Semua potongan paragraf panjang tetap dikirim berurutan; sumber CV tidak dipotong untuk mempercepat model.

Kontak, tata letak dan portofolio yang tidak berlaku/absen ditangani server dengan aturan yang sudah ada. Hasil tetap memuat 15 kriteria, cakupan dan maksimal tiga saran, dengan bentuk API dan alur DOCX yang sama. Versi rubrik berubah sehingga hasil lama dan baru tidak dianggap perbandingan skor dengan konfigurasi sama. Perubahan versi bukan bukti peningkatan kualitas CV.

Model tetap qwen3:4b lokal, tanpa mengunduh model lain atau memakai cloud. Permintaan mengatur keep_alive 10m agar model yang sedang digunakan tidak segera dimuat ulang, tanpa mengubah konfigurasi layanan Ollama. Batas tiga menit tetap berlaku; latensi masih bergantung pada panjang dokumen dan beban CPU/GPU. Pengaturan dan angka durasi/token mengacu pada dokumentasi API resmi: https://docs.ollama.com/api/chat.

Ulangi alur lengkap dengan npm.cmd run test:ollama setelah build produksi terbaru. Pengujian memakai data rekaan, bukan lampiran pengguna yang sedang aktif. Rincian pengukuran dan pengujian ada di TEST_REPORT.md. Tetap tinjau seluruh saran sebelum mengonfirmasi fakta atau mengunduh; pemetaan kutipan yang benar tidak membuktikan akurasi penilaian semantik.


## Audit kualitas CV dan penilaian manusia

Folder calibration berisi delapan CV rekaan untuk posisi administrasi dan pengembang web, dua lembar penilai mandiri, serta alat perbandingan per kriteria dan pemeriksaan fakta saran. Buka calibration/README.txt dan PETUNJUK.txt pada paket yang dibuat. Jalankan node calibration/prepare.mjs untuk menyiapkan paket; perintah ini mempertahankan berkas yang sudah diisi.

node --env-file=.env calibration/run.mjs menguji model asli menggunakan contoh tersebut tanpa membaca database. Hash dataset, kode penilai dan model dicatat; hasil dari versi berbeda tidak digabung saat melanjutkan audit. Alat compare.mjs melaporkan MAE skala 0-4, bobot, status tidak berlaku/belum dapat dinilai, cakupan, dan perbedaan antarpenilai. Lembar kosong tetap pending, bukan nilai nol. suggestion-review.mjs menyiapkan pemeriksaan fakta usulan yang terikat pada versi dan hash teks. Data sintetis untuk tes parser bukan label manusia.

Instruksi prd-6.1-v4 menambahkan pembatas konservatif pada saran: paragraf yang berisi niat/ketiadaan pengalaman, identitas, pendidikan atau ketersediaan tidak ditulis ulang; perubahan angka dan kata isi baru atau penghilangan rincian sumber ditahan. Sebagian parafrasa sah juga bisa tertahan. Perbaikan ejaan sederhana dapat berasal dari aturan lokal. Pemeriksaan kosakata tidak membuktikan kesetaraan makna; konfirmasi pengguna dan peninjauan manusia tetap diperlukan. Edit manual yang dikonfirmasi pengguna tetap tersedia.

Hasil dari versi rubrik lama dapat dibaca dan dihapus, tetapi sarannya disembunyikan dan ekspor/revisi/penilaian ulang ditolak sampai pengguna menjalankan penilaian baru. Ulasan lama tidak dihapus otomatis. Paket dan hasil penilaian manusia dikecualikan dari Git. Kalibrasi terhadap manusia belum selesai sampai dua penilai mengisi lembar dan tim meninjau perbedaannya.


## Peta dan lokasi: pemulihan dan pengujian

Peta dasar memakai [style resmi OpenFreeMap Liberty](https://openfreemap.org/quick_start/). Pin lowongan dipasang saat style siap, tanpa menunggu seluruh tile jaringan selesai. Ketika style tidak dapat diambil, aplikasi menampilkan latar polos dengan pin dan pemberitahuan bahwa jalan/bangunan belum tersedia. Latar ini bukan peta jalan luring. Alamat, salin alamat, dan tautan rute tetap dapat dipakai meskipun WebGL atau aset peta gagal. **Coba muat ulang peta** mengulang pemuatan tanpa memuat ulang halaman; kegagalan stylesheet juga dapat dicoba kembali ketika JavaScript sudah tersimpan.

GPS bersifat pilihan dan menggunakan [Geolocation browser](https://www.w3.org/TR/geolocation/), yang memerlukan konteks aman seperti HTTPS atau localhost. Penolakan izin memberikan petunjuk tanpa menghilangkan alamat. Titik, akurasi dan waktu pembaruan hanya tampil selama peta terbuka. Pemantauan berhenti serta marker dihapus saat dimatikan, tab disembunyikan, halaman ditinggalkan, peta ditutup/dimuat ulang, atau sumber pin gagal. Pemantauan tidak hidup kembali otomatis. Kamera tidak bergeser mengikuti GPS. Koordinat perangkat tidak dimasukkan ke sumber pin, database, atau URL rute aplikasi. Tautan [Google Maps Directions](https://developers.google.com/maps/documentation/urls/get-started) berisi api=1 dan koordinat tujuan penempatan publik; aplikasi tidak mengirim titik asal perangkat.

Data pilot tetap dua titik penempatan demo rekaan yang dikurasi di Kota Bandung. Lowongan dapat berbagi titik yang sama dan berkelompok; klik kelompok untuk memperbesar. Wilayah di luar cakupan, alamat belum dikonfirmasi, serta lowongan yang tidak memenuhi profil tidak mendapat pin. Penambahan lokasi nyata tetap memerlukan verifikasi cabang/administrasi sesuai aturan proyek.

Setelah menerapkan pembaruan dan menjalankan build produksi terbaru:

- npm.cmd run test:map menguji sembilan skenario dengan MapLibre asli, style terkontrol atau jaringan sengaja digagalkan, profil rekaan, serta koordinat simulasi. Ini menguji perilaku aplikasi, bukan akses ke peta internet.
- npm.cmd run test:map-live menguji provider asli tanpa mengganti respons jaringan. Status verified_real_tiles mensyaratkan respons tile geografis HTTP 200, style dan pin siap, serta bukan latar pengganti. network_blocked atau provider_not_verified bukan hasil lulus.

Kedua perintah menjalankan server uji sendiri pada port 33135 dan 33134, lalu menghapus profil rekaan dan menghentikan server tersebut. Port 3000 tidak dihentikan. Edge digunakan pada Windows; atur EDGE_PATH bila lokasinya berbeda. Hasil dan tangkapan layar tersimpan pada .env.map-verification yang dikecualikan dari Git. Pengujian perlu database lokal dan build terbaru.

Pada sesi agen 29 November 2026, build/TypeScript, lint, lima tes domain peta dan sembilan skenario browser lulus. Akses ke tiles.openfreemap.org ditolak lingkungan agen (net::ERR_NETWORK_ACCESS_DENIED; probe Node EACCES), tanpa pelanggaran CSP. Pengujian lanjutan dari terminal pengguna pada 29 November 2026 berhasil dengan status verified_real_tiles, satu respons tile geografis HTTP 200, offline false, tanpa error/pelanggaran CSP. Jalan/bangunan provider asli kini sudah terverifikasi pada koneksi pengguna. GPS browser diuji memakai koordinat simulasi dan penolakan izin asli; GPS fisik ponsel belum diuji. Tidak ada perubahan firewall, proxy, atau pelonggaran CSP pada pembaruan ini.


## Mencabut verifikasi pemberi kerja

Masuk ke /admin dengan akun kurator dan faktor kedua, lalu buka bagian **Verifikasi pemberi kerja**. Pilih perusahaan berstatus **Terverifikasi**, baca jumlah lowongan yang terdampak, isi alasan/rujukan pemeriksaan (4-191 karakter), centang konfirmasi, lalu tekan **Cabut verifikasi dan tahan lowongan**. Dialog konfirmasi terakhir menyebut nama perusahaan dan jumlah lowongan terbit. Membatalkan dialog mempertahankan isian dan tidak menyimpan perubahan.

Server mencabut verifikasi perusahaan dan menahan seluruh posisinya yang berstatus published dalam satu transaksi. Draf, posisi yang sudah ditahan, dan posisi tertutup mempertahankan status masing-masing. Seluruh posisi perusahaan mendapat versi baru; konfirmasi kanal, pekerjaan ringan dan penerimaan siswa harus diperiksa ulang. Alamat, sif, deskripsi dan tenggat tetap tersedia untuk peninjauan. Riwayat verifikasi perusahaan serta audit setiap posisi menyimpan pelaku, waktu dan alasan. Jika pencatatan gagal, seluruh keputusan dibatalkan.

Formulir pencabutan menyertakan revisi keadaan perusahaan dan lowongannya. Perubahan sejak formulir dibuka menghasilkan konflik 409 dan meminta admin memuat ulang untuk memeriksa data terbaru. Formulir kurasi dari sebelum pencabutan juga ditolak karena versi posisinya sudah berubah. Penerbitan dan pencabutan mengunci perusahaan yang sama; konflik transaksi ditampilkan sebagai keputusan usang, tanpa mengulangi pencabutan otomatis.

Untuk menerbitkan kembali, buka formulir kurasi posisi terbaru, periksa identitas perusahaan serta kanal posisi, isi ulang konfirmasi yang sesuai, lalu simpan keputusan penerbitan dengan alasan pemeriksaan. Pemeriksaan ulang satu posisi tidak otomatis menerbitkan posisi lain. Pencarian, detail, peta dan POST lamaran memakai status serta verifikasi terbaru; tab pelamar diperbarui saat kembali aktif. Tidak ada migrasi database tambahan atau perubahan pengaturan autentikasi pada fitur ini.

Ulangi pengujian setelah build produksi terbaru:

- npm.cmd run test:employer-db menjalankan tujuh kasus integrasi MariaDB memakai perusahaan dan lowongan rekaan, termasuk konflik bersamaan serta pembatalan saat audit gagal.
- npm.cmd run test:employer-admin menjalankan browser Edge dengan akun kurator/TOTP, perusahaan dan profil rekaan. Server uji memakai port 33136, lalu dihentikan; port 3000 tidak disentuh. Data uji dihapus dan hash katalog asli dibandingkan sebelum/sesudah. Atur EDGE_PATH jika Edge berada di lokasi berbeda. Bukti tersimpan pada .env.employer-verification dan tidak masuk Git.


## Simpanan dan catatan lamaran di database

Mulai atau lengkapi sesi melalui Profil saya, lalu gunakan ikon simpan pada lowongan atau **Catat di lamaran saya** di detail. Buka Lowongan tersimpan untuk mencari/mengurutkan pilihan, atau Lamaran saya untuk memperbarui status secara manual dan menghapus catatan. Tombol kanal demo tidak mengubah status menjadi Dikirim. Data mengikuti masa aktif sesi yang sudah ada (24 jam), bukan akun permanen atau penyimpanan lintas perangkat. Membuka tab baru pada browser yang sama memakai cookie sesi yang sama. Menghapus cookie atau berakhirnya sesi mengakhiri akses; penghapusan profil dan pembersihan sesi menghapus data turunan.

GET /api/library mengembalikan data privat milik sesi aktif atau keadaan kosong tanpa membuat sesi baru. Setiap POST memeriksa origin, JSON maksimal 128 KiB, bentuk payload, scope sesi dan revisi terbaru. ID pemilik tidak diterima dari browser. Perubahan mengunci sesi dalam transaksi; konflik antar-tab meminta pemuatan ulang, bukan menimpa catatan. Batasnya masing-masing 200 simpanan dan 200 catatan. Status manual dibatasi pada Disiapkan, Dikirim, Ditinjau, Wawancara, dan Tidak dilanjutkan. Respons memakai private, no-store. Perubahan disegarkan antar-tab dan saat tab kembali aktif.

Jika tab masih memiliki data versi lama, halaman simpanan/catatan menawarkan **Pindahkan data lama dari tab ini**. Pilih hanya jika data itu milikmu. Impor tidak berjalan otomatis, tidak menimpa catatan yang sudah ada di server, serta menghapus salinan browser hanya untuk ID yang diakui server dan jika salinannya belum berubah. Entri yang lowongannya tidak tersedia tetap berada di salinan lama. Kegagalan jaringan mempertahankan salinan. Penghapusan profil melalui antarmuka juga membersihkan dua kunci data lama bila penyimpanan browser tersedia dan memberi tahu tab lain.

Migrasi tambahan 202611290002_applicant_library membuat applicant_libraries, saved_jobs, dan application_journal dengan hubungan cascade ke sesi; dua tabel entri juga mengikuti penghapusan lowongan. Tidak ada tabel lama yang dihapus. Sebelum mengaktifkan kode, hentikan server, buat backup terbaru dengan npm.cmd run db:backup, jalankan node apply-library-update.mjs, lalu npm.cmd run db:migrate, npm.cmd run build, dan npm.cmd run start. Skrip penerapan memeriksa konflik dan mencadangkan kode; migrasi database adalah langkah terpisah yang wajib selesai sebelum server dijalankan. Tidak perlu menjalankan ulang seed pada database yang sudah berisi data.

npm.cmd run test:library-db menjalankan tujuh tes integrasi penyimpanan. npm.cmd run test:library menjalankan empat belas pemeriksaan API/browser dengan profil rekaan dan server sendiri pada port 33137, lalu membersihkan profil serta mematikan server uji. Pengujian memerlukan build dan migrasi terbaru. Atur EDGE_PATH jika Edge berada di lokasi berbeda. Bukti privat berada di .env.library-verification. Untuk mengganti lokasi laporan tes admin, NEMU_ADMIN_REPORT_DIR dapat diarahkan ke folder bukti terpisah.


## Akun pelamar dan pilihan guest

Guest tetap menjadi jalur awal: cari lowongan dan unduh template tanpa akun, lalu isi Profil saya untuk sesi guest 24 jam. /daftar menyediakan nama panggilan, email, kata sandi minimal 12 karakter dan persetujuan penyimpanan. Email harus diverifikasi sebelum login di /masuk. Tombol **Lanjut sebagai tamu** selalu tersedia; ketika sudah menjadi guest, tombol ini mempertahankan sesi yang ada. /admin tetap khusus kurator dan tidak membuka pendaftaran admin.

Setelah login, /akun menampilkan simpanan, catatan, penggantian kata sandi, logout dan penghapusan akun. Cookie dan rahasia penandatanganan pelamar terpisah dari admin. Peran diperiksa pada kedua jalur login. Token serta ID sesi tidak dikembalikan oleh respons publik pelamar. Pemulihan sandi memakai tautan sekali pakai, berlaku 30 menit, dan mencabut seluruh sesi lama; penggantian sandi memerlukan sandi sekarang dan mencabut perangkat lain. Verifikasi email berlaku satu jam dan tidak otomatis membuat sesi login. Perilaku menggunakan [Better Auth email/password](https://better-auth.com/docs/authentication/email-password) dengan pembatasan endpoint serta validasi tambahan aplikasi.

Aturan penyimpanan implementasi ini:

- Guest: semua data mengikuti sesi aktif 24 jam. Simpanan guest di browser lama tetap mempunyai alur impor yang sudah tersedia.
- Akun: email, simpanan dan catatan bertahan sampai dihapus. Profil, waktu luang, CV dan ulasan tetap 24 jam; membuat akun tidak otomatis memperpanjang umur CV. Setelah batas tercapai, akses profil/CV ditutup dan data privat dibersihkan, sementara library akun dipertahankan.
- Login menggunakan sesi maksimal tujuh hari pada browser. Data akun tetap ada setelah logout dan dapat diakses setelah login lagi. Logout tidak mencabut login perangkat lain; perubahan/reset sandi mencabut sesi sesuai tindakan di atas.
- Akun yang belum memverifikasi email dibersihkan setelah tujuh hari. Versi persetujuan account-v1-profile24 dan waktu penerimaan dicatat. Kebijakan ini mempertahankan batas profil/CV pilot; penyimpanan CV jangka panjang belum ditambahkan.

Data guest tidak dipindahkan otomatis saat login. Di /akun, konfirmasikan bahwa data itu milikmu, lalu pilih **Pindahkan data guest ke akun**. Simpanan/catatan digabung tanpa menimpa catatan akun. Profil dan CV dapat disertakan jika akun belum memilikinya; batas waktu mengikuti sisa sesi guest. Pemindahan memakai revisi sumber/tujuan dan transaksi. Data yang tidak dapat dipindahkan tetap berada pada sumber. Logout mengakhiri data guest yang belum dipindahkan di perangkat ini. Menghapus profil/CV akun mempertahankan simpanannya; menghapus seluruh akun memerlukan kata sandi, centang dan dialog konfirmasi, lalu menghapus seluruh data terkait serta sesi guest perangkat tersebut.

### Email demo lokal

Pada BETTER_AUTH_URL loopback seperti http://127.0.0.1:3000, mode bawaan menyimpan email demo di .env.account-mail; tidak ada email sungguhan yang dikirim. Setelah mendaftar atau meminta pemulihan, jalankan di terminal proyek:

    npm.cmd run mail:local -- email-yang-kamu-daftarkan

Perintah mencetak lokasi file JSON privat untuk email tersebut, tanpa mencetak token. Buka file di editor lokal dan buka nilai url di browser. Gunakan URL aplikasi yang sama dengan BETTER_AUTH_URL. Mode lokal tidak tersedia untuk origin publik. File email dan backup kode dikecualikan dari Git. Gunakan data rekaan untuk demo; tautan email tidak ditampilkan di halaman website.

### Email untuk penggunaan sungguhan

Set NEMU_MAIL_MODE=resend, RESEND_API_KEY dan NEMU_MAIL_FROM pada .env privat. Alamat pengirim harus disiapkan pada layanan milik tim, dan origin publik menggunakan HTTPS. Pengiriman memakai [REST API Resend](https://resend.com/docs/api-reference/emails/send-email) melalui fetch tanpa dependensi baru. Jika layanan belum dikonfigurasi, pendaftaran/pemulihan memberi petunjuk dan guest tetap tersedia. Jangan menaruh kunci layanan di kode atau public/. Pengujian lokal memeriksa payload dan penanganan kegagalan provider dengan respons terkontrol; pengiriman Resend sungguhan ke kotak masuk belum diverifikasi.

### Aktivasi dan pengujian

Hentikan server, buat backup terbaru, jalankan node apply-account-update.mjs, npm.cmd run db:migrate, npm.cmd run build, lalu npm.cmd run start. Migrasi 202611290003_applicant_accounts menambahkan hubungan akun pada pemilik data dan tabel persetujuan. Seluruh insert guest memakai daftar kolom agar cocok dengan schema baru. Tidak perlu reset, seed ulang, atau npm install; tidak ada dependensi baru. Konfigurasi .env aktif tidak ditimpa.

npm.cmd run test:account-db menjalankan delapan tes data akun pada MariaDB; npm.cmd run test:account-mail menjalankan lima tes email; npm.cmd run test:account menjalankan tujuh belas pemeriksaan browser/API dengan Better Auth dan pesan demo asli. Server uji memakai port 33138, profil/akun rekaan dibersihkan dan server dihentikan. NEMU_ACCOUNT_APP_ROOT dapat menunjuk checkout pengujian dan EDGE_PATH menunjuk Edge lokal. Bukti berada di .env.account-verification. Pembatasan percobaan login berjalan pada proses pilot lokal; pengujian ini tidak menyatakan kesiapan distribusi banyak server atau pengiriman email publik.
