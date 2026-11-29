# Panduan agen pengembangan NemuLoker

Gunakan panduan ini saat mengimplementasikan, memperbaiki, atau meninjau kode NemuLoker. NemuLoker membantu siswa SMA/SMK aktif, lulusan baru SMA/SMK, mahasiswa, dan lulusan baru perguruan tinggi menemukan lowongan yang sesuai. Admin mengkurasi katalog. Pelamar mencari tanpa akun, dapat menyiapkan CV, lalu mengirim lamaran melalui kanal resmi pemberi kerja.

Acuan kebutuhan pilot dan profil adalah [PRD_NemuLoker.md](./PRD_NemuLoker.md). Gunakan [Architecture_NemuLoker.md](./Architecture_NemuLoker.md) dan [security_NemuLoker.md](./security_NemuLoker.md) untuk keputusan penyimpanan dan hak akses.

**Acuan revisi 25 November 2026.** Ikuti PRD v0.7 untuk prioritas survei, label jadwal, atribut kartu, batas lencana, target uji ponsel, peta Kota Bandung (F11), serta penilaian dan perbaikan CV privat (F12–F13). Hasil dari 29 responden mengukur kebutuhan dan minat. Simpan hasil uji implementasi dan uji peserta secara terpisah.

## Memulai tugas

1. Baca permintaan pengguna, bagian PRD yang relevan, dan instruksi lokal untuk direktori yang akan diubah. Identifikasi perilaku yang harus dapat diamati pengguna setelah pekerjaan selesai.
2. Periksa keadaan repositori dan perubahan lokal yang sudah ada. Temukan titik masuk fitur, pemanggilnya, sumber data, dan tes terkait. Pertahankan pekerjaan lain milik pengguna.
3. Tentukan perintah instalasi, pengembangan, dan pengujian dari README, manifest, lockfile, atau konfigurasi CI yang tersedia. Gunakan pengelola paket dan versi runtime yang dipakai proyek. Jika repositori masih kosong, nyatakan pilihan teknologi sebagai usulan saat tugas memang mencakup inisialisasi.
4. Ambil keputusan teknis rutin yang bisa dibalik. Jika dua pilihan mengubah siapa yang boleh melamar, data pribadi apa yang dikumpulkan, atau cakupan rilis, periksa keputusan produk yang sudah ada. Tanyakan hanya bagian yang benar-benar belum diputuskan dan memengaruhi tugas.
5. Buat perubahan sekecil yang menuntaskan alur pengguna. Gunakan kembali komponen, aturan domain, dan pola akses data yang sudah ada. Pertahankan format kode, antarmuka, dan kompatibilitas data di luar perubahan yang diminta.

## Peta kerja rilis pertama

Gunakan ID fitur ini saat mencocokkan perubahan dengan kriteria penerimaan di bagian 5 PRD.

