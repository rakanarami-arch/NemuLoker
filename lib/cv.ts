import {aiRelay} from "../runtime/ai-relay.mjs";
import {aiTransport,privateWorkerConfig} from "../runtime/ai-worker-config.mjs";
import { ollamaTarget } from "./ollama-target.mjs";
import { z } from "zod";
import {compactModelRequest} from "./cv-model";
import type {ModelPayload} from "./cv-model";
import { readCv, makeDocx } from "./cv-files";
import { RUBRIC, modelInput, previewCv, scoreCv } from "./cv-rubric";
import type { CvChoice, CvAssessment } from "./cv-rubric";

export { validateCv, DOCX, PDF } from "./cv-files";
export type { CvAssessment, CvChoice } from "./cv-rubric";

const message = z.string().trim().min(1).max(700);
const responseSchema = z
  .object({
    notices: z.array(message).max(2).optional(),
    criteria: z
      .array(
        z
          .object({
            id: z.number().int().min(1).max(15),
            grade: z.number().int().min(0).max(4).nullable(),
            block: z.number().int().min(0).max(255).nullable(),
            quote: z.string().max(350),
            taskQuote: z.string().max(350),
            reason: message,
            next: message,
          })
          .strict(),
      )
      .length(15),
    suggestions: z
      .array(
        z
          .object({
            block: z.number().int().min(0).max(255),
            original: z.string().min(1).max(5000),
            proposal: message,
            reason: message,
          })
          .strict(),
      )
      .max(3),
  })
  .strict();
type Job = { title: string; tasks: string; portfolioRequired: boolean };
export const CV_RUBRIC_VERSION = "prd-6.1-v4";
const checks = [
  "Pasangkan tugas posisi dengan tindakan nyata di CV; minat saja belum membuktikan pengalaman.",
  "Dinilai lokal dari format kontak; keaktifan dikonfirmasi pemilik.",
  "Cari peran dan tindakan pada proyek atau kegiatan; judul pengalaman saja belum cukup.",
  "Cari contoh penggunaan keterampilan untuk kebutuhan tugas; daftar keterampilan saja memenuhi sebagian.",
  "Nilai hasil yang dipakai orang lain. Hasil kualitatif jelas memenuhi kriteria tanpa angka. 0=hasil absen; 1=hasil samar; 2=hasil ada tetapi pemakaiannya belum jelas; 3=hasil dan penggunaan jelas; 4=peran, hasil dan dampak lengkap. Jangan mensyaratkan persentase atau jumlah.",
  "Periksa pemisahan bagian, paragraf dan kemudahan menemukan informasi dalam teks.",
  "Periksa urutan teks hasil ekstraksi dan label bagian; bukan jaminan lolos seluruh ATS.",
  "Periksa pengulangan dan kalimat bertele-tele; CV pendek belum tentu padat.",
  "Periksa seluruh teks untuk ejaan dan bahasa informal; tunjukkan bagian yang perlu diperbaiki.",
  "Periksa konsistensi tanggal, peran dan klaim. Tanggal selesai sebelum mulai memerlukan klarifikasi dan bukan bukti konsisten. Bila tidak ada bahan untuk memeriksa konsistensi, gunakan null. Jangan menilai kejujuran atau keaktifan kontak.",
  "Cari istilah tugas atau padanannya dalam konteks tindakan, bukan sekadar daftar kata.",
  "Periksa tautan dan peran dalam karya hanya jika dibutuhkan posisi; jika tidak, null.",
  "Selalu null: masukan teks tidak membawa bukti visual font, spasi atau perataan dokumen.",
  "Periksa alur antarbagian dan urutan kegiatan yang dapat diamati; jangan mengarang tanggal.",
  "Periksa bukti yang ditonjolkan untuk posisi ini; menyebut minat saja belum membuktikan penyesuaian lengkap.",
] as const;
async function modelResponse(payload: ModelPayload, model: string) {
  if(process.env.NEMU_AI_ENABLED==="0")throw Error("Ollama belum diaktifkan pada server ini.");
  if (process.env.OLLAMA_NO_CLOUD !== "1" || /cloud|:remote/i.test(model))
    throw new Error(
      "Model privat belum siap. Tim perlu mengaktifkan mode lokal Ollama.",
    );
  try {
    const compact=compactModelRequest(payload);
    const request={model,stream:false,think:false,format:compact.format,keep_alive:"10m",options:{temperature:0,num_predict:6000},messages:compact.messages};
    let answer;
    if(aiTransport()==="worker"){
      privateWorkerConfig();answer=await aiRelay().request(request);
    }else{
      const target=ollamaTarget();
      const res=await fetch(target,{method:"POST",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(180000),headers:{"Content-Type":"application/json"},body:JSON.stringify(request)});
      if(!res.ok||!res.body)throw Error();
      const reader=res.body.getReader(),chunks:Uint8Array[]=[];let size=0;
      for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>128000){await reader.cancel();throw Error()}chunks.push(value)}
      answer=JSON.parse(Buffer.concat(chunks).toString("utf8"));
    }
    return responseSchema.parse(compact.decode(JSON.parse(answer.message.content)));

  } catch (error) {
    if(error instanceof Error&&error.name==="NemuPrivateAiError")throw error;
    if (error instanceof Error &&
        (error.name === "TimeoutError" || error.name === "AbortError"))
      throw new Error(
        "Ollama belum selesai dalam tiga menit. Tutup aplikasi berat lalu coba lagi. CV asli tetap tersimpan.",
      );
    throw new Error(
      "Ollama belum memberi penilaian yang dapat dibaca. Coba lagi atau lanjut melamar.",
      {cause:error},
    );
  }
}

