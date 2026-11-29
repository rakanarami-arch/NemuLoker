import fs from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {cases,jobs} from "./cases.mjs";
import {RUBRIC,datasetId,datasetHash,csv,templateRows} from "./core.mjs";
import {makeDocx} from "../lib/cv-files.ts";

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const packet=path.join(root,"calibration/packet",datasetId);await fs.mkdir(packet,{recursive:true});
async function keep(name,data){try{await fs.writeFile(path.join(packet,name),data,{flag:"wx"})}catch(error){if(error.code!=="EEXIST")throw error}}
await keep("manifest.json",JSON.stringify({datasetId,datasetHash,caseIds:cases.map(c=>c.id),rubric:RUBRIC,evidenceMode:"text-only",humanRatings:"not_provided"},null,2));
await keep("penilai-1.csv",csv(templateRows()));await keep("penilai-2.csv",csv(templateRows()));
await keep("RUBRIK-LENGKAP.txt",await fs.readFile(path.join(root,"calibration/rubric-guide.txt")));
let combined="PAKET CV REKAAN - "+datasetId+"\nSemua identitas, proyek, angka dan URL adalah contoh rekaan.\n\n";
for(const example of cases){
  const job=jobs[example.job];
  const text="KASUS "+example.id+"\nPosisi: "+job.title+"\nTugas: "+job.tasks+"\nPortofolio diwajibkan: "+(job.portfolioRequired?"ya":"tidak")+"\n\nTEKS CV\n"+example.blocks.join("\n")+"\n";
  await keep(example.id+".txt",text);await keep(example.id+".docx",await makeDocx(example.blocks));combined+=text+"\n----------------------------------------\n\n";
}
await keep("semua-kasus.txt",combined);
await keep("PETUNJUK.txt",`PENILAIAN MANUSIA SECARA MANDIRI
Baca RUBRIK-LENGKAP.txt sebelum mengisi CSV.

1. Bagikan folder paket ini kepada dua anggota tim. Masing-masing mengisi satu CSV memakai Excel atau editor CSV, tanpa membaca skor AI, cases.mjs atau jawaban penilai lain terlebih dahulu.
2. Buka semua-kasus.txt atau K01.txt sampai K08.txt. Nilai berdasarkan teks CV dan tugas posisi tersebut. DOCX disediakan sebagai salinan contoh; penilaian AI pada tahap ini hanya mempunyai bukti teks, sehingga font/spasi/perataan visual belum dapat dinilai.
3. Pertahankan dataset_id, case_id, criterion_id, criterion dan weight. Isi status dengan dinilai, tidak_berlaku, atau belum_dapat_dinilai. Untuk dinilai isi grade 0, 1, 2, 3, atau 4. Untuk dua status lainnya biarkan grade kosong. Sel yang belum dikerjakan tetap kosong; jangan isi 0 sebagai pengganti belum dikerjakan.
4. Skala: 0 unsur wajib absen dalam teks terbaca; 1 petunjuk lemah; 2 terpenuhi sebagian; 3 terpenuhi jelas; 4 terpenuhi lengkap dengan bukti. null/belum_dapat_dinilai berarti bukti teknis tidak cukup, bukan unsur absen. Portofolio tidak_berlaku hanya pada posisi yang tidak mewajibkannya.
5. Isi reason dengan alasan singkat dan quote dengan kutipan persis dari satu paragraf CV untuk nilai positif. Untuk nilai 0, jelaskan bagian yang diperiksa. next boleh berisi langkah perbaikan. Jangan mengarang pengalaman atau menganggap tautan sudah dibuka. Kontak dinilai formatnya; keaktifan tidak diverifikasi.
6. Kontribusi kualitatif diterima; angka bukan syarat nilai baik. Nilai konsistensi tanggal/peran, bukan kejujuran orang. Minat saja tidak membuktikan pengalaman yang sudah dilakukan. Pengalaman sekolah dinilai dari tindakan dan hasil dengan tolok ukur yang sama dengan pengalaman formal.
7. Simpan sebagai CSV UTF-8. Pemisah titik koma atau koma didukung. Jangan mengubah nama kolom atau menghapus baris. Berkas yang sudah diisi tidak ditimpa oleh prepare.mjs.
8. Bila waktu terbatas, mulai K02 dan K07 (dua jenis posisi); alat akan melaporkan bahwa bagian lain masih belum lengkap. Jangan menyebut paket terkalibrasi penuh sebelum dua penilai menyelesaikan dan meninjau perbedaan.

RUBRIK (bobot, total 100)
${RUBRIC.map(([name,weight],i)=>`${i+1}. ${name} - bobot ${weight}`).join("\n")}

Setelah dua CSV diisi, jalankan dari C:\\Project_SeventX:
node calibration/compare.mjs --run calibration/results/final-v4/run.json --reviewer "${path.relative(root,path.join(packet,"penilai-1.csv"))}" --reviewer "${path.relative(root,path.join(packet,"penilai-2.csv"))}"

Alat membandingkan nilai, status belum dapat dinilai/tidak berlaku, cakupan, serta perbedaan antarpenilai. Skor AI bukan peluang diterima kerja. Kelengkapan lembar bukan persetujuan akurasi.
`);
console.log("Paket penilai: "+packet);