| ID | Fitur | Perilaku yang harus dijaga |
| --- | --- | --- |
| F01 | Cari dan saring | Cari posisi atau perusahaan. Gabungkan semua filter aktif. Saat hasil kosong, bedakan filter yang terlalu sempit dari ketiadaan lowongan yang terkonfirmasi untuk profil itu. |
| F02 | Periksa kecocokan | Pakai keputusan kelayakan yang sama di daftar, detail, dan jalur lamaran. Berikan alasan spesifik jika syarat tidak terpenuhi. |
| F03 | Kartu dan detail | Pada kartu, tampilkan gaji/uang saku dan periodenya, sif, usia, penerimaan pelajar aktif, pengalaman, status jadwal dan lencana yang sah. Tandai data yang belum diketahui. Detail menambahkan tugas harian, sistem pembayaran, akses lokasi, sumber dan tanggal pemeriksaan. |
| F04 | Kanal resmi dan posisi tutup | Periksa izin dan status terkini. Jelaskan apakah tujuan berupa situs, formulir atau WhatsApp resmi. Jika posisi tutup, tampilkan pemberitahuan di halaman dan maksimal tiga alternatif layak bila tersedia. |
| F05 | Kelola katalog | Batasi tindakan kurasi pada admin berwenang. Periksa identitas dan kanal, jelaskan lingkup lencana, lalu catat sumber, peninjau, waktu pemeriksaan, dan alasan setiap perubahan status. |
| F06 | Laporkan masalah | Kaitkan laporan dengan ID lowongan. Konfirmasi penerimaan setelah laporan tersimpan dan bisa ditindaklanjuti admin. |
| F07 | Unduh dan gunakan CV | Sediakan contoh siap salin, pertanyaan pemandu dan dua DOCX dari beranda dan detail. Pertahankan rujukan ke lowongan asal ketika pengguna pergi mengedit CV. |
| F08–F09 | Profil dan CV pribadi | Izinkan profil parsial dan satu CV opsional selama sesi. Uji penggantian gagal, penghapusan, dan akses lintas sesi. |
| F10 | Cocokkan waktu luang | Untuk daftar dan detail, hitung **Jadwal cocok**, **Bentrok**, atau **Perlu konfirmasi**. Terapkan filter **Hanya jadwal cocok** sebelum paginasi. |
| F11 | Peta Kota Bandung | Ambil pin dari hasil katalog yang lolos kelayakan dan filter, tampilkan alamat penempatan terkonfirmasi, dan sediakan pencarian manual tanpa GPS. |
| F12 | Nilai CV untuk posisi ini | Analisis privat dimulai dari tindakan pelamar. Gunakan rubrik 15 kriteria PRD §6.1, hitung skor di server, dan tampilkan bukti serta cakupan. |
| F13 | Perbaiki CV saya | Tampilkan usulan per bagian, terima keputusan pelamar, unduh salinan DOCX dan tawarkan penilaian ulang pada posisi yang sama. |

Akun pelamar, editor dokumen serbaguna atau penyimpanan CV jangka panjang, portal rekrutmen perusahaan, simpan lowongan, pengingat tenggat, dan pelacakan lamaran memerlukan perubahan cakupan sebelum dikerjakan sebagai fitur rilis pertama.

## Kelayakan lowongan

Urutkan pemeriksaan berdasarkan **status penayangan → usia → pendidikan → filter pilihan**. Bedakan usia, jenjang yang sudah diselesaikan, status siswa aktif, dan konfirmasi bahwa pemberi kerja menerima siswa aktif. Menghapus filter pencarian atau memilih varian CV hanya mengubah pilihan tersebut.

| Kondisi | Keputusan implementasi untuk pilot |
| --- | --- |
| Profil pencarian belum lengkap | Minta hanya isian yang kurang ketika pengguna membutuhkan hasil yang disesuaikan atau akan melamar. Simpan tujuan asal. Template CV dapat dibuka tanpa profil pencarian. |
| Usia di bawah 15 tahun | Jalur lamaran kerja belum tersedia pada pilot. Pengguna tetap dapat membuka bahan persiapan CV. |
| Usia 15–17 tahun | Hanya tampilkan pekerjaan ringan yang sudah ditinjau untuk usia pengguna. Terapkan pemeriksaan ini juga kepada lulusan SMA dan mahasiswa yang berusia di bawah 18 tahun. Periksa tugas, kerja siang maksimal tiga jam per hari, kesesuaian dengan jam sekolah, dan persyaratan kurasi lainnya di bagian 4 PRD. |
| Siswa aktif usia 18 tahun atau lebih | Periksa konfirmasi penerimaan siswa aktif. Lowongan yang mewajibkan ijazah SMA tidak cocok bagi siswa yang masih menempuh jenjang itu. |
| Jadwal belum diketahui | Untuk peluang pelajar, admin perlu mengonfirmasi jadwal. Untuk pelamar dewasa lain, tampilkan keterangan bila jadwal belum dicantumkan. Lowongan dengan jadwal yang belum diketahui tidak memenuhi filter jadwal tertentu. |
| Lowongan ditutup, melewati tenggat, atau ditahan untuk seluruh pengguna | Keluarkan dari pencarian. Tautan detail lama tetap menjelaskan statusnya dan tindakan menuju pemberi kerja dinonaktifkan. |

