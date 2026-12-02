import { Worker } from "node:worker_threads";
import { join } from "node:path";
import { MAX_CV_BYTES } from "./cv-limits.ts";

export const PDF = "application/pdf";
export const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
export type CvDocument = { blocks: string[]; complete: boolean };
let active = 0;

async function parse(action: "write" | "docx" | "pdf", data: object): Promise<any> {
  if (active >= (process.env.NEMU_CV_WORKERS === "1" ? 1 : 2)) throw Error("Layanan CV sedang sibuk. Coba lagi sebentar.");
  active++;
  try {
    return await new Promise((resolve, reject) => {
      const worker = new Worker(join(process.cwd(), "runtime", "cv-worker.mjs"), {
        workerData: { action, ...data }, execArgv: [],
        stdout: true, stderr: true,
        resourceLimits: { maxOldGenerationSizeMb: 192, maxYoungGenerationSizeMb: 32, stackSizeMb: 4 },
      });
      worker.stdout?.resume(); worker.stderr?.resume();
      let settled = false;
      const done = (ok: boolean, value?: unknown) => {
        if (settled) return;
        settled = true; clearTimeout(timer); void worker.terminate().catch(() => {});
        if (ok) resolve(value); else reject(Error("Berkas gagal dibaca. Simpan ulang sebagai DOCX satu kolom atau PDF berteks, maksimal 20 halaman."));
      };
      const timer = setTimeout(() => done(false), 10000);
      worker.once("message", result => done(result.ok === true, result.value));
      worker.once("error", () => done(false));
      worker.once("exit", () => done(false));
    });
  } finally { active--; }
}

export async function makeDocx(blocks: string[]): Promise<Buffer> {
  return Buffer.from(await parse("write", { blocks }));
}

export async function readCv(bytes: Uint8Array, mime: string): Promise<CvDocument> {
  if (!bytes.length || bytes.length > MAX_CV_BYTES) throw Error("Pilih PDF atau DOCX hingga 4 MB.");
  const buffer = Buffer.from(bytes);
  if (mime === DOCX && buffer.length >= 4 && buffer.readUInt32LE(0) === 0x04034b50)
    return parse("docx", { bytes: buffer });
  if (mime !== PDF || !buffer.subarray(0, 8).toString("ascii").startsWith("%PDF-") || !buffer.subarray(-1024).includes(Buffer.from("%%EOF")))
    throw Error("Isi berkas tidak sesuai dengan jenis PDF atau DOCX.");
  const names = buffer.toString("latin1").replace(/#([0-9a-f]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  if (/\/(?:JavaScript|JS|Launch|EmbeddedFile|OpenAction|RichMedia|Encrypt)\b/.test(names))
    throw Error("Simpan PDF biasa tanpa sandi, lampiran, atau tindakan otomatis.");
  return parse("pdf", { bytes: buffer });
}

export async function validateCv(file: File) {
  if (!file.size || file.size > MAX_CV_BYTES) throw Error("Pilih PDF atau DOCX hingga 4 MB.");
  const ext = file.name.split(".").pop()?.toLowerCase();
  const mime = ext === "pdf" ? PDF : ext === "docx" ? DOCX : null;
  if (!mime || (file.type && file.type !== "application/octet-stream" && file.type !== mime)) throw Error("Periksa jenis dan ekstensi berkas PDF atau DOCX.");
  const bytes = Buffer.from(await file.arrayBuffer());
  await readCv(bytes, mime);
  return { bytes, name: file.name.split(/[\\/]/).pop()!.replace(/[\x00-\x1f]/g, "").slice(0, 160), mime };
}
