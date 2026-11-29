KALIBRASI CV NEMULOKER

Semua contoh pada cases.mjs adalah rekaan. Tidak ada CV pengguna atau data
database yang digunakan oleh alat kalibrasi ini. Hasil uji AI bukan label manusia.

PAKET MANUSIA
  packet/nemu-cv-v1-780d84977633/PETUNJUK.txt
  packet/nemu-cv-v1-780d84977633/semua-kasus.txt
  packet/nemu-cv-v1-780d84977633/penilai-1.csv
  packet/nemu-cv-v1-780d84977633/penilai-2.csv

Dua anggota tim menilai secara mandiri sebelum melihat hasil AI. Ada 8 CV,
15 kriteria per CV. Bila waktu terbatas, mulai K02 dan K07; laporan tetap
menunjukkan bahwa bagian lain belum lengkap. Jangan mengganti kolom identitas
dataset/kasus/kriteria. Isi status, grade, reason, quote dan opsional next.
Gunakan CSV UTF-8. Lembar kosong tidak dianggap nilai 0.

PERINTAH (dari C:\Project_SeventX)

Menyiapkan paket tanpa menimpa berkas penilai yang sudah ada:
  node calibration/prepare.mjs

Mengulang 8 kasus pada model asli setelah pembaruan aplikasi diterapkan:
  node --env-file=.env calibration/run.mjs

Hasilnya ditulis ke folder waktu yang dicetak. Untuk mengulang kasus gagal,
gunakan --label <label-folder-yang-sama>; hasil siap hanya dilewati bila hash
dataset, kode dan model masih cocok. --cases K02,K07 membatasi kasus.
--source .env.ai-calibration-update digunakan selama pengujian sebelum penerapan.
--diagnostics hanya untuk fixture rekaan dan menyimpan respons mentah pada results/.

Membandingkan skor dengan dua lembar manusia:
  node calibration/compare.mjs --run calibration/results/final-v4/run.json --reviewer calibration/packet/nemu-cv-v1-780d84977633/penilai-1.csv --reviewer calibration/packet/nemu-cv-v1-780d84977633/penilai-2.csv

Memeriksa saran (setelah penilaian skor mandiri selesai):
  node calibration/suggestion-review.mjs --run calibration/results/final-v4/run.json --candidates

Perintah terakhir menyiapkan kandidat-penilai-1.csv dan kandidat-penilai-2.csv pada
folder hasil. Isi fact_status: didukung, menambah_fakta, atau perlu_konfirmasi,
dan reason. Jalankan lagi dengan dua --reviewer <path-CSV> untuk membandingkan.
Lembar saran terikat pada hash teks/model/rubrik serta mode kandidat, sehingga jawaban versi lama
tidak diam-diam dipakai untuk usulan baru. Jangan membaca lembar saran AI sebelum
menyelesaikan penilaian skor mandiri agar penilaian tidak terpengaruh.

ARTI LAPORAN
MAE memakai skala 0-4 pada pasangan nilai numerik saja. weightedMae memakai
bobot rubrik. exactAgreement bernilai 0-1. Status tidak_berlaku dan
belum_dapat_dinilai dibandingkan terpisah dari nilai 0, bersama cakupan skor.
Perbedaan antarpenilai juga dilaporkan. comparison_ready berarti data cukup
untuk dibandingkan, bukan persetujuan akurasi. accuracyApproved tetap false;
tim perlu meninjau perbedaan dan menentukan keputusan kualitas secara eksplisit.

Data sintetis pada core.test.mjs dan suggestion-review.test.mjs hanya menguji
perhitungan/parser. Data tersebut tidak diekspor sebagai penilaian manusia.

Lembar kandidat memuat usulan mentah, termasuk yang ditahan aplikasi. Nilai
dukungan fakta terhadap seluruh CV rekaan, bukan terhadap klaim AI. Kandidat
ini untuk audit dan tidak boleh dianggap sebagai revisi siap pakai.