Gunakan satu implementasi aturan kelayakan dengan alasan keputusan yang dapat dipakai oleh daftar, detail, dan tindakan melamar. Terapkan pemeriksaan pada lapisan yang menyediakan data dan membuka tujuan lamaran. Menonaktifkan tombol di layar saja masih menyisakan jalur lewat tautan langsung. Jika status terbaru gagal diperiksa, tampilkan **Coba lagi** dan pertahankan posisi asal.

**Contoh uji F10.** Untuk Sabtu 13.00–17.00 WIB, sif 13.00–17.00 cocok, 08.00–12.00 bentrok, dan “waktu fleksibel” perlu konfirmasi. Dua hari wajib merupakan satu pilihan yang harus tercakup penuh. Jika pemberi kerja menawarkan dua pilihan terpisah, satu pilihan lengkap yang cocok sudah cukup. Bila semua pilihan yang diketahui bentrok dan daftar pilihannya belum lengkap, tampilkan **Perlu konfirmasi**. Ketersediaan kosong memberi status yang sama dan tindakan **Isi waktu luang**. Gunakan satu perhitungan dengan zona waktu yang jelas, termasuk di batas tengah malam.

## Basis data dan alat tim

Gunakan MariaDB Server dengan InnoDB untuk data aplikasi. HeidiSQL digunakan tim untuk memeriksa skema dan data uji. Backend terhubung langsung ke MariaDB melalui lapisan akses data. Simpan migrasi SQL dalam Git dan uji pada MariaDB sebelum rilis. Uji relasi, transaksi kurasi beserta audit, pengiriman ulang laporan, kedaluwarsa sesi dan penghapusan profil beserta CV.

## Kurasi dan perubahan data

- Gunakan sumber karier resmi atau konfirmasi mitra yang dapat diperiksa. Pisahkan data demonstrasi dari katalog nyata. Cantumkan bukti konfirmasi untuk syarat yang tidak tertulis di sumber.
- Lowongan tanpa tenggat diperiksa kembali paling lambat tujuh hari sejak **pemeriksaan terakhir**. Setelah batas terlewati, tahan penayangan sampai admin mengonfirmasi ulang. Saat menilai tenggat, gunakan zona waktu sumber jika tersedia.
- Bila tugas, jadwal, atau penerimaan pelajar berubah, cabut kelayakan kelompok yang terdampak sampai peninjauan ulang. Tutup posisi yang sudah terisi untuk semua pengguna. Jika bukti awal mengonfirmasi tautan rusak atau indikasi pungutan, tahan posisi itu untuk semua pengguna sampai admin mencatat hasil pemeriksaannya.
- Terima laporan tautan rusak, posisi sudah ditutup, syarat keliru, dan permintaan biaya. Prioritaskan tindak lanjut sesuai PRD. Jaga konsistensi status jika dua admin mengubah posisi yang sama atau operasi dicoba ulang. Simpan bukti peninjauan dan akses admin di bagian internal.
- Gunakan label **Pemberi kerja terverifikasi** hanya dari keputusan kurator yang masih sah. Cakupan publik mencantumkan pemeriksaan identitas serta kanal dan tanggal pengecekan. Simpan bukti serta identitas peninjau di area internal. Uji pencabutan identitas untuk semua posisi terkait serta perubahan nomor untuk posisi yang memakainya.
- Tampilkan kanal WhatsApp yang sudah dihubungkan kurator ke posisi. Jangan isi pesan, formulir eksternal atau URL dengan profil, CV, atau jam luang pelamar. Alternatif posisi tutup harus tetap lolos aturan penayangan, profil, dan filter sesi.

## Template CV dan alur kembali

