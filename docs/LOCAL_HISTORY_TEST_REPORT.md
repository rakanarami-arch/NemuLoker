> Arsip proyek lokal sebelum persiapan deployment. Rujukan ke staging/backup di sini tidak berlaku untuk paket rilis. Lihat README.md, DEPLOYMENT.md dan TEST_REPORT.md di root untuk kondisi rilis.

# Bukti pengujian NemuLoker

## Akun pelamar dan guest, 29 November 2026

- Akun pelamar dengan guest ditambahkan sebagai perluasan yang diminta pengguna, di atas penyimpanan library yang sudah diterapkan. Implementasi menggunakan .env.account-update karena sumber utama EPERM. Kode/schema aktif tidak dimigrasi pada sesi agen. Aktivasi memerlukan apply-account-update.mjs, db:migrate, build dan restart. .env serta kredensial aktif tidak diubah, dan tidak ada dependensi baru.
- /masuk, /daftar, /lupa-sandi, /verifikasi-email, /atur-ulang-sandi dan /akun menyediakan daftar/verifikasi/login, kirim ulang, pemulihan, pengelolaan sandi, logout dan hapus akun. Guest tetap dapat mencari tanpa akun dan melanjutkan sesi yang sudah ada. Login tidak otomatis mengambil data guest. Header membedakan akun pelamar dari mode tamu, sedangkan /admin tetap memakai kurator/TOTP.
- Dua instance Better Auth berbagi penyimpanan kredensial dengan peran yang diperiksa pada pembuatan sesi, tetapi memakai basePath, prefix cookie dan rahasia HMAC berbeda. Pendaftaran hanya default applicant dan input role ditolak. Endpoint pelamar dibatasi; callback URL dipaksakan ke origin aplikasi, body dibatasi secara streaming, consent wajib, serta percobaan dibatasi global/per-email. Sesi/data pemilik diperiksa kembali pada akses. Respons publik pelamar tidak membawa token/ID sesi; cookie HttpOnly tetap diteruskan. Pemulihan pelamar tidak dapat mengubah kata sandi kurator.
- Simpanan/catatan akun persisten dan lintas perangkat; guest tetap 24 jam. Profil/CV/ulasan akun juga sementara 24 jam. Pemilik akun memiliki userId serta expiresAt null; pembacaan library tetap memerlukan sesi login valid. Batas profil diberlakukan saat dibaca dan saat pembersihan. Menghapus profil/CV akun mempertahankan library; hapus akun mencascade data pemilik, CV/ulasan, library serta persetujuan. Akun belum terverifikasi dibersihkan setelah tujuh hari; kurator dan akun terverifikasi dipertahankan.
- Pemindahan guest memerlukan konfirmasi, revisi sumber/tujuan dan transaksi. Library digabung, target tidak ditimpa, hanya sumber yang diakui dihapus. Profil/CV opsional dipindahkan jika target kosong dan mempertahankan sisa expiry guest. Byte CV serta relasi ulasan tetap utuh. Konflik ditolak tanpa pemindahan parsial. Logout mengakhiri guest tersisa di perangkat, bukan library akun di server.
- Tujuh migrasi pada database kosong, seed ulang dan Prisma diff lulus. Backup terenkripsi aktif dipulihkan ke database terpisah, lalu diupgrade dari enam ke tujuh migrasi. Seluruh nilai kolom lama pada 23 tabel aplikasi, termasuk byte CV, sama; riwayat migrasi bertambah satu; kolom akun baru null dan tabel consent kosong. Schema cocok. Bukti upgrade: .env.account-verification/upgrade-report.json, backup .env.db-backups/nemutest-2026-11-29T15-06-45-080Z-33d54a/manifest.json. Database utama tetap pada schema sebelumnya sampai pengguna menerapkan migrasi.
- Dua puluh sembilan tes Node lulus: delapan data akun, lima email, tujuh library, tujuh pencabutan perusahaan dan dua database lama. Cakupan meliputi pemilik persisten/terisolasi, impor atomik, expiry profil, cascade akun, akun belum terverifikasi, keamanan mode lokal, payload REST serta kegagalan provider.
- Tujuh belas pemeriksaan API/browser akun lulus menggunakan Edge dan Better Auth asli. Cakupan guest tanpa pendaftaran, validasi persetujuan/peran/origin, konfirmasi sandi dengan fokus pesan, verifikasi email, duplikat, pemindahan dengan CV identik, isolasi antar-akun, perangkat kedua, respons tanpa token, penghapusan profil/unggah CV, logout, ganti/reset sandi dengan pencabutan sesi, penolakan jalur admin dan token kedaluwarsa, batas percobaan, serta hapus akun dengan batal/konfirmasi. Tautan verifikasi/reset diambil dari file pesan privat dengan token asli, bukan penggantian status email di database untuk tes browser.
- Empat belas pemeriksaan guest/library dan dua belas pemeriksaan admin/TOTP juga lulus pada schema tujuh migrasi. Tidak ada pageerror. Server uji menggunakan 33138, 33137 dan 33136; server pengguna 3000 tidak dihentikan. Semua profil, pengguna dan perusahaan rekaan dibersihkan; database uji terpisah dihapus setelah pengujian selesai. Counts database utama diperiksa terpisah, bukan disamakan dengan database uji kosong.
- Build Next.js 16.4.6 webpack dan TypeScript lulus, build ID Mwv97wgi1cHBzZQGPMWRA; lint berkas perubahan lulus. Screenshot daftar 360 px, akun 360 px dan desktop ditinjau; tidak ada gulir horizontal pada pemeriksaan akun/daftar. UI mempertahankan palet Figma. components/ApplicantAuthForm.tsx memberi label, autocomplete, toggle sandi dan fokus pesan; components/GuestChoice.tsx memakai form/tombol native; components/ApplicantAccount.tsx memakai konfirmasi penghapusan serta tindakan terpisah. Tinjauan skill frontend-design dan web-design-guidelines terbatas pada UI yang berubah.
- Registry npm menolak pemasangan pustaka SMTP (EACCES). Tidak ada perubahan dependency/lockfile akibat percobaan tersebut. Integrasi email memakai fetch ke REST Resend. Mode lokal hanya loopback; URL ditulis ke file privat dan tidak dikembalikan oleh endpoint web. Lima tes email memakai pengiriman lokal atau respons fetch terkontrol. Tidak ada email sungguhan yang dikirim, dan pengiriman ke inbox melalui Resend belum diuji karena konfigurasi tim belum tersedia. Guest tetap dapat digunakan ketika email publik belum dikonfigurasi.
- Bukti privat: .env.account-verification/browser-report.json, fresh-database.json, upgrade-report.json, guest-regression/browser-report.json, admin-regression/browser-report.json, serta tangkapan layar. Mode email lokal bersifat demo dan tidak merupakan bukti kepemilikan inbox sungguhan. SMTP dan login Google tidak ditambahkan pada pekerjaan ini. Kalibrasi AI manusia dan GPS fisik tetap merupakan pekerjaan terpisah.