export function evaluateResponse(
  raw: unknown,
  doc: { blocks: string[]; complete: boolean },
  job: Job,
  identifiers: string[],
  model: string,
): CvAssessment {
  const parsed = responseSchema.safeParse(raw);
  if (!parsed.success)
    throw new Error("Rincian hasil model tidak lengkap. Coba lagi.");
  const { data, hasContact, hasLink } = modelInput(doc.blocks, identifiers);
  const criteria = parsed.data.criteria
    .map((item) => {
      const local = (grade: number | null, reason: string, next: string) => ({
        ...item,
        block: null,
        quote: "",
        taskQuote: "",
        grade,
        reason,
        next,
      });
      if (item.id === 2)
        return local(
          hasContact ? 4 : 0,
          hasContact
            ? "Format kontak terbaca. Keaktifan belum dikonfirmasi."
            : "Kontak belum ditemukan.",
          "Periksa sendiri kontak yang bisa dihubungi.",
        );
      if (item.id === 12 && !job.portfolioRequired)
        return local(
          null,
          "Tidak berlaku untuk posisi ini.",
          "Portofolio bersifat opsional.",
        );
      if (item.id === 12 && !hasLink)
        return local(
          0,
          "Tautan portofolio yang dibutuhkan belum ditemukan di CV.",
          "Tambahkan tautan dan jelaskan peranmu pada karya itu.",
        );
      if (item.id === 13)
        return local(
          null,
          "Font, spasi, dan perataan belum dapat dinilai dari teks yang diekstrak.",
          "Periksa tata letak dokumen di editor.",
        );
      if (
        (item.block !== null &&
          (!data[item.block] || !data[item.block].includes(item.quote))) ||
        (item.block === null && (item.grade !== null || item.quote !== "")) ||
        (item.grade !== null && item.grade > 0 && !item.quote.trim()) ||
        (item.taskQuote !== "" && !job.tasks.includes(item.taskQuote)) ||
        (item.grade !== null &&
          item.grade > 0 &&
          [1, 3, 4, 11, 15].includes(item.id) &&
          !item.taskQuote.trim())
      )
        throw new Error("Kutipan model tidak cocok dengan sumber. Coba lagi.");
      return item;
    })
    .sort((a, b) => a.id - b.id);
  const suggestions = parsed.data.suggestions;
  if (
    new Set(suggestions.map((s) => s.block)).size !== suggestions.length ||
    suggestions.some(
      (s) => doc.blocks[s.block] !== s.original || data[s.block] !== s.original,
    )
  )
    throw new Error("Usulan tidak cocok dengan teks sumber. Coba lagi.");
  return {
    ...scoreCv(
      criteria,
      job.portfolioRequired,
      doc.blocks.length > 0 && Boolean(job.tasks.trim()),
    ),
    criteria,
    suggestions,
    notices: parsed.data.notices ?? [],
    ...doc,
    model,
    rubric: CV_RUBRIC_VERSION,
    title: job.title,
  };
}

export async function assessCv(
  bytes: Uint8Array,
  mime: string,
  job: Job,
  identifiers: string[] = [],
): Promise<CvAssessment> {
  const doc = await readCv(bytes, mime);
  if (!doc.blocks.join(" ").trim())
    throw new Error(
      "Teks CV belum terbaca. Unggah DOCX atau PDF yang teksnya bisa dipilih.",
    );
  if (!job.tasks.trim())
    throw new Error(
      "Deskripsi tugas belum tersedia. Pilih posisi dengan tugas terperinci.",
    );
  const { data, hasLink } = modelInput(doc.blocks, identifiers);
  const model = process.env.OLLAMA_MODEL;
  if (!model)
    throw new Error(
      "Tim perlu memilih model Ollama lokal. Kamu tetap dapat melamar.",
    );
  const output = await modelResponse(
    {
      posisi: job.title,
      tugas: job.tasks,
      butuhPortofolio: job.portfolioRequired,
      adaTautan: hasLink,
      blok: data,
      kriteria: RUBRIC.map(([nama], i) => ({ id: i + 1, nama, periksa: checks[i] })),
    },
    model,
  );
  return evaluateResponse(output, doc, job, identifiers, model);
}

export async function exportCv(
  review: CvAssessment,
  choices: CvChoice[],
  confirmed: boolean,
) {
  return makeDocx(previewCv(review, choices, confirmed));
}