Sediakan dua berkas asli yang dapat diedit, **Siswa SMA Aktif** dan **Lulusan Baru SMA**. Tautan acuan kedua aset ada di bagian 6 PRD. Letakkan salinan untuk distribusi sesuai konvensi aset proyek dan pastikan URL publik mengunduh DOCX yang benar tanpa akses ke akun pribadi pemilik dokumen. Sertakan contoh yang relevan bagi siswa SMK dan proyek kuliah pada halaman panduan.

- Template siswa memuat kelas, perkiraan lulus, proyek atau kegiatan sekolah, serta ketersediaan waktu bila relevan. Template lulusan memuat tahun lulus, pengalaman atau proyek, serta pelatihan bila ada. Kedua varian berbahasa Indonesia, satu kolom, dan awalnya satu halaman A4.
- Beri pratinjau isi singkat, petunjuk mengganti penanda, dan opsi mencoba ulang jika unduhan gagal. Pengguna mengedit salinannya di aplikasi dokumen. Pelamar yang sudah siap dapat langsung menuju kanal pemberi kerja. Sediakan contoh kegiatan sekolah, praktik SMK, proyek kuliah dan organisasi dengan tombol **Salin**. Pertanyaan kegiatan, tindakan, dan hasil memberi draf lokal yang dapat pengguna edit. Jawaban dapat dikosongkan dan tidak menjadi syarat unduhan.
- Dari detail, simpan ID lowongan asal. Saat pengguna kembali, muat ulang status posisi. Jika sesi sudah berakhir, minta kembali profil minimum sambil mempertahankan tujuan. Jika lowongan tutup sewaktu CV diedit, tampilkan status, alternatif layak bila tersedia, dan **Lihat lowongan lain**.
- Setelah mengubah aset, uji kedua file dengan data rekaan. Coba ganti teks, hapus bagian opsional, simpan DOCX, ekspor PDF, dan buka kembali. Catat editor dan perangkat yang benar-benar dicoba. PRD menargetkan Word, Google Docs, dan alur dari ponsel.

## Penilaian dan perbaikan CV (F12–F13)

1. **Mulai dari calon pelamar.** Letakkan **Nilai CV untuk posisi ini** pada detail dan tampilkan posisi terpilih, CV aktif serta pilihan untuk melewati analisis. Jelaskan siapa yang dapat membaca hasilnya. Proses baru dimulai setelah pengguna memilih. Pertanyaan pemandu template tetap berjalan lokal.
2. **Gunakan satu rubrik.** Simpan 15 ID, bobot, skala, aturan cakupan dan versi dalam satu konfigurasi server yang mengacu pada PRD §6.1. Pisahkan observasi parser (misalnya kontak terbaca) dari pertimbangan semantik (misalnya bukti kegiatan yang sesuai). Simpan rujukan blok untuk alasan dan saran. Uji sinonim, nama teknis, serta pengalaman sekolah/organisasi. Hindari memberi poin berulang untuk pengulangan kata.
3. **Tampilkan hasil yang bisa ditindaklanjuti.** Di ponsel, dahulukan posisi, persentase bila tersedia, cakupan, lalu hingga tiga perbaikan prioritas. Rincian per kriteria dapat dibuka dengan papan ketik. Tampilkan label teks untuk “Tidak berlaku”, “Belum dapat dinilai”, dan kontak yang belum dikonfirmasi. Model tidak menetapkan persentase akhir, status layak, urutan lowongan atau akses lamaran.
4. **Pertahankan fakta dan file asli.** Kaitkan setiap revisi dengan bagian asal. Jangan menambahkan keterampilan, sertifikat, tempat kerja, hasil angka, atau tautan yang tidak diberikan pengguna. Untuk informasi yang belum jelas, ajukan satu pertanyaan spesifik yang dapat dilewati. Pastikan **Terima**, **Edit**, dan **Lewati** menghasilkan pratinjau yang sesuai. Unduh salinan satu kolom yang lengkap atau tawarkan salin saran jika sumber tidak dapat dipetakan utuh.
5. **Tangani kegagalan melalui alur normal.** Ulangi pemeriksaan kepemilikan dan versi ketika pekerjaan selesai, termasuk pada ekspor. Bila model lambat atau tidak tersedia, sediakan **Coba lagi** atau **Kembali ke lowongan**. Uji dengan CV rekaan selama pengembangan. Simpan laporan hanya dalam sesi pemilik.