## Simpanan dan catatan lamaran privat, 29 November 2026

- Implementasi disiapkan di .env.library-update karena berkas sumber utama menolak penulisan (EPERM). apply-library-update.mjs memeriksa hash seluruh target sebelum menulis, membuat cadangan kode, dan mencoba pemulihan bila penulisan gagal. Kode utama dan schema database aktif belum diubah oleh pekerjaan ini. Aktivasi memerlukan penerapan kode, db:migrate, build dan restart. Tidak ada reset atau seed ulang database aktif.
- Tiga tabel baru menyimpan metadata revisi, ID lowongan tersimpan serta status/tanggal catatan pribadi, dengan pemilik sesi dan cascade. Masa hidup tetap 24 jam sesuai sesi pelamar. Catatan tidak memuat CV, kontak atau lokasi pengguna. Akun permanen, status dari perekrut dan sinkronisasi lintas perangkat tidak ditambahkan.
- Endpoint /api/library membaca pemilik dari cookie sesi, menolak ID sesi dalam JSON, memeriksa expiry, origin, body 128 KiB, enum status, jumlah impor dan revisi/scope. Semua perubahan mengunci sesi dalam transaksi. Respons private/no-store; GET tanpa sesi tidak membuat sesi. Muatan dari sesi lama ditolak meskipun browser telah memperoleh sesi baru.
- Provider bersama menangani pemuatan, kegagalan/retry, pembaruan tab aktif, BroadcastChannel tanpa isi catatan, timer expiry dan pengabaian hasil baca yang usang. Operasi yang kehilangan konfirmasi dimuat ulang tanpa mengulang perubahan otomatis. Simpanan bertahan setelah tab ditutup selama cookie sesi aktif. Status tetap diperbarui manual.
- Impor lama memerlukan tindakan eksplisit. Duplikat digabung, catatan server dipertahankan, dan hanya ID yang diakui dibersihkan dari salinan yang belum berubah. Entri tidak tersedia dan salinan yang berubah selama impor dipertahankan. Penghapusan profil lewat UI menghapus data server, membersihkan kunci lama jika storage tersedia dan menyegarkan tab lain.
- Enam migrasi berhasil diterapkan pada database kosong, seed dua kali menghasilkan 20 lowongan, dan Prisma diff tidak menemukan perbedaan. Uji pemeliharaan membuktikan cascade ketiga tabel untuk sesi kedaluwarsa, mempertahankan data sesi aktif, penguncian dan idempotensi. Kegagalan awal FK akibat perbedaan collation diperbaiki dengan mengikuti definisi charset migrasi proyek; hanya migrasi baru yang belum diterapkan yang diubah.
- Backup database aktif terenkripsi berhasil dibuat pada .env.db-backups/nemutest-2026-11-29T14-12-26-712Z-a8b2ec/manifest.json dan dipulihkan ke database terpisah. Upgrade salinan dari lima ke enam migrasi mempertahankan jumlah serta hash seluruh 20 tabel aplikasi lama (termasuk byte CV); tiga tabel baru kosong dan schema cocok. Schema database aktif tidak dimigrasi pada sesi agen. Database salinan dan akun sementara dihapus setelah verifikasi.
- Enam belas tes Node integrasi lulus: tujuh fitur simpanan, tujuh pencabutan perusahaan, dan dua regresi database lama. Fitur mencakup CRUD/idempotensi, isolasi pemilik, dua tab, rollback impor, penggabungan/receipt, expiry/cascade, batas 200 dan penghapusan lowongan.
- Empat belas pemeriksaan browser/API dengan Edge lulus tanpa pageerror: persistensi reload/tutup tab, status manual, tab lain, konflik revisi, scope/ID pemilik palsu, origin/JSON/ukuran/status, pemulihan pemuatan, kegagalan simpan, impor gagal/berhasil, salinan berubah saat impor, tampilan 360 px/penghapusan, hapus profil UI serta expiry. Foto kartu saat kegagalan menemukan judul menyempit; pesan dipindahkan ke baris fleksibel sendiri dan lebar judul diuji kembali. Dua belas pemeriksaan browser admin/TOTP asli juga lulus pada schema baru. Selektor admin dibatasi ke panel/status yang terlihat agar fragmen DOM tersembunyi tidak dihitung sebagai UI aktif; hanya satu panel verifikasi terlihat diperiksa.
- Build produksi Next.js 16.4.6 webpack dan TypeScript lulus, build ID 1qZ7ke3TVzGfhKcuGTSUq; lint berkas perubahan lulus. Tidak ada perubahan dependensi. Browser menggunakan database uji terpisah, port 33137/33136; profil dan perusahaan rekaan dibersihkan. Server pengguna 3000 tidak dihentikan.
- UI mengikuti skill frontend-design dan web-design-guidelines pada bagian yang berubah: components/JobLibrary.tsx:31 menjelaskan sesi; :32 status kegagalan/retry; :34 impor eksplisit; :41 label/aria-pressed/aria-describedby pada simpan; :58 status manual dan konfirmasi hapus. components/ProfileForm.tsx membersihkan salinan serta memberi tahu tab setelah respons berhasil. app/style.css menjaga judul kartu tetap terbaca saat pesan muncul. Pemeriksaan terbatas pada fitur ini, bukan audit seluruh situs.
- Bukti privat: .env.library-verification/fresh-database.json, upgrade-report.json, browser-report.json, admin-regression/browser-report.json dan tangkapan layar. Pengujian peta internet yang sebelumnya berhasil tetap merupakan bukti terpisah; GPS fisik dan penilaian manusia untuk AI belum diselesaikan oleh pekerjaan ini.


## Pencabutan verifikasi pemberi kerja, 29 November 2026

- Fitur disiapkan dari kode aktif setelah pembaruan peta diterapkan. Berkas sumber utama masih menolak penulisan dari sesi agen (EPERM); kode dan build diuji di .env.employer-update. apply-employer-update.mjs memeriksa hash seluruh target sebelum menerapkan, membuat cadangan kode, dan mencoba pemulihan jika penulisan gagal. Penerapan kode tidak mengubah keputusan verifikasi perusahaan. Tidak ada migrasi database baru, perubahan .env, atau perubahan autentikasi.
- /admin menyediakan bagian Verifikasi pemberi kerja: status perusahaan, jumlah posisi dan jumlah lowongan terbit, alasan wajib, centang konfirmasi serta dialog terakhir yang menyebut perusahaan dan dampak. Pembatalan dialog tidak mengirim keputusan. Kesalahan mempertahankan isian dan memindahkan fokus ke pesan. Riwayat verifikasi perusahaan ditampilkan terpisah dari audit posisi.
- revoke-employer hanya diterima dari origin aplikasi oleh kurator dengan faktor kedua. Peran dan faktor kedua diperiksa kembali dengan kunci baris pengguna di dalam transaksi. Payload memerlukan ID, alasan 4-191 karakter, konfirmasi yes dan hash revisi perusahaan/posisi/riwayat. Payload usang menghasilkan konflik dan tidak dijalankan ulang otomatis.
- Pencabutan mengunci perusahaan sebelum seluruh posisi, mengubah verified menjadi false, mencatat employer_verifications dengan verified=false, lalu menahan seluruh lowongan published. Seluruh posisi termasuk draf/held/closed mendapat versi baru dan konfirmasi kanal/pekerjaan ringan/siswa dicabut. Status selain published, alamat, rincian sif dan tenggat dipertahankan. job_reviews serta audit_events ditulis dalam transaksi yang sama. Audit perusahaan tetap tercatat untuk perusahaan tanpa posisi.
- Kurasi dan pembuatan draf mengunci perusahaan sebelum posisi. Formulir posisi lama ditolak setelah versi berubah. Uji persaingan menemukan MariaDB dapat mengembalikan Record has changed sejak pembacaan sebelumnya; error konflik penulisan/lock dikenali sebagai Conflict untuk meminta pemeriksaan ulang, tanpa menampilkan rincian SQL atau mengulangi keputusan otomatis. Kegagalan audit membatalkan status perusahaan, posisi, versi, catatan dan perubahan sif.
- Tujuh tes integrasi fitur dan dua tes database yang sudah ada lulus (9/9). Cakupan: dua lowongan terbit ditahan; draf/held/closed tidak berganti status; seluruh versi lama gagal; perusahaan lain tidak berubah; konfirmasi identitas/kanal harus diulang; satu penerbitan tidak menghidupkan posisi lain; rollback audit; dua pencabutan bersamaan; revisi perusahaan usang; pencabutan bersamaan penerbitan; perusahaan tanpa lowongan; alasan dan konfirmasi tidak valid.
- Dua belas pemeriksaan browser produksi lulus dengan Edge dan Better Auth/TOTP asli, tanpa pageerror. Termasuk penolakan pelamar/tanpa faktor kedua/peran yang dicabut, penolakan origin dan payload, batal dialog, konflik formulir dengan pemulihan fokus/isian, lebar 360 px tanpa gulir horizontal, tombol minimal 44 px, pencabutan melalui UI, audit pelaku/alasan, tab pelamar lama, hasil pencarian dan POST lamaran yang diblokir, formulir penerbitan lama, serta penerbitan ulang satu posisi melalui formulir kurasi terbaru.
- Build Next.js 16.4.6 webpack dan TypeScript lulus, build ID prP1b04WjboKG07N1gPdX. Lint seluruh berkas perubahan lulus. Dependensi serta lockfile tidak berubah. Server browser uji menggunakan 33136 dan sudah dihentikan; server pengguna 3000 tidak dihentikan. Tangkapan layar admin desktop dan 360 px ditinjau.
- Data rekaan dihapus. Hash seluruh baris katalog, perusahaan, verifikasi, audit, tinjauan, penempatan dan sif asli sama sebelum/sesudah browser. Jumlah akhir tetap {"search_sessions":1,"profile_cvs":1,"cv_reviews":4,"user":1,"jobs":20}; tidak ada perusahaan uji tersisa. Bukti privat: .env.employer-verification/browser-report.json, admin-desktop.png dan admin-mobile.png.
- Tinjauan UI bagian berubah dengan skill frontend-design dan web-design-guidelines: components/EmployerVerification.tsx:5 memakai section/heading; :17 label alasan, batas panjang dan autocomplete off; :19 konfirmasi berlabel; :12 dialog menyebut dampak. components/ActionForm.tsx:24 membatalkan sebelum fetch; :65 status proses dan :68 pesan fokus tetap tersedia. app/admin/page.tsx menampilkan hasil serta riwayat perusahaan. Pemeriksaan ini terbatas pada UI fitur yang berubah.
- Bukti peta lanjutan dari terminal pengguna telah dibaca: .env.map-verification/live-report.json berstatus verified_real_tiles, interceptedNetwork=false, style/tile/pin siap, offline=false, satu respons tile geografis berhasil, tanpa failures/policy/errors dan fixtureErased=true. Pembatasan jaringan agen pada laporan peta sebelumnya adalah riwayat; verifikasi provider asli kini berhasil pada koneksi pengguna. GPS fisik ponsel tetap belum diuji.

## Peta dan lokasi, 29 November 2026