## Antarmuka dan data pengguna

Gunakan bahasa Indonesia yang menerangkan tindakan atau syarat, misalnya “Wajib sudah lulus SMA” dan “Jadwal belum dicantumkan”. Pada lebar **360 piksel**, kartu, detail, tombol, serta pilihan template harus dapat digunakan tanpa gulir horizontal. Sediakan label teks untuk status, fokus yang terlihat, navigasi papan ketik, dan pemulihan yang jelas saat pencarian atau pengunduhan gagal. Uji LCP daftar dan detail pada 20 posisi, cache dingin, emulasi 4G yang sama. Catat median tiga kali per halaman dan bandingkan dengan target pilot ≤2,5 detik.

Gunakan usia dalam tahun untuk kelayakan. Bila pelamar mengisi tanggal lahir, hitung usia dari tanggal tersebut. Profil sesi dapat memuat data kontak, minat dan CV privat sesuai PRD. Pisahkan kebutuhan tersebut dari analitik agregat. Catat unduhan yang berhasil dilayani dan kunjungan ke kanal pemberi kerja sesuai peristiwanya. Sebuah klik keluar tidak membuktikan lamaran terkirim. Jauhkan identitas pelamar, isi CV, dokumen identitas, serta kredensial dari log, analitik, dan data uji. Simpan waktu luang di sesi, hapus bersama profil atau saat sesi dibersihkan. Jawaban pemandu CV berada di perangkat selama halaman digunakan.

Isian usia pada prototipe mendukung pengujian alur. Keputusan mengenai pemeriksaan usia, persetujuan yang sesuai, kesiapan layanan untuk anak, wilayah pilot, dan mitra rilis berada pada pemilik produk sebagaimana dirinci dalam PRD. Jangan mengubah keputusan yang masih terbuka menjadi klaim bahwa layanan sudah siap diluncurkan.

## Peta lokasi kerja (F11)

- Integrasikan **MapLibre GL JS + OpenFreeMap** sesuai bagian F11 di arsitektur. Muat peta setelah dibuka dan pertahankan atribusi peta dasar. Peta pertama khusus Kota Bandung. Gunakan kota/kabupaten tempat kerja untuk membedakannya dari wilayah Bandung Raya lain.
- Cocokkan ID posisi dan cabang pada daftar, pin, alamat yang disalin, serta tautan **Buka rute di Google Maps**. Peta dan rute hanya menampilkan koordinat penempatan publik yang sudah diperiksa. Untuk pin yang belum tersedia, sediakan teks lokasi yang sudah diketahui.
- **Tampilkan lokasi saya** hanya aktif atas tindakan pengguna. Gambar titik di perangkat, tampilkan akurasi serta waktu pembaruan, dan bersihkan pemantauan saat berhenti, berpindah halaman, atau menyembunyikan tab. Gunakan data rekaan untuk simulasi.

## Verifikasi sesuai perubahan

Pilih skenario yang menyentuh perilaku yang diubah. Untuk aturan bersama seperti F02, jalankan skenario melalui semua jalur pemakainya. Tambahkan tes regresi jika perilaku penting belum tercakup.