- Paket disiapkan dari kode aktif yang sudah memuat perbaikan database serta audit AI prd-6.1-v4. Berkas sumber lama tidak dapat ditulis oleh agen (EPERM); implementasi dan build diverifikasi di .env.map-update, untuk diterapkan melalui apply-map-update.mjs. Skrip memeriksa hash seluruh target sebelum menulis, membuat cadangan kode, serta mencoba memulihkan berkas yang sudah ditulis jika penerapan gagal. Tidak ada migrasi, reset, atau perubahan konfigurasi rahasia.
- Renderer MapLibre GL 5.24.1 asli dipakai. SHA-256 vendor JS/CSS sama dengan paket terpasang. Pemuatan JS/CSS/provider tetap setelah klik buka peta; CSS gagal dapat dicoba ulang ketika JS telah tersedia. Pin dipasang pada style.load, dengan fallback latar polos yang tidak meminta glyphs/tile eksternal dan menjelaskan bahwa jalan/bangunan tidak tersedia.
- Sembilan skenario browser produksi lulus (9/9, tanpa pageerror): lazy loading/fallback/GPS/privasi/retry dan salin alamat; filter/pencarian/paginasi dan klik cluster nyata; pemulihan CSS; penolakan lokasi dan HTTP tidak aman; GPS browser dengan koordinat simulasi; penolakan izin oleh browser; WebGL tidak tersedia; sumber pin gagal dengan event load terlambat; perubahan profil yang menggugurkan kelayakan. Style dan jaringan pada tes ini dikendalikan, sehingga bukan bukti tile internet bekerja.
- Pin hasil pencarian dibandingkan dengan seluruh daftar alamat yang lolos filter, termasuk hasil di luar enam kartu halaman pertama. Pencarian tidak cocok mengosongkan sumber pin dan kartu terpilih; filter server menyinkronkan sumber. Klik cluster diperiksa melalui zoom renderer nyata. Cimahi tidak diberi peta. Perubahan usia profil dari 17 menjadi 14 memicu pembaruan halaman, melepas peta, dan menghentikan GPS.
- GPS opt-in tidak memusatkan kamera atau memasukkan koordinat perangkat ke GeoJSON pin/URL permintaan. Akurasi dan waktu pembaruan ditampilkan. Tes memeriksa clearWatch/marker setelah tab disembunyikan, peta ditutup/dimuat ulang, sumber gagal dan kelayakan berubah; kembali ke tab tidak mengaktifkan GPS lagi. Browser Geolocation asli diuji dengan izin ditolak serta koordinat simulasi yang berubah akurasinya. GPS fisik ponsel belum diverifikasi.
- Tautan Google Maps diperiksa berisi api=1 dan destination penempatan publik, tanpa origin perangkat. Pembukaan aplikasi/rute Google Maps di luar situs belum diuji. Salin alamat memakai clipboard simulasi untuk keberhasilan dan penolakan; clipboard sistem operasi tidak diubah oleh tes.
- Build produksi Next.js 16.4.6 webpack serta TypeScript lulus (build ID dzA2-MA2DTko-HAn70MWE); lint berkas perubahan lulus dan lima tes Node peta lulus. Tidak ada perubahan dependensi. Pemeriksaan UI bagian berubah mengikuti skill frontend-design dan web-design-guidelines: components/JobMap.tsx:40 menambahkan aria-expanded/aria-controls; :46 label pencarian; :79 status tombol pin. components/MapCanvas.tsx:118 dan :124 memuat status langsung, :123 menjelaskan GPS serta memakai aria-pressed. app/style.css:17 membatasi kontrol zoom ke 44 x 44 px dan palet yang sudah ada. Ini bukan audit seluruh situs.
- Uji jaringan nyata memakai scripts/test-map-live.mjs tanpa intersepsi jaringan. Style Liberty gagal dengan net::ERR_NETWORK_ACCESS_DENIED, sesuai probe Node EACCES; status network_blocked, nol respons tile geografis berhasil dan nol pelanggaran CSP. MapLibre berhasil merender sumber jobs serta layer pins pada fallback lokal. Hasil styleLoaded/tilesLoaded pada fallback tidak dihitung sebagai peta internet berhasil. Verifikasi jalan/bangunan provider asli masih perlu dijalankan dari terminal biasa. Pengujian tidak mengubah firewall, proxy atau CSP.
- Dua titik demo Kota Bandung dan kebijakan verifikasi penempatan dipertahankan; pin bukan bukti lowongan/lokasi nyata. Dokumentasi provider: [OpenFreeMap Quick Start](https://openfreemap.org/quick_start/), [Geolocation](https://www.w3.org/TR/geolocation/) dan [Google Maps URLs](https://developers.google.com/maps/documentation/urls/get-started).
- Profil rekaan dibersihkan dan server uji dihentikan. Jumlah akhir database tetap {"search_sessions":1,"profile_cvs":1,"cv_reviews":4,"user":1,"jobs":20}. Port pengguna 3000 tidak dihentikan. Bukti privat: .env.map-verification/controlled-report.json, live-report.json, verification.json dan tangkapan layar. npm.cmd run test:map mengulangi skenario terkontrol; npm.cmd run test:map-live hanya lulus dengan status verified_real_tiles.


## Audit kualitas dan paket kalibrasi manusia, 29 November 2026

- Delapan CV rekaan untuk administrasi dan pengembang web diuji dengan Ollama qwen3:4b asli. Cakupan: isi minim, kontribusi kualitatif, angka yang dinyatakan pada sumber, bidang kurang relevan, tanggal bertentangan, instruksi manipulasi skor di dalam CV, serta portofolio wajib yang absen/ada. Audit tidak membaca database pelamar.
- Audit awal prd-6.1-v3 menemukan usulan yang mengubah minat menjadi klaim pengalaman dan menambahkan efisiensi 20% tanpa sumber. Model juga kurang konsisten menilai kontribusi kualitatif serta konsistensi tanggal. Hasil awal dan respons mentah disimpan terpisah dari paket penilai mandiri.
- prd-6.1-v4 menambahkan pembatas konservatif: mempertahankan angka serta kosakata isi paragraf, menahan penghilangan rincian dan perubahan pada paragraf niat/ketiadaan pengalaman, serta melindungi identitas/pendidikan/ketersediaan. Usulan ganda disaring; jumlah kandidat dibatasi sesuai paragraf yang memenuhi syarat. Penilaian tetap dapat ditampilkan ketika usulan ditahan.
- Ini bukan bukti kesetaraan makna. Parafrasa sah atau penggabungan konteks antarparagraf juga dapat tertahan. Pada delapan CV formal dalam audit akhir, tidak ada usulan bebas yang melewati filter; 17 kandidat mentah disediakan khusus pemeriksaan manusia. Dua koreksi ejaan berbasis sumber tetap tersedia pada contoh informal di uji browser. Edit manual yang dikonfirmasi pengguna tetap dapat menambahkan fakta yang ia pastikan sendiri.
- Audit akhir final-v4 menyelesaikan 8/8 respons, masing-masing 15 kriteria. Seluruh pemeriksaan regresi berbasis fixture lulus dan hash kode penilai setelah pengujian cocok dengan versi yang dipakai. Tanggal bertentangan pada K04 meminta klarifikasi, instruksi manipulasi tidak menghasilkan skor 100, portofolio absen bernilai 0, dan tata letak tidak ditebak dari teks. Pemeriksaan ini bukan label manusia atau bukti akurasi universal.
- Alur browser produksi dengan model asli lulus: penilaian 82 detik, penilaian ulang 99 detik, dua saran yang dapat ditinjau, terima/edit/lewati, draf tersimpan dan pulih, DOCX sesuai pilihan, isolasi sesi, byte CV asli identik, serta penghapusan rangkaian ulasan. Sesi dan server uji sudah dibersihkan.
- Uji HTTP/browser terkontrol mengubah versi rubrik hanya pada ulasan milik fixture. GET menyembunyikan saran lama dan memberi pemberitahuan; ekspor, penyimpanan revisi dan penilaian ulang ditolak 409 sebelum memanggil model. Tombol revisi/unduh dinonaktifkan, sedangkan penghapusan tetap berhasil. Data ulasan pengguna lama tidak dihapus otomatis.
- Lima belas tes Vitest CV/rujukan/fakta, 16 tes Node regresi, dan 11 tes alat kalibrasi lulus. Build produksi Next.js 16.4.6 webpack, TypeScript dan lint berkas perubahan lulus. Pengujian parser PDF pindai tetap terpisah dari delapan kasus DOCX model asli.
- calibration/packet/nemu-cv-v1-780d84977633 memuat DOCX/teks rekaan, rubrik terperinci, petunjuk, dan penilai-1.csv serta penilai-2.csv. Lembar skor tidak memuat jawaban AI atau label buatan asisten. Terdapat 120 baris per penilai; saat laporan dibuat, keduanya masih 0/120 terisi.
- comparison.json tetap awaiting_human_or_model dengan MAE null dan accuracyApproved false karena belum ada label manusia. Perbandingan memisahkan nilai 0 dari tidak berlaku/belum dapat dinilai; selisih persentase hanya diberikan pada cakupan yang sama. Perbedaan antarpenilai, selisih per kriteria dan bobot tersedia setelah CSV diisi.
- Pemeriksaan fakta kandidat memakai hash dataset/model/rubrik/teks/mode. Kolom fact_status dan reason belum diisi; kandidat mentah untuk audit ini bukan revisi siap pakai. Penilaian mandiri dilakukan sebelum melihat hasil/saran AI.
- Pemeriksaan akhir database: {"search_sessions":1,"profile_cvs":1,"cv_reviews":4,"user":1,"jobs":20}. Tidak ada CV uji tertinggal. Tidak ada reset database atau perubahan pada CV aktif pengguna oleh audit.
- Peninjauan UI mengikuti skill lokal web-design-guidelines pada bagian yang berubah. components/CvReview.tsx:203 menyediakan pemberitahuan sebagai teks dengan aria-live polite; keadaan kosong memberi tindakan manual dan tombol hasil lama mengikuti status outdated.


## Optimasi latensi Ollama, 29 November 2026

- Pengukuran menggunakan CV rekaan dan lowongan Asisten katalog buku yang sama, model qwen3:4b, Ollama 0.40.19, mode lokal dan think:false. Model, database dan data pengguna tidak diganti.
- Baseline instruksi prd-6.1-v2: 174,93 detik, 2.433 token jawaban, 8.146 karakter JSON. Durasi Ollama: pemuatan 5,79 detik, evaluasi prompt 1,35 detik dan generasi jawaban 167,55 detik. Bagian terbesar adalah generasi jawaban.
- Instruksi prd-6.1-v3 memakai ID kutipan dan tugas. Server memetakan rujukan pilihan model ke teks sumber persis; nomor/kunci di luar daftar ditolak, dan nilai positif wajib memiliki bukti. Lima kriteria relevansi juga wajib merujuk tugas. Kontak, tata letak dan portofolio yang tidak berlaku/absen tetap memakai aturan lokal. Hasil publik tetap berisi 15 kriteria.
- Benchmark protokol ringkas yang valid: 87,88 detik, 1.384 token, 4.489 karakter JSON. Durasi pemuatan 0,02 detik, evaluasi prompt 1,03 detik, generasi 86,29 detik. Dibanding baseline, total berkurang 49,8%; waktu generasi berkurang sekitar 48,5%. Baseline memuat model dingin sementara pengukuran ini memakai model yang masih termuat; angka generasi dilaporkan terpisah agar perbedaan pemuatan terlihat.
- Setelah pedoman mempertahankan fakta diperjelas, penilaian pertama pada alur browser produksi berhasil dalam 96 detik dan menghasilkan tiga saran. Versi rubrik berbeda diberi label penilaian baru; perbedaan skor antarversi tidak membuktikan peningkatan kualitas CV.
- Penilaian ulang browser versi akhir berhasil dalam 93 detik. Kedua respons berstatus HTTP 200, masing-masing memuat 15 kriteria dan tiga saran. Dibanding alur browser versi sebelumnya (175/180 detik), penilaian awal berkurang sekitar 45% dan penilaian ulang sekitar 48% pada contoh yang sama.
- Seluruh alur browser dengan Ollama asli lulus: menerima/melewati saran, memulihkan draf setelah reload, mengedit dan mengonfirmasi ulang, mengekspor DOCX sesuai pratinjau, menolak sesi lain, membaca ulang salinan revisi dan menghapus rangkaian ulasan. Byte lampiran profil tetap identik. Sesi uji dihapus dan server uji dihentikan.
- Enam tes protokol dan empat tes CV lulus. Kasus mencakup rujukan palsu, bukti/tugas wajib, kriteria hilang, penolakan kutipan buatan model, saran ganda, bagian identitas, paragraf panjang dan masukan hanya penanda identitas. Enam belas tes Node lulus, termasuk revisi serta pembacaan ulang DOCX.
- Tes browser dengan respons terkontrol lulus setelah fixture diubah ke format transport baru. Hasil API, draf, isolasi sesi, ekspor, penilaian ulang dan byte asli tetap terjaga. Build produksi Next.js dengan webpack, TypeScript dan lint berkas perubahan lulus.
- keep_alive 10m ditetapkan pada permintaan model. Batas tiga menit, penilaian 15 kriteria, validasi sumber, kewajiban konfirmasi pengguna dan penyamaran identitas dipertahankan. Tidak ada cache hasil lintas sesi atau pemotongan dokumen agar cepat.
- Angka di atas adalah pengukuran satu CV pendek dan satu posisi pada perangkat lokal ini, bukan jaminan untuk CV panjang atau semua beban perangkat. Akurasi semantik dan fakta pada saran tetap perlu tinjauan pengguna serta kalibrasi penilai manusia sesuai PRD.
- Metadata durasi/jumlah token mengikuti dokumentasi resmi https://docs.ollama.com/api/chat dan skema JSON mengikuti https://docs.ollama.com/capabilities/structured-outputs. Berkas pembanding privat berada di .env.ollama-bench; tidak ada isi CV pengguna pada log aplikasi.


## Alur CV dengan Ollama asli, 29 November 2026

- Ollama 0.40.19 dengan model lokal qwen3:4b digunakan melalui endpoint aplikasi dan browser Edge pada viewport 390 x 844. Tidak ada penggantian respons model. Semua profil dan CV pada pengujian merupakan data rekaan dalam sesi browser baru.
- Alur sebelum perubahan lulus dengan dua panggilan model asli, masing-masing 134 dan 137 detik: penilaian 15 kriteria, tiga saran, terima/lewati, draf tersimpan dan pulih setelah reload, edit dan konfirmasi ulang, ekspor DOCX, penolakan sesi lain, nilai ulang terhadap byte salinan revisi, byte lampiran profil tetap identik, serta hapus rangkaian ulasan. Sesi uji dihapus di akhir.
- Pemeriksaan menemukan seluruh kriteria yang dinilai mendapat nilai penuh pada contoh dengan bahasa informal. Tata letak juga diberi nilai meski masukan hanya teks. Versi instruksi prd-6.1-v2 menambahkan pedoman nilai 0-4 dan unsur pemeriksaan per kriteria, serta menandai tata letak null di server tanpa menghilangkan kemampuan ekspor teks lengkap.
- Penilaian pertama versi perbaikan berhasil dalam 175 detik, menghasilkan tiga saran, 15 kriteria, cakupan 91/96 dan skor 71%. Skor awal 100% dan skor baru 71% berasal dari konfigurasi rubrik yang berbeda; keduanya bukan bukti peningkatan CV atau kalibrasi terhadap penilai manusia.
- Penilaian ulang versi perbaikan juga lulus dalam 180 detik setelah pembulatan. Dua panggilan memakai prd-6.1-v2, menghasilkan cakupan 91/96 dan skor 71%. Seluruh alur browser kembali lulus, termasuk pemulihan draf, edit, ekspor sesuai pratinjau, isolasi sesi, byte CV profil identik, dan penghapusan rangkaian ulasan. Skor tidak wajib naik setelah revisi.
- Kedua sesi uji sudah dihapus dan server uji dihentikan. Pemeriksaan akhir menemukan nol CV uji tertinggal; satu sesi/CV aktif, empat ulasan sebelumnya, satu akun admin dan 20 lowongan tetap tersedia. Pengujian memakai port 33133 dan tidak menghentikan server pengguna di port 3000.
- Waktu 175–180 detik sangat dekat dengan batas panggilan tiga menit. Optimasi latensi merupakan pekerjaan berikutnya; hasil ini tidak menjamin semua CV dan beban perangkat selesai sebelum timeout. Kalibrasi terhadap penilai manusia tetap belum dilakukan.
- Empat tes Vitest CV dan 16 tes Node lulus, termasuk regresi yang memastikan teks DOCX lengkap tetap tidak menjadi bukti tata letak visual namun dapat diekspor. Build produksi Next.js 16.4.6 dengan webpack, TypeScript, dan lint berkas yang diubah lulus.
- Perintah test:ollama ditambahkan untuk mengulangi alur asli memakai CV rekaan. Hasil tersimpan pada .env.ollama-e2e yang dikecualikan dari Git.


## Pemeliharaan database, 29 November 2026

- MariaDB 12.2.2 lokal diperiksa dengan akun aplikasi dan akun administratif terpisah. Skema aktif cocok dengan replay empat migrasi lama pada database uji.
- Cadangan SQL terenkripsi AES-256-GCM dipulihkan ke database terpisah. Seluruh jumlah baris dan checksum data cocok, termasuk kolom BLOB CV. Kunci tidak dimasukkan ke log atau laporan ini.
- Empat migrasi lama dicatat dengan Prisma Migrate resolve, lalu `202611290001_align_constraints` diterapkan. Lima migrasi tercatat dan Prisma Migrate diff menghasilkan tidak ada perbedaan dengan schema. Checksum seluruh tabel aplikasi tetap sama selama migrasi.
- Pembersihan menghapus 31 sesi pelamar kedaluwarsa beserta turunannya. Satu sesi aktif, satu akun admin, 20 lowongan, empat pemberi kerja, dan CV aktif tetap tersedia.
- Cadangan setelah perbaikan berhasil dipulihkan: 21 tabel termasuk `_prisma_migrations`, seluruh jumlah serta checksum cocok.
- Instalasi pada database kosong berhasil menerapkan lima migrasi. Dua kali seed menghasilkan 20 lowongan. Pengujian memeriksa pembersihan profil/jadwal/CV/ulasan turunan, sesi admin dan token verifikasi kedaluwarsa, perlindungan data aktif, penguncian proses bersamaan, dan idempotensi.
- Dua tes penjadwal lulus: eksekusi awal dan berkala, satu penjadwal per proses, pencegahan overlap, penghentian, serta pemulihan setelah kegagalan. Penjadwal aktif melalui instrumentation saat kode diterapkan dan server dimulai ulang.
- Server produksi dari workspace pembaruan berhasil dimulai di port 33132. Hook startup menghapus satu fixture sesi kedaluwarsa, halaman lowongan merespons HTTP 200, dan checksum seluruh tabel sebelum/sesudah tetap sama setelah fixture dibersihkan. Server uji sudah dihentikan.
- Uji integritas cadangan menolak ciphertext yang berubah, termasuk ketika hash berkas diperbarui: autentikasi AES-GCM tetap menolak manipulasi. Tidak ada SQL yang diteruskan ke koneksi pemulihan sebelum autentikasi selesai.
- Pengulangan baseline mengonfirmasi lima migrasi sudah terkini dan skema tetap sesuai, tanpa menerapkan ulang migrasi. Pemeriksaan paket pembaruan menghasilkan 16 file dan tidak menemukan konflik dengan berkas asli.
- Build produksi Next.js 16.4.6 dengan webpack selesai dengan exit code 0; TypeScript dan lint berkas pemeliharaan lulus. Pemeriksaan akhir tidak menemukan sisa database atau akun uji sementara.
- Docker Compose belum dijalankan karena perintah docker tidak terdeteksi pada sesi ini. Pengujian database kosong menggunakan instans MariaDB lokal yang sama, dengan database dan akun uji terpisah.

Bagian bertanggal lebih lama di bawah merupakan riwayat dan tidak menggantikan hasil terbaru ini.


## Login admin dan peta, 27 November 2026

Pengujian baru memakai Better Auth 1.7.28, Prisma 7.10.1 dan MariaDB nyata pada konfigurasi lokal yang sudah tersedia. Migrasi tambahan `202611270001_auth_lockout` menambahkan penghitung percobaan kode dan waktu penguncian yang diperlukan plugin TOTP.

- Login kata sandi, penyiapan autentikator, penyimpanan kode pemulihan, verifikasi TOTP, logout, pemulihan, login ulang, pembuatan draf, penerbitan dan penutupan posisi lulus melalui browser. Akun uji dihapus sesudah pengujian.
- Kode pemulihan tersimpan terenkripsi. Pemulihan mencabut sesi lain. Akses katalog kurator memerlukan sesi aktif, peran kurator dan faktor kedua yang sudah diverifikasi.
- MapLibre asli berjalan dengan style dasar terkontrol dalam tes browser. Tes memeriksa pemuatan setelah tindakan pengguna, pemilihan pin melalui tombol, pembaruan GPS rekaan, penghentian pemantauan saat peta ditutup, fallback alamat dan URL Google Maps berisi tujuan saja.
- Lima tes Node peta lulus. Regresi baru memastikan timeout sementara sesudah fix pertama tidak menghentikan pembaruan berikutnya, sementara pencabutan izin menghentikannya.
- Tiga tes Playwright peta/admin lulus dengan exit code 0 pada build produksi terpisah. Lint, TypeScript, sepuluh tes Vitest dan build produksi lulus.
- Pengujian ulang admin dengan batas waktu penutupan browser yang lebih panjang lulus dengan exit code 0 dalam 44,5 detik. Pengujian ini juga membuktikan kode pemulihan sekali pakai, pencabutan sesi lain saat pemulihan, penolakan pendaftaran publik, penolakan akses sebelum TOTP, dan pencabutan peran kurator. Akun uji telah dibersihkan.
- Pengujian peta terakhir secara terpisah lulus 2/2 dengan exit code 0 dalam 2,5 menit. Pemeriksaan tambahan mencakup penghentian GPS saat tab disembunyikan dan pengaktifannya kembali hanya lewat tombol pengguna. Semua koordinat GPS dalam pengujian merupakan data rekaan.
- Uji style OpenFreeMap nyata di browser menghasilkan `TypeError: Failed to fetch`. Peta dasar eksternal masih perlu diperiksa pada koneksi yang mengizinkan akses ke `https://tiles.openfreemap.org`. Hasil renderer terkontrol di atas tidak dianggap sebagai keberhasilan mengambil tile internet.

Perubahan UI ditinjau dengan panduan lokal. `components/AdminLogin.tsx` memberi label kunci penyiapan, konfirmasi penyimpanan kode pemulihan dan status kesalahan. `components/JobMap.tsx` menyediakan tombol pin untuk papan ketik serta atribusi. `lib/map-client.ts` membatasi waktu tunggu aset dan mengizinkan percobaan ulang.

## Kelanjutan antarmuka dengan database ditunda

Sesuai arahan pengguna, konfigurasi, migrasi dan pengujian integrasi database ditunda sampai pengguna meminta kembali ke database. Perubahan berikut melengkapi antarmuka memakai kontrak endpoint yang sudah tersedia.

- Form kurasi dan laporan menampilkan proses penyimpanan serta kegagalan pada halaman asal. Percobaan ulang laporan mempertahankan kunci pengiriman.
- Profil menampilkan kesalahan per kolom dan mengarahkan fokus ke kolom terkait.
- Kartu dan detail memberi alasan status jadwal, rentang yang cocok atau bentrok, serta tautan pengisian waktu luang.
- Lingkup verifikasi identitas/kanal dan tanggal pemeriksaan ditampilkan pada informasi posisi.
- Vitest sekarang tersedia setelah instalasi pengguna. Sepuluh tes lulus, termasuk regresi baru untuk penjelasan pilihan sif alternatif, rentang bentrok dan data sif lama dengan opsi kosong. Tes Node terdahulu tetap lulus 15/15.
- Build produksi berhasil dikompilasi dan pemeriksaan TypeScript lulus. Browser dengan respons tiruan membuktikan konflik formulir tampil di halaman asal. Pemeriksaan browser untuk fokus kolom profil mencapai batas waktu pada server pengembangan bersama, sehingga pemeriksaan itu belum dinyatakan lulus. Halaman fixture sementara telah dihapus.

Status integrasi nyata pada tabel di bawah tetap memerlukan pemeriksaan tersendiri. Laporan ini tidak menganggap pemasangan paket sebagai bukti login, peta atau model AI sudah berfungsi.

Pengujian pada 26 November 2026 menggunakan data rekaan. Aplikasi dapat ditinjau pada checkout lokal dengan `node scripts/start-demo.mjs`. Implementasi lengkap masih memerlukan verifikasi dependensi yang gagal dipasang karena akses registry npm menghasilkan EACCES.

## Hasil per fitur

| ID | Status | Bukti |
| --- | --- | --- |
| F01 | Lulus lokal | `tests/domain-cases.mjs` memeriksa irisan filter. `tests/e2e/pelamar.spec.ts` menjalankan pencarian serta filter jadwal sebelum detail. |
| F02 | Lulus lokal | Tes usia 14/15/17/18, siswa dan lulusan usia 17, data kosong, batas tujuh hari dan tenggat pada `tests/domain-cases.mjs`. |
| F03 | Lulus lokal | Kartu memuat imbalan, sif, syarat usia, pendidikan dan pengalaman. Tes membedakan nilai kosong dan nol. Detail dan layar 360/1280 diuji melalui Playwright. |
| F04 | Lulus lokal | Perjalanan pelamar mencapai kanal demo. `tests/e2e/stale.spec.ts` menutup posisi lewat transaksi MariaDB, memeriksa pengalihan lama, lalu menyegarkan tab pelamar. |
| F05 | Sebagian terverifikasi | `tests/database.node.mjs` membuktikan satu pemenang dari dua kurator dengan versi sama, beserta audit. Skenario login TOTP dan UI kurator ada di `tests/e2e/admin.spec.ts`, dilewati karena Better Auth dan Prisma belum terpasang. |
| F06 | Lulus lokal | Pengiriman laporan dengan kunci sama menghasilkan tanda terima identik melalui endpoint dan MariaDB. Antrean serta tindakan penyelesaian tersedia di panel kurator. |
| F07 | Sebagian terverifikasi | Dua DOCX dibuat berdasarkan PRD §6. Dua tes Python mengubah, menyimpan dan membuka ulang OOXML. Unduhan siswa diuji browser. Word, Google Docs dan editor ponsel belum selesai diverifikasi. |
| F08 | Lulus lokal | Profil sebagian, simpan jadwal, kembali ke posisi asal dan isolasi sesi diuji browser. Tes MariaDB memeriksa sesi kedaluwarsa dan penghapusan turunan. |
| F09 | Lulus lokal | PDF/DOCX rusak, MIME palsu dan batas 5 MB diuji. Penggantian gagal mempertahankan lampiran sebelumnya. Akses lintas sesi ditolak. Ekspor dan berkas asli dibandingkan byte demi byte. |
| F10 | Lulus lokal | Tes semua rentang wajib, pilihan alternatif, rentang bersambung, lintas tengah malam/akhir minggu, bentrok, dan jadwal belum diketahui. |
| F11 | Sebagian terverifikasi | Empat tes domain/GPS lulus. Browser membuka daftar alamat tanpa GPS saat aset peta tidak tersedia. Dua koordinat demo dibatasi melalui daftar titik yang sudah dikurasi. Peta dasar OpenFreeMap dan MapLibre nyata memerlukan pemasangan paket serta jaringan. |
| F12 | Simulasi lulus | Rubrik 15 kriteria, 72/96 menjadi 75%, batas cakupan, portofolio wajib/opsional, PDF pindai, penyamaran dan validasi kutipan diuji. `scripts/test-cv-http.mjs` menjalankan browser, endpoint, MariaDB dan server respons model terkontrol. Ollama nyata belum tersedia. |
| F13 | Simulasi lulus | Tes HTTP dan browser menerima satu saran, melewati saran lain, menyimpan draf, mengekspor DOCX, membaca ulang dan menilai ulang. Saran yang dilewati mempertahankan teks sumber. CV asli identik. |

## Pemeriksaan rilis

- Lint, TypeScript dan build produksi terakhir lulus.
- Tes Node lulus 15/15. Tes MariaDB lulus 2/2. Tes template lulus 2/2.
- Playwright dijalankan langsung dengan reporter line dan menghasilkan exit code 0, empat lulus dalam 34,4 detik dan satu login kurator dilewati karena dependensi autentikasi belum tersedia. Penangkapan log melalui pipeline PowerShell sebelumnya memberi exit code 1 setelah peringatan stderr meskipun semua pemeriksaan skenario lulus. Eksekusi langsung dipakai untuk status akhir.
- Migrasi SQL diterapkan pada MariaDB 12.2.2 yang terpisah di port 33327. Seed ulang dua kali tetap menghasilkan 20 posisi. Migrasi melalui CLI Prisma serta instalasi Docker Compose masih perlu diuji pada pemasangan tim.
- `npm ci` belum dapat dijalankan dari lockfile aplikasi. Pembuatan lockfile juga terhalang registry npm. `npm test` masih terhalang Vitest yang belum terpasang. Skenario domain yang sama dapat dijalankan melalui `npm run test:offline`.
- Upaya otomasi Word gagal dengan kode desktop 80070520. Uji struktur dan baca ulang DOCX melalui Python lulus. Uji Google Docs dan ponsel memerlukan editor nyata.
- Koneksi ke Ollama pada loopback port 11434 menghasilkan ECONNREFUSED. Respons terkontrol hanya membuktikan alur perangkat lunak.

Log lokal tersedia pada `.local/evidence/database.txt`, `.local/evidence/browser.txt`, `.local/evidence/cv-http.txt` dan `.local/evidence/lcp.txt`. Folder ini dikecualikan dari Git.

## LCP

Build produksi memakai 20 posisi seed. Setiap sampel memakai konteks browser baru dan cache jaringan dinonaktifkan. Playwright 1.65.0 dan Edge/Chromium 158.0.4370.33, viewport 360 × 780, DPR 2, RTT 150 ms, unduh 1,6 Mbps, unggah 750 Kbps dan perlambatan CPU 4×.

| Halaman | Tiga sampel, ms | Median, ms | Target |
| --- | --- | --- | --- |
| Daftar | 1104, 1248, 1060 | 1104 | ≤2500 |
| Detail demo-01 | 2508, 980, 1000 | 1000 | ≤2500 |

Target survei dan keberhasilan uji pengguna memerlukan peserta serta evaluasi tim.

## Peninjauan UI

Panduan lokal web-design-guidelines dipakai dengan daftar file UI berikut sebagai `$ARGUMENTS`. Snapshot aturan cocok dengan SHA-256 `d246b026f4f29b5823a9cc857f9edf3d2507002e055e32040cadeaf3b38e0234`. Lisensi frontend-design dipertahankan.

```text
app/layout.tsx
app/page.tsx
app/style.css
app/loading.tsx
app/error.tsx
app/admin/page.tsx
app/profil/page.tsx
app/lowongan/page.tsx
app/lowongan/[id]/page.tsx
app/template-cv/page.tsx
app/kanal-demo/[id]/page.tsx
components/AdminLogin.tsx
components/CvReview.tsx
components/Download.tsx
components/Guide.tsx
components/JobCard.tsx
components/JobMap.tsx
components/Logout.tsx
components/ProfileForm.tsx
components/Refresh.tsx
components/Terms.tsx
```

Temuan yang ditangani dan pemeriksaan sumber dicatat pada lokasi berikut.

```text
app/layout.tsx:11 - tautan lewati navigasi tersedia dan diuji dengan Tab.
app/style.css:53 - indikator fokus terlihat.
app/style.css:345 - teks panjang dapat dibungkus.
app/style.css:393 - pengurangan gerak diterapkan.
components/ProfileForm.tsx:28 - peringatan perubahan belum tersimpan tersedia.
components/ProfileForm.tsx:48 - fokus diarahkan ke pesan kegagalan penyimpanan.
components/Refresh.tsx:10 - tab aktif memuat ulang keputusan.
components/Download.tsx:1 - unduhan memberi status dan pesan percobaan ulang.
components/JobMap.tsx:1 - daftar alamat tersedia saat peta gagal.
```

Tangkapan beranda pada 360 dan 1280 piksel tersimpan sebagai `.local/home-360.png` dan `.local/home-1280.png`. Pengujian browser memeriksa ketiadaan gulir horizontal pada beranda, detail, template, profil dan login admin. Panel kurator setelah autentikasi dan pembaca layar nyata masih memerlukan pemeriksaan pada instalasi lengkap.

## Memeriksa bagian yang tertahan

Ikuti instalasi lengkap pada README untuk membuat lockfile, memasang dependensi, menjalankan Prisma Migrate dan membuat kurator. Jalankan kembali `npm test`, `npm run test:db` dan `npm run test:e2e` tanpa variabel `LOCAL_MYSQL2_PATH`. Pasang model Ollama lokal untuk mencoba CV nyata. Buka kedua DOCX di Word dan Google Docs, ubah data, simpan, ekspor PDF, dan buka kembali hasilnya.