| Skenario | Bukti yang dicari |
| --- | --- |
| Usia kosong, 14, 15, 17, dan 18 | Hasil pada batas usia mengikuti tabel kelayakan. Mengunduh CV atau menghapus filter tidak membuka tindakan lamaran yang sebelumnya tidak memenuhi syarat. |
| Dua pelamar usia 17, satu siswa aktif dan satu lulusan | Pada posisi yang wajib ijazah SMA, hanya lulusan melewati syarat pendidikan. Keduanya tetap tunduk pada pemeriksaan pekerjaan ringan. Ulangi dengan tugas belum terkonfirmasi atau sif yang terlalu panjang. |
| Posisi ditutup setelah detail dibuka | Saat pengguna kembali dari editor CV, menekan tombol lama, atau membuka tautan yang dibagikan, posisi tidak lagi mengarahkan ke pemberi kerja. |
| Hasil kosong dan lowongan tanpa tenggat | Menghapus satu filter mengembalikan hasil hanya jika ada posisi yang cocok. Uji pemeriksaan tujuh hari dengan waktu terkontrol, termasuk saat batas telah terlewati. |
| Pengunjung dan admin | Pengunjung dapat melapor tetapi tidak dapat menerbitkan lowongan. Laporan muncul sekali untuk satu pengiriman yang dicoba ulang. Perubahan admin dapat ditelusuri. |
| Beranda, detail, dan dua template | Unduhan cocok dengan label, kegagalan bisa dicoba ulang, dan pengguna dari detail dapat kembali ke posisi semula, termasuk setelah sesi berakhir. |
| Jadwal, kartu dan lencana | Periksa nilai gaji kosong versus tanpa uang saku terkonfirmasi. Uji rentang sebagian, beberapa sif wajib, pilihan alternatif, dan data “fleksibel”. Nomor/identitas berubah harus menghentikan pengalihan terdampak walau tab lama masih terbuka. |
| Jalur HP | Uji formulir dan WhatsApp resmi, pembatalan pindah aplikasi, status tutup dengan/tanpa alternatif, contoh CV siap salin, serta target performa PRD bagian 5. |
| Peta di HP | Uji Kota Bandung dan luar kota, dua cabang satu pemberi kerja, koordinat tertukar, alamat dikoreksi, lokasi belum pasti, penolakan izin, GPS yang bergerak, tab ditutup, serta layanan peta gagal. Daftar tetap dapat digunakan dan klik rute hanya membawa tujuan terpilih. |
| Skor dan kelengkapan | Uji 72/96 = 75%, portofolio wajib tetapi absen bernilai 0, portofolio tidak relevan dikeluarkan, batas cakupan 80%, deskripsi tidak lengkap dan berkas tak terbaca. Ganti lowongan dan periksa bukti serta label konteks. |
| Fakta dan versi hasil | Dengan CV rekaan siswa, satukan dua kalimat yang didukung sumber. Tolak penambahan angka tanpa sumber. Uji menerima, menyunting dan melewati saran, unduh, buka DOCX, lalu nilai ulang. Pastikan kontak dan bagian lain utuh, serta CV asal dapat diunduh kembali. |
| Akses dan kegagalan AI | Uji sesi berbeda, berkas diganti atau profil dihapus saat analisis berlangsung, waktu tunggu habis, dan dua tab yang menyunting draf. Pastikan kegagalan AI tidak memblokir template, pencarian atau lamaran. |

## Sebelum menutup tugas

- Periksa diff dan jalur normal pengguna. Jalankan pengujian terkait, lint, pemeriksaan tipe, dan build yang disediakan proyek sesuai dampak perubahan. Untuk tugas dokumentasi, periksa isi, tautan, dan contoh yang berubah.
- Bedakan hasil tes perangkat lunak dari hasil uji pengguna. Target pilot seperti **5 dari 6 peserta SMA/SMK menghasilkan CV siap lampir dalam 15 menit** baru dapat dinilai melalui uji peserta.
- Laporkan singkat **apa yang berubah, cara memverifikasinya, hasil yang diamati, dan bagian yang masih perlu diuji**. Jika pemeriksaan terhalang, sebutkan perintah atau skenario yang terhalang beserta penyebabnya. Publikasi dan deployment mengikuti tugas serta otorisasi yang diberikan.
